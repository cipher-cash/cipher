// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";

/// @title ACMClient
/// @notice Base for modules that delegate role checks to the deployment's AccessControlManager.
abstract contract ACMClient {
    IAccessControl public immutable ACCESS_CONTROL;

    error Unauthorized(bytes32 role, address account);
    error ZeroAddress();

    constructor(IAccessControl accessControl) {
        if (address(accessControl) == address(0)) revert ZeroAddress();
        ACCESS_CONTROL = accessControl;
    }

    modifier onlyRole(bytes32 role) {
        _checkRole(role, msg.sender);
        _;
    }

    function _checkRole(bytes32 role, address account) internal view {
        if (!ACCESS_CONTROL.hasRole(role, account)) revert Unauthorized(role, account);
    }
}
