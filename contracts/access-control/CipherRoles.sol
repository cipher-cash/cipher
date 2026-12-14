// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

/// @title CipherRoles
/// @notice Every privileged role in CIPHER Protocol. Holders and powers are documented in docs/ROLES.md.
/// @dev No role grants the ability to move, freeze or redirect user deposits.
library CipherRoles {
    /// @notice Updates module addresses in ProtocolRegistry. Expected holder: TimelockController.
    bytes32 internal constant REGISTRY_ADMIN_ROLE = keccak256("cipher.role.REGISTRY_ADMIN");
    /// @notice Lists assets and sets caps within hard limits. Expected holder: TimelockController.
    bytes32 internal constant ASSET_MANAGER_ROLE = keccak256("cipher.role.ASSET_MANAGER");
    /// @notice Registers new verifier versions (append-only). Expected holder: TimelockController.
    bytes32 internal constant VERIFIER_ADMIN_ROLE = keccak256("cipher.role.VERIFIER_ADMIN");
    /// @notice Sets the fee (bounded by MAX_FEE_BPS) and fee recipient. Expected holder: TimelockController.
    bytes32 internal constant FEE_MANAGER_ROLE = keccak256("cipher.role.FEE_MANAGER");
    /// @notice Sets the sanctions screening oracle. Expected holder: TimelockController.
    bytes32 internal constant COMPLIANCE_ADMIN_ROLE = keccak256("cipher.role.COMPLIANCE_ADMIN");
    /// @notice Publishes association-set roots. Expected holder: the Association Set Provider's multisig.
    bytes32 internal constant ASP_ROLE = keccak256("cipher.role.ASP");
    /// @notice Time-boxed pause of new deposits. Expected holder: security multisig (fast response).
    bytes32 internal constant GUARDIAN_ROLE = keccak256("cipher.role.GUARDIAN");
    /// @notice Pool contracts allowed to spend nullifiers. Granted to pool contracts only.
    bytes32 internal constant POOL_ROLE = keccak256("cipher.role.POOL");
}
