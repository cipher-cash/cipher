// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {
    AccessControlDefaultAdminRules
} from "@openzeppelin/contracts/access/extensions/AccessControlDefaultAdminRules.sol";

/// @title AccessControlManager
/// @notice Single source of truth for role membership across a CIPHER deployment on one chain.
/// @dev The default admin (expected: a TimelockController controlled by a multisig) can grant and revoke
///      roles. Transferring the default admin itself is two-step and delayed (OpenZeppelin
///      AccessControlDefaultAdminRules). Every grant/revoke emits OpenZeppelin's RoleGranted/RoleRevoked.
contract AccessControlManager is AccessControlDefaultAdminRules {
    /// @notice Lower bound on the admin-transfer delay so a compromised admin cannot hand over instantly.
    uint48 public constant MIN_ADMIN_DELAY = 1 days;

    error AdminDelayTooShort(uint48 provided, uint48 minimum);

    constructor(uint48 adminDelay, address initialAdmin)
        AccessControlDefaultAdminRules(adminDelay, initialAdmin)
    {
        if (adminDelay < MIN_ADMIN_DELAY) revert AdminDelayTooShort(adminDelay, MIN_ADMIN_DELAY);
    }

    /// @dev Keep the delay floor when the admin later changes it.
    function changeDefaultAdminDelay(uint48 newDelay) public override {
        if (newDelay < MIN_ADMIN_DELAY) revert AdminDelayTooShort(newDelay, MIN_ADMIN_DELAY);
        super.changeDefaultAdminDelay(newDelay);
    }
}
