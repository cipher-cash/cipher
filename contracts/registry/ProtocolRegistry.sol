// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {ACMClient} from "../access-control/ACMClient.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {IProtocolEvents} from "../interfaces/IProtocolEvents.sol";

/// @title ProtocolRegistry
/// @notice Directory of the module contracts that make up this chain's deployment.
/// @dev Pools pin their dependencies at construction; this registry is for discovery (SDK, indexer,
///      frontend), so changing an entry never alters the behaviour of an existing pool.
contract ProtocolRegistry is ACMClient, IProtocolEvents {
    mapping(bytes32 moduleId => address module) private _modules;

    error ModuleNotSet(bytes32 moduleId);
    error NotAContract(address account);
    error InvalidModuleId();

    constructor(IAccessControl accessControl) ACMClient(accessControl) {}

    /// @notice Set or replace a module. `module` must be a deployed contract.
    function setModule(bytes32 moduleId, address module) external onlyRole(CipherRoles.REGISTRY_ADMIN_ROLE) {
        if (moduleId == bytes32(0)) revert InvalidModuleId();
        if (module.code.length == 0) revert NotAContract(module);
        address previous = _modules[moduleId];
        _modules[moduleId] = module;
        emit ModuleUpdated(moduleId, previous, module);
    }

    function getModule(bytes32 moduleId) external view returns (address module) {
        module = _modules[moduleId];
        if (module == address(0)) revert ModuleNotSet(moduleId);
    }

    function tryGetModule(bytes32 moduleId) external view returns (address) {
        return _modules[moduleId];
    }
}
