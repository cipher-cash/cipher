// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {CipherRoles} from "../access-control/CipherRoles.sol";
import {AssetRegistry} from "../registry/AssetRegistry.sol";
import {CipherTestBase} from "./utils/CipherTestBase.sol";
import {
    GasGuzzler,
    HugeDecimalsToken,
    MockERC20,
    ReturnBomb,
    RevertingDecimalsToken,
    ShortReturnToken
} from "./utils/Mocks.sol";

contract AssetRegistryTest is CipherTestBase {
    AssetRegistry internal registry;
    address internal native;

    function setUp() public override {
        super.setUp();
        registry = new AssetRegistry(_acm());
        native = registry.NATIVE_ASSET();
        _grant(CipherRoles.ASSET_MANAGER_ROLE, operator);
    }

    function test_listNativeAndToken() public {
        MockERC20 usdc = new MockERC20(6);
        vm.startPrank(operator);
        registry.listAsset(native, 1 ether, 100 ether);
        registry.listAsset(address(usdc), 1000e6, 100_000e6);
        vm.stopPrank();

        assertEq(registry.assetCount(), 2);
        assertEq(registry.getAsset(native).decimals, 18);
        assertEq(registry.getAsset(address(usdc)).decimals, 6);
        assertTrue(registry.getAsset(address(usdc)).depositsEnabled);
    }

    function test_rejectsDuplicateListing() public {
        vm.startPrank(operator);
        registry.listAsset(native, 1, 1);
        vm.expectRevert(abi.encodeWithSelector(AssetRegistry.AssetAlreadyListed.selector, native));
        registry.listAsset(native, 1, 1);
        vm.stopPrank();
    }

    function test_rejectsMaliciousTokens() public {
        address[6] memory bad = [
            stranger, // no code
            address(new RevertingDecimalsToken()),
            address(new HugeDecimalsToken()),
            address(new ShortReturnToken()),
            address(new ReturnBomb()),
            address(new GasGuzzler())
        ];
        vm.startPrank(operator);
        for (uint256 i; i < bad.length; ++i) {
            vm.expectRevert(abi.encodeWithSelector(AssetRegistry.InvalidToken.selector, bad[i]));
            registry.listAsset(bad[i], 1, 1);
        }
        vm.stopPrank();
    }

    function test_returnBombCostIsBounded() public {
        address bomb = address(new ReturnBomb());
        vm.prank(operator);
        uint256 gasBefore = gasleft();
        try registry.listAsset(bomb, 1, 1) {} catch {}
        assertLt(gasBefore - gasleft(), 200_000);
    }

    function testFuzz_caps(uint128 maxDeposit, uint128 poolCap) public {
        vm.prank(operator);
        if (maxDeposit == 0 || poolCap < maxDeposit) {
            vm.expectRevert(abi.encodeWithSelector(AssetRegistry.InvalidCaps.selector, maxDeposit, poolCap));
        }
        registry.listAsset(native, maxDeposit, poolCap);
    }

    function testFuzz_checkDeposit(uint128 maxDeposit, uint128 poolCap, uint256 amount, uint256 poolBalance)
        public
    {
        maxDeposit = uint128(bound(maxDeposit, 1, type(uint128).max));
        poolCap = uint128(bound(poolCap, maxDeposit, type(uint128).max));
        vm.prank(operator);
        registry.listAsset(native, maxDeposit, poolCap);

        bool allowed =
            amount != 0 && amount <= maxDeposit && poolBalance <= poolCap && amount <= poolCap - poolBalance;
        if (!allowed) vm.expectRevert();
        registry.checkDeposit(native, amount, poolBalance);
    }

    function test_disableBlocksDepositsOnly() public {
        vm.startPrank(operator);
        registry.listAsset(native, 10, 100);
        registry.setDepositsEnabled(native, false);
        vm.stopPrank();
        vm.expectRevert(abi.encodeWithSelector(AssetRegistry.AssetDepositsDisabled.selector, native));
        registry.checkDeposit(native, 1, 0);
        assertTrue(registry.getAsset(native).listed, "delisting must not erase the record");
    }

    function test_setCaps() public {
        vm.startPrank(operator);
        registry.listAsset(native, 10, 100);
        registry.setCaps(native, 5, 50);
        vm.expectRevert(abi.encodeWithSelector(AssetRegistry.AssetNotListed.selector, stranger));
        registry.setCaps(stranger, 5, 50);
        vm.stopPrank();
        assertEq(registry.getAsset(native).maxDeposit, 5);
        assertEq(registry.getAsset(native).poolCap, 50);
    }

    function testFuzz_onlyRole(address caller) public {
        vm.assume(caller != operator);
        _expectUnauthorized(CipherRoles.ASSET_MANAGER_ROLE, caller);
        vm.prank(caller);
        registry.listAsset(native, 1, 1);
    }
}
