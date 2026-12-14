// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {ACMClient} from "../access-control/ACMClient.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {IProtocolEvents} from "../interfaces/IProtocolEvents.sol";

/// @title FeeManager
/// @notice Protocol fee configuration. The fee is bounded by a compile-time constant, so no role holder can
///         ever set a fee above MAX_FEE_BPS.
contract FeeManager is ACMClient, IProtocolEvents {
    uint16 public constant BPS_DENOMINATOR = 10_000;
    /// @notice Hard ceiling: 0.5%.
    uint16 public constant MAX_FEE_BPS = 50;

    uint16 public feeBps;
    address public feeRecipient;

    error FeeTooHigh(uint16 provided, uint16 maximum);

    constructor(IAccessControl accessControl, uint16 initialFeeBps, address initialRecipient)
        ACMClient(accessControl)
    {
        _setFee(initialFeeBps);
        _setRecipient(initialRecipient);
    }

    function setFeeBps(uint16 newFeeBps) external onlyRole(CipherRoles.FEE_MANAGER_ROLE) {
        _setFee(newFeeBps);
    }

    function setFeeRecipient(address newRecipient) external onlyRole(CipherRoles.FEE_MANAGER_ROLE) {
        _setRecipient(newRecipient);
    }

    /// @notice Fee owed on `amount`, rounded down (in the user's favour). Never exceeds amount * MAX_FEE_BPS.
    function computeFee(uint256 amount) public view returns (uint256) {
        return Math.mulDiv(amount, feeBps, BPS_DENOMINATOR);
    }

    /// @return fee The protocol fee.
    /// @return net The amount the recipient receives.
    function quote(uint256 amount) external view returns (uint256 fee, uint256 net) {
        fee = computeFee(amount);
        net = amount - fee;
    }

    function _setFee(uint16 newFeeBps) private {
        if (newFeeBps > MAX_FEE_BPS) revert FeeTooHigh(newFeeBps, MAX_FEE_BPS);
        uint16 previous = feeBps;
        feeBps = newFeeBps;
        emit FeeUpdated(previous, newFeeBps);
    }

    function _setRecipient(address newRecipient) private {
        if (newRecipient == address(0)) revert ZeroAddress();
        address previous = feeRecipient;
        feeRecipient = newRecipient;
        emit FeeRecipientUpdated(previous, newRecipient);
    }
}
