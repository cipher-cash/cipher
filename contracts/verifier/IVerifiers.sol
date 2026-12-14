// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

/// @notice Groth16 verifier for circuits/src/withdraw.circom.
/// @dev Public signal order: [newCommitmentHash, existingNullifierHash, withdrawnValue, stateRoot,
///      associationRoot, context].
interface IWithdrawVerifier {
    function verifyProof(
        uint256[2] calldata pA,
        uint256[2][2] calldata pB,
        uint256[2] calldata pC,
        uint256[6] calldata pubSignals
    ) external view returns (bool);
}

/// @notice Groth16 verifier for circuits/src/commitment.circom.
/// @dev Public signal order: [commitmentHash, nullifierHash, value, label].
interface ICommitmentVerifier {
    function verifyProof(
        uint256[2] calldata pA,
        uint256[2][2] calldata pB,
        uint256[2] calldata pC,
        uint256[4] calldata pubSignals
    ) external view returns (bool);
}

struct Groth16Proof {
    uint256[2] pA;
    uint256[2][2] pB;
    uint256[2] pC;
}
