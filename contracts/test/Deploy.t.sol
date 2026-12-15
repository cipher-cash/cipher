// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {Deploy} from "../../scripts/foundry/Deploy.s.sol";

contract DeployTest is Test {
    Deploy internal script;
    address internal timelock = makeAddr("timelock");
    address internal guardian = makeAddr("guardian");
    address internal asp = makeAddr("asp");

    function setUp() public {
        script = new Deploy();
    }

    function _config() internal view returns (Deploy.Config memory) {
        return Deploy.Config({
            finalAdmin: timelock,
            adminDelay: 2 days,
            feeBps: 10,
            feeRecipient: timelock,
            sanctionsOracle: address(0),
            guardian: guardian,
            asp: asp,
            nativeMaxDeposit: 1 ether,
            nativePoolCap: 10 ether,
            protocolVersion: "cipher-v0.1.0-dev",
            sourceCommit: bytes20(0)
        });
    }

    function test_deployWiresRolesAndLeavesDeployerWithNothingOperational() public {
        Deploy.Deployment memory d = script.deploy(_config(), address(script));
        address deployer = address(script);

        assertTrue(d.acm.hasRole(CipherRoles.POOL_ROLE, address(d.nativePool)));
        assertTrue(d.acm.hasRole(CipherRoles.GUARDIAN_ROLE, guardian));
        assertTrue(d.acm.hasRole(CipherRoles.ASP_ROLE, asp));
        bytes32[5] memory configRoles = [
            CipherRoles.REGISTRY_ADMIN_ROLE,
            CipherRoles.ASSET_MANAGER_ROLE,
            CipherRoles.VERIFIER_ADMIN_ROLE,
            CipherRoles.FEE_MANAGER_ROLE,
            CipherRoles.COMPLIANCE_ADMIN_ROLE
        ];
        for (uint256 i; i < configRoles.length; ++i) {
            assertTrue(d.acm.hasRole(configRoles[i], timelock));
            assertFalse(d.acm.hasRole(configRoles[i], deployer));
        }

        // Admin transfer to the timelock is pending and delayed.
        (address pending, uint48 schedule) = d.acm.pendingDefaultAdmin();
        assertEq(pending, timelock);
        assertGt(schedule, block.timestamp);
        vm.warp(schedule + 1);
        vm.prank(timelock);
        d.acm.acceptDefaultAdminTransfer();
        assertEq(d.acm.defaultAdmin(), timelock);
        assertFalse(d.acm.hasRole(d.acm.DEFAULT_ADMIN_ROLE(), deployer));

        // Registry wiring.
        assertEq(d.protocolRegistry.getModule(keccak256("PrivacyPool.NATIVE")), address(d.nativePool));
        assertEq(
            d.verifierRegistry.getVerifier(script.WITHDRAW_CIRCUIT(), 1).verifier, address(d.withdrawVerifier)
        );
        assertTrue(d.assetRegistry.getAsset(d.assetRegistry.NATIVE_ASSET()).listed);
        assertEq(d.networkRegistry.DEPLOYED_CHAIN_ID(), block.chainid);
    }

    function test_runRefusesMainnetWithoutOptIn() public {
        vm.chainId(1);
        vm.setEnv("FINAL_ADMIN", vm.toString(timelock));
        vm.expectRevert(abi.encodeWithSelector(Deploy.MainnetDeploymentBlocked.selector, 1));
        script.run();
    }

    /// Networks added after the first twelve (Monad, HyperEVM, Cronos, ...) are blocked too.
    function test_runRefusesNewerMainnets() public {
        uint256[3] memory ids = [uint256(143), 999, 25];
        vm.setEnv("FINAL_ADMIN", vm.toString(timelock));
        for (uint256 i; i < ids.length; ++i) {
            vm.chainId(ids[i]);
            vm.expectRevert(abi.encodeWithSelector(Deploy.MainnetDeploymentBlocked.selector, ids[i]));
            script.run();
        }
    }
}
