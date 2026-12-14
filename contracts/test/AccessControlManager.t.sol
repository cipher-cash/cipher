// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {AccessControlManager} from "../access-control/AccessControlManager.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {CipherTestBase} from "./utils/CipherTestBase.sol";

contract AccessControlManagerTest is CipherTestBase {
    function test_constructor_rejectsShortDelay() public {
        vm.expectRevert(
            abi.encodeWithSelector(AccessControlManager.AdminDelayTooShort.selector, 1 hours, 1 days)
        );
        new AccessControlManager(1 hours, admin);
    }

    function test_adminCanGrantAndRevoke() public {
        _grant(CipherRoles.GUARDIAN_ROLE, operator);
        assertTrue(acm.hasRole(CipherRoles.GUARDIAN_ROLE, operator));
        vm.prank(admin);
        acm.revokeRole(CipherRoles.GUARDIAN_ROLE, operator);
        assertFalse(acm.hasRole(CipherRoles.GUARDIAN_ROLE, operator));
    }

    function testFuzz_nonAdminCannotGrant(address caller) public {
        vm.assume(caller != admin);
        vm.expectRevert(
            abi.encodeWithSelector(
                IAccessControl.AccessControlUnauthorizedAccount.selector, caller, acm.DEFAULT_ADMIN_ROLE()
            )
        );
        vm.prank(caller);
        acm.grantRole(CipherRoles.GUARDIAN_ROLE, caller);
    }

    function test_adminTransferIsDelayed() public {
        vm.prank(admin);
        acm.beginDefaultAdminTransfer(operator);

        vm.prank(operator);
        vm.expectRevert();
        acm.acceptDefaultAdminTransfer();

        vm.warp(vm.getBlockTimestamp() + 2 days + 1);
        vm.prank(operator);
        acm.acceptDefaultAdminTransfer();
        assertEq(acm.defaultAdmin(), operator);
    }

    function test_changeDelay_keepsFloor() public {
        vm.prank(admin);
        vm.expectRevert(abi.encodeWithSelector(AccessControlManager.AdminDelayTooShort.selector, 60, 1 days));
        acm.changeDefaultAdminDelay(60);
    }

    function test_roleIdsAreDistinct() public pure {
        bytes32[8] memory roles = [
            CipherRoles.REGISTRY_ADMIN_ROLE,
            CipherRoles.ASSET_MANAGER_ROLE,
            CipherRoles.VERIFIER_ADMIN_ROLE,
            CipherRoles.FEE_MANAGER_ROLE,
            CipherRoles.COMPLIANCE_ADMIN_ROLE,
            CipherRoles.ASP_ROLE,
            CipherRoles.GUARDIAN_ROLE,
            CipherRoles.POOL_ROLE
        ];
        for (uint256 i; i < roles.length; ++i) {
            assertTrue(roles[i] != bytes32(0));
            for (uint256 j = i + 1; j < roles.length; ++j) {
                assertTrue(roles[i] != roles[j]);
            }
        }
    }
}
