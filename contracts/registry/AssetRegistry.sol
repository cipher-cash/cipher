// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {ACMClient} from "../access-control/ACMClient.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {BoundedCall} from "../core/BoundedCall.sol";
import {IProtocolEvents} from "../interfaces/IProtocolEvents.sol";

/// @title AssetRegistry
/// @notice Allow-list of assets with per-deposit and per-pool caps. Bounding pool size is a deliberate
///         abuse-prevention control (docs/TECHNICAL_DESIGN.md section 5).
/// @dev Disabling an asset blocks new deposits only. Nothing here can affect withdrawals or balances.
///      Fee-on-transfer and rebasing tokens must not be listed; pools additionally enforce balance-delta checks.
contract AssetRegistry is ACMClient, IProtocolEvents {
    /// @notice Sentinel for the chain's native currency (ETH, BNB, POL, AVAX, MNT ...).
    address public constant NATIVE_ASSET = 0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE;
    uint8 public constant NATIVE_DECIMALS = 18;
    /// @notice Tokens with more decimals are rejected to keep amount arithmetic well inside uint128.
    uint8 public constant MAX_DECIMALS = 24;
    uint256 private constant DECIMALS_CALL_GAS = 50_000;

    struct Asset {
        bool listed;
        bool depositsEnabled;
        uint8 decimals;
        uint128 maxDeposit;
        uint128 poolCap;
    }

    mapping(address asset => Asset) private _assets;
    address[] private _assetList;

    error AssetAlreadyListed(address asset);
    error AssetNotListed(address asset);
    error AssetDepositsDisabled(address asset);
    error InvalidCaps(uint128 maxDeposit, uint128 poolCap);
    error InvalidToken(address asset);
    error DepositAmountZero();
    error DepositExceedsMax(uint256 amount, uint128 maxDeposit);
    error PoolCapExceeded(uint256 newBalance, uint128 poolCap);

    constructor(IAccessControl accessControl) ACMClient(accessControl) {}

    function listAsset(address asset, uint128 maxDeposit, uint128 poolCap)
        external
        onlyRole(CipherRoles.ASSET_MANAGER_ROLE)
    {
        if (_assets[asset].listed) revert AssetAlreadyListed(asset);
        _validateCaps(maxDeposit, poolCap);
        uint8 decimals = asset == NATIVE_ASSET ? NATIVE_DECIMALS : _readDecimals(asset);

        _assets[asset] = Asset({
            listed: true, depositsEnabled: true, decimals: decimals, maxDeposit: maxDeposit, poolCap: poolCap
        });
        _assetList.push(asset);
        emit AssetListed(asset, decimals, maxDeposit, poolCap);
    }

    function setCaps(address asset, uint128 maxDeposit, uint128 poolCap)
        external
        onlyRole(CipherRoles.ASSET_MANAGER_ROLE)
    {
        Asset storage a = _listed(asset);
        _validateCaps(maxDeposit, poolCap);
        a.maxDeposit = maxDeposit;
        a.poolCap = poolCap;
        emit AssetCapsUpdated(asset, maxDeposit, poolCap);
    }

    function setDepositsEnabled(address asset, bool enabled)
        external
        onlyRole(CipherRoles.ASSET_MANAGER_ROLE)
    {
        _listed(asset).depositsEnabled = enabled;
        emit AssetDepositsEnabled(asset, enabled);
    }

    /// @notice Reverts unless a deposit of `amount` into a pool currently holding `poolBalance` is allowed.
    function checkDeposit(address asset, uint256 amount, uint256 poolBalance) external view {
        Asset storage a = _listed(asset);
        if (!a.depositsEnabled) revert AssetDepositsDisabled(asset);
        if (amount == 0) revert DepositAmountZero();
        if (amount > a.maxDeposit) revert DepositExceedsMax(amount, a.maxDeposit);
        if (poolBalance > a.poolCap || amount > a.poolCap - poolBalance) {
            // Written without addition so that an arbitrary poolBalance can never overflow.
            revert PoolCapExceeded(poolBalance > a.poolCap ? poolBalance : poolBalance + amount, a.poolCap);
        }
    }

    function getAsset(address asset) external view returns (Asset memory) {
        return _assets[asset];
    }

    function assetCount() external view returns (uint256) {
        return _assetList.length;
    }

    function assetAt(uint256 index) external view returns (address) {
        return _assetList[index];
    }

    function _listed(address asset) private view returns (Asset storage a) {
        a = _assets[asset];
        if (!a.listed) revert AssetNotListed(asset);
    }

    function _validateCaps(uint128 maxDeposit, uint128 poolCap) private pure {
        if (maxDeposit == 0 || poolCap < maxDeposit) revert InvalidCaps(maxDeposit, poolCap);
    }

    /// @dev Defensive read: tolerates tokens that revert, return malformed data, or have no code.
    function _readDecimals(address token) private view returns (uint8) {
        if (token.code.length == 0) revert InvalidToken(token);
        (bool ok, uint256 decimals) =
            BoundedCall.staticcallWord(token, abi.encodeWithSignature("decimals()"), DECIMALS_CALL_GAS);
        if (!ok || decimals > MAX_DECIMALS) revert InvalidToken(token);
        // casting to 'uint8' is safe because decimals <= MAX_DECIMALS (24) was checked above
        // forge-lint: disable-next-line(unsafe-typecast)
        return uint8(decimals);
    }
}
