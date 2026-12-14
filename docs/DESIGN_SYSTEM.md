# Design System — "Blueprint / circuit"

Visual direction chosen by the product owner (2026-12-14): a technical, engineering-drawing look —
charcoal with soft fog and film grain, circuit schematics carrying signal pulses, sharp panels with corner
ticks, monospace labels and data. It replaces the earlier copyhaste-inspired warm theme.

Tokens live in `apps/web/src/app/globals.css`; every component uses token classes (`bg-surface`,
`text-accent`, `border-border`, …), so the landing page, the `/app` console and `/docs` share one theme.

## Colour

Palette chosen by the product owner (2026-12-14):
[colorhunt 222831 · 393E46 · 948979 · DFD0B8](https://colorhunt.co/palette/222831393e46948979dfd0b8).

| Token                            | Dark                              | Light                             | Use                                   |
| -------------------------------- | --------------------------------- | --------------------------------- | ------------------------------------- |
| `bg`                             | `#222831`                         | `#ece4d6`                         | page background (with the grid)       |
| `surface` / `surface-2`          | `#282e37` / `#2f353e`             | `#f6f1e8` / `#e4d9c6`             | panels, cards, the proof chip         |
| `border` / `border-strong`       | `#393e46` / `#4d525a`             | `#d3c6b0` / `#b3a690`             | hairlines, traces, inactive ticks     |
| `text`                           | `#ece3d4`                         | `#222831`                         | headings, values                      |
| `muted` / `subtle`               | `#c2b6a3` / `#948979`             | `#393e46` / `#6f675b`             | body / labels                         |
| `accent` (signal)                | `#dfd0b8`                         | `#6f6455`                         | primary actions, active state, pulses |
| `violet` (secondary signal)      | `#948979`                         | `#948979`                         | ragequit path, gradient end           |
| `success` / `warning` / `danger` | `#a3c293` / `#e3b873` / `#e0857a` | `#4f7a43` / `#9a6a1c` / `#b0473a` | status (always with a text label)     |

## Logo

"Keyhole" (markfolio concept 3, chosen 2026-12-14): a solid disc with a keyhole cut from it — privacy
that only the key holder opens. Constructed on a 100-unit grid (disc r40, keyhole head 20×20, stem 10
wide), fills only, so it takes `currentColor` (`text-accent` in the UI). Sources:

- `apps/web/src/components/Logo.tsx` — inline mark + mono wordmark (navbar, app sidebar, docs, footer)
- `apps/web/src/app/icon.svg` — favicon (cream mark on `#222831`)
- `apps/web/src/app/apple-icon.png` — 192 px render of `icon.svg`

The markfolio poster photos are not used in the product: their source and licence are unknown.

## Type

- **Geist** for text, **Space Grotesk** (600/700, tight tracking) for display headings,
  **JetBrains Mono** for labels, navigation, data, addresses and code. All self-hosted by `next/font`.
- Labels are mono, uppercase, wide tracking (`0.2em`), often prefixed `// `, `§NN` or `~/path`.

## Surfaces and motifs

- **Background**: "fog grain" — fixed CSS layers: palette-coloured fog blobs (`--fog-1..3`), a vignette and SVG-turbulence film grain (`--grain`). Original, no photo assets.
- **`.glass`**: translucent panel, hairline border, accent corner ticks. **`.ticks`**: opaque card with
  corner ticks that light up on hover. Radii are small (`rounded-sm`/`rounded-md`).
- **`.led`**: pulsing status light. **`.caret`**: blinking terminal caret.
- **`.trace-pulse`**: signal pulse running along an SVG path (`pathLength=400`).
- **ZkPipeline**: schematic of deposit → commitment → Merkle tree → Groth16 proof (+ ASP set) →
  verifier → withdraw, with ragequit as the public exit.
- **StatusConsole**: terminal-style status of the Sepolia deployment. Values come only from the
  generated manifest and recorded probe evidence.

## Rules

- No fabricated metrics: no TVL, volumes or user counts; every number has a source in the repo.
- Every looping animation stops under `prefers-reduced-motion`.
- Status colours always carry a text label (`[ OK ]`, `[WARN]`, pills), never colour alone.
