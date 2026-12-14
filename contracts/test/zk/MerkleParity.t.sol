// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {MerkleTreeManager} from "../../core/MerkleTreeManager.sol";

contract TreeHarness is MerkleTreeManager {
    function insert(uint256 leaf) external returns (uint256) {
        return _insert(leaf);
    }
}

/// @notice The on-chain tree must produce exactly the roots the client (packages/crypto) proves against.
contract MerkleParityTest is Test {
    uint256 internal constant FIELD =
        21_888_242_871_839_275_222_246_405_745_257_275_088_548_364_400_416_034_343_698_204_186_575_808_495_617;

    /// forge-config: zk.fuzz.runs = 16
    function testFuzz_rootMatchesTypescriptTree(uint256[6] memory raw, uint8 n) public {
        TreeHarness tree = new TreeHarness();
        uint256 count = bound(n, 1, 6);
        string[] memory leaves = new string[](count);
        for (uint256 i; i < count; ++i) {
            uint256 leaf = raw[i] % FIELD;
            tree.insert(leaf);
            leaves[i] = vm.toString(leaf);
        }
        string memory json = vm.serializeString("t", "labels", leaves);
        string[] memory cmd = new string[](4);
        cmd[0] = "node";
        cmd[1] = "circuits/scripts/prove.mjs";
        cmd[2] = "asp-root";
        cmd[3] = json;
        uint256 jsRoot = abi.decode(vm.ffi(cmd), (uint256));
        assertEq(tree.currentRoot(), jsRoot);
        assertTrue(tree.isKnownRoot(jsRoot));
    }

    function test_rejectsOutOfFieldLeaves() public {
        TreeHarness tree = new TreeHarness();
        vm.expectRevert(abi.encodeWithSelector(MerkleTreeManager.LeafOutOfField.selector, FIELD));
        tree.insert(FIELD);
    }

    function test_rootHistoryEvictsOldRoots() public {
        TreeHarness tree = new TreeHarness();
        tree.insert(1);
        uint256 early = tree.currentRoot();
        for (uint256 i; i < tree.ROOT_HISTORY_SIZE(); ++i) {
            tree.insert(i + 2);
        }
        assertFalse(tree.isKnownRoot(early));
        assertFalse(tree.isKnownRoot(0));
    }
}
