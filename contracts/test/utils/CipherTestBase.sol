// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {AccessControlManager} from "../../access-control/AccessControlManager.sol";
import {ACMClient} from "../../access-control/ACMClient.sol";

abstract contract CipherTestBase is Test {
    address internal admin = makeAddr("timelock-admin");
    address internal operator = makeAddr("operator");
    address internal stranger = makeAddr("stranger");

    AccessControlManager internal acm;

    function setUp() public virtual {
        acm = new AccessControlManager(2 days, admin);
    }

    function _grant(bytes32 role, address account) internal {
        vm.prank(admin);
        acm.grantRole(role, account);
    }

    function _expectUnauthorized(bytes32 role, address account) internal {
        vm.expectRevert(abi.encodeWithSelector(ACMClient.Unauthorized.selector, role, account));
    }

    function _acm() internal view returns (IAccessControl) {
        return IAccessControl(address(acm));
    }
}
