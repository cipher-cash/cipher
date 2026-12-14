// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IProtocolEvents} from "../interfaces/IProtocolEvents.sol";

/// @title NetworkRegistry
/// @notice Immutable on-chain record of which network and source revision this deployment belongs to.
///         Off-chain tooling compares it against packages/chain-config to detect mis-configured RPCs or
///         manifests pointing at the wrong chain.
contract NetworkRegistry is IProtocolEvents {
    uint256 public immutable DEPLOYED_CHAIN_ID;
    bytes32 public immutable PROTOCOL_VERSION;
    bytes20 public immutable SOURCE_COMMIT;
    uint256 public immutable DEPLOYED_AT_BLOCK;

    error WrongChain(uint256 expected, uint256 actual);
    error InvalidVersion();

    constructor(bytes32 protocolVersion, bytes20 sourceCommit) {
        if (protocolVersion == bytes32(0)) revert InvalidVersion();
        DEPLOYED_CHAIN_ID = block.chainid;
        PROTOCOL_VERSION = protocolVersion;
        SOURCE_COMMIT = sourceCommit;
        DEPLOYED_AT_BLOCK = block.number;
        emit NetworkRecorded(block.chainid, protocolVersion, sourceCommit);
    }

    /// @notice True unless the chain has forked to a new chain id since deployment.
    function isCanonicalChain() public view returns (bool) {
        return block.chainid == DEPLOYED_CHAIN_ID;
    }

    function assertCanonicalChain() external view {
        if (!isCanonicalChain()) revert WrongChain(DEPLOYED_CHAIN_ID, block.chainid);
    }
}
