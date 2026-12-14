// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {CipherRoles} from "../access-control/CipherRoles.sol";
import {ACMClient} from "../access-control/ACMClient.sol";
import {CompliancePolicyManager, ISanctionsOracle} from "../core/CompliancePolicyManager.sol";
import {EmergencyPauseManager} from "../core/EmergencyPauseManager.sol";
import {FeeManager} from "../core/FeeManager.sol";
import {NullifierRegistry} from "../core/NullifierRegistry.sol";
import {CipherTestBase} from "./utils/CipherTestBase.sol";
import {MalformedOracle, MockSanctionsOracle, ReturnBomb, RevertingOracle} from "./utils/Mocks.sol";

contract FeeManagerTest is CipherTestBase {
    FeeManager internal fees;
    address internal treasury = makeAddr("treasury");

    function setUp() public override {
        super.setUp();
        fees = new FeeManager(_acm(), 10, treasury);
        _grant(CipherRoles.FEE_MANAGER_ROLE, operator);
    }

    function test_constructorValidates() public {
        vm.expectRevert(abi.encodeWithSelector(FeeManager.FeeTooHigh.selector, 51, 50));
        new FeeManager(_acm(), 51, treasury);
        vm.expectRevert(ACMClient.ZeroAddress.selector);
        new FeeManager(_acm(), 0, address(0));
    }

    function testFuzz_setFee(uint16 bps) public {
        vm.prank(operator);
        if (bps > 50) vm.expectRevert(abi.encodeWithSelector(FeeManager.FeeTooHigh.selector, bps, 50));
        fees.setFeeBps(bps);
        assertLe(fees.feeBps(), fees.MAX_FEE_BPS());
    }

    function testFuzz_quoteConservesValue(uint256 amount, uint16 bps) public {
        bps = uint16(bound(bps, 0, 50));
        vm.prank(operator);
        fees.setFeeBps(bps);
        (uint256 fee, uint256 net) = fees.quote(amount);
        assertEq(fee + net, amount);
        assertLe(fee, amount / 10_000 * 50 + 50); // never above the hard cap (allowing rounding of the remainder)
        assertEq(fee, amount / 10_000 * bps + (amount % 10_000) * bps / 10_000);
    }

    function test_setRecipient() public {
        vm.startPrank(operator);
        vm.expectRevert(ACMClient.ZeroAddress.selector);
        fees.setFeeRecipient(address(0));
        fees.setFeeRecipient(operator);
        vm.stopPrank();
        assertEq(fees.feeRecipient(), operator);
    }

    function testFuzz_onlyRole(address caller) public {
        vm.assume(caller != operator);
        _expectUnauthorized(CipherRoles.FEE_MANAGER_ROLE, caller);
        vm.prank(caller);
        fees.setFeeBps(1);
    }
}

contract EmergencyPauseManagerTest is CipherTestBase {
    EmergencyPauseManager internal pause;

    function setUp() public override {
        super.setUp();
        pause = new EmergencyPauseManager(_acm());
        _grant(CipherRoles.GUARDIAN_ROLE, operator);
        vm.warp(1_700_000_000);
    }

    function test_pauseExpiresAutomatically() public {
        vm.prank(operator);
        pause.pauseDeposits(1 days, keccak256("incident-1"));
        assertTrue(pause.isDepositPaused());
        vm.warp(vm.getBlockTimestamp() + 1 days);
        assertFalse(pause.isDepositPaused());
    }

    function testFuzz_durationBounds(uint64 duration) public {
        vm.prank(operator);
        if (duration == 0 || duration > 3 days) vm.expectRevert();
        pause.pauseDeposits(duration, bytes32(0));
    }

    function test_cannotStackOrRenewDuringCooldown() public {
        vm.startPrank(operator);
        pause.pauseDeposits(3 days, bytes32(0));
        vm.expectRevert();
        pause.pauseDeposits(1, bytes32(0));

        vm.warp(vm.getBlockTimestamp() + 3 days);
        uint64 availableAt = uint64(vm.getBlockTimestamp() + 1 days);
        vm.expectRevert(
            abi.encodeWithSelector(EmergencyPauseManager.PauseCooldownActive.selector, availableAt)
        );
        pause.pauseDeposits(1, bytes32(0));

        vm.warp(availableAt);
        pause.pauseDeposits(1, bytes32(0));
        vm.stopPrank();
    }

    function test_unpauseEarly() public {
        vm.startPrank(operator);
        vm.expectRevert(EmergencyPauseManager.NotPaused.selector);
        pause.unpauseDeposits();
        pause.pauseDeposits(2 days, bytes32(0));
        vm.warp(vm.getBlockTimestamp() + 1 hours);
        pause.unpauseDeposits();
        vm.stopPrank();
        assertFalse(pause.isDepositPaused());
    }

    /// @dev Upper bound on paused time: within any window, paused fraction <= 3 / (3 + 1).
    function testFuzz_guardianCannotPauseIndefinitely(uint8 attempts) public {
        uint256 start = vm.getBlockTimestamp();
        uint256 pausedSeconds;
        vm.startPrank(operator);
        for (uint256 i; i < uint256(attempts) % 20 + 1; ++i) {
            try pause.pauseDeposits(3 days, bytes32(0)) {
                pausedSeconds += 3 days;
            } catch {}
            vm.warp(vm.getBlockTimestamp() + 3 days);
            try pause.pauseDeposits(3 days, bytes32(0)) {
                pausedSeconds += 3 days;
            } catch {}
            vm.warp(vm.getBlockTimestamp() + 1 days);
        }
        vm.stopPrank();
        assertLe(pausedSeconds * 4, (vm.getBlockTimestamp() - start) * 3 + 3 days * 4);
    }

    function testFuzz_onlyRole(address caller) public {
        vm.assume(caller != operator);
        _expectUnauthorized(CipherRoles.GUARDIAN_ROLE, caller);
        vm.prank(caller);
        pause.pauseDeposits(1, bytes32(0));
    }
}

contract NullifierRegistryTest is CipherTestBase {
    NullifierRegistry internal nullifiers;
    address internal pool = makeAddr("pool");

    function setUp() public override {
        super.setUp();
        nullifiers = new NullifierRegistry(_acm());
        _grant(CipherRoles.POOL_ROLE, pool);
    }

    function testFuzz_spendOnce(bytes32 n) public {
        vm.startPrank(pool);
        if (uint256(n) >= nullifiers.SNARK_SCALAR_FIELD()) {
            vm.expectRevert(abi.encodeWithSelector(NullifierRegistry.NullifierOutOfField.selector, n));
            nullifiers.spend(n);
            return;
        }
        nullifiers.spend(n);
        assertTrue(nullifiers.isSpent(n));
        vm.expectRevert(abi.encodeWithSelector(NullifierRegistry.NullifierAlreadySpent.selector, n));
        nullifiers.spend(n);
        vm.stopPrank();
    }

    function testFuzz_onlyPool(address caller) public {
        vm.assume(caller != pool);
        _expectUnauthorized(CipherRoles.POOL_ROLE, caller);
        vm.prank(caller);
        nullifiers.spend(bytes32(uint256(1)));
    }
}

contract CompliancePolicyManagerTest is CipherTestBase {
    CompliancePolicyManager internal policy;
    MockSanctionsOracle internal oracle;
    address internal asp = makeAddr("asp");

    function setUp() public override {
        super.setUp();
        oracle = new MockSanctionsOracle();
        policy = new CompliancePolicyManager(_acm(), ISanctionsOracle(address(oracle)));
        _grant(CipherRoles.COMPLIANCE_ADMIN_ROLE, operator);
        _grant(CipherRoles.ASP_ROLE, asp);
    }

    function test_screening() public {
        policy.checkDepositor(stranger);
        oracle.set(stranger, true);
        vm.expectRevert(
            abi.encodeWithSelector(CompliancePolicyManager.DepositorSanctioned.selector, stranger)
        );
        policy.checkDepositor(stranger);
    }

    function test_screeningFailsClosed() public {
        address[3] memory broken =
            [address(new RevertingOracle()), address(new MalformedOracle()), address(new ReturnBomb())];
        for (uint256 i; i < broken.length; ++i) {
            vm.prank(operator);
            policy.setScreeningOracle(ISanctionsOracle(broken[i]));
            vm.expectRevert(CompliancePolicyManager.ScreeningUnavailable.selector);
            policy.checkDepositor(stranger);
        }
    }

    function test_screeningCanBeDisabledExplicitly() public {
        oracle.set(stranger, true);
        vm.prank(operator);
        policy.setScreeningOracle(ISanctionsOracle(address(0)));
        policy.checkDepositor(stranger);
    }

    function test_oracleMustBeContract() public {
        vm.prank(operator);
        vm.expectRevert(abi.encodeWithSelector(CompliancePolicyManager.NotAContract.selector, stranger));
        policy.setScreeningOracle(ISanctionsOracle(stranger));
    }

    function test_rootHistoryWindow() public {
        uint256 size = policy.ROOT_HISTORY_SIZE();
        vm.startPrank(asp);
        for (uint256 i = 1; i <= size + 1; ++i) {
            policy.publishAssociationRoot(i, bytes32(i));
        }
        vm.stopPrank();
        assertEq(policy.rootCount(), size + 1);
        assertEq(policy.latestAssociationRoot(), size + 1);
        assertFalse(policy.isKnownAssociationRoot(1), "oldest root evicted");
        assertTrue(policy.isKnownAssociationRoot(2));
        assertTrue(policy.isKnownAssociationRoot(size + 1));
        assertFalse(policy.isKnownAssociationRoot(0));
    }

    function testFuzz_rootValidation(uint256 root) public {
        uint256 field = policy.SNARK_SCALAR_FIELD();
        if (root == 0 || root >= field) {
            vm.expectRevert(abi.encodeWithSelector(CompliancePolicyManager.InvalidRoot.selector, root));
        }
        vm.prank(asp);
        policy.publishAssociationRoot(root, bytes32(0));
    }

    function testFuzz_onlyAsp(address caller) public {
        vm.assume(caller != asp);
        _expectUnauthorized(CipherRoles.ASP_ROLE, caller);
        vm.prank(caller);
        policy.publishAssociationRoot(1, bytes32(0));
    }
}
