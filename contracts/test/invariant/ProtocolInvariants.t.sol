// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {AccessControlManager} from "../../access-control/AccessControlManager.sol";
import {CipherRoles} from "../../access-control/CipherRoles.sol";
import {EmergencyPauseManager} from "../../core/EmergencyPauseManager.sol";
import {FeeManager} from "../../core/FeeManager.sol";
import {NullifierRegistry} from "../../core/NullifierRegistry.sol";
import {VerifierRegistry} from "../../registry/VerifierRegistry.sol";
import {Dummy} from "../utils/Mocks.sol";

/// @dev Drives the bounded admin surfaces with random sequences and records ghost state.
contract Handler is Test {
    FeeManager public fees;
    EmergencyPauseManager public pause;
    NullifierRegistry public nullifiers;
    VerifierRegistry public verifiers;

    bytes32[] public spent;
    mapping(uint32 => address) public registered;
    uint32[] public versions;
    address internal immutable verifierCode;

    uint256 public lastPauseStart;
    uint64 public lastPauseUntil;

    constructor(FeeManager f, EmergencyPauseManager p, NullifierRegistry n, VerifierRegistry v) {
        fees = f;
        pause = p;
        nullifiers = n;
        verifiers = v;
        verifierCode = address(new Dummy());
    }

    function setFee(uint16 bps) external {
        try fees.setFeeBps(bps) {} catch {}
    }

    function spend(uint256 seed) external {
        bytes32 n = bytes32(bound(seed, 1, nullifiers.SNARK_SCALAR_FIELD() - 1));
        try nullifiers.spend(n) {
            spent.push(n);
        } catch {}
    }

    function pauseDeposits(uint64 duration) external {
        try pause.pauseDeposits(duration, bytes32(0)) {
            lastPauseStart = block.timestamp;
            lastPauseUntil = pause.pausedUntil();
        } catch {}
    }

    function unpause() external {
        try pause.unpauseDeposits() {} catch {}
    }

    function warp(uint32 seconds_) external {
        vm.warp(block.timestamp + bound(seconds_, 0, 5 days));
    }

    function registerVerifier(uint32 version) external {
        try verifiers.registerVerifier(keccak256("withdraw"), version, verifierCode) {
            registered[version] = verifierCode;
            versions.push(version);
        } catch {}
    }

    function spentCount() external view returns (uint256) {
        return spent.length;
    }

    function versionCount() external view returns (uint256) {
        return versions.length;
    }
}

contract ProtocolInvariantsTest is Test {
    Handler internal handler;
    FeeManager internal fees;
    EmergencyPauseManager internal pause;
    NullifierRegistry internal nullifiers;
    VerifierRegistry internal verifiers;

    function setUp() public {
        address admin = makeAddr("admin");
        AccessControlManager acm = new AccessControlManager(1 days, admin);
        IAccessControl ac = IAccessControl(address(acm));
        fees = new FeeManager(ac, 0, admin);
        pause = new EmergencyPauseManager(ac);
        nullifiers = new NullifierRegistry(ac);
        verifiers = new VerifierRegistry(ac);
        handler = new Handler(fees, pause, nullifiers, verifiers);

        vm.startPrank(admin);
        acm.grantRole(CipherRoles.FEE_MANAGER_ROLE, address(handler));
        acm.grantRole(CipherRoles.GUARDIAN_ROLE, address(handler));
        acm.grantRole(CipherRoles.POOL_ROLE, address(handler));
        acm.grantRole(CipherRoles.VERIFIER_ADMIN_ROLE, address(handler));
        vm.stopPrank();

        vm.warp(1_700_000_000);
        targetContract(address(handler));
    }

    function invariant_feeNeverExceedsHardCap() public view {
        assertLe(fees.feeBps(), fees.MAX_FEE_BPS());
    }

    function invariant_spentNullifiersStaySpent() public view {
        uint256 n = handler.spentCount();
        for (uint256 i; i < n; ++i) {
            assertTrue(nullifiers.isSpent(handler.spent(i)));
        }
    }

    function invariant_pauseNeverExceedsMaxDuration() public view {
        if (handler.lastPauseUntil() != 0) {
            assertLe(uint256(handler.lastPauseUntil()) - handler.lastPauseStart(), pause.MAX_PAUSE_DURATION());
        }
        assertLe(pause.pausedUntil(), block.timestamp + pause.MAX_PAUSE_DURATION());
    }

    function invariant_verifierEntriesImmutable() public view {
        uint256 n = handler.versionCount();
        for (uint256 i; i < n; ++i) {
            uint32 v = handler.versions(i);
            assertEq(verifiers.getVerifier(keccak256("withdraw"), v).verifier, handler.registered(v));
        }
    }
}
