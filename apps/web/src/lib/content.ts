import type { Tone } from "@/components/Pill";

/** Status labels must match the repository state documented in docs/ROADMAP.md. */
export type Status = "Done" | "In progress" | "Specified" | "Planned";

/** Public source repository. */
export const REPO_URL = "https://github.com/cipher-cash/cipher";

/** Official X (Twitter) account. */
export const X_HANDLE = "ciphercash_fi";
export const X_URL = `https://x.com/${X_HANDLE}`;

export const NAV_LINKS = [
  { href: "#status", label: "Status" },
  { href: "#protocol", label: "Protocol" },
  { href: "#networks", label: "Networks" },
  { href: "#security", label: "Security" },
  { href: "#roadmap", label: "Roadmap" },
  { href: "#faq", label: "FAQ" },
] as const;

export const FEATURES: { title: string; body: string; status: Status; code: string }[] = [
  {
    title: "Zero-knowledge membership",
    body: "Groth16 proofs over BN254 show a note belongs to a Poseidon Merkle tree without revealing which one. Implemented and tested; keys come from an insecure development setup until a multi-party ceremony.",
    status: "In progress",
    code: `public  root, nullifierHash, associationRoot,
        recipient, chainId, contextHash
private secret, nullifier, pathElements[], pathIndices[]`,
  },
  {
    title: "Bounded by design",
    body: "Withdrawals must also prove membership in an approved association set. Per-deposit and per-pool caps apply, and excluded deposits keep a public exit to their origin.",
    status: "In progress",
    code: `deposit  ≤ assetCap        // per asset, per chain
poolTVL  ≤ poolCap
withdraw requires root ∈ history ∧ assoc ∈ approved`,
  },
  {
    title: "Independent per chain",
    body: "One codebase, separate deployments. Chain identity comes from viem; compatibility is recorded from on-chain probes, never assumed.",
    status: "Done",
    code: `pnpm --filter @cipher-protocol/chain-config probe testnet
→ eth_chainId, ecAdd, ecMul, ecPairing, PUSH0, TSTORE`,
  },
  {
    title: "Non-custodial",
    body: "Secrets and notes are generated and kept on the user's device. No backend stores keys or notes, and no contract function can move a user's funds without their proof.",
    status: "In progress",
    code: `backend stores: events, health, audit logs
backend never stores: keys, notes, secrets, IP-linked activity`,
  },
];

export const SMALL_FEATURES = [
  {
    title: "Scoped emergency pause",
    body: "Pausing stops new deposits; exits stay open. Pauses expire unless renewed.",
  },
  {
    title: "Transparent roles",
    body: "Every privileged role, holder and timelock is documented and emitted on-chain.",
  },
  {
    title: "Typed SDK",
    body: "@cipher-protocol/sdk for read-only queries, events and typed errors ",
  },
] as const;

export const SECURITY_POINTS: { tag: string; tone: Tone; title: string; body: string }[] = [
  {
    tag: "Not audited",
    tone: "warning",
    title: "No independent audit yet",
    body: "Contracts, circuits and infrastructure have not been reviewed by a third party. Do not use with real funds.",
  },
  {
    tag: "By construction",
    tone: "success",
    title: "No custody, no confiscation",
    body: "There is no admin function to seize or redirect deposits. Administrative powers are limited, documented and time-locked.",
  },
  {
    tag: "Policy",
    tone: "info",
    title: "Testnet before mainnet",
    body: "Mainnet requires security, cryptographic, operational and legal review plus a clean testnet record.",
  },
];

export const PHASES: { title: string; body: string; status: Status }[] = [
  {
    title: "Foundation",
    body: "Monorepo, Foundry, Next.js, CI, chain registry, architecture docs.",
    status: "Done",
  },
  {
    title: "Contract foundation",
    body: "Registries, access control, events; unit, fuzz and invariant tests.",
    status: "Done",
  },
  {
    title: "Cryptography",
    body: "Spec, circuits, test vectors; verifier probed on every target mainnet.",
    status: "Done",
  },
  {
    title: "Backend",
    body: "Finalized-only indexer, monitoring, rate-limited read API.",
    status: "Done",
  },
  { title: "Frontend", body: "Dashboard, wallet connection, network switching.", status: "Done" },
  { title: "SDK", body: "Typed read-only SDK with integration tests.", status: "Done" },
  {
    title: "Internal security review",
    body: "Threat model, Slither, coverage, dependency audit. Not an audit.",
    status: "Done",
  },
  {
    title: "Testnet",
    body: "Deployed to Sepolia; end-to-end proving flows and drills in progress.",
    status: "In progress",
  },
  {
    title: "Mainnet readiness",
    body: "Gated on independent audits, a ceremony and legal review.",
    status: "Planned",
  },
];

export const FAQ = [
  {
    q: "Is CIPHER live?",
    a: "Only on the Sepolia testnet, with insecure development proving keys. Nothing is deployed on any mainnet, and the testnet deployment must never hold real value.",
  },
  {
    q: "Has CIPHER been audited?",
    a: "No. An independent security audit and a separate cryptographic review are prerequisites for mainnet. Until then, treat everything as experimental.",
  },
  {
    q: "How is this different from an unrestricted mixer?",
    a: "Withdrawals must prove membership in an approved association set, deposits are capped, sanctioned addresses are screened at deposit, and there is no anonymous relayer in v1. The design trades some anonymity for accountability.",
  },
  {
    q: "Which networks are supported?",
    a: "Ethereum, BNB Chain, Polygon PoS, Arbitrum One, OP Mainnet, Base, Avalanche C-Chain, Robinhood Chain, Linea, Scroll, ZKsync Era and Mantle — as targets. Each gets an independent deployment only after its testnet passes.",
  },
  {
    q: "Can administrators take my funds?",
    a: "The contracts are designed without any confiscation or arbitrary-transfer function. Admin powers are limited to listing assets, setting caps and fees within hard limits, and pausing new deposits.",
  },
  {
    q: "Does CIPHER store my keys or notes?",
    a: "No. Secrets are generated client-side. The backend indexes public chain events only and never receives private keys, seed phrases or notes.",
  },
  {
    q: "Is CIPHER compliant in my jurisdiction?",
    a: "We make no claim of universal regulatory compliance. The compliance policy framework is configurable, and each deployment needs its own legal review.",
  },
] as const;
