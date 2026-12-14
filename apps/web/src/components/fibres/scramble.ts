const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const STEP = 0.028; // seconds per glyph
const LINE_DELAY = 0.27;

/**
 * Left-to-right text scramble. Each line of `el` (one child <span data-line> per line) is split into
 * glyph spans; unresolved glyphs show random letters at 45% opacity. The final text stays in the
 * element's aria-label, so assistive tech never reads the noise.
 */
export class Scramble {
  private glyphs: { el: HTMLSpanElement; ch: string; at: number }[] = [];
  private start = -1;
  private done = false;
  readonly duration: number;

  constructor(private root: HTMLElement) {
    const lines = Array.from(root.querySelectorAll<HTMLElement>("[data-line]"));
    let lineOffset = 0;
    for (const line of lines) {
      const text = line.textContent ?? "";
      line.textContent = "";
      line.setAttribute("aria-hidden", "true");
      [...text].forEach((ch, i) => {
        const s = document.createElement("span");
        s.textContent = ch;
        line.appendChild(s);
        this.glyphs.push({ el: s, ch, at: lineOffset + i * STEP });
      });
      lineOffset += LINE_DELAY;
    }
    this.duration = Math.max(0, ...this.glyphs.map((g) => g.at)) + STEP;
    this.hide();
  }

  hide() {
    this.start = -1;
    this.done = false;
    this.root.style.opacity = "0";
  }

  play(now: number) {
    if (this.start >= 0) return;
    this.start = now;
    this.root.style.opacity = "1";
  }

  finish() {
    this.start = 0;
    this.root.style.opacity = "1";
    for (const g of this.glyphs) {
      g.el.textContent = g.ch;
      g.el.style.opacity = "1";
    }
    this.done = true;
  }

  get playing() {
    return this.start >= 0;
  }

  tick(now: number) {
    if (this.start < 0 || this.done) return;
    const t = now - this.start;
    let pending = false;
    for (const g of this.glyphs) {
      if (g.ch === " ") continue;
      if (t >= g.at + STEP) {
        if (g.el.style.opacity !== "1") {
          g.el.textContent = g.ch;
          g.el.style.opacity = "1";
        }
      } else {
        pending = true;
        g.el.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)]!;
        g.el.style.opacity = "0.45";
      }
    }
    if (!pending) this.done = true;
  }
}
