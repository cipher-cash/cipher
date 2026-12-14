// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {AccessControlManager} from "../access-control/AccessControlManager.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {CompliancePolicyManager, ISanctionsOracle} from "../core/CompliancePolicyManager.sol";
import {EmergencyPauseManager} from "../core/EmergencyPauseManager.sol";
import {FeeManager} from "../core/FeeManager.sol";
import {NullifierRegistry} from "../core/NullifierRegistry.sol";
import {PrivacyPoolCore} from "../core/PrivacyPoolCore.sol";
import {AssetRegistry} from "../registry/AssetRegistry.sol";
import {CommitmentVerifier} from "../verifier/CommitmentVerifier.sol";
import {ICommitmentVerifier, IWithdrawVerifier} from "../verifier/IVerifiers.sol";
import {WithdrawVerifier} from "../verifier/WithdrawVerifier.sol";

/// @dev Takes a 1% fee on every transfer.
contract FeeOnTransferToken is ERC20 {
    constructor() ERC20("Fee", "FEE") {
        _mint(msg.sender, 1_000_000 ether);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0)) {
            uint256 fee = value / 100;
            super._update(from, address(0xdead), fee);
            value -= fee;
        }
        super._update(from, to, value);
    }
}

/// @dev Calls back into the pool during transferFrom (ERC-777-style hook).
contract ReentrantToken is ERC20 {
    PrivacyPoolCore public pool;

    constructor() ERC20("Re", "RE") {
        _mint(msg.sender, 1_000_000 ether);
    }

    function setPool(PrivacyPoolCore p) external {
        pool = p;
    }

    function transferFrom(address from, address to, uint256 value) public override returns (bool) {
        if (address(pool) != address(0)) pool.deposit(1 ether, 7);
        return super.transferFrom(from, to, value);
    }
}

contract PlainToken is ERC20 {
    constructor() ERC20("Plain", "PLN") {
        _mint(msg.sender, 1_000_000 ether);
    }
}

/// @dev Deposit-side security tests that need no proofs (default profile).
contract PoolSecurityTest is Test {
    address internal admin = makeAddr("admin");
    AccessControlManager internal acm;
    AssetRegistry internal assets;
    PrivacyPoolCore internal nativePool;

    function setUp() public {
        acm = new AccessControlManager(1 days, admin);
        assets = new AssetRegistry(IAccessControl(address(acm)));
        vm.startPrank(admin);
        acm.grantRole(CipherRoles.ASSET_MANAGER_ROLE, admin);
        assets.listAsset(assets.NATIVE_ASSET(), 10 ether, 50 ether);
        vm.stopPrank();
        nativePool = _pool(assets.NATIVE_ASSET());
    }

    function _pool(address asset) internal returns (PrivacyPoolCore p) {
        IAccessControl ac = IAccessControl(address(acm));
        p = new PrivacyPoolCore(
            PrivacyPoolCore.Dependencies({
                asset: asset,
                assets: assets,
                nullifiers: new NullifierRegistry(ac),
                fees: new FeeManager(ac, 0, admin),
                pause: new EmergencyPauseManager(ac),
                compliance: new CompliancePolicyManager(ac, ISanctionsOracle(address(0))),
                withdrawVerifier: IWithdrawVerifier(address(new WithdrawVerifier())),
                commitmentVerifier: ICommitmentVerifier(address(new CommitmentVerifier()))
            })
        );
    }

    function _list(address token) internal {
        vm.prank(admin);
        assets.listAsset(token, 10 ether, 50 ether);
    }

    function test_rejectsFeeOnTransferTokens() public {
        FeeOnTransferToken token = new FeeOnTransferToken();
        _list(address(token));
        PrivacyPoolCore pool = _pool(address(token));
        token.approve(address(pool), type(uint256).max);
        vm.expectRevert(
            abi.encodeWithSelector(PrivacyPoolCore.TransferAmountMismatch.selector, 1 ether, 0.99 ether)
        );
        pool.deposit(1 ether, 1);
    }

    function test_blocksReentrantTokens() public {
        ReentrantToken token = new ReentrantToken();
        _list(address(token));
        PrivacyPoolCore pool = _pool(address(token));
        token.approve(address(pool), type(uint256).max);
        token.setPool(pool);
        vm.expectRevert(ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        pool.deposit(1 ether, 1);
    }

    function test_erc20PoolRejectsNativeValue() public {
        PlainToken token = new PlainToken();
        _list(address(token));
        PrivacyPoolCore pool = _pool(address(token));
        token.approve(address(pool), type(uint256).max);
        vm.deal(address(this), 1 ether);
        vm.expectRevert(PrivacyPoolCore.UnexpectedNativeValue.selector);
        pool.deposit{value: 1}(1 ether, 1);
        pool.deposit(1 ether, 1);
        assertEq(token.balanceOf(address(pool)), 1 ether);
        assertEq(pool.totalValue(), 1 ether);
    }

    function test_unsolicitedFundsDoNotInflateAccounting() public {
        vm.deal(address(this), 20 ether);
        nativePool.deposit{value: 1 ether}(1 ether, 1);
        // Force-send ETH without calling deposit.
        vm.deal(address(nativePool), address(nativePool).balance + 5 ether);
        assertEq(nativePool.totalValue(), 1 ether, "accounting ignores donations");
        // Caps use accounting, so donations cannot be used to grief deposits via the pool cap.
        nativePool.deposit{value: 10 ether}(10 ether, 2);
    }

    function testFuzz_depositAccountingAndLabels(uint96[8] memory amounts) public {
        vm.deal(address(this), 1000 ether);
        uint256 expected;
        uint256 leaves;
        for (uint256 i; i < amounts.length; ++i) {
            uint256 v = bound(amounts[i], 1, 10 ether);
            if (expected + v > 50 ether) break;
            (, uint256 label) = nativePool.deposit{value: v}(v, i + 1);
            assertEq(nativePool.depositorOf(label), address(this));
            expected += v;
            ++leaves;
        }
        assertEq(nativePool.totalValue(), expected);
        assertEq(address(nativePool).balance, expected);
        assertEq(nativePool.nextLeafIndex(), leaves);
        assertTrue(nativePool.isKnownRoot(nativePool.currentRoot()));
    }

    function test_constructorRejectsMissingDependencies() public {
        vm.expectRevert(PrivacyPoolCore.ZeroAddressDependency.selector);
        new PrivacyPoolCore(
            PrivacyPoolCore.Dependencies({
                asset: address(0),
                assets: AssetRegistry(address(0)),
                nullifiers: NullifierRegistry(address(0)),
                fees: FeeManager(address(0)),
                pause: EmergencyPauseManager(address(0)),
                compliance: CompliancePolicyManager(address(0)),
                withdrawVerifier: IWithdrawVerifier(address(0)),
                commitmentVerifier: ICommitmentVerifier(address(0))
            })
        );
    }
}
