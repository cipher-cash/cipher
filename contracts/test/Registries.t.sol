// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {CipherRoles} from "../access-control/CipherRoles.sol";
import {ACMClient} from "../access-control/ACMClient.sol";
import {IProtocolEvents} from "../interfaces/IProtocolEvents.sol";
import {NetworkRegistry} from "../registry/NetworkRegistry.sol";
import {ProtocolRegistry} from "../registry/ProtocolRegistry.sol";
import {VerifierRegistry} from "../registry/VerifierRegistry.sol";
import {CipherTestBase} from "./utils/CipherTestBase.sol";
import {Dummy} from "./utils/Mocks.sol";

contract ProtocolRegistryTest is CipherTestBase {
    ProtocolRegistry internal registry;
    bytes32 internal constant ID = keccak256("AssetRegistry");

    function setUp() public override {
        super.setUp();
        registry = new ProtocolRegistry(_acm());
        _grant(CipherRoles.REGISTRY_ADMIN_ROLE, operator);
    }

    function test_constructor_rejectsZeroAccessControl() public {
        vm.expectRevert(ACMClient.ZeroAddress.selector);
        new ProtocolRegistry(IAccessControl(address(0)));
    }

    function test_setModule_storesAndEmits() public {
        address module = address(new Dummy());
        vm.expectEmit(address(registry));
        emit IProtocolEvents.ModuleUpdated(ID, address(0), module);
        vm.prank(operator);
        registry.setModule(ID, module);
        assertEq(registry.getModule(ID), module);
    }

    function test_setModule_rejectsEOAandZeroId() public {
        vm.startPrank(operator);
        vm.expectRevert(abi.encodeWithSelector(ProtocolRegistry.NotAContract.selector, stranger));
        registry.setModule(ID, stranger);
        address module = address(new Dummy());
        vm.expectRevert(ProtocolRegistry.InvalidModuleId.selector);
        registry.setModule(bytes32(0), module);
        vm.stopPrank();
    }

    function test_getModule_unsetReverts() public {
        vm.expectRevert(abi.encodeWithSelector(ProtocolRegistry.ModuleNotSet.selector, ID));
        registry.getModule(ID);
        assertEq(registry.tryGetModule(ID), address(0));
    }

    function testFuzz_setModule_onlyRole(address caller) public {
        vm.assume(caller != operator);
        address module = address(new Dummy());
        _expectUnauthorized(CipherRoles.REGISTRY_ADMIN_ROLE, caller);
        vm.prank(caller);
        registry.setModule(ID, module);
    }
}

contract NetworkRegistryTest is CipherTestBase {
    function test_recordsChain() public {
        vm.chainId(84_532);
        vm.roll(1234);
        NetworkRegistry n = new NetworkRegistry("cipher-v0.1.0", bytes20(uint160(0xabc)));
        assertEq(n.DEPLOYED_CHAIN_ID(), 84_532);
        assertEq(n.DEPLOYED_AT_BLOCK(), 1234);
        assertTrue(n.isCanonicalChain());
        n.assertCanonicalChain();

        vm.chainId(1);
        assertFalse(n.isCanonicalChain());
        vm.expectRevert(abi.encodeWithSelector(NetworkRegistry.WrongChain.selector, 84_532, 1));
        n.assertCanonicalChain();
    }

    function test_rejectsEmptyVersion() public {
        vm.expectRevert(NetworkRegistry.InvalidVersion.selector);
        new NetworkRegistry(bytes32(0), bytes20(0));
    }
}

contract VerifierRegistryTest is CipherTestBase {
    VerifierRegistry internal registry;
    bytes32 internal constant CIRCUIT = keccak256("withdraw");

    function setUp() public override {
        super.setUp();
        registry = new VerifierRegistry(_acm());
        _grant(CipherRoles.VERIFIER_ADMIN_ROLE, operator);
    }

    function test_register_andRead() public {
        address v = address(new Dummy());
        vm.prank(operator);
        registry.registerVerifier(CIRCUIT, 1, v);
        assertEq(registry.getVerifier(CIRCUIT, 1).verifier, v);
        assertEq(registry.latestVersion(CIRCUIT), 1);
    }

    function test_cannotOverwriteOrGoBackwards() public {
        address v1 = address(new Dummy());
        address v2 = address(new Dummy());
        vm.startPrank(operator);
        registry.registerVerifier(CIRCUIT, 2, v1);
        vm.expectRevert(abi.encodeWithSelector(VerifierRegistry.VersionNotIncreasing.selector, 2, 2));
        registry.registerVerifier(CIRCUIT, 2, v2);
        vm.expectRevert(abi.encodeWithSelector(VerifierRegistry.VersionNotIncreasing.selector, 2, 1));
        registry.registerVerifier(CIRCUIT, 1, v2);
        vm.stopPrank();
        assertEq(registry.getVerifier(CIRCUIT, 2).verifier, v1);
    }

    function test_rejectsInvalidInputs() public {
        vm.startPrank(operator);
        vm.expectRevert(abi.encodeWithSelector(VerifierRegistry.NotAContract.selector, stranger));
        registry.registerVerifier(CIRCUIT, 1, stranger);
        address v = address(new Dummy());
        vm.expectRevert(VerifierRegistry.InvalidCircuitId.selector);
        registry.registerVerifier(bytes32(0), 1, v);
        vm.expectRevert(abi.encodeWithSelector(VerifierRegistry.VersionNotIncreasing.selector, 0, 0));
        registry.registerVerifier(CIRCUIT, 0, v);
        vm.stopPrank();
    }

    function test_deprecate() public {
        address v = address(new Dummy());
        vm.startPrank(operator);
        registry.registerVerifier(CIRCUIT, 1, v);
        registry.deprecate(CIRCUIT, 1);
        vm.expectRevert(abi.encodeWithSelector(VerifierRegistry.VersionNotRegistered.selector, CIRCUIT, 9));
        registry.deprecate(CIRCUIT, 9);
        vm.stopPrank();
        VerifierRegistry.Entry memory e = registry.getVerifier(CIRCUIT, 1);
        assertTrue(e.deprecated);
        assertEq(e.verifier, v, "deprecation must not change the address");
    }

    function testFuzz_onlyRole(address caller) public {
        vm.assume(caller != operator);
        address v = address(new Dummy());
        _expectUnauthorized(CipherRoles.VERIFIER_ADMIN_ROLE, caller);
        vm.prank(caller);
        registry.registerVerifier(CIRCUIT, 1, v);
    }
}
