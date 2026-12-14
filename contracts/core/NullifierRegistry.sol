// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {ACMClient} from "../access-control/ACMClient.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {IProtocolEvents} from "../interfaces/IProtocolEvents.sol";

/// @title NullifierRegistry
/// @notice Set of spent nullifier hashes. A nullifier can be spent exactly once and never un-spent.
/// @dev Nullifier hashes are BN254 field elements; values >= SNARK_SCALAR_FIELD are rejected so the same
///      nullifier cannot be represented twice (input malleability, THREAT_MODEL T5).
contract NullifierRegistry is ACMClient, IProtocolEvents {
    uint256 public constant SNARK_SCALAR_FIELD =
        21_888_242_871_839_275_222_246_405_745_257_275_088_548_364_400_416_034_343_698_204_186_575_808_495_617;

    mapping(bytes32 nullifierHash => bool) public isSpent;

    error NullifierAlreadySpent(bytes32 nullifierHash);
    error NullifierOutOfField(bytes32 nullifierHash);

    constructor(IAccessControl accessControl) ACMClient(accessControl) {}

    function spend(bytes32 nullifierHash) external onlyRole(CipherRoles.POOL_ROLE) {
        if (uint256(nullifierHash) >= SNARK_SCALAR_FIELD) revert NullifierOutOfField(nullifierHash);
        if (isSpent[nullifierHash]) revert NullifierAlreadySpent(nullifierHash);
        isSpent[nullifierHash] = true;
        emit NullifierSpent(nullifierHash, msg.sender);
    }
}
