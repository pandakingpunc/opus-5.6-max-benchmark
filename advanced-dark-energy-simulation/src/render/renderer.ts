import {
  AVERAGE_FS,
  DOWN_FS,
  FIELD_FS,
  FINAL_FS,
  FULLSCREEN_VS,
  GALAXY_FS,
  GALAXY_VS,
  MATTER_FS,
  MATTER_VS,
  RESOLVE_FS,
  UP_FS,
} from "./shaders";
import type { CameraFrame } from "./camera";

export interface ViewState {
  /** Büyüme çarpanı: hangi yapı anı gösterilecek */
  D: number;
  a: number;
  scale: number;
  boundScale: number;
  boundRadius: number;
  /** log10(ρm / |1+3w|ρde) */
  balance: number;
  /** Karanlık enerjinin toplam yoğunluktaki payı */
  push: number;
  /** Kutu birimi */
  horizon: number;
  temperature: number;
  glow: number;
  starlight: number;
  starAge: number;
  white: number;
  black: number;
}

export interface FrameRequest {
  views: ViewState[];
  /** Karşılaştırma bölücüsü, 0…1 */
  split: number;
  camera: CameraFrame;
  seconds: number;
  /** Sahne durağan: kareleri biriktirerek netleştir */
  still: boolean;
  plate: boolean;
}

interface Snapshot {
  tex: WebGLTexture;
  scale: number;
  focus: [number, number, number];
}

interface Target {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
  w: number;
  h: number;
}

class Program {
  readonly id: WebGLProgram;
  private readonly loc = new Map<string, WebGLUniformLocation | null>();
  constructor(
    private readonly gl: WebGL2RenderingContext,
    vs: string,
    fs: string,
  ) {
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const p = gl.createProgram()!;
    const v = compile(gl.VERTEX_SHADER, vs);
    const f = compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(v) || gl.getShaderInfoLog(f) || gl.getProgramInfoLog(p) || "shader");
    }
    gl.deleteShader(v);
    gl.deleteShader(f);
    this.id = p;
  }
  use() {
    this.gl.useProgram(this.id);
    return this;
  }
  at(name: string) {
    let l = this.loc.get(name);
    if (l === undefined) {
      l = this.gl.getUniformLocation(this.id, name);
      this.loc.set(name, l);
    }
    return l;
  }
  f(name: string, x: number) {
    this.gl.uniform1f(this.at(name), x);
    return this;
  }
  f2(name: string, x: number, y: number) {
    this.gl.uniform2f(this.at(name), x, y);
    return this;
  }
  f3(name: string, v: ArrayLike<number>) {
    this.gl.uniform3f(this.at(name), v[0], v[1], v[2]);
    return this;
  }
  f4(name: string, x: number, y: number, z: number, w: number) {
    this.gl.uniform4f(this.at(name), x, y, z, w);
    return this;
  }
  i(name: string, x: number) {
    this.gl.uniform1i(this.at(name), x);
    return this;
  }
}

const BLOOM_LEVELS = 6;
const HAZE_LEVELS = 4;

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  readonly software: boolean;
  count = 300_000;
  width = 1;
  height = 1;
  dpr = 1;

  private readonly pField: Program;
  private readonly pMatter: Program;
  private readonly pGalaxy: Program;
  private readonly pResolve: Program;
  private readonly pAverage: Program;
  private readonly pDown: Program;
  private readonly pUp: Program;
  private readonly pFinal: Program;
  private readonly empty: WebGLVertexArrayObject;
  private readonly galVao: WebGLVertexArrayObject;
  private readonly galBuf: WebGLBuffer;
  private galaxies = 0;

  private mesh = 0;
  private stepD = 1;
  private logRange = 4;
  private snaps: Snapshot[] = [];
  private fields: { tex: WebGLTexture; fbos: WebGLFramebuffer[]; key: string }[] = [];
  private readonly focus: [number[], number[]] = [
    [0.5, 0.5, 0.5],
    [0.5, 0.5, 0.5],
  ];

  private accum!: Target;
  private hist: Target[] = [];
  private scene!: Target;
  private bloom: Target[] = [];
  private bloomUp: Target[] = [];
  private haze: Target[] = [];
  private hazeUp: Target[] = [];
  private stillFrames = 0;
  private stillKey = "";

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("webgl2");
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) {
      throw new Error("float-target");
    }
    this.gl = gl;
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
    this.software = /swiftshader|llvmpipe|software|basic render/i.test(name);

    this.pField = new Program(gl, FULLSCREEN_VS, FIELD_FS);
    this.pMatter = new Program(gl, MATTER_VS, MATTER_FS);
    this.pGalaxy = new Program(gl, GALAXY_VS, GALAXY_FS);
    this.pResolve = new Program(gl, FULLSCREEN_VS, RESOLVE_FS);
    this.pAverage = new Program(gl, FULLSCREEN_VS, AVERAGE_FS);
    this.pDown = new Program(gl, FULLSCREEN_VS, DOWN_FS);
    this.pUp = new Program(gl, FULLSCREEN_VS, UP_FS);
    this.pFinal = new Program(gl, FULLSCREEN_VS, FINAL_FS);
    this.empty = gl.createVertexArray()!;
    this.galVao = gl.createVertexArray()!;
    this.galBuf = gl.createBuffer()!;
    gl.bindVertexArray(this.galVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.galBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(this.empty);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }

  // ------------------------------------------------------------- simülasyon

  beginSimulation(mesh: number, stepD: number, logRange: number) {
    const gl = this.gl;
    for (const s of this.snaps) gl.deleteTexture(s.tex);
    this.snaps = [];
    this.stepD = stepD;
    this.logRange = logRange;
    this.galaxies = 0;
    if (mesh !== this.mesh) {
      for (const f of this.fields) {
        gl.deleteTexture(f.tex);
        f.fbos.forEach((b) => gl.deleteFramebuffer(b));
      }
      this.fields = [];
      this.mesh = mesh;
      for (let i = 0; i < 2; i++) {
        const tex = this.volume(gl.LINEAR);
        gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, mesh, mesh, mesh);
        const fbos: WebGLFramebuffer[] = [];
        for (let z = 0; z < mesh; z += 4) {
          const fbo = gl.createFramebuffer()!;
          gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
          for (let k = 0; k < 4; k++) {
            gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, tex, 0, z + k);
          }
          gl.drawBuffers([0, 1, 2, 3].map((k) => gl.COLOR_ATTACHMENT0 + k));
          fbos.push(fbo);
        }
        this.fields.push({ tex, fbos, key: "" });
      }
    }
    for (const f of this.fields) f.key = "";
    this.stillKey = "";
  }

  addSnapshot(data: Int8Array, scale: number, focus: [number, number, number]) {
    const gl = this.gl;
    const n = this.mesh;
    const tex = this.volume(gl.NEAREST);
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8_SNORM, n, n, n);
    gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, n, n, n, gl.RGBA, gl.BYTE, data);
    this.snaps.push({ tex, scale, focus });
    this.stillKey = "";
  }

  setGalaxies(data: Float32Array) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.galBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    this.galaxies = data.length / 4;
  }

  /** Hesaplanmış en ileri büyüme anı */
  get readyD() {
    return Math.max(0, this.snaps.length - 1) * this.stepD;
  }

  private volume(filter: number) {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_3D, tex);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
    return tex;
  }

  /** D anındaki yer değiştirme alanını 3B dokuya yazar */
  private updateField(slot: 0 | 1, D: number) {
    const gl = this.gl;
    const last = this.snaps.length - 1;
    const x = Math.min(Math.max(D / this.stepD, 0), last);
    const field = this.fields[slot];
    const key = `${x.toFixed(5)}/${last}`;
    if (field.key === key) return;
    field.key = key;
    const k = Math.max(0, Math.min(Math.floor(x), last - 1));
    const u = x - k;
    const u2 = u * u;
    const u3 = u2 * u;
    let wa = -0.5 * u + u2 - 0.5 * u3;
    let wb = 1 - 2.5 * u2 + 1.5 * u3;
    let wc = 0.5 * u + 2 * u2 - 1.5 * u3;
    let wd = -0.5 * u2 + 0.5 * u3;
    if (k < 1) {
      wb += 2 * wa;
      wc -= wa;
      wa = 0;
    }
    if (k + 2 > last) {
      wc += 2 * wd;
      wb -= wd;
      wd = 0;
    }
    const at = (i: number) => this.snaps[Math.max(0, Math.min(last, i))];
    const s = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    const w = [wa, wb, wc, wd];
    for (let c = 0; c < 3; c++) this.focus[slot][c] = s.reduce((sum, q, i) => sum + q.focus[c] * w[i], 0);

    const p = this.pField.use();
    s.forEach((q, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_3D, q.tex);
      p.i(`uS${i}`, i);
    });
    p.f4("uWeight", wa, wb, wc, wd)
      .f4("uAmp", s[0].scale, s[1].scale, s[2].scale, s[3].scale)
      .f("uLogRange", this.logRange);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.empty);
    gl.viewport(0, 0, this.mesh, this.mesh);
    field.fbos.forEach((fbo, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      p.i("uLayer", i * 4);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
  }

  // ------------------------------------------------------------------ hedefler

  private target(w: number, h: number): Target {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  }

  resize(cssW: number, cssH: number, dpr: number) {
    const gl = this.gl;
    // İç çözünürlüğü ~2,8 MP ile sınırla
    const cap = Math.min(1, Math.sqrt(2.8e6 / (cssW * cssH * dpr * dpr)));
    const w = Math.max(2, Math.round(cssW * dpr * cap));
    const h = Math.max(2, Math.round(cssH * dpr * cap));
    this.dpr = dpr * cap;
    if (w === this.width && h === this.height && this.accum) return;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
    const old = [this.accum, this.scene, ...this.hist, ...this.bloom, ...this.bloomUp, ...this.haze, ...this.hazeUp];
    for (const t of old) {
      if (!t) continue;
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    this.accum = this.target(w, h);
    this.scene = this.target(w, h);
    this.hist = [this.target(w, h), this.target(w, h)];
    const chain = (levels: number) =>
      Array.from({ length: levels }, (_, i) =>
        this.target(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))),
      );
    this.bloom = chain(BLOOM_LEVELS);
    this.bloomUp = chain(BLOOM_LEVELS - 1);
    this.haze = chain(HAZE_LEVELS);
    this.hazeUp = chain(HAZE_LEVELS - 1);
    this.stillKey = "";
  }

  private bind2D(unit: number, tex: WebGLTexture) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
  }

  private quad(t: Target | null) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, t ? t.w : this.width, t ? t.h : this.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** Aşağı-yukarı örnekleme zinciri; sonucu ilk "yukarı" düzeyde döner */
  private blur(src: Target, down: Target[], up: Target[], spread: number, clamp: number): Target {
    const gl = this.gl;
    const pd = this.pDown.use();
    pd.i("uTex", 0).f("uClamp", clamp);
    let prev = src;
    for (const d of down) {
      this.bind2D(0, prev.tex);
      pd.f2("uTexel", 1 / prev.w, 1 / prev.h);
      this.quad(d);
      prev = d;
    }
    const pu = this.pUp.use();
    pu.i("uTex", 0);
    for (let i = up.length - 1; i >= 0; i--) {
      this.bind2D(0, down[i].tex);
      pu.f2("uTexel", 1 / down[i].w, 1 / down[i].h).f("uGain", 1 - spread);
      this.quad(up[i]);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      this.bind2D(0, prev.tex);
      pu.f2("uTexel", 1 / prev.w, 1 / prev.h).f("uGain", spread);
      this.quad(up[i]);
      gl.disable(gl.BLEND);
      prev = up[i];
    }
    return prev;
  }

  // -------------------------------------------------------------------- çizim

  private setPlacement(p: Program, slot: 0 | 1, v: ViewState, cam: CameraFrame) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, this.fields[slot].tex);
    p.i("uField", 0);
    gl.uniformMatrix4fv(p.at("uVP"), false, cam.viewProj);
    p.f3("uFocus", this.focus[slot])
      .f("uScale", v.scale)
      .f("uBoundScale", v.boundScale)
      .f("uBoundRadius", v.boundRadius)
      .f("uHorizon", Math.min(v.horizon, 1e4))
      .f("uFocal", (0.5 * this.height) / cam.tanY);
  }

  render(req: FrameRequest) {
    const gl = this.gl;
    if (gl.isContextLost() || !this.accum || this.snaps.length === 0) return;
    const { views, camera: cam } = req;
    const dual = views.length > 1;
    const splitPx = dual ? Math.round(req.split * this.width) : this.width;

    gl.disable(gl.SCISSOR_TEST);
    views.forEach((v, i) => this.updateField(i as 0 | 1, v.D));

    // --- karanlık madde: sütun yoğunluğu
    const key = req.still
      ? [cam.key, splitPx, this.count, ...views.map((v) => `${v.D.toFixed(5)},${v.scale.toFixed(5)},${v.balance.toFixed(4)},${v.horizon.toFixed(4)}`)].join("|")
      : "";
    if (!req.still || key !== this.stillKey) this.stillFrames = 0;
    this.stillKey = key;
    const refine = this.stillFrames < 90;

    let density = this.accum;
    if (refine) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.accum.fbo);
      gl.viewport(0, 0, this.width, this.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(this.empty);
      const p = this.pMatter.use();
      const count = dual ? Math.round(this.count * 0.62) : this.count;
      views.forEach((v, i) => {
        if (dual) {
          gl.enable(gl.SCISSOR_TEST);
          if (i === 0) gl.scissor(0, 0, splitPx, this.height);
          else gl.scissor(splitPx, 0, this.width - splitPx, this.height);
        }
        this.setPlacement(p, i as 0 | 1, v, cam);
        p.f("uCount", count)
          .f("uJitter", 0.9 * Math.pow(count, -1 / 3))
          .f("uBalance", v.balance)
          .f2("uPx", Math.max(1, 1.15 * this.dpr), 9 * this.dpr)
          .f2("uFog", cam.distance - 0.5 * v.scale, cam.distance + 0.5 * v.scale);
        gl.uniform1ui(p.at("uOffset"), (this.stillFrames * count) >>> 0);
        gl.drawArrays(gl.POINTS, 0, count);
      });
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      if (req.still) {
        const [a, b] = this.hist;
        const pa = this.pAverage.use();
        this.bind2D(0, a.tex);
        this.bind2D(1, this.accum.tex);
        pa.i("uPrev", 0).i("uNew", 1).f("uMix", 1 / (this.stillFrames + 1));
        this.quad(b);
        this.hist = [b, a];
        this.stillFrames++;
        density = b;
      }
    } else {
      density = this.hist[0];
    }

    // --- itme hacmi: yumuşak pus
    gl.bindVertexArray(this.empty);
    const haze = this.blur(density, this.haze, this.hazeUp, 0.62, 1e4);

    // --- renklendirme
    const r = this.pResolve.use();
    this.bind2D(0, density.tex);
    this.bind2D(1, haze.tex);
    r.i("uAccum", 0)
      .i("uHaze", 1)
      .f3("uEye", cam.eye)
      .f3("uRight", cam.right)
      .f3("uUp", cam.up)
      .f3("uFwd", cam.forward)
      .f4("uLens", cam.tanY * cam.aspect, cam.tanY, cam.shiftX, cam.shiftY)
      .f("uSplit", splitPx)
      .f("uSeconds", req.seconds);
    const A = views[0];
    const B = views[1] ?? A;
    const pack = (n: string, v: ViewState) => {
      r.f4(`u${n}0`, v.scale, Math.min(1e3, v.horizon * v.scale), v.glow, v.temperature);
      r.f4(`u${n}1`, v.push, v.white, v.black, v.a);
    };
    pack("A", A);
    pack("B", B);
    this.quad(this.scene);

    // --- gökadalar
    if (this.galaxies > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.bindVertexArray(this.galVao);
      const g = this.pGalaxy.use();
      views.forEach((v, i) => {
        if (v.starlight <= 0) return;
        if (dual) {
          gl.enable(gl.SCISSOR_TEST);
          if (i === 0) gl.scissor(0, 0, splitPx, this.height);
          else gl.scissor(splitPx, 0, this.width - splitPx, this.height);
        }
        this.setPlacement(g, i as 0 | 1, v, cam);
        g.f("uD", v.D)
          .f("uA", v.a)
          .f("uDpr", this.dpr)
          .f("uLight", v.starlight * (1 - v.white) * (1 - v.black))
          .f("uAge", v.starAge)
          .f("uSeconds", req.seconds);
        gl.drawArrays(gl.POINTS, 0, this.galaxies);
      });
      gl.disable(gl.SCISSOR_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(this.empty);
    }

    const glow = this.blur(this.scene, this.bloom, this.bloomUp, 0.6, 12);
    const f = this.pFinal.use();
    this.bind2D(0, this.scene.tex);
    this.bind2D(1, glow.tex);
    f.i("uScene", 0)
      .i("uBloom", 1)
      .f("uBloomGain", 0.42)
      .f("uSeconds", req.seconds)
      .f("uPlate", req.plate ? 1 : 0)
      .f2("uRes", this.width, this.height);
    this.quad(null);
  }

  /** Uzun pozlama ne kadar tamamlandı (0…1) */
  get exposure() {
    return Math.min(1, this.stillFrames / 90);
  }
}
