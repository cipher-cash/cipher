"use client";

import { ArrowRight, Plus } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { FibreRenderer } from "./renderer";
import { Scramble } from "./scramble";
import { SCROLL_UNITS, TEXT_TRIGGERS, frameAt, storyTime } from "./story";

function Eyebrow({ children }: { children: string }) {
  return (
    <p className="fs-eyebrow" aria-label={children} data-scramble>
      <span className="fs-ring" aria-hidden="true" />
      <span data-line>{children}</span>
    </p>
  );
}

function Heading({ as: Tag, lines }: { as: "h1" | "h2"; lines: string[] }) {
  return (
    <Tag aria-label={lines.join(" ")} data-scramble>
      {lines.map((l) => (
        <span key={l} data-line className="block">
          {l}
        </span>
      ))}
    </Tag>
  );
}

function Block({
  name,
  className,
  children,
}: {
  name: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <div className={`fs-block ${className}`} data-block={name}>
      {children}
    </div>
  );
}

/**
 * Scroll-driven fibre story (WebGL2). Scrolling the track plays the story; the stage is sticky, so
 * the rest of the page follows once the story ends. Without WebGL2 the text and dashboard still
 * work over the plain stage colour.
 */
export function FibreStory({ dashboard }: { dashboard: ReactNode }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!track || !stage || !canvas) return;

    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: FibreRenderer | null = null;
    try {
      renderer = new FibreRenderer(canvas);
      canvas.dataset.gl = "ok";
    } catch (err) {
      // No WebGL2 (or a driver rejected a shader): keep the text and dashboard over the stage colour.
      canvas.dataset.glError = err instanceof Error ? err.message : String(err);
      canvas.style.display = "none";
    }
    let checkedGl = false;

    const q = <T extends HTMLElement>(sel: string) => stage.querySelector<T>(sel);
    const blocks = {
      hero: q<HTMLElement>('[data-block="hero"]'),
      b: q<HTMLElement>('[data-block="b"]'),
      c: q<HTMLElement>('[data-block="c"]'),
    };
    const scr = (el: HTMLElement | null) =>
      el
        ? Array.from(el.querySelectorAll<HTMLElement>("[data-scramble]")).map(
            (n) => new Scramble(n),
          )
        : [];
    const heroS = scr(blocks.hero);
    const bS = scr(blocks.b);
    const cS = scr(blocks.c);
    const fades = (el: HTMLElement | null) =>
      el ? Array.from(el.querySelectorAll<HTMLElement>("[data-fade]")) : [];
    const heroP = q<HTMLElement>('[data-block="hero"] [data-fade="p"]');
    const heroCta = q<HTMLElement>('[data-block="hero"] [data-fade="cta"]');
    const heroCta2 = q<HTMLElement>('[data-block="hero"] [data-fade="cta2"]');
    const bFades = fades(blocks.b);
    const dashEl = q<HTMLElement>("[data-dash]");

    let vh = window.innerHeight;
    let K = 0.22 * vh;
    let portrait = false;
    const resize = () => {
      vh = window.innerHeight;
      K = 0.22 * vh;
      portrait = window.innerWidth <= 820 || window.innerWidth / vh < 1;
      track.style.height = `${SCROLL_UNITS * K + vh}px`;
      renderer?.resize(stage.clientWidth, stage.clientHeight, window.devicePixelRatio || 1);
    };
    resize();
    window.addEventListener("resize", resize);

    const t0 = performance.now();
    let last = t0;
    let sSm = 0;
    let firstFrame = true;
    let raf = 0;
    const sectionOn = { b: false, c: false };
    const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
    const ease = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = now - last;
      last = now;
      const rect = track.getBoundingClientRect();
      const target = Math.min(SCROLL_UNITS, Math.max(0, -rect.top / K));
      sSm = reduced || firstFrame ? target : target + (sSm - target) * Math.exp(-dt / 150);
      firstFrame = false;
      const tau = storyTime(sSm);
      const t = reduced ? 10 : (now - t0) / 1000;
      const f = frameAt(tau, t);

      // Hero: intro, then slides up 75% of the viewport and fades.
      const heroIntroText = t >= 0.13;
      for (const s of heroS) {
        if (reduced) s.finish();
        else if (heroIntroText) s.play(t0 / 1000 + 0.13);
        s.tick(now / 1000);
      }
      if (heroP) heroP.style.opacity = String(clamp01((t - 0.97) / 0.33));
      if (heroCta)
        heroCta.style.clipPath = `inset(0 ${(1 - ease((t - 0.83) / 0.3)) * 100}% 0 0 round 999px)`;
      if (heroCta2) heroCta2.style.opacity = String(clamp01((t - 1.17) / 0.13));
      if (blocks.hero) {
        blocks.hero.style.transform = `translateY(${-f.text.heroOut * 0.75 * vh}px)`;
        blocks.hero.style.opacity = String(1 - f.text.heroOut);
        blocks.hero.style.visibility = f.text.heroOut >= 1 ? "hidden" : "visible";
      }

      // Sections B and C scramble in at their trigger, reset when scrolled back above it.
      const section = (
        key: "b" | "c",
        el: HTMLElement | null,
        list: Scramble[],
        out: number,
        extra: HTMLElement[],
      ) => {
        if (!el) return;
        const on = tau >= TEXT_TRIGGERS[key];
        if (on && !sectionOn[key]) {
          list.forEach((s) => (reduced ? s.finish() : s.play(now / 1000)));
          sectionOn[key] = true;
          el.dataset.shownAt = String(now);
        } else if (!on && sectionOn[key]) {
          list.forEach((s) => s.hide());
          sectionOn[key] = false;
        }
        list.forEach((s) => s.tick(now / 1000));
        const since = sectionOn[key] ? (now - Number(el.dataset.shownAt)) / 1000 : 0;
        for (const e of extra)
          e.style.opacity = sectionOn[key] ? String(reduced ? 1 : clamp01(since / 0.35)) : "0";
        el.style.transform = `translateY(${-out * 0.35 * vh}px)`;
        el.style.opacity = String(1 - out);
        el.style.visibility = on && out < 1 ? "visible" : "hidden";
      };
      section("b", blocks.b, bS, f.text.bOut, bFades);
      section("c", blocks.c, cS, f.text.cOut, []);

      if (dashEl) {
        const p = f.text.dash;
        dashEl.style.opacity = String(f.text.dashFade);
        dashEl.style.transform = `translateY(${(1 - p) * 0.62 * vh}px) rotateX(${48 * (1 - p)}deg)`;
        dashEl.style.visibility = f.text.dashFade > 0 ? "visible" : "hidden";
        dashEl.style.pointerEvents = p > 0.85 ? "auto" : "none";
      }

      // Render only while the stage is on screen.
      if (renderer && rect.bottom > 0) {
        renderer.render(f, (now - t0) / 1000, { portrait });
        if (!checkedGl) {
          checkedGl = true;
          const e = renderer.glError();
          if (e) canvas.dataset.glError = `gl error 0x${e.toString(16)}`;
        }
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      renderer?.dispose();
    };
  }, []);

  return (
    <div ref={trackRef} className="fs-track" style={{ height: "496vh" }}>
      <div ref={stageRef} className="fs-stage">
        <canvas ref={canvasRef} className="fs-canvas" aria-hidden="true" />

        <Block name="hero" className="fs-hero">
          <Eyebrow>Zero-knowledge privacy</Eyebrow>
          <Heading as="h1" lines={["Privacy, Proven.", "For Every EVM Network"]} />
          <p data-fade="p" className="fs-p">
            Open, non-custodial privacy infrastructure. Zero-knowledge proofs keep details
            confidential; bounded pools, public exits and transparent roles keep it accountable.
          </p>
          <div className="fs-ctas">
            <a href="/app" data-fade="cta" className="fs-btn fs-btn-light">
              Open app
              <span className="fs-plus" aria-hidden="true">
                <Plus />
              </span>
            </a>
            <a href="#security" data-fade="cta2" className="fs-btn fs-btn-dark">
              Security model
            </a>
          </div>
        </Block>

        <Block name="b" className="fs-b">
          <Eyebrow>About the protocol</Eyebrow>
          <Heading as="h2" lines={["One Protocol.", "Bounded, Accountable Privacy."]} />
          <p data-fade="p" className="fs-p">
            Deposits, association-set proofs and partial withdrawals in a single non-custodial pool
            — with deposit caps, fail-closed screening and a public ragequit exit for every
            depositor.
          </p>
        </Block>

        <Block name="c" className="fs-c">
          <Eyebrow>The solution</Eyebrow>
          <Heading as="h2" lines={["Confidential by Default.", "Accountable by Design."]} />
        </Block>

        <div className="fs-dash-wrap">
          <div data-dash className="fs-dash-anim">
            {dashboard}
            <a href="/app" className="fs-dash-open">
              Open the live app <ArrowRight aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
