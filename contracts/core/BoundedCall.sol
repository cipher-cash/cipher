// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

/// @title BoundedCall
/// @notice staticcall helper that reads at most one 32-byte word of return data, so a malicious callee
///         cannot force an expensive memory copy ("return bomb").
library BoundedCall {
    /// @return ok True if the call succeeded and returned exactly 32 bytes.
    /// @return word The returned word (zero when !ok).
    function staticcallWord(address target, bytes memory data, uint256 gasLimit)
        internal
        view
        returns (bool ok, uint256 word)
    {
        bool success;
        uint256 size;
        assembly ("memory-safe") {
            success := staticcall(gasLimit, target, add(data, 0x20), mload(data), 0, 0)
            size := returndatasize()
            if and(success, eq(size, 0x20)) {
                returndatacopy(0, 0, 0x20)
                word := mload(0)
            }
        }
        ok = success && size == 32;
        if (!ok) word = 0;
    }
}
