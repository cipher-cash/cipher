// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract MockERC20 is ERC20 {
    uint8 private immutable _decimals;

    constructor(uint8 decimals_) ERC20("Mock", "MOCK") {
        _decimals = decimals_;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }
}

/// @dev decimals() reverts.
contract RevertingDecimalsToken {
    function decimals() external pure returns (uint8) {
        revert("nope");
    }
}

/// @dev decimals() returns a value no real token uses.
contract HugeDecimalsToken {
    function decimals() external pure returns (uint256) {
        return 255;
    }
}

/// @dev decimals() returns fewer than 32 bytes.
contract ShortReturnToken {
    fallback() external {
        assembly {
            mstore(0, 0x12)
            return(31, 1)
        }
    }
}

/// @dev Returns a very large payload to every call (return-bomb attempt).
contract ReturnBomb {
    fallback() external {
        assembly {
            return(0, 1000000)
        }
    }
}

/// @dev Consumes all gas it is given.
contract GasGuzzler {
    fallback() external {
        while (true) {}
    }
}

contract MockSanctionsOracle {
    mapping(address => bool) public isSanctioned;

    function set(address account, bool sanctioned) external {
        isSanctioned[account] = sanctioned;
    }
}

contract RevertingOracle {
    function isSanctioned(address) external pure returns (bool) {
        revert("down");
    }
}

/// @dev Returns 2 for isSanctioned, which is not a valid ABI-encoded bool.
contract MalformedOracle {
    function isSanctioned(address) external pure returns (uint256) {
        return 2;
    }
}

contract Dummy {}
