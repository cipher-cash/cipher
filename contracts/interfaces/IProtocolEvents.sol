// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

/// @title IProtocolEvents
/// @notice Canonical events for indexers and monitoring. Every privileged state change emits one of these
///         (role changes use OpenZeppelin's RoleGranted / RoleRevoked / DefaultAdmin* events).
interface IProtocolEvents {
    // ProtocolRegistry
    event ModuleUpdated(bytes32 indexed moduleId, address indexed previous, address indexed current);

    // NetworkRegistry
    event NetworkRecorded(uint256 indexed chainId, bytes32 protocolVersion, bytes20 sourceCommit);

    // AssetRegistry
    event AssetListed(address indexed asset, uint8 decimals, uint128 maxDeposit, uint128 poolCap);
    event AssetCapsUpdated(address indexed asset, uint128 maxDeposit, uint128 poolCap);
    event AssetDepositsEnabled(address indexed asset, bool enabled);

    // VerifierRegistry
    event VerifierRegistered(bytes32 indexed circuitId, uint32 indexed version, address verifier);
    event VerifierDeprecated(bytes32 indexed circuitId, uint32 indexed version);

    // NullifierRegistry
    event NullifierSpent(bytes32 indexed nullifierHash, address indexed pool);

    // FeeManager
    event FeeUpdated(uint16 previousBps, uint16 newBps);
    event FeeRecipientUpdated(address indexed previous, address indexed current);

    // EmergencyPauseManager
    event DepositsPaused(address indexed guardian, uint64 until, bytes32 reasonHash);
    event DepositsUnpaused(address indexed account);

    // CompliancePolicyManager
    event ScreeningOracleUpdated(address indexed previous, address indexed current);
    event AssociationRootPublished(uint256 indexed root, bytes32 indexed metadataHash, uint256 index);

    // PrivacyPoolCore
    event Deposited(
        address indexed depositor,
        uint256 indexed commitment,
        uint256 indexed label,
        uint256 value,
        uint256 leafIndex,
        uint256 precommitment
    );
    event Withdrawn(
        address indexed recipient,
        uint256 indexed nullifierHash,
        uint256 indexed newCommitment,
        uint256 withdrawnValue,
        uint256 fee,
        uint256 leafIndex
    );
    event Ragequit(
        address indexed depositor, uint256 indexed nullifierHash, uint256 indexed label, uint256 value
    );
}
