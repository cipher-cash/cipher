// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice Phase 1 toolchain check: proves forge, solc 0.8.28, forge-std and OpenZeppelin resolve
///         through the configured remappings. Replaced by real module tests from Phase 2 onward.
contract ToolchainTest is Test {
    function test_dependenciesResolve() public pure {
        // Referencing the libraries forces them to compile.
        assertEq(type(ReentrancyGuard).name, "ReentrancyGuard");
        assertEq(type(SafeERC20).name, "SafeERC20");
    }

    function test_bn254PairingPrecompileAvailableLocally() public view {
        // Empty input => empty product of pairings == 1 (EIP-197). Sanity check for the local EVM.
        (bool ok, bytes memory out) = address(0x08).staticcall("");
        assertTrue(ok);
        assertEq(abi.decode(out, (uint256)), 1);
    }
}
