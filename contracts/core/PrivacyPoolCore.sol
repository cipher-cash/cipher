// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Address} from "@openzeppelin/contracts/utils/Address.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {PoseidonT4} from "poseidon-solidity/PoseidonT4.sol";
import {IProtocolEvents} from "../interfaces/IProtocolEvents.sol";
import {AssetRegistry} from "../registry/AssetRegistry.sol";
import {ICommitmentVerifier, IWithdrawVerifier, Groth16Proof} from "../verifier/IVerifiers.sol";
import {CompliancePolicyManager} from "./CompliancePolicyManager.sol";
import {EmergencyPauseManager} from "./EmergencyPauseManager.sol";
import {FeeManager} from "./FeeManager.sol";
import {MerkleTreeManager} from "./MerkleTreeManager.sol";
import {NullifierRegistry} from "./NullifierRegistry.sol";

/// @title PrivacyPoolCore
/// @notice Bounded privacy pool for a single asset on a single chain (circuits/specifications/SPEC.md).
///         - Deposits are screened, capped, and pausable (time-boxed).
///         - Withdrawals require a zero-knowledge proof of membership in the state tree AND in an approved
///           association set. They are never pausable.
///         - Ragequit lets the original depositor exit publicly at any time.
/// @dev There is no administrative function that moves funds. The contract is not upgradeable.
///      UNAUDITED. Development verifier keys are insecure; never deploy to mainnet.
contract PrivacyPoolCore is MerkleTreeManager, ReentrancyGuard, IProtocolEvents {
    using SafeERC20 for IERC20;

    struct Dependencies {
        address asset;
        AssetRegistry assets;
        NullifierRegistry nullifiers;
        FeeManager fees;
        EmergencyPauseManager pause;
        CompliancePolicyManager compliance;
        IWithdrawVerifier withdrawVerifier;
        ICommitmentVerifier commitmentVerifier;
    }

    struct Withdrawal {
        address recipient;
        /// @notice Highest fee (bps) the user accepts; bound into the proof context.
        uint16 maxFeeBps;
    }

    address public immutable ASSET;
    uint256 public immutable SCOPE;
    AssetRegistry public immutable ASSETS;
    NullifierRegistry public immutable NULLIFIERS;
    FeeManager public immutable FEES;
    EmergencyPauseManager public immutable PAUSE;
    CompliancePolicyManager public immutable COMPLIANCE;
    IWithdrawVerifier public immutable WITHDRAW_VERIFIER;
    ICommitmentVerifier public immutable COMMITMENT_VERIFIER;

    /// @notice Accounting balance: deposits minus withdrawals. Unsolicited transfers are ignored.
    uint256 public totalValue;
    uint256 public depositNonce;
    mapping(uint256 label => address depositor) public depositorOf;
    mapping(uint256 commitment => bool) public commitmentInserted;

    error DepositsCurrentlyPaused();
    error InvalidPrecommitment();
    error InvalidNativeValue();
    error UnexpectedNativeValue();
    error TransferAmountMismatch(uint256 expected, uint256 received);
    error SignalOutOfField(uint256 index);
    error ZeroWithdrawal();
    error UnknownStateRoot(uint256 root);
    error UnknownAssociationRoot(uint256 root);
    error ContextMismatch();
    error FeeAboveLimit(uint16 currentBps, uint16 maxBps);
    error InvalidRecipient();
    error InvalidProof();
    error NotOriginalDepositor();
    error UnknownCommitment(uint256 commitment);
    error ZeroAddressDependency();
    /// @dev Same selector as NullifierRegistry.NullifierAlreadySpent, checked early for a clear error.
    error NullifierAlreadySpent(bytes32 nullifierHash);

    constructor(Dependencies memory d) {
        if (
            address(d.assets) == address(0) || address(d.nullifiers) == address(0)
                || address(d.fees) == address(0) || address(d.pause) == address(0)
                || address(d.compliance) == address(0) || address(d.withdrawVerifier) == address(0)
                || address(d.commitmentVerifier) == address(0)
        ) revert ZeroAddressDependency();
        ASSET = d.asset;
        ASSETS = d.assets;
        NULLIFIERS = d.nullifiers;
        FEES = d.fees;
        PAUSE = d.pause;
        COMPLIANCE = d.compliance;
        WITHDRAW_VERIFIER = d.withdrawVerifier;
        COMMITMENT_VERIFIER = d.commitmentVerifier;
        SCOPE = uint256(keccak256(abi.encode(block.chainid, address(this), d.asset))) % FIELD_SIZE;
    }

    // ------------------------------------------------------------------------------------------------
    // Deposit
    // ------------------------------------------------------------------------------------------------

    /// @param value Amount in base units (for the native asset, must equal msg.value).
    /// @param precommitment Poseidon(nullifier, secret), computed client-side.
    function deposit(uint256 value, uint256 precommitment)
        external
        payable
        nonReentrant
        returns (uint256 commitment, uint256 label)
    {
        if (PAUSE.isDepositPaused()) revert DepositsCurrentlyPaused();
        COMPLIANCE.checkDepositor(msg.sender);
        ASSETS.checkDeposit(ASSET, value, totalValue); // also bounds value <= uint128 caps
        if (precommitment == 0 || precommitment >= FIELD_SIZE) revert InvalidPrecommitment();
        bool native = ASSET == ASSETS.NATIVE_ASSET();
        if (native ? msg.value != value : msg.value != 0) {
            if (native) revert InvalidNativeValue();
            revert UnexpectedNativeValue();
        }

        uint256 nonce = depositNonce++;
        label = uint256(keccak256(abi.encode(SCOPE, nonce))) % FIELD_SIZE;
        commitment = PoseidonT4.hash([value, label, precommitment]);

        depositorOf[label] = msg.sender;
        totalValue += value;
        commitmentInserted[commitment] = true;
        uint256 leafIndex = _insert(commitment);
        emit Deposited(msg.sender, commitment, label, value, leafIndex, precommitment);

        if (!native) {
            IERC20 token = IERC20(ASSET);
            uint256 before = token.balanceOf(address(this));
            token.safeTransferFrom(msg.sender, address(this), value);
            uint256 received = token.balanceOf(address(this)) - before;
            if (received != value) revert TransferAmountMismatch(value, received);
        }
    }

    // ------------------------------------------------------------------------------------------------
    // Withdraw (never pausable)
    // ------------------------------------------------------------------------------------------------

    /// @param pub [newCommitmentHash, existingNullifierHash, withdrawnValue, stateRoot, associationRoot, context]
    function withdraw(Withdrawal calldata w, Groth16Proof calldata proof, uint256[6] calldata pub)
        external
        nonReentrant
    {
        _checkField(pub);
        uint256 withdrawnValue = pub[2];
        if (withdrawnValue == 0) revert ZeroWithdrawal();
        if (w.recipient == address(0)) revert InvalidRecipient();
        if (NULLIFIERS.isSpent(bytes32(pub[1]))) revert NullifierAlreadySpent(bytes32(pub[1]));
        if (!isKnownRoot(pub[3])) revert UnknownStateRoot(pub[3]);
        if (!COMPLIANCE.isKnownAssociationRoot(pub[4])) revert UnknownAssociationRoot(pub[4]);
        if (pub[5] != context(w)) revert ContextMismatch();
        uint16 feeBps = FEES.feeBps();
        if (feeBps > w.maxFeeBps) revert FeeAboveLimit(feeBps, w.maxFeeBps);
        if (!WITHDRAW_VERIFIER.verifyProof(proof.pA, proof.pB, proof.pC, pub)) revert InvalidProof();
        uint256 fee = FEES.computeFee(withdrawnValue);
        address feeRecipient = FEES.feeRecipient();

        // Effects (local state first, then the trusted nullifier module), then transfers.
        commitmentInserted[pub[0]] = true;
        uint256 leafIndex = _insert(pub[0]);
        totalValue -= withdrawnValue;
        emit Withdrawn(w.recipient, pub[1], pub[0], withdrawnValue, fee, leafIndex);
        NULLIFIERS.spend(bytes32(pub[1]));

        _send(w.recipient, withdrawnValue - fee);
        _send(feeRecipient, fee);
    }

    // ------------------------------------------------------------------------------------------------
    // Ragequit: public exit for the original depositor (never pausable, no fee)
    // ------------------------------------------------------------------------------------------------

    /// @param pub [commitmentHash, nullifierHash, value, label]
    function ragequit(Groth16Proof calldata proof, uint256[4] calldata pub) external nonReentrant {
        uint256[6] memory padded = [pub[0], pub[1], pub[2], pub[3], 0, 0];
        _checkField(padded);
        if (depositorOf[pub[3]] != msg.sender) revert NotOriginalDepositor();
        if (!commitmentInserted[pub[0]]) revert UnknownCommitment(pub[0]);
        if (NULLIFIERS.isSpent(bytes32(pub[1]))) revert NullifierAlreadySpent(bytes32(pub[1]));
        if (!COMMITMENT_VERIFIER.verifyProof(proof.pA, proof.pB, proof.pC, pub)) revert InvalidProof();

        totalValue -= pub[2];
        emit Ragequit(msg.sender, pub[1], pub[3], pub[2]);
        NULLIFIERS.spend(bytes32(pub[1]));

        _send(msg.sender, pub[2]);
    }

    /// @dev Every public signal must be a canonical field element (rejects x + p aliases).
    function _checkField(uint256[6] memory signals) private pure {
        uint256 bad = type(uint256).max;
        for (uint256 i; i < 6; ++i) {
            if (bad == type(uint256).max && signals[i] >= FIELD_SIZE) bad = i;
        }
        if (bad != type(uint256).max) revert SignalOutOfField(bad);
    }

    /// @notice Proof context binding scope (chain, pool, asset), recipient and fee bound.
    function context(Withdrawal calldata w) public view returns (uint256) {
        return uint256(keccak256(abi.encode(SCOPE, w.recipient, w.maxFeeBps))) % FIELD_SIZE;
    }

    function _send(address to, uint256 amount) private {
        if (amount == 0) return;
        if (ASSET == ASSETS.NATIVE_ASSET()) {
            // Destination is the proof-bound recipient, the depositor (ragequit) or the fee recipient.
            // forge-lint: disable-next-line(arbitrary-send-eth)
            Address.sendValue(payable(to), amount);
        } else {
            IERC20(ASSET).safeTransfer(to, amount);
        }
    }
}
