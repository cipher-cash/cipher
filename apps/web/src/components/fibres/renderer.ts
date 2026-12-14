import {
  BLUR_FS,
  COMPOSITE_FS,
  COPY_FS,
  QUAD_VS,
  SPRITE_FS,
  SPRITE_VS,
  STRAND_FS,
  STRAND_VS,
} from "./shaders";
import { TUBE_PATH, type Frame } from "./story";

type Uniforms = Record<string, number | readonly number[] | Float32Array>;

interface Target {
  fb: WebGLFramebuffer;
  tex: WebGLTexture;
  w: number;
  h: number;
}

const FOV = (30 * Math.PI) / 180;
const CAM_Z = 6;
const SEGMENTS = 96;

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const make = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(`shader: ${gl.getShaderInfoLog(s) ?? "compile failed"}`);
    }
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(`program: ${gl.getProgramInfoLog(p) ?? "link failed"}`);
  }
  return p;
}

class Program {
  private locs = new Map<string, WebGLUniformLocation | null>();
  constructor(
    private gl: WebGL2RenderingContext,
    readonly p: WebGLProgram,
  ) {}
  use(u: Uniforms) {
    const gl = this.gl;
    gl.useProgram(this.p);
    for (const [k, v] of Object.entries(u)) {
      let loc = this.locs.get(k);
      if (loc === undefined) {
        loc = gl.getUniformLocation(this.p, k);
        this.locs.set(k, loc);
      }
      if (loc === null) continue;
      if (typeof v === "number") {
        if (
          k === "uMode" ||
          k === "uKind" ||
          k.startsWith("uTex") ||
          k === "uSharp" ||
          k === "uB4" ||
          k === "uB8"
        ) {
          gl.uniform1i(loc, v);
        } else gl.uniform1f(loc, v);
      } else if (k === "uVP") gl.uniformMatrix4fv(loc, false, v as Float32Array);
      else if (k === "uPath") gl.uniform3fv(loc, v as Float32Array);
      else if (v.length === 2) gl.uniform2fv(loc, v as number[]);
      else if (v.length === 3) gl.uniform3fv(loc, v as number[]);
    }
  }
}

function perspective(fovy: number, aspect: number, near: number, far: number): number[] {
  const f = 1 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  return [
    f / aspect,
    0,
    0,
    0,
    0,
    f,
    0,
    0,
    0,
    0,
    (far + near) * nf,
    -1,
    0,
    0,
    2 * far * near * nf,
    0,
  ];
}

function mul(a: number[], b: number[]): number[] {
  const o = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 4; k++) o[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!;
  return o;
}

export interface Layout {
  portrait: boolean;
}

export class FibreRenderer {
  private gl: WebGL2RenderingContext;
  private strand: Program;
  private sprite: Program;
  private copy: Program;
  private blur: Program;
  private comp: Program;
  private vao: WebGLVertexArrayObject;
  private float: boolean;
  private sharp?: Target;
  private b4?: [Target, Target];
  private b8?: [Target, Target];
  private w = 1;
  private h = 1;
  private dpr = 1;
  private path = new Float32Array(TUBE_PATH.flatMap(([x, y]) => [x, y, 0]));

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      premultipliedAlpha: false,
    });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    this.float = !!gl.getExtension("EXT_color_buffer_float");
    this.strand = new Program(gl, compile(gl, STRAND_VS, STRAND_FS));
    this.sprite = new Program(gl, compile(gl, SPRITE_VS, SPRITE_FS));
    this.copy = new Program(gl, compile(gl, QUAD_VS, COPY_FS));
    this.blur = new Program(gl, compile(gl, QUAD_VS, BLUR_FS));
    this.comp = new Program(gl, compile(gl, QUAD_VS, COMPOSITE_FS));
    this.vao = gl.createVertexArray();
  }

  private target(w: number, h: number): Target {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (this.float)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { fb, tex, w, h };
  }

  private free(t?: Target) {
    if (!t) return;
    this.gl.deleteFramebuffer(t.fb);
    this.gl.deleteTexture(t.tex);
  }

  resize(cssW: number, cssH: number, dpr: number) {
    this.dpr = Math.min(dpr, 1.6);
    const w = Math.max(1, Math.round(cssW * this.dpr));
    const h = Math.max(1, Math.round(cssH * this.dpr));
    if (w === this.w && h === this.h && this.sharp) return;
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.free(this.sharp);
    this.b4?.forEach((t) => this.free(t));
    this.b8?.forEach((t) => this.free(t));
    this.sharp = this.target(w, h);
    const q = (d: number): [Target, Target] => [
      this.target(Math.max(1, w >> d), Math.max(1, h >> d)),
      this.target(Math.max(1, w >> d), Math.max(1, h >> d)),
    ];
    this.b4 = q(2);
    this.b8 = q(3);
  }

  render(f: Frame, time: number, layout: Layout) {
    const gl = this.gl;
    if (!this.sharp || !this.b4 || !this.b8) return;
    const aspect = this.w / this.h;
    const HH = CAM_Z * Math.tan(FOV / 2);
    const HW = HH * aspect;
    const P = layout.portrait;

    // Camera: dolly along -z, yaw about y.
    const camZ = CAM_Z - f.dolly;
    const cy = Math.cos(f.yaw);
    const sy = Math.sin(f.yaw);
    const view = mul(
      [cy, 0, sy, 0, 0, 1, 0, 0, -sy, 0, cy, 0, 0, 0, 0, 1],
      [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -camZ, 1],
    );
    const vp = new Float32Array(mul(perspective(FOV, aspect, 0.05, 60), view));
    const k = camZ / CAM_Z; // world scale of screen-anchored objects
    // Screen fraction → world point on z = 0 through the current camera.
    const tanH = Math.tan(FOV / 2);
    const at = (sx: number, sy2: number): [number, number, number] => {
      const dx = (sx * 2 - 1) * tanH * aspect;
      const dy = (1 - sy2 * 2) * tanH;
      // camera-space ray (dx, dy, -1) rotated back into world space
      const wx = cy * dx - sy;
      const wz = -sy * dx - cy;
      const t = -camZ / wz;
      return [wx * t, dy * t, 0];
    };
    const base = (sx: number, sy2: number): [number, number, number] => [
      (sx - 0.5) * 2 * HW,
      (0.5 - sy2) * 2 * HH,
      0,
    ];

    gl.bindVertexArray(this.vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sharp.fb);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    const common = {
      uVP: vp,
      uRes: [this.w, this.h],
      uDPR: this.dpr,
      uTime: time,
      uHalf: [HW, HH],
    };
    const lenMul = P ? 1.5 : 1;
    const spreadMul = P ? 0.85 : 1;
    const strands = (count: number, u: Uniforms) => {
      this.strand.use({ ...common, uCount: count, ...u });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2, count);
    };
    const sprites = (count: number, u: Uniforms) => {
      this.sprite.use({ ...common, uSprites: count, ...u });
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    };

    // Bokeh
    if (f.bokeh > 0.001) {
      sprites(30, { uKind: 1, uAlpha: f.bokeh, uBokehShift: f.dolly * 0.02 });
    }

    // Hero fan + particle wall
    const h = f.hero;
    if (h.alpha > 0.001 && h.grow > 0) {
      const origin = base(1.0 + h.shift, (P ? 0.36 : 0.55) + h.originY);
      const fan: Uniforms = {
        uMode: 0,
        uOrigin: origin,
        uStemA: origin,
        uStemLen: 0,
        uLen: 2.1 * HW * lenMul,
        uSpread: 2.05 * spreadMul * h.spreadMul,
        uGrow: h.grow,
        uWave: h.wave,
        uCurl: h.curl,
        uDroop: 0.25,
        uLayers: 1,
        uWallX: base(h.wallX + h.shift, 0.5)[0],
        uWallJit: 0.0175 * 2 * HW,
        uWallFloor: h.wallFloor,
        uWallSoft: 0.012 * 2 * HW,
        uDensity: h.density,
        uScale: 1,
        uLens: 1,
      };
      strands(300, {
        ...fan,
        uWidth: 1.15,
        uDof: 2.2,
        uFocus: CAM_Z - f.dolly * 0.9,
        uShown: h.shown,
        uStemAlpha: 1,
        uAlpha: h.alpha,
      });
      if (h.beads > 0.001) {
        sprites(300, {
          ...fan,
          uKind: 0,
          uBeadOn: h.beads,
          uWallBeadFrac: 0.62,
          uMaxPx: P ? 9 : 13,
          uAlpha: h.alpha,
        });
      }
    }

    // Line → node → brush, with its own second wall (W2)
    const b = f.brush;
    if (b.stem > 0 && b.alpha > 0.001) {
      const node = at(b.nodeX, b.nodeY);
      const stemA = at(1.06, b.nodeY);
      const stemLen = Math.hypot(node[0] - stemA[0], node[1] - stemA[1]);
      const fanLen = 1.3 * HW * k * lenMul;
      const grow = (stemLen * b.stem + fanLen * b.reveal) / (stemLen + fanLen);
      const brush: Uniforms = {
        uMode: 0,
        uOrigin: node,
        uStemA: stemA,
        uStemLen: stemLen,
        uLen: fanLen,
        uSpread: b.spread * spreadMul,
        uGrow: grow,
        uWave: 0.08,
        uCurl: 0.2,
        uDroop: b.droop,
        uLayers: 0,
        uWallX: at(b.w2X, 0.5)[0],
        uWallJit: 0.0175 * 2 * HW * k,
        uWallFloor: 1 - b.w2On,
        uWallSoft: (0.25 * (1 - b.w2On) + 0.01) * 2 * HW * k,
        uDensity: 1,
        uScale: k,
        uLens: 0,
      };
      strands(460, {
        ...brush,
        uWidth: b.width * 0.5,
        uDof: 2.2,
        uFocus: camZ + b.focus,
        uShown: 1,
        uStemAlpha: 2.2 / 460,
        uAlpha: b.alpha * 0.42,
      });
      if (b.w2Beads > 0.001) {
        sprites(300, {
          ...brush,
          uKind: 0,
          uBeadOn: b.w2Beads,
          uWallBeadFrac: 0.62,
          uMaxPx: P ? 9 : 13,
          uAlpha: b.alpha,
        });
      }
      if (b.glow > 0.001) {
        sprites(1, { uKind: 2, uGlowP: node, uGlowPx: 46, uAlpha: b.glow * 0.9 });
        sprites(1, { uKind: 2, uGlowP: node, uGlowPx: 150, uAlpha: b.glow * 0.18 });
      }
    }

    // Beam → hourglass → tube
    const m = f.beam;
    if (m.alpha > 0.001 && m.reveal > 0) {
      const s = P ? 0.68 : 1;
      const anchor = at(m.anchorX, 0.5);
      const hourC = at(0.5, P ? 0.34 : 0.42);
      strands(250, {
        uMode: 1,
        uAnchor: anchor,
        uBeamLen: (m.anchorX + 0.2) * 2 * HW * k,
        uHornR: m.hornR * s,
        uRoll: m.roll,
        uHour: m.hour,
        uTwist: m.twist,
        uRingR: m.ringR * s,
        uHourC: hourC,
        uHourH: 0.95 * s,
        uSnap: m.snap,
        uTube: m.tube,
        uTubeT: [-m.tubeDrift * 0.7 * HW * 0.5, -m.tubeDrift * 0.35 * HH, m.tubeZ],
        uTubeS: m.tubeS * s,
        uTubeTilt: m.tubeDrift * 0.9,
        uTubeR: m.tubeR,
        uPath: this.path,
        uGrow: m.reveal,
        uWidth: m.width * (m.hour > 0.5 ? 0.8 : 1),
        uDof: 1.6,
        uFocus: camZ + m.focus,
        uShown: 1,
        uDensity: 1,
        uAlpha: m.alpha,
      });
    }

    // Iris
    const ir = f.iris;
    if (ir.alpha > 0.001) {
      const s = P ? 0.7 : 1;
      strands(720, {
        uMode: 2,
        uIrisC: at(0.5, P ? ir.y - 0.12 : ir.y),
        uRin: ir.rin * s * HH,
        uRout: ir.rout * s * HH,
        uTilt: ir.tilt,
        uWidth: 0.9,
        uDof: 0,
        uFocus: camZ,
        uShown: 1,
        uDensity: 1,
        uAlpha: ir.alpha * 0.8,
      });
      sprites(1, {
        uKind: 2,
        uGlowP: at(0.5, P ? ir.y - 0.12 : ir.y),
        uGlowPx: 60 + 220 * ir.rout,
        uAlpha: ir.alpha * 0.6,
      });
    }

    // Bloom: ¼ and ⅛ resolution, two separable passes each.
    gl.disable(gl.BLEND);
    const pass = (prog: Program, dst: Target | null, u: Uniforms, tex: WebGLTexture[]) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
      gl.viewport(0, 0, dst ? dst.w : this.w, dst ? dst.h : this.h);
      tex.forEach((t, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
      });
      prog.use(u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const blurTwice = ([a, c]: [Target, Target]) => {
      for (let i = 0; i < 2; i++) {
        pass(this.blur, c, { uTex: 0, uDir: [1 / a.w, 0] }, [a.tex]);
        pass(this.blur, a, { uTex: 0, uDir: [0, 1 / a.h] }, [c.tex]);
      }
    };
    pass(this.copy, this.b4[0], { uTex: 0 }, [this.sharp.tex]);
    blurTwice(this.b4);
    pass(this.copy, this.b8[0], { uTex: 0 }, [this.b4[0].tex]);
    blurTwice(this.b8);
    pass(this.comp, null, { uSharp: 0, uB4: 1, uB8: 2 }, [
      this.sharp.tex,
      this.b4[0].tex,
      this.b8[0].tex,
    ]);
  }

  /** First pending GL error code (0 = none); checked once after the first frame. */
  glError(): number {
    return this.gl.getError();
  }

  dispose() {
    this.free(this.sharp);
    this.b4?.forEach((t) => this.free(t));
    this.b8?.forEach((t) => this.free(t));
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
