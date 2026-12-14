// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {ACMClient} from "../access-control/ACMClient.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {IProtocolEvents} from "../interfaces/IProtocolEvents.sol";
import {BoundedCall} from "./BoundedCall.sol";

/// @notice Minimal sanctions-screening oracle interface (e.g. the Chainalysis on-chain oracle exposes
///         `isSanctioned(address)`). The oracle address is configured per chain; none is hard-coded.
interface ISanctionsOracle {
    function isSanctioned(address account) external view returns (bool);
}

/// @title CompliancePolicyManager
/// @notice Deposit screening and the registry of association-set roots published by the Association Set
///         Provider (ASP). Withdrawals prove membership in one of the recent roots (Phase 3 circuit).
/// @dev Privacy implications (docs/TECHNICAL_DESIGN.md section 5): screening uses only the depositor address,
///      which is already public. ASP roots shrink the anonymity set to approved deposits by design.
///      Screening is FAIL-CLOSED: if an oracle is configured and the call fails, deposits revert.
contract CompliancePolicyManager is ACMClient, IProtocolEvents {
    uint256 public constant SNARK_SCALAR_FIELD =
        21_888_242_871_839_275_222_246_405_745_257_275_088_548_364_400_416_034_343_698_204_186_575_808_495_617;
    /// @notice Number of recent association roots accepted, so in-flight proofs survive a new publication.
    uint256 public constant ROOT_HISTORY_SIZE = 32;
    uint256 private constant SCREENING_CALL_GAS = 100_000;

    ISanctionsOracle public screeningOracle;

    uint256[ROOT_HISTORY_SIZE] private _roots;
    /// @notice Total roots ever published; the latest root is at index (rootCount - 1) % ROOT_HISTORY_SIZE.
    uint256 public rootCount;

    error DepositorSanctioned(address depositor);
    error ScreeningUnavailable();
    error InvalidRoot(uint256 root);
    error NotAContract(address account);

    constructor(IAccessControl accessControl, ISanctionsOracle oracle) ACMClient(accessControl) {
        _setOracle(oracle);
    }

    /// @notice Set to address(0) to disable screening on chains where no oracle exists (documented per chain).
    function setScreeningOracle(ISanctionsOracle oracle)
        external
        onlyRole(CipherRoles.COMPLIANCE_ADMIN_ROLE)
    {
        _setOracle(oracle);
    }

    /// @notice Reverts if `depositor` is sanctioned or if screening is configured but unavailable.
    function checkDepositor(address depositor) external view {
        ISanctionsOracle oracle = screeningOracle;
        if (address(oracle) == address(0)) return;
        (bool ok, uint256 flag) = BoundedCall.staticcallWord(
            address(oracle), abi.encodeCall(ISanctionsOracle.isSanctioned, (depositor)), SCREENING_CALL_GAS
        );
        if (!ok || flag > 1) revert ScreeningUnavailable();
        if (flag == 1) revert DepositorSanctioned(depositor);
    }

    /// @param root Merkle root of the approved deposit set (BN254 field element, non-zero).
    /// @param metadataHash Hash of the published set contents/criteria (e.g. an IPFS CID digest).
    function publishAssociationRoot(uint256 root, bytes32 metadataHash)
        external
        onlyRole(CipherRoles.ASP_ROLE)
    {
        if (root == 0 || root >= SNARK_SCALAR_FIELD) revert InvalidRoot(root);
        uint256 index = rootCount;
        _roots[index % ROOT_HISTORY_SIZE] = root;
        rootCount = index + 1;
        emit AssociationRootPublished(root, metadataHash, index);
    }

    function latestAssociationRoot() external view returns (uint256) {
        uint256 count = rootCount;
        return count == 0 ? 0 : _roots[(count - 1) % ROOT_HISTORY_SIZE];
    }

    /// @notice True if `root` is among the last ROOT_HISTORY_SIZE published roots.
    function isKnownAssociationRoot(uint256 root) external view returns (bool) {
        if (root == 0) return false;
        uint256 count = rootCount;
        uint256 n = count < ROOT_HISTORY_SIZE ? count : ROOT_HISTORY_SIZE;
        for (uint256 i; i < n; ++i) {
            if (_roots[i] == root) return true;
        }
        return false;
    }

    function _setOracle(ISanctionsOracle oracle) private {
        if (address(oracle) != address(0) && address(oracle).code.length == 0) {
            revert NotAContract(address(oracle));
        }
        emit ScreeningOracleUpdated(address(screeningOracle), address(oracle));
        screeningOracle = oracle;
    }
}
