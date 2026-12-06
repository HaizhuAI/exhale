import type { RainSimulation } from './RainSimulation';

const QUAD_VERTS = new Float32Array([
  -1, -1, 0, 0,
  1, -1, 1, 0,
  -1, 1, 0, 1,
  1, 1, 1, 1,
]);

const VERT_SRC = `
attribute vec2 a_pos;
attribute vec2 a_uv;
varying vec2 v_uv;
void main() {
  v_uv = a_uv;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const BLUR_FRAG_SRC = `
precision mediump float;
uniform sampler2D u_tex;
uniform vec2 u_dir;
varying vec2 v_uv;

void main() {
  vec4 sum = vec4(0.0);
  sum += texture2D(u_tex, v_uv - 4.0 * u_dir) * 0.051;
  sum += texture2D(u_tex, v_uv - 3.0 * u_dir) * 0.0918;
  sum += texture2D(u_tex, v_uv - 2.0 * u_dir) * 0.12245;
  sum += texture2D(u_tex, v_uv - 1.0 * u_dir) * 0.1531;
  sum += texture2D(u_tex, v_uv) * 0.1633;
  sum += texture2D(u_tex, v_uv + 1.0 * u_dir) * 0.1531;
  sum += texture2D(u_tex, v_uv + 2.0 * u_dir) * 0.12245;
  sum += texture2D(u_tex, v_uv + 3.0 * u_dir) * 0.0918;
  sum += texture2D(u_tex, v_uv + 4.0 * u_dir) * 0.051;
  gl_FragColor = sum;
}
`;

const RAIN_FRAG_SRC = `
precision mediump float;

uniform sampler2D u_bgSharp;
uniform sampler2D u_bgMid;
uniform sampler2D u_bgBlur;
uniform sampler2D u_dropMap;
uniform sampler2D u_trailMap;

uniform vec2 u_coverScale;
uniform vec2 u_parallax;
uniform float u_audio;
uniform float u_time;

varying vec2 v_uv;

vec2 toCoverUv(vec2 uv) {
  vec2 centered = (uv - 0.5) * u_coverScale + 0.5 + u_parallax;
  return clamp(centered, vec2(0.002), vec2(0.998));
}

void main() {
  vec2 bgUv = toCoverUv(v_uv);

  vec4 drop = texture2D(u_dropMap, v_uv);
  float trail = clamp(texture2D(u_trailMap, v_uv).r, 0.0, 1.0);

  vec2 n = (drop.rg - 0.5) * 2.0;
  float dome = drop.b;
  float nLen = length(n);
  float dropMask = smoothstep(0.04, 0.22, max(dome * 1.15, nLen * 0.95));

  vec3 sharpBg = texture2D(u_bgSharp, bgUv).rgb;
  vec3 midBg = texture2D(u_bgMid, bgUv).rgb;
  vec3 blurBg = texture2D(u_bgBlur, bgUv).rgb;

  // Chilled misty glass outside wiped trails -> reveals soft clearer wet glass along drop streaks
  vec3 paneBase = mix(blurBg, mix(blurBg, midBg, 0.72), trail);
  float frostMist = (1.0 - trail) * 0.055;
  vec3 coolFrostTint = vec3(0.46, 0.58, 0.72);
  vec3 glassColor = mix(paneBase, coolFrostTint, frostMist);

  // Subtle wet trail micro-sheen
  glassColor += vec3(0.025, 0.04, 0.06) * trail * (1.0 - dropMask);

  // Optical lens refraction inside water beads + gentle chromatic dispersion
  vec2 refractShift = n * (0.052 + dome * 0.044);
  vec2 refractUv = toCoverUv(v_uv - refractShift);
  vec2 disp = n * 0.0026 * clamp(dome * 1.4, 0.2, 1.0);

  vec3 sharpRefract;
  sharpRefract.r = texture2D(u_bgSharp, clamp(refractUv - disp, 0.002, 0.998)).r;
  sharpRefract.g = texture2D(u_bgSharp, refractUv).g;
  sharpRefract.b = texture2D(u_bgSharp, clamp(refractUv + disp, 0.002, 0.998)).b;

  vec3 midRefract = texture2D(u_bgMid, refractUv).rgb;
  vec3 dropInterior = mix(midRefract, sharpRefract, smoothstep(0.08, 0.55, dome));

  // Cool meniscus rim darkening so water beads integrate physically into the glass
  float rimShadow = smoothstep(0.15, 0.96, nLen) * (1.0 - dome * 0.45);
  dropInterior *= 1.0 - rimShadow * 0.24;

  // Diffuse Fresnel + sky catchlight from upper-left dusk sky & lower-right internal caustic
  vec3 surfN = normalize(vec3(n.x, n.y, max(0.24, sqrt(max(0.0, 1.0 - min(0.96, dot(n, n)))))));
  vec3 skyDir = normalize(vec3(-0.38, 0.68, 0.62));
  float specTop = pow(max(0.0, dot(surfN, skyDir)), 14.0);
  float causticBottom = pow(max(0.0, dot(surfN, normalize(vec3(0.24, -0.78, 0.56)))), 7.0);
  float fresnel = pow(1.0 - surfN.z, 2.4);

  float shimmer = 0.9 + 0.1 * sin(u_time * 1.1 + v_uv.y * 8.0) + u_audio * 0.25;
  vec3 dropLit = dropInterior
    + vec3(0.72, 0.85, 1.0) * specTop * 0.42 * shimmer
    + vec3(0.45, 0.62, 0.82) * causticBottom * 0.18
    + vec3(0.55, 0.7, 0.88) * fresnel * 0.12;

  vec3 combined = mix(glassColor, dropLit, dropMask);

  // Restrained blue-hour dusk tonal balance & readability vignette
  float vig = smoothstep(1.25, 0.35, length((v_uv - 0.5) * vec2(1.1, 1.0)));
  combined *= mix(0.78, 1.0, vig);
  combined = mix(combined, vec3(0.03, 0.05, 0.09), 0.12);

  gl_FragColor = vec4(combined, 1.0);
}
`;

function createDropSprite(size: number, elongated: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const img = ctx.createImageData(size, size);
  const half = size / 2;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let dx = (px + 0.5 - half) / half;
      let dy = (py + 0.5 - half) / half;

      if (elongated) {
        // Taper upper tail gently while keeping heavy rounded bottom belly
        const widthTaper = dy < 0 ? 1 - dy * 0.34 : 1 + dy * 0.06;
        dx *= widthTaper;
      }

      const r = Math.hypot(dx, dy);
      const o = (py * size + px) * 4;
      if (r >= 0.98) {
        img.data[o] = 128;
        img.data[o + 1] = 128;
        img.data[o + 2] = 0;
        img.data[o + 3] = 0;
        continue;
      }

      const alpha = r < 0.84 ? 1 : Math.max(0, 1 - (r - 0.84) / 0.14);
      const curve = Math.pow(Math.max(0, 1 - r * r), 0.32);
      const nx = Math.max(-1, Math.min(1, dx * 0.94));
      const ny = Math.max(-1, Math.min(1, -dy * 0.94));

      img.data[o] = Math.max(0, Math.min(255, Math.round(128 + nx * 124)));
      img.data[o + 1] = Math.max(0, Math.min(255, Math.round(128 + ny * 124)));
      img.data[o + 2] = Math.max(0, Math.min(255, Math.round(curve * 255)));
      img.data[o + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  return c;
}

function createTrailSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.5)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('WebGL createShader failed');
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'unknown shader error';
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

function linkProgram(gl: WebGLRenderingContext, vertSrc: string, fragSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('WebGL createProgram failed');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog) || 'unknown link error';
    gl.deleteProgram(prog);
    throw new Error(info);
  }
  return prog;
}

function createLinearTexture(gl: WebGLRenderingContext): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error('WebGL createTexture failed');
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

export class RainRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGLRenderingContext;
  private readonly quadBuf: WebGLBuffer;
  private readonly blurProg: WebGLProgram;
  private readonly rainProg: WebGLProgram;

  private readonly bgSharpTex: WebGLTexture;
  private readonly bgMidTex: WebGLTexture;
  private readonly bgBlurTex: WebGLTexture;
  private readonly tempBlurTex: WebGLTexture;
  private readonly dropTex: WebGLTexture;
  private readonly trailTex: WebGLTexture;
  private readonly blurFbo: WebGLFramebuffer;

  private readonly normalCanvas: HTMLCanvasElement;
  private readonly normalCtx: CanvasRenderingContext2D;
  private readonly trailCanvas: HTMLCanvasElement;
  private readonly trailCtx: CanvasRenderingContext2D;

  private readonly beadSprite: HTMLCanvasElement;
  private readonly tearSprite: HTMLCanvasElement;
  private readonly trailSprite: HTMLCanvasElement;

  private bgImageAspect = 16 / 9;
  private bgReady = false;
  private viewportW = 1440;
  private viewportH = 900;
  private simTexW = 540;
  private simTexH = 338;
  private blurW = 768;
  private blurH = 432;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      throw new Error('WebGL context unavailable');
    }
    this.gl = gl;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);

    const buf = gl.createBuffer();
    if (!buf) throw new Error('WebGL createBuffer failed');
    this.quadBuf = buf;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, QUAD_VERTS, gl.STATIC_DRAW);

    this.blurProg = linkProgram(gl, VERT_SRC, BLUR_FRAG_SRC);
    this.rainProg = linkProgram(gl, VERT_SRC, RAIN_FRAG_SRC);

    this.bgSharpTex = createLinearTexture(gl);
    this.bgMidTex = createLinearTexture(gl);
    this.bgBlurTex = createLinearTexture(gl);
    this.tempBlurTex = createLinearTexture(gl);
    this.dropTex = createLinearTexture(gl);
    this.trailTex = createLinearTexture(gl);

    const fbo = gl.createFramebuffer();
    if (!fbo) throw new Error('WebGL createFramebuffer failed');
    this.blurFbo = fbo;

    // Seed fallback dark slate pixel until scene image finishes loading
    const seedPixel = new Uint8Array([12, 18, 30, 255]);
    for (const tex of [this.bgSharpTex, this.bgMidTex, this.bgBlurTex, this.tempBlurTex]) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, seedPixel);
    }

    this.normalCanvas = document.createElement('canvas');
    this.trailCanvas = document.createElement('canvas');
    this.resizeSimCanvases(this.viewportW, this.viewportH);

    const nCtx = this.normalCanvas.getContext('2d');
    const tCtx = this.trailCanvas.getContext('2d');
    if (!nCtx || !tCtx) throw new Error('2D context unavailable');
    this.normalCtx = nCtx;
    this.trailCtx = tCtx;

    this.beadSprite = createDropSprite(64, false);
    this.tearSprite = createDropSprite(64, true);
    this.trailSprite = createTrailSprite(48);
  }

  private resizeSimCanvases(viewW: number, viewH: number): void {
    const aspect = Math.max(0.4, viewW / Math.max(1, viewH));
    const targetW = viewW < 768 ? 360 : 540;
    const targetH = Math.max(240, Math.min(640, Math.round(targetW / aspect)));
    this.simTexW = targetW;
    this.simTexH = targetH;
    this.normalCanvas.width = targetW;
    this.normalCanvas.height = targetH;
    this.trailCanvas.width = targetW;
    this.trailCanvas.height = targetH;
  }

  resize(width: number, height: number, dpr: number): void {
    if (this.disposed) return;
    this.viewportW = Math.max(1, width);
    this.viewportH = Math.max(1, height);
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.resizeSimCanvases(width, height);
  }

  setBackgroundImage(img: HTMLImageElement): void {
    if (this.disposed) return;
    const gl = this.gl;
    this.bgImageAspect = Math.max(0.4, img.naturalWidth / Math.max(1, img.naturalHeight));

    gl.bindTexture(gl.TEXTURE_2D, this.bgSharpTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

    this.blurW = Math.min(768, Math.max(256, img.naturalWidth >> 1));
    this.blurH = Math.min(432, Math.max(144, img.naturalHeight >> 1));

    for (const tex of [this.tempBlurTex, this.bgMidTex, this.bgBlurTex]) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        this.blurW,
        this.blurH,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
    }

    // Build light blur (`bgMidTex`, 1 pass) & deep bokeh blur (`bgBlurTex`, 3 passes)
    this.runBlurPass(this.bgSharpTex, this.tempBlurTex, 1.5 / this.blurW, 0);
    this.runBlurPass(this.tempBlurTex, this.bgMidTex, 0, 1.5 / this.blurH);

    this.runBlurPass(this.bgMidTex, this.tempBlurTex, 3.0 / this.blurW, 0);
    this.runBlurPass(this.tempBlurTex, this.bgBlurTex, 0, 3.0 / this.blurH);
    this.runBlurPass(this.bgBlurTex, this.tempBlurTex, 4.5 / this.blurW, 0);
    this.runBlurPass(this.tempBlurTex, this.bgBlurTex, 0, 4.5 / this.blurH);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.bgReady = true;
  }

  private runBlurPass(
    srcTex: WebGLTexture,
    dstTex: WebGLTexture,
    dx: number,
    dy: number,
  ): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.blurFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dstTex, 0);
    gl.viewport(0, 0, this.blurW, this.blurH);

    gl.useProgram(this.blurProg);
    this.bindQuadAttributes(this.blurProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.uniform1i(gl.getUniformLocation(this.blurProg, 'u_tex'), 0);
    gl.uniform2f(gl.getUniformLocation(this.blurProg, 'u_dir'), dx, dy);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private bindQuadAttributes(prog: WebGLProgram): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    const posLoc = gl.getAttribLocation(prog, 'a_pos');
    const uvLoc = gl.getAttribLocation(prog, 'a_uv');
    gl.enableVertexAttribArray(posLoc);
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);
  }

  render(sim: RainSimulation, timeSec: number, audioEnergy: number, parallaxX: number, parallaxY: number): void {
    if (this.disposed) return;

    // 1. Update offscreen droplet normal map + cleared wet trail mask
    const nCtx = this.normalCtx;
    const tCtx = this.trailCtx;
    const sw = this.simTexW;
    const sh = this.simTexH;

    nCtx.globalAlpha = 1;
    nCtx.fillStyle = 'rgb(128, 128, 0)';
    nCtx.fillRect(0, 0, sw, sh);

    // Paint fine mist micro-beads
    for (let i = 0; i < sim.microBeads.length; i++) {
      const m = sim.microBeads[i];
      if (!m.alive) continue;
      const d = m.r * sh * 2.1;
      nCtx.globalAlpha = m.alpha;
      nCtx.drawImage(this.beadSprite, m.x * sw - d * 0.5, m.y * sh - d * 0.5, d, d);
    }

    // Paint dynamic droplets
    nCtx.globalAlpha = 1;
    for (let i = 0; i < sim.drops.length; i++) {
      const drop = sim.drops[i];
      if (!drop.alive) continue;
      const dw = drop.r * sh * 2.15 * drop.spreadX;
      const dh = drop.r * sh * 2.15 * drop.spreadY;
      const sprite = drop.sliding || drop.r > 0.0076 ? this.tearSprite : this.beadSprite;
      nCtx.drawImage(sprite, drop.x * sw - dw * 0.5, drop.y * sh - dh * 0.5, dw, dh);
    }

    // Paint smooth cleared trail mask
    tCtx.globalAlpha = 1;
    tCtx.fillStyle = '#000000';
    tCtx.fillRect(0, 0, sw, sh);
    for (let i = 0; i < sim.trails.length; i++) {
      const tr = sim.trails[i];
      const life = Math.max(0, 1 - tr.age / tr.maxAge);
      const size = tr.r * sh * 2.4;
      tCtx.globalAlpha = life * life;
      tCtx.drawImage(this.trailSprite, tr.x * sw - size * 0.5, tr.y * sh - size * 0.5, size, size);
    }

    // 2. Upload maps & draw final optical composite
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    gl.useProgram(this.rainProg);
    this.bindQuadAttributes(this.rainProg);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.bgSharpTex);
    gl.uniform1i(gl.getUniformLocation(this.rainProg, 'u_bgSharp'), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.bgMidTex);
    gl.uniform1i(gl.getUniformLocation(this.rainProg, 'u_bgMid'), 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.bgBlurTex);
    gl.uniform1i(gl.getUniformLocation(this.rainProg, 'u_bgBlur'), 2);

    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.dropTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.normalCanvas);
    gl.uniform1i(gl.getUniformLocation(this.rainProg, 'u_dropMap'), 3);

    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this.trailTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.trailCanvas);
    gl.uniform1i(gl.getUniformLocation(this.rainProg, 'u_trailMap'), 4);

    // Cover aspect ratio scaling so backdrop fills container without stretching
    const viewAspect = this.viewportW / Math.max(1, this.viewportH);
    const scaleX = viewAspect < this.bgImageAspect ? viewAspect / this.bgImageAspect : 1;
    const scaleY = viewAspect > this.bgImageAspect ? this.bgImageAspect / viewAspect : 1;

    gl.uniform2f(gl.getUniformLocation(this.rainProg, 'u_coverScale'), scaleX, scaleY);
    gl.uniform2f(gl.getUniformLocation(this.rainProg, 'u_parallax'), parallaxX, parallaxY);
    gl.uniform1f(gl.getUniformLocation(this.rainProg, 'u_audio'), audioEnergy);
    gl.uniform1f(gl.getUniformLocation(this.rainProg, 'u_time'), timeSec);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  get isBackgroundReady(): boolean {
    return this.bgReady;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    gl.deleteBuffer(this.quadBuf);
    gl.deleteProgram(this.blurProg);
    gl.deleteProgram(this.rainProg);
    gl.deleteTexture(this.bgSharpTex);
    gl.deleteTexture(this.bgMidTex);
    gl.deleteTexture(this.bgBlurTex);
    gl.deleteTexture(this.tempBlurTex);
    gl.deleteTexture(this.dropTex);
    gl.deleteTexture(this.trailTex);
    gl.deleteFramebuffer(this.blurFbo);
  }
}
