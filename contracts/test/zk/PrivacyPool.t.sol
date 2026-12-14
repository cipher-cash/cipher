// SPDX-License-Identifier: UNLICENSED
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {stdJson} from "forge-std/StdJson.sol";
import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {PoseidonT2} from "poseidon-solidity/PoseidonT2.sol";
import {PoseidonT3} from "poseidon-solidity/PoseidonT3.sol";
import {PoseidonT4} from "poseidon-solidity/PoseidonT4.sol";
import {AccessControlManager} from "../../access-control/AccessControlManager.sol";
import {CipherRoles} from "../../access-control/CipherRoles.sol";
import {CompliancePolicyManager, ISanctionsOracle} from "../../core/CompliancePolicyManager.sol";
import {EmergencyPauseManager} from "../../core/EmergencyPauseManager.sol";
import {FeeManager} from "../../core/FeeManager.sol";
import {NullifierRegistry} from "../../core/NullifierRegistry.sol";
import {PrivacyPoolCore} from "../../core/PrivacyPoolCore.sol";
import {AssetRegistry} from "../../registry/AssetRegistry.sol";
import {CommitmentVerifier} from "../../verifier/CommitmentVerifier.sol";
import {Groth16Proof, ICommitmentVerifier, IWithdrawVerifier} from "../../verifier/IVerifiers.sol";
import {WithdrawVerifier} from "../../verifier/WithdrawVerifier.sol";
import {MockSanctionsOracle} from "../utils/Mocks.sol";

/// @notice End-to-end tests with real Groth16 proofs produced by snarkjs (DEV keys) through FFI.
///         Run with: FOUNDRY_PROFILE=zk forge test
contract PrivacyPoolZkTest is Test {
    using stdJson for string;

    uint256 internal constant FIELD =
        21_888_242_871_839_275_222_246_405_745_257_275_088_548_364_400_416_034_343_698_204_186_575_808_495_617;

    address internal admin = makeAddr("admin");
    address internal asp = makeAddr("asp");
    address internal guardian = makeAddr("guardian");
    address internal treasury = makeAddr("treasury");
    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal recipient = makeAddr("fresh-recipient");

    AssetRegistry internal assets;
    NullifierRegistry internal nullifiers;
    FeeManager internal fees;
    EmergencyPauseManager internal pause;
    CompliancePolicyManager internal compliance;
    MockSanctionsOracle internal oracle;
    PrivacyPoolCore internal pool;

    // Fixed TEST secrets (not real user secrets).
    uint256 internal constant NULLIFIER = 0x1111;
    uint256 internal constant SECRET = 0x2222;
    uint256 internal constant CHANGE_NULLIFIER = 0x3333;
    uint256 internal constant CHANGE_SECRET = 0x4444;

    function setUp() public {
        AccessControlManager acm = new AccessControlManager(1 days, admin);
        IAccessControl ac = IAccessControl(address(acm));
        assets = new AssetRegistry(ac);
        nullifiers = new NullifierRegistry(ac);
        fees = new FeeManager(ac, 10, treasury); // 0.10%
        pause = new EmergencyPauseManager(ac);
        oracle = new MockSanctionsOracle();
        compliance = new CompliancePolicyManager(ac, ISanctionsOracle(address(oracle)));
        pool = new PrivacyPoolCore(
            PrivacyPoolCore.Dependencies({
                asset: assets.NATIVE_ASSET(),
                assets: assets,
                nullifiers: nullifiers,
                fees: fees,
                pause: pause,
                compliance: compliance,
                withdrawVerifier: IWithdrawVerifier(address(new WithdrawVerifier())),
                commitmentVerifier: ICommitmentVerifier(address(new CommitmentVerifier()))
            })
        );

        vm.startPrank(admin);
        acm.grantRole(CipherRoles.ASSET_MANAGER_ROLE, admin);
        acm.grantRole(CipherRoles.POOL_ROLE, address(pool));
        acm.grantRole(CipherRoles.ASP_ROLE, asp);
        acm.grantRole(CipherRoles.GUARDIAN_ROLE, guardian);
        assets.listAsset(assets.NATIVE_ASSET(), 10 ether, 100 ether);
        vm.stopPrank();

        vm.deal(alice, 100 ether);
        vm.deal(bob, 100 ether);
    }

    // ---------------------------------------------------------------- helpers

    function _deposit(address who, uint256 value, uint256 n, uint256 s)
        internal
        returns (uint256 c, uint256 label)
    {
        uint256 pre = PoseidonT3.hash([n, s]); // library call must happen before vm.prank
        vm.prank(who);
        (c, label) = pool.deposit{value: value}(value, pre);
    }

    function _approveLabels(uint256[] memory labels) internal returns (uint256 root) {
        string[] memory strs = new string[](labels.length);
        for (uint256 i; i < labels.length; ++i) {
            strs[i] = vm.toString(labels[i]);
        }
        string memory json = vm.serializeString("asp", "labels", strs);
        root = abi.decode(_ffi("asp-root", json), (uint256));
        vm.prank(asp);
        compliance.publishAssociationRoot(root, keccak256("test-asp-set"));
    }

    function _ffi(string memory mode, string memory json) internal returns (bytes memory) {
        string[] memory cmd = new string[](4);
        cmd[0] = "node";
        cmd[1] = "circuits/scripts/prove.mjs";
        cmd[2] = mode;
        cmd[3] = json;
        return vm.ffi(cmd);
    }

    function _note(string memory key, uint256 value, uint256 label, uint256 n, uint256 s)
        internal
        returns (string memory)
    {
        vm.serializeString(key, "value", vm.toString(value));
        vm.serializeString(key, "label", vm.toString(label));
        vm.serializeString(key, "nullifier", vm.toString(n));
        return vm.serializeString(key, "secret", vm.toString(s));
    }

    struct WithdrawArgs {
        uint256[] leaves;
        uint256 leafIndex;
        uint256[] aspLeaves;
        uint256 value;
        uint256 label;
        uint256 n;
        uint256 s;
        uint256 withdrawn;
        uint256 changeN;
        uint256 changeS;
        uint256 context;
    }

    function _proveWithdraw(WithdrawArgs memory a)
        internal
        returns (Groth16Proof memory p, uint256[6] memory pub)
    {
        string memory noteJson = _note("note", a.value, a.label, a.n, a.s);
        vm.serializeString("change", "nullifier", vm.toString(a.changeN));
        string memory changeJson = vm.serializeString("change", "secret", vm.toString(a.changeS));

        string memory k = "w";
        vm.serializeString(k, "leaves", _strs(a.leaves));
        vm.serializeString(k, "aspLeaves", _strs(a.aspLeaves));
        vm.serializeString(k, "leafIndex", vm.toString(a.leafIndex));
        vm.serializeString(k, "aspIndex", vm.toString(_indexOf(a.aspLeaves, a.label)));
        vm.serializeString(k, "withdrawnValue", vm.toString(a.withdrawn));
        vm.serializeString(k, "context", vm.toString(a.context));
        vm.serializeString(k, "note", noteJson);
        string memory json = vm.serializeString(k, "change", changeJson);

        uint256[] memory dyn;
        (p.pA, p.pB, p.pC, dyn) =
            abi.decode(_ffi("withdraw", json), (uint256[2], uint256[2][2], uint256[2], uint256[]));
        for (uint256 i; i < 6; ++i) {
            pub[i] = dyn[i];
        }
    }

    function _proveCommitment(uint256 value, uint256 label, uint256 n, uint256 s)
        internal
        returns (Groth16Proof memory p, uint256[4] memory pub)
    {
        string memory json = vm.serializeString("c", "note", _note("cn", value, label, n, s));
        uint256[] memory dyn;
        (p.pA, p.pB, p.pC, dyn) =
            abi.decode(_ffi("commitment", json), (uint256[2], uint256[2][2], uint256[2], uint256[]));
        for (uint256 i; i < 4; ++i) {
            pub[i] = dyn[i];
        }
    }

    function _strs(uint256[] memory xs) internal pure returns (string[] memory out) {
        out = new string[](xs.length);
        for (uint256 i; i < xs.length; ++i) {
            out[i] = vm.toString(xs[i]);
        }
    }

    function _indexOf(uint256[] memory xs, uint256 x) internal pure returns (uint256) {
        for (uint256 i; i < xs.length; ++i) {
            if (xs[i] == x) return i;
        }
        revert("not found");
    }

    /// @dev Memory arrays alias on assignment; tampering tests need a real copy.
    function _copy(uint256[6] memory a) internal pure returns (uint256[6] memory b) {
        for (uint256 i; i < 6; ++i) {
            b[i] = a[i];
        }
    }

    function _one(uint256 x) internal pure returns (uint256[] memory a) {
        a = new uint256[](1);
        a[0] = x;
    }

    // ---------------------------------------------------------------- cross-implementation vectors

    function test_poseidonSolidityMatchesCircomlibVectors() public view {
        string memory json = vm.readFile("circuits/tests/vectors.json");
        assertEq(PoseidonT2.hash([uint256(1)]), json.readUint(".poseidon[1].output"));
        assertEq(PoseidonT3.hash([uint256(1), 2]), json.readUint(".poseidon[2].output"));
        assertEq(PoseidonT4.hash([uint256(1), 2, 3]), json.readUint(".poseidon[5].output"));
        assertEq(pool.zeros(20), json.readUint(".zeroHashes[20]"));
        assertEq(pool.currentRoot(), json.readUint(".zeroHashes[20]"));
        uint256 c = PoseidonT4.hash(
            [
                json.readUint(".note.value"),
                json.readUint(".note.label"),
                PoseidonT3.hash([json.readUint(".note.nullifier"), json.readUint(".note.secret")])
            ]
        );
        assertEq(c, json.readUint(".note.commitment"));
    }

    // ---------------------------------------------------------------- happy paths

    function test_partialWithdrawThenWithdrawChange() public {
        (uint256 c0, uint256 label) = _deposit(alice, 1 ether, NULLIFIER, SECRET);
        assertEq(pool.depositorOf(label), alice);
        _approveLabels(_one(label));

        PrivacyPoolCore.Withdrawal memory w =
            PrivacyPoolCore.Withdrawal({recipient: recipient, maxFeeBps: 10});
        (Groth16Proof memory p, uint256[6] memory pub) = _proveWithdraw(
            WithdrawArgs({
                leaves: _one(c0),
                leafIndex: 0,
                aspLeaves: _one(label),
                value: 1 ether,
                label: label,
                n: NULLIFIER,
                s: SECRET,
                withdrawn: 0.4 ether,
                changeN: CHANGE_NULLIFIER,
                changeS: CHANGE_SECRET,
                context: pool.context(w)
            })
        );
        vm.prank(bob); // anyone may submit; funds go to the bound recipient
        pool.withdraw(w, p, pub);

        uint256 fee = 0.4 ether * 10 / 10_000;
        assertEq(recipient.balance, 0.4 ether - fee);
        assertEq(treasury.balance, fee);
        assertEq(pool.totalValue(), 0.6 ether);
        assertEq(address(pool).balance, pool.totalValue());
        assertTrue(nullifiers.isSpent(bytes32(pub[1])));

        // Replaying the same proof fails on the spent nullifier.
        vm.expectRevert(
            abi.encodeWithSelector(NullifierRegistry.NullifierAlreadySpent.selector, bytes32(pub[1]))
        );
        pool.withdraw(w, p, pub);

        // Spend the change note (leaf 1) in full.
        uint256[] memory leaves = new uint256[](2);
        leaves[0] = c0;
        leaves[1] = pub[0];
        (p, pub) = _proveWithdraw(
            WithdrawArgs({
                leaves: leaves,
                leafIndex: 1,
                aspLeaves: _one(label),
                value: 0.6 ether,
                label: label,
                n: CHANGE_NULLIFIER,
                s: CHANGE_SECRET,
                withdrawn: 0.6 ether,
                changeN: 0x5555,
                changeS: 0x6666,
                context: pool.context(w)
            })
        );
        pool.withdraw(w, p, pub);
        assertEq(pool.totalValue(), 0);
        assertEq(address(pool).balance, 0);
    }

    function test_ragequitReturnsFundsToDepositorOnly() public {
        (, uint256 label) = _deposit(alice, 2 ether, NULLIFIER, SECRET);
        (Groth16Proof memory p, uint256[4] memory pub) = _proveCommitment(2 ether, label, NULLIFIER, SECRET);

        vm.prank(bob);
        vm.expectRevert(PrivacyPoolCore.NotOriginalDepositor.selector);
        pool.ragequit(p, pub);

        uint256 before = alice.balance;
        vm.prank(alice);
        pool.ragequit(p, pub);
        assertEq(alice.balance, before + 2 ether);
        assertEq(pool.totalValue(), 0);

        vm.prank(alice);
        vm.expectRevert(
            abi.encodeWithSelector(NullifierRegistry.NullifierAlreadySpent.selector, bytes32(pub[1]))
        );
        pool.ragequit(p, pub);
    }

    function test_withdrawsAndRagequitWorkWhilePaused() public {
        (, uint256 label) = _deposit(alice, 1 ether, NULLIFIER, SECRET);
        vm.prank(guardian);
        pause.pauseDeposits(1 days, bytes32(0));

        vm.prank(alice);
        vm.expectRevert(PrivacyPoolCore.DepositsCurrentlyPaused.selector);
        pool.deposit{value: 1 ether}(1 ether, 1);

        (Groth16Proof memory p, uint256[4] memory pub) = _proveCommitment(1 ether, label, NULLIFIER, SECRET);
        vm.prank(alice);
        pool.ragequit(p, pub);
        assertEq(pool.totalValue(), 0);
    }

    // ---------------------------------------------------------------- attacks

    function test_rejectsTamperedOrUnboundWithdrawals() public {
        (uint256 c0, uint256 label) = _deposit(alice, 1 ether, NULLIFIER, SECRET);
        PrivacyPoolCore.Withdrawal memory w =
            PrivacyPoolCore.Withdrawal({recipient: recipient, maxFeeBps: 10});

        // Proof built against an association root that the ASP never published.
        (Groth16Proof memory p, uint256[6] memory pub) = _proveWithdraw(
            WithdrawArgs({
                leaves: _one(c0),
                leafIndex: 0,
                aspLeaves: _one(label),
                value: 1 ether,
                label: label,
                n: NULLIFIER,
                s: SECRET,
                withdrawn: 1 ether,
                changeN: CHANGE_NULLIFIER,
                changeS: CHANGE_SECRET,
                context: pool.context(w)
            })
        );
        vm.expectRevert(abi.encodeWithSelector(PrivacyPoolCore.UnknownAssociationRoot.selector, pub[4]));
        pool.withdraw(w, p, pub);

        _approveLabels(_one(label));

        // Front-runner swaps the recipient: context no longer matches.
        PrivacyPoolCore.Withdrawal memory stolen = PrivacyPoolCore.Withdrawal({recipient: bob, maxFeeBps: 10});
        vm.expectRevert(PrivacyPoolCore.ContextMismatch.selector);
        pool.withdraw(stolen, p, pub);

        // Inflating the withdrawn amount invalidates the proof.
        uint256[6] memory inflated = _copy(pub);
        inflated[2] = 2 ether;
        vm.expectRevert(PrivacyPoolCore.InvalidProof.selector);
        pool.withdraw(w, p, inflated);

        // Fee raised above the user's bound.
        IAccessControl ac = fees.ACCESS_CONTROL();
        vm.prank(admin);
        ac.grantRole(CipherRoles.FEE_MANAGER_ROLE, admin);
        vm.prank(admin);
        fees.setFeeBps(20);
        vm.expectRevert(abi.encodeWithSelector(PrivacyPoolCore.FeeAboveLimit.selector, 20, 10));
        pool.withdraw(w, p, pub);
        vm.prank(admin);
        fees.setFeeBps(10);

        // Out-of-field public signal.
        uint256[6] memory oob = _copy(pub);
        oob[1] = pub[1] + FIELD;
        vm.expectRevert(abi.encodeWithSelector(PrivacyPoolCore.SignalOutOfField.selector, 1));
        pool.withdraw(w, p, oob);

        // The genuine proof still works.
        pool.withdraw(w, p, pub);
        assertEq(address(pool).balance, 0);
    }

    function test_ragequitRejectsForeignCommitment() public {
        (, uint256 label) = _deposit(alice, 1 ether, NULLIFIER, SECRET);
        // A commitment that was never inserted (different value).
        (Groth16Proof memory p, uint256[4] memory pub) = _proveCommitment(5 ether, label, NULLIFIER, SECRET);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(PrivacyPoolCore.UnknownCommitment.selector, pub[0]));
        pool.ragequit(p, pub);
    }

    // ---------------------------------------------------------------- deposit guards (no proofs needed)

    function test_depositGuards() public {
        vm.startPrank(alice);
        vm.expectRevert(PrivacyPoolCore.InvalidNativeValue.selector);
        pool.deposit{value: 1 ether}(2 ether, 1);
        vm.expectRevert(PrivacyPoolCore.InvalidPrecommitment.selector);
        pool.deposit{value: 1 ether}(1 ether, 0);
        vm.expectRevert(PrivacyPoolCore.InvalidPrecommitment.selector);
        pool.deposit{value: 1 ether}(1 ether, FIELD);
        vm.expectRevert(abi.encodeWithSelector(AssetRegistry.DepositExceedsMax.selector, 11 ether, 10 ether));
        pool.deposit{value: 11 ether}(11 ether, 1);
        vm.stopPrank();

        oracle.set(bob, true);
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(CompliancePolicyManager.DepositorSanctioned.selector, bob));
        pool.deposit{value: 1 ether}(1 ether, 1);
    }

    function test_depositGasAndLabels() public {
        uint256 g = gasleft();
        (, uint256 l0) = _deposit(alice, 1 ether, 1, 2);
        emit log_named_uint("deposit gas (first)", g - gasleft());
        (, uint256 l1) = _deposit(alice, 1 ether, 3, 4);
        assertTrue(l0 != l1);
        assertEq(l0, uint256(keccak256(abi.encode(pool.SCOPE(), uint256(0)))) % FIELD);
        assertEq(pool.nextLeafIndex(), 2);
    }
}
