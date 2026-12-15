// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {AccessControlManager} from "../../contracts/access-control/AccessControlManager.sol";
import {CipherRoles} from "../../contracts/access-control/CipherRoles.sol";
import {CompliancePolicyManager, ISanctionsOracle} from "../../contracts/core/CompliancePolicyManager.sol";
import {EmergencyPauseManager} from "../../contracts/core/EmergencyPauseManager.sol";
import {FeeManager} from "../../contracts/core/FeeManager.sol";
import {NullifierRegistry} from "../../contracts/core/NullifierRegistry.sol";
import {PrivacyPoolCore} from "../../contracts/core/PrivacyPoolCore.sol";
import {AssetRegistry} from "../../contracts/registry/AssetRegistry.sol";
import {NetworkRegistry} from "../../contracts/registry/NetworkRegistry.sol";
import {ProtocolRegistry} from "../../contracts/registry/ProtocolRegistry.sol";
import {VerifierRegistry} from "../../contracts/registry/VerifierRegistry.sol";
import {CommitmentVerifier} from "../../contracts/verifier/CommitmentVerifier.sol";
import {ICommitmentVerifier, IWithdrawVerifier} from "../../contracts/verifier/IVerifiers.sol";
import {WithdrawVerifier} from "../../contracts/verifier/WithdrawVerifier.sol";

/// @title Deploy
/// @notice Deploys one CIPHER stack (one native-asset pool) on the current chain.
/// @dev Role bootstrap: the deployer is the temporary default admin, wires the system, renounces every
///      operational role it granted itself, and starts a delayed admin transfer to FINAL_ADMIN (a
///      TimelockController in production), which must call acceptDefaultAdminTransfer() after the delay.
///      Keys: use `--account <keystore>` or `--ledger`. Never pass private keys through env files.
///      Refuses to run on a chain id listed in MAINNET_CHAIN_IDS unless ALLOW_MAINNET=true.
contract Deploy is Script {
    struct Config {
        address finalAdmin;
        uint48 adminDelay;
        uint16 feeBps;
        address feeRecipient;
        address sanctionsOracle;
        address guardian;
        address asp;
        uint128 nativeMaxDeposit;
        uint128 nativePoolCap;
        bytes32 protocolVersion;
        bytes20 sourceCommit;
    }

    struct Deployment {
        AccessControlManager acm;
        ProtocolRegistry protocolRegistry;
        NetworkRegistry networkRegistry;
        AssetRegistry assetRegistry;
        VerifierRegistry verifierRegistry;
        NullifierRegistry nullifierRegistry;
        FeeManager feeManager;
        EmergencyPauseManager pauseManager;
        CompliancePolicyManager compliance;
        WithdrawVerifier withdrawVerifier;
        CommitmentVerifier commitmentVerifier;
        PrivacyPoolCore nativePool;
    }

    bytes32 public constant WITHDRAW_CIRCUIT = keccak256("cipher.circuit.withdraw");
    bytes32 public constant COMMITMENT_CIRCUIT = keccak256("cipher.circuit.commitment");

    error MainnetDeploymentBlocked(uint256 chainId);

    function run() external returns (Deployment memory d) {
        _guardMainnet();
        Config memory c = Config({
            finalAdmin: vm.envAddress("FINAL_ADMIN"),
            adminDelay: uint48(vm.envOr("ADMIN_DELAY", uint256(2 days))),
            feeBps: uint16(vm.envOr("FEE_BPS", uint256(0))),
            feeRecipient: vm.envAddress("FEE_RECIPIENT"),
            sanctionsOracle: vm.envOr("SANCTIONS_ORACLE", address(0)),
            guardian: vm.envAddress("GUARDIAN"),
            asp: vm.envAddress("ASP"),
            nativeMaxDeposit: uint128(vm.envOr("NATIVE_MAX_DEPOSIT", uint256(1 ether))),
            nativePoolCap: uint128(vm.envOr("NATIVE_POOL_CAP", uint256(10 ether))),
            protocolVersion: bytes32(bytes(vm.envOr("PROTOCOL_VERSION", string("cipher-v0.1.0-dev")))),
            sourceCommit: _commit(vm.envOr("SOURCE_COMMIT", string("")))
        });

        vm.startBroadcast();
        d = deploy(c, msg.sender);
        vm.stopBroadcast();

        _writeOutput(d);
    }

    /// @param deployer Account executing the calls (temporary admin). Must equal msg.sender of the calls.
    function deploy(Config memory c, address deployer) public returns (Deployment memory d) {
        d.acm = new AccessControlManager(c.adminDelay, deployer);
        IAccessControl ac = IAccessControl(address(d.acm));

        d.protocolRegistry = new ProtocolRegistry(ac);
        d.networkRegistry = new NetworkRegistry(c.protocolVersion, c.sourceCommit);
        d.assetRegistry = new AssetRegistry(ac);
        d.verifierRegistry = new VerifierRegistry(ac);
        d.nullifierRegistry = new NullifierRegistry(ac);
        d.feeManager = new FeeManager(ac, c.feeBps, c.feeRecipient);
        d.pauseManager = new EmergencyPauseManager(ac);
        d.compliance = new CompliancePolicyManager(ac, ISanctionsOracle(c.sanctionsOracle));
        d.withdrawVerifier = new WithdrawVerifier();
        d.commitmentVerifier = new CommitmentVerifier();
        d.nativePool = new PrivacyPoolCore(
            PrivacyPoolCore.Dependencies({
                asset: d.assetRegistry.NATIVE_ASSET(),
                assets: d.assetRegistry,
                nullifiers: d.nullifierRegistry,
                fees: d.feeManager,
                pause: d.pauseManager,
                compliance: d.compliance,
                withdrawVerifier: IWithdrawVerifier(address(d.withdrawVerifier)),
                commitmentVerifier: ICommitmentVerifier(address(d.commitmentVerifier))
            })
        );

        // Temporary operational roles for wiring, renounced below.
        d.acm.grantRole(CipherRoles.REGISTRY_ADMIN_ROLE, deployer);
        d.acm.grantRole(CipherRoles.ASSET_MANAGER_ROLE, deployer);
        d.acm.grantRole(CipherRoles.VERIFIER_ADMIN_ROLE, deployer);

        d.assetRegistry.listAsset(d.assetRegistry.NATIVE_ASSET(), c.nativeMaxDeposit, c.nativePoolCap);
        d.verifierRegistry.registerVerifier(WITHDRAW_CIRCUIT, 1, address(d.withdrawVerifier));
        d.verifierRegistry.registerVerifier(COMMITMENT_CIRCUIT, 1, address(d.commitmentVerifier));

        d.protocolRegistry.setModule(keccak256("NetworkRegistry"), address(d.networkRegistry));
        d.protocolRegistry.setModule(keccak256("AssetRegistry"), address(d.assetRegistry));
        d.protocolRegistry.setModule(keccak256("VerifierRegistry"), address(d.verifierRegistry));
        d.protocolRegistry.setModule(keccak256("NullifierRegistry"), address(d.nullifierRegistry));
        d.protocolRegistry.setModule(keccak256("FeeManager"), address(d.feeManager));
        d.protocolRegistry.setModule(keccak256("EmergencyPauseManager"), address(d.pauseManager));
        d.protocolRegistry.setModule(keccak256("CompliancePolicyManager"), address(d.compliance));
        d.protocolRegistry.setModule(keccak256("PrivacyPool.NATIVE"), address(d.nativePool));

        d.acm.grantRole(CipherRoles.POOL_ROLE, address(d.nativePool));
        d.acm.grantRole(CipherRoles.GUARDIAN_ROLE, c.guardian);
        d.acm.grantRole(CipherRoles.ASP_ROLE, c.asp);
        // Configuration roles go to the final admin (the timelock in production).
        d.acm.grantRole(CipherRoles.REGISTRY_ADMIN_ROLE, c.finalAdmin);
        d.acm.grantRole(CipherRoles.ASSET_MANAGER_ROLE, c.finalAdmin);
        d.acm.grantRole(CipherRoles.VERIFIER_ADMIN_ROLE, c.finalAdmin);
        d.acm.grantRole(CipherRoles.FEE_MANAGER_ROLE, c.finalAdmin);
        d.acm.grantRole(CipherRoles.COMPLIANCE_ADMIN_ROLE, c.finalAdmin);

        d.acm.renounceRole(CipherRoles.REGISTRY_ADMIN_ROLE, deployer);
        d.acm.renounceRole(CipherRoles.ASSET_MANAGER_ROLE, deployer);
        d.acm.renounceRole(CipherRoles.VERIFIER_ADMIN_ROLE, deployer);

        if (c.finalAdmin != deployer) d.acm.beginDefaultAdminTransfer(c.finalAdmin);
    }

    /// @dev SOURCE_COMMIT is the 20-byte git commit hash, e.g. 0x$(git rev-parse HEAD).
    function _commit(string memory hexCommit) internal pure returns (bytes20) {
        if (bytes(hexCommit).length == 0) return bytes20(0);
        bytes memory b = vm.parseBytes(hexCommit);
        require(b.length == 20, "SOURCE_COMMIT must be a 20-byte git commit hash");
        return bytes20(b);
    }

    function _guardMainnet() internal view {
        // Every mainnet in packages/chain-config (26). Keep in sync when a network is added.
        uint256[26] memory mainnets = [
            uint256(1), 8453, 42_161, 10, 137, 56, 43_114, 59_144, 534_352, 5000, 4663, 324, 130,
            57_073, 7_777_777, 81_457, 42_220, 169, 33_139, 100, 80_094, 143, 999, 8217, 2020, 25
        ];
        for (uint256 i; i < mainnets.length; ++i) {
            if (block.chainid == mainnets[i] && !vm.envOr("ALLOW_MAINNET", false)) {
                revert MainnetDeploymentBlocked(block.chainid);
            }
        }
    }

    function _writeOutput(Deployment memory d) internal {
        string memory k = "deployment";
        vm.serializeUint(k, "chainId", block.chainid);
        vm.serializeUint(k, "deployedAtBlock", block.number);
        vm.serializeAddress(k, "AccessControlManager", address(d.acm));
        vm.serializeAddress(k, "ProtocolRegistry", address(d.protocolRegistry));
        vm.serializeAddress(k, "NetworkRegistry", address(d.networkRegistry));
        vm.serializeAddress(k, "AssetRegistry", address(d.assetRegistry));
        vm.serializeAddress(k, "VerifierRegistry", address(d.verifierRegistry));
        vm.serializeAddress(k, "NullifierRegistry", address(d.nullifierRegistry));
        vm.serializeAddress(k, "FeeManager", address(d.feeManager));
        vm.serializeAddress(k, "EmergencyPauseManager", address(d.pauseManager));
        vm.serializeAddress(k, "CompliancePolicyManager", address(d.compliance));
        vm.serializeAddress(k, "WithdrawVerifier", address(d.withdrawVerifier));
        vm.serializeAddress(k, "CommitmentVerifier", address(d.commitmentVerifier));
        string memory json = vm.serializeAddress(k, "PrivacyPool.NATIVE", address(d.nativePool));
        string memory path = string.concat("deployments/output/", vm.toString(block.chainid), ".json");
        vm.writeJson(json, path);
        console2.log("deployment written to", path);
    }
}
