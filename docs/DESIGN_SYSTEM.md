# Design System

Visual direction requested by the product owner: the look of <https://www.copyhaste.app/>.
Tokens were taken from that site's public stylesheet and adapted; no content, logo, imagery or
proprietary font from it is reused.

| Aspect      | Reference                                                   | CIPHER                                              |
| ----------- | ----------------------------------------------------------- | --------------------------------------------------- |
| Neutrals    | Warm gray ramp, hue 106.5 (oklch)                           | Same ramp; dark is default                          |
| Accent      | Warm orange `oklch(70.8% .157 56)`                          | Same family (`--color-accent`, `--color-selection`) |
| Secondary   | Blue / purple 400–500                                       | `--color-info`, `--color-violet` for status only    |
| Sans / mono | Inter / JetBrains Mono                                      | Same (Google Fonts via `next/font`)                 |
| Display     | APK Protocol (licensed)                                     | **Space Grotesk 700** — free substitute             |
| Hero        | Huge display, tracking −0.04em, highlighted word pill       | "Privacy, [proven]."                                |
| Background  | 6 px dot texture                                            | CSS radial-gradient dots                            |
| Chrome      | Floating glass pill navbar, rounded 36 px, inset highlights | `.glass` utility                                    |
| Buttons     | Pill, `bg-text text-bg`, scale on press                     | `buttonClass()`                                     |
| FAQ         | Numbered accordion 01…n                                     | Native `<details>`                                  |
| Footer      | Giant wordmark                                              | "CIPHER" at 6 % opacity                             |

Note: the master prompt asked for navy/purple accents; the later instruction to use this design
takes precedence, so the accent is warm orange on warm-neutral charcoal.

Rules: no fabricated metrics, explicit loading/empty/error states (Phase 5), WCAG AA contrast,
`prefers-reduced-motion` respected, theme stored in `localStorage` only as a convenience.
