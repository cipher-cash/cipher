// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {ACMClient} from "../access-control/ACMClient.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {IProtocolEvents} from "../interfaces/IProtocolEvents.sol";

/// @title VerifierRegistry
/// @notice Append-only map of (circuitId, version) => verifier contract. Entries can never be overwritten,
///         so a published verifier address is a permanent, auditable fact. Pools pin a verifier at deployment;
///         deprecation is informational (UI/SDK warn), it does not disable an existing pool.
contract VerifierRegistry is ACMClient, IProtocolEvents {
    struct Entry {
        address verifier;
        bool deprecated;
    }

    mapping(bytes32 circuitId => mapping(uint32 version => Entry)) private _entries;
    mapping(bytes32 circuitId => uint32) public latestVersion;

    error VersionNotRegistered(bytes32 circuitId, uint32 version);
    error VersionNotIncreasing(uint32 latest, uint32 provided);
    error NotAContract(address account);
    error InvalidCircuitId();

    constructor(IAccessControl accessControl) ACMClient(accessControl) {}

    /// @notice Versions must strictly increase per circuit, which also makes overwriting impossible.
    function registerVerifier(bytes32 circuitId, uint32 version, address verifier)
        external
        onlyRole(CipherRoles.VERIFIER_ADMIN_ROLE)
    {
        if (circuitId == bytes32(0)) revert InvalidCircuitId();
        if (verifier.code.length == 0) revert NotAContract(verifier);
        uint32 latest = latestVersion[circuitId];
        if (version <= latest) revert VersionNotIncreasing(latest, version);

        _entries[circuitId][version] = Entry({verifier: verifier, deprecated: false});
        latestVersion[circuitId] = version;
        emit VerifierRegistered(circuitId, version, verifier);
    }

    function deprecate(bytes32 circuitId, uint32 version) external onlyRole(CipherRoles.VERIFIER_ADMIN_ROLE) {
        Entry storage e = _entries[circuitId][version];
        if (e.verifier == address(0)) revert VersionNotRegistered(circuitId, version);
        e.deprecated = true;
        emit VerifierDeprecated(circuitId, version);
    }

    function getVerifier(bytes32 circuitId, uint32 version) external view returns (Entry memory e) {
        e = _entries[circuitId][version];
        if (e.verifier == address(0)) revert VersionNotRegistered(circuitId, version);
    }
}
