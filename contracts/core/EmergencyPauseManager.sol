// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {ACMClient} from "../access-control/ACMClient.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {IProtocolEvents} from "../interfaces/IProtocolEvents.sol";

/// @title EmergencyPauseManager
/// @notice Time-boxed pause of NEW DEPOSITS only. Withdrawals and ragequit exits are never pausable, so a
///         pause can never trap user funds.
/// @dev A guardian pause lasts at most MAX_PAUSE_DURATION and auto-expires. After a pause ends, the guardian
///      must wait PAUSE_COOLDOWN before pausing again, so a compromised guardian cannot keep deposits
///      paused indefinitely. Longer outages require delisting assets through the timelocked AssetRegistry.
///      Validator timestamp drift (seconds) is negligible against day-scale durations.
contract EmergencyPauseManager is ACMClient, IProtocolEvents {
    uint64 public constant MAX_PAUSE_DURATION = 3 days;
    uint64 public constant PAUSE_COOLDOWN = 1 days;

    /// @notice Deposits are paused while block.timestamp < pausedUntil.
    uint64 public pausedUntil;

    error PauseDurationInvalid(uint64 provided, uint64 maximum);
    error AlreadyPaused(uint64 until);
    error PauseCooldownActive(uint64 availableAt);
    error NotPaused();

    constructor(IAccessControl accessControl) ACMClient(accessControl) {}

    /// @param duration Seconds, 1..MAX_PAUSE_DURATION.
    /// @param reasonHash Hash of the public incident note (published off-chain) for accountability.
    function pauseDeposits(uint64 duration, bytes32 reasonHash) external onlyRole(CipherRoles.GUARDIAN_ROLE) {
        if (duration == 0 || duration > MAX_PAUSE_DURATION) {
            revert PauseDurationInvalid(duration, MAX_PAUSE_DURATION);
        }
        uint64 now_ = _now();
        uint64 until = pausedUntil;
        // forge-lint: disable-next-line(block-timestamp)
        if (now_ < until) revert AlreadyPaused(until);
        // forge-lint: disable-next-line(block-timestamp)
        if (until != 0 && now_ < until + PAUSE_COOLDOWN) revert PauseCooldownActive(until + PAUSE_COOLDOWN);

        pausedUntil = now_ + duration;
        emit DepositsPaused(msg.sender, now_ + duration, reasonHash);
    }

    /// @notice End a pause early. The cooldown then runs from the moment of unpausing.
    function unpauseDeposits() external onlyRole(CipherRoles.GUARDIAN_ROLE) {
        if (!isDepositPaused()) revert NotPaused();
        pausedUntil = _now();
        emit DepositsUnpaused(msg.sender);
    }

    function isDepositPaused() public view returns (bool) {
        // forge-lint: disable-next-line(block-timestamp)
        return _now() < pausedUntil;
    }

    function _now() private view returns (uint64) {
        // casting to 'uint64' is safe because block.timestamp fits in uint64 for the next ~5e11 years
        // forge-lint: disable-next-line(unsafe-typecast)
        return uint64(block.timestamp);
    }
}
