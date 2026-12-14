// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {PoseidonT3} from "poseidon-solidity/PoseidonT3.sol";

/// @title MerkleTreeManager
/// @notice Fixed-depth incremental Poseidon Merkle tree with a ring buffer of recent roots.
///         Must stay byte-for-byte compatible with packages/crypto MerkleTree and circuits/src/merkle.circom:
///         empty leaf 0, node = Poseidon(left, right), zero[i+1] = Poseidon(zero[i], zero[i]).
abstract contract MerkleTreeManager {
    uint256 public constant TREE_DEPTH = 20;
    uint256 public constant ROOT_HISTORY_SIZE = 64;
    uint256 internal constant FIELD_SIZE =
        21_888_242_871_839_275_222_246_405_745_257_275_088_548_364_400_416_034_343_698_204_186_575_808_495_617;

    uint256[TREE_DEPTH + 1] private _zeros;
    uint256[TREE_DEPTH] private _filledSubtrees;
    uint256[ROOT_HISTORY_SIZE] private _roots;
    uint256 private _currentRootIndex;
    uint256 public nextLeafIndex;

    error TreeFull();
    error LeafOutOfField(uint256 leaf);

    constructor() {
        uint256 z = 0;

        for (uint256 i; i < TREE_DEPTH; ++i) {
            _filledSubtrees[i] = z;
            // forge-lint: disable-next-line(calls-loop)
            z = PoseidonT3.hash([z, z]);
            _zeros[i + 1] = z;
        }
        _roots[0] = z;
    }

    function currentRoot() public view returns (uint256) {
        return _roots[_currentRootIndex];
    }

    function zeros(uint256 level) external view returns (uint256) {
        return _zeros[level];
    }

    /// @notice True if `root` is one of the last ROOT_HISTORY_SIZE roots. Zero is never a valid root.
    function isKnownRoot(uint256 root) public view returns (bool) {
        if (root == 0) return false;
        for (uint256 i; i < ROOT_HISTORY_SIZE; ++i) {
            if (_roots[i] == root) return true;
        }
        return false;
    }

    function _insert(uint256 leaf) internal returns (uint256 index) {
        if (leaf >= FIELD_SIZE) revert LeafOutOfField(leaf);
        index = nextLeafIndex;
        if (index >= 1 << TREE_DEPTH) revert TreeFull();

        uint256 node = leaf;
        uint256 i = index;
        for (uint256 level; level < TREE_DEPTH; ++level) {
            if (i & 1 == 0) {
                _filledSubtrees[level] = node;
                // forge-lint: disable-next-line(calls-loop)
                node = PoseidonT3.hash([node, _zeros[level]]);
            } else {
                // forge-lint: disable-next-line(calls-loop)
                node = PoseidonT3.hash([_filledSubtrees[level], node]);
            }
            i >>= 1;
        }

        uint256 next = (_currentRootIndex + 1) % ROOT_HISTORY_SIZE;
        _currentRootIndex = next;
        _roots[next] = node;
        nextLeafIndex = index + 1;
    }
}
