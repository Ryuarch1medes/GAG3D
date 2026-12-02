/* Mesin 3D kartun mini (WebGL), tanpa library luar. */
(function () {
'use strict';

// ---------- matematika ----------
const M4 = {
  perspective(fov, asp, near, far) {
    const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
  },
  lookAt(e, t) {
    let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2];
    let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
    let xx = zz, xz = -zx; l = Math.hypot(xx, xz) || 1; xx /= l; xz /= l;
    const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
    return new Float32Array([xx, yx, zx, 0, 0, yy, zy, 0, xz, yz, zz, 0,
      -(xx * e[0] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  },
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  ortho(r, t, near, far) {
    return new Float32Array([1 / r, 0, 0, 0, 0, 1 / t, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
  },
  // translasi * rotZ (untuk roda putar)
  spinZ(out, x, y, z, a) {
    const c = Math.cos(a), s = Math.sin(a);
    out.set([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
    return out;
  },
  // translasi * rotY * rotX * skala
  model(out, x, y, z, ry, sx, sy, sz, rx) {
    const c = Math.cos(ry || 0), s = Math.sin(ry || 0), cx = Math.cos(rx || 0), sn = Math.sin(rx || 0);
    sy = sy === undefined ? sx : sy; sz = sz === undefined ? sx : sz;
    out[0] = c * sx; out[1] = 0; out[2] = -s * sx; out[3] = 0;
    out[4] = s * sn * sy; out[5] = cx * sy; out[6] = c * sn * sy; out[7] = 0;
    out[8] = s * cx * sz; out[9] = -sn * sz; out[10] = c * cx * sz; out[11] = 0;
    out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
    return out;
  },
};

// ---------- pembentuk geometri ----------
const cache = {};
function sphereTris(seg, rings) {
  const key = 's' + seg + '_' + rings;
  if (cache[key]) return cache[key];
  const v = (i, j) => {
    const th = i / seg * Math.PI * 2, ph = j / rings * Math.PI;
    const p = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
    return [p, p];
  };
  const out = [];
  for (let i = 0; i < seg; i++) for (let j = 0; j < rings; j++) {
    const a = v(i, j), b = v(i + 1, j), c = v(i + 1, j + 1), d = v(i, j + 1);
    if (j > 0) out.push(a, b, c);
    if (j < rings - 1) out.push(a, c, d);
  }
  return (cache[key] = out);
}
function cylTris(top, seg) {
  const key = 'c' + top + '_' + seg;
  if (cache[key]) return cache[key];
  const out = [], slope = 1 - top;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    const n0 = [c0, slope, s0], n1 = [c1, slope, s1];
    const b0 = [c0, -0.5, s0], b1 = [c1, -0.5, s1], t0 = [c0 * top, 0.5, s0 * top], t1 = [c1 * top, 0.5, s1 * top];
    out.push([b0, n0], [t1, n1], [b1, n1]);
    if (top > 0) {
      out.push([b0, n0], [t0, n0], [t1, n1]);
      out.push([[0, 0.5, 0], [0, 1, 0]], [t1, [0, 1, 0]], [t0, [0, 1, 0]]);
    }
    out.push([[0, -0.5, 0], [0, -1, 0]], [b0, [0, -1, 0]], [b1, [0, -1, 0]]);
  }
  return (cache[key] = out);
}
function boxTris() {
  if (cache.box) return cache.box;
  const out = [];
  const faces = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
  for (const [ax, sg] of faces) {
    const u = (ax + 1) % 3, w = (ax + 2) % 3;
    const pt = (a, b) => { const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = sg * 0.5; p[u] = a * 0.5; p[w] = b * 0.5; n[ax] = sg; return [p, n]; };
    const q = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)];
    if (sg > 0) out.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    else out.push(q[0], q[2], q[1], q[0], q[3], q[2]);
  }
  return (cache.box = out);
}

class Geo {
  constructor() { this.d = []; this.radius = 0; }
  // opt: {p:[x,y,z], s:[sx,sy,sz], r:[rx,ry,rz], c:[r,g,b], w:goyangan}
  add(tris, opt) {
    const p = opt.p || [0, 0, 0], s = opt.s || [1, 1, 1], c = opt.c || [1, 1, 1], w = opt.w || 0;
    const [rx, ry, rz] = opt.r || [0, 0, 0];
    const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    const rot = (x, y, z) => {
      let a = y * cx - z * sx, b = y * sx + z * cx; y = a; z = b;         // X
      a = x * cz - y * sz; b = x * sz + y * cz; x = a; y = b;             // Z
      a = x * cy + z * sy; b = -x * sy + z * cy; return [a, y, b];        // Y
    };
    for (const [v, n] of tris) {
      const q = rot(v[0] * s[0], v[1] * s[1], v[2] * s[2]);
      const m = rot(n[0] / s[0], n[1] / s[1], n[2] / s[2]);
      const l = Math.hypot(m[0], m[1], m[2]) || 1;
      const x = q[0] + p[0], y = q[1] + p[1], z = q[2] + p[2];
      this.d.push(x, y, z, m[0] / l, m[1] / l, m[2] / l, c[0], c[1], c[2], w);
      this.radius = Math.max(this.radius, Math.hypot(x, y, z));
    }
    return this;
  }
  ball(p, s, c, opt) { opt = opt || {}; return this.add(sphereTris(opt.seg || 13, opt.rings || 9), { p, s: typeof s === 'number' ? [s, s, s] : s, c, r: opt.r, w: opt.w }); }
  box(p, s, c, opt) { opt = opt || {}; return this.add(boxTris(), { p, s, c, r: opt.r, w: opt.w }); }
  cyl(p, radius, height, c, opt) { opt = opt || {}; return this.add(cylTris(opt.top === undefined ? 1 : opt.top, opt.seg || 13), { p, s: [radius, height, opt.depth || radius], c, r: opt.r, w: opt.w }); }
  cone(p, radius, height, c, opt) { return this.cyl(p, radius, height, c, Object.assign({ top: 0 }, opt)); }
  // cincin datar untuk tanah / penanda
  ring(p, r0, r1, c, seg) {
    const out = [], n = [0, 1, 0]; seg = seg || 40;
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2;
      const A = [Math.cos(a) * r0, 0, Math.sin(a) * r0], B = [Math.cos(a) * r1, 0, Math.sin(a) * r1];
      const C = [Math.cos(b) * r1, 0, Math.sin(b) * r1], D = [Math.cos(b) * r0, 0, Math.sin(b) * r0];
      out.push([A, n], [C, n], [B, n]);
      if (r0 > 0) out.push([A, n], [D, n], [C, n]);
    }
    return this.add(out, { p, c });
  }
}

// ---------- renderer ----------
// presisi uniform harus sama di kedua shader
const HP = '#ifdef GL_FRAGMENT_PRECISION_HIGH\n#define P highp\n#else\n#define P mediump\n#endif\n';
const SUN = (() => { const v = [0.5, 0.78, 0.38], l = Math.hypot(...v); return v.map(x => x / l); })();
const SWAY = `
  w.x += sin(uTime*1.8 + w.x*0.35 + w.z*0.27) * aSway * 0.16;
  w.z += cos(uTime*1.4 + w.x*0.21) * aSway * 0.08;`;
const VS = HP + `
attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute float aSway;
uniform mat4 uVP; uniform mat4 uModel; uniform mat4 uLightVP;
uniform P float uTime; uniform P float uOutline; uniform P float uWave;
varying vec3 vNor; varying vec3 vCol; varying vec3 vWorld; varying vec4 vShadow;
void main(){
  vec4 w = uModel * vec4(aPos + aNor * uOutline, 1.0);` + SWAY + `
  w.y += (sin(uTime*1.6 + w.x*0.5) + cos(uTime*1.2 + w.z*0.6)) * 0.07 * uWave;
  vWorld = w.xyz;
  vNor = mat3(uModel) * aNor;
  vCol = aCol;
  vShadow = uLightVP * vec4(w.xyz + normalize(vNor) * 0.12, 1.0);
  gl_Position = uVP * w;
}`;
const FS = HP + `
precision P float;
varying vec3 vNor; varying vec3 vCol; varying vec3 vWorld; varying vec4 vShadow;
uniform vec4 uTint; uniform vec4 uMix; uniform vec3 uFog; uniform vec3 uEye; uniform vec2 uFogR;
uniform P float uTime; uniform float uRainbow; uniform P float uWave; uniform P float uOutline;
uniform sampler2D uShadowMap; uniform float uShadow; uniform float uTexel; uniform vec3 uLight; uniform float uGlow;

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y);
}
float unpack(vec4 c){ return dot(c, vec4(1.0, 1.0/255.0, 1.0/65025.0, 1.0/16581375.0)); }
float lit(){
  if (uShadow < 0.5) return 1.0;
  vec3 p = vShadow.xyz / vShadow.w * 0.5 + 0.5;
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
  float sum = 0.0;
  for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++)
    sum += step(p.z - 0.0016, unpack(texture2D(uShadowMap, p.xy + (vec2(float(x), float(y)) - 0.5) * uTexel * 1.4)));
  float edge = smoothstep(0.4, 0.5, max(abs(p.x - 0.5), abs(p.y - 0.5)));
  return mix(sum * 0.25, 1.0, edge);
}
void main(){
  vec3 base = vCol * uTint.rgb;
  base = mix(base, uMix.rgb, uMix.a);
  if (uRainbow > 0.5) {
    float h = vWorld.y*2.2 + vWorld.x*0.8 + uTime*2.5;
    base = 0.55 + 0.45*cos(h + vec3(0.0, 2.1, 4.2));
  }
  vec3 n = normalize(vNor);
  vec3 sun = vec3(` + SUN.map(v => v.toFixed(5)).join(',') + `);
  vec3 view = normalize(uEye - vWorld);
  // butiran tanah dan rumput
  if (vWorld.y < 0.35 && n.y > 0.9 && uWave < 0.5)
    base *= 0.86 + 0.18*noise(vWorld.xz*0.55) + 0.12*noise(vWorld.xz*3.7);
  float d = max(dot(n, sun), 0.0);
  float shade = lit();
  vec3 sky = mix(vec3(0.40, 0.38, 0.44), vec3(0.50, 0.57, 0.72), n.y*0.5 + 0.5);
  vec3 col = base * (sky + vec3(0.52, 0.46, 0.35) * smoothstep(-0.02, 0.85, d) * shade) * uLight;
  // sudut dekat tanah sedikit lebih gelap
  if (n.y < 0.8) col *= 0.80 + 0.20*smoothstep(0.0, 1.4, vWorld.y);
  float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
  if (n.y < 0.9) col += uFog * rim * 0.14;
  col += vec3(1.0, 0.95, 0.8) * pow(max(dot(n, normalize(sun + view)), 0.0), 40.0) * 0.16 * shade;
  if (uWave > 0.5) {
    vec2 q = vWorld.xz;
    vec3 wn = normalize(vec3(
      cos(q.x*1.3 + uTime*1.5)*0.12 + cos(q.x*0.45 + q.y*0.9 - uTime)*0.08, 1.0,
      cos(q.y*1.1 - uTime*1.2)*0.12 + sin(q.y*0.5 - q.x*0.8 + uTime)*0.08));
    float fres = 0.15 + 0.75*pow(1.0 - max(dot(wn, view), 0.0), 3.0);
    col = mix(base * (0.55 + 0.45*shade) * uLight, uFog * 1.12, fres);
    col += vec3(1.0, 0.96, 0.82) * pow(max(dot(wn, normalize(sun + view)), 0.0), 90.0) * 0.9;
    col += vec3(0.22) * smoothstep(0.78, 0.95, sin(q.x*1.3 + uTime*1.5) * sin(q.y*1.1 - uTime*1.1));
  }
  col = mix(col, base * 1.15, uGlow);
  if (uOutline > 0.0) col = base * 0.30;
  float fog = smoothstep(uFogR.x, uFogR.y, distance(vWorld.xz, uEye.xz));
  gl_FragColor = vec4(mix(col, uFog, fog), uTint.a);
}`;
// bayangan: simpan kedalaman ke tekstur warna
const DVS = HP + `
attribute vec3 aPos; attribute float aSway; uniform mat4 uVP; uniform mat4 uModel; uniform P float uTime;
void main(){ vec4 w = uModel * vec4(aPos, 1.0);` + SWAY + ` gl_Position = uVP * w; }`;
const DFS = HP + `
precision P float;
void main(){
  vec4 e = fract(gl_FragCoord.z * vec4(1.0, 255.0, 65025.0, 16581375.0));
  gl_FragColor = e - e.yzww * vec4(1.0/255.0, 1.0/255.0, 1.0/255.0, 0.0);
}`;
// langit: gradasi, matahari, bintang
const SVS = `attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos; gl_Position = vec4(aPos, 0.0, 1.0); }`;
const SFS = HP + `
precision P float;
varying vec2 vUv; uniform vec3 uRight; uniform vec3 uUp; uniform vec3 uFwd; uniform vec2 uFov; uniform vec3 uSky; uniform float uStars; uniform P float uTime;
void main(){
  vec3 dir = normalize(uFwd + uRight*vUv.x*uFov.x + uUp*vUv.y*uFov.y);
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 col = mix(uSky, uSky*vec3(0.52, 0.66, 0.92), pow(h, 0.55));
  col += vec3(0.14, 0.12, 0.08) * pow(1.0 - h, 5.0) * (1.0 - uStars) * step(0.001, dir.y);
  vec3 sun = vec3(` + SUN.map(v => v.toFixed(5)).join(',') + `);
  float s = max(dot(dir, sun), 0.0);
  col += vec3(1.0, 0.9, 0.62) * (smoothstep(0.9985, 0.9992, s) + pow(s, 60.0)*0.35);
  if (uStars > 0.01 && dir.y > 0.0) {
    vec2 g = vec2(atan(dir.z, dir.x)*90.0, dir.y*140.0), c = floor(g);
    float r = fract(sin(dot(c, vec2(12.9898, 78.233)))*43758.5453);
    col += vec3(1.0) * step(0.975, r) * smoothstep(0.45, 0.1, length(fract(g) - 0.5)) * (0.6 + 0.4*sin(uTime*3.0 + r*90.0)) * uStars;
  }
  gl_FragColor = vec4(col, 1.0);
}`;
const PVS = `
attribute vec3 aPos; attribute vec4 aCol; attribute float aSize;
uniform mat4 uVP; uniform float uScale; varying vec4 vCol;
void main(){ vCol = aCol; gl_Position = uVP * vec4(aPos,1.0); gl_PointSize = clamp(aSize*uScale/max(gl_Position.w,0.1), 1.0, 40.0); }`;
const PFS = `
precision mediump float; varying vec4 vCol;
void main(){ if (length(gl_PointCoord - 0.5) > 0.5) discard; gl_FragColor = vCol; }`;

class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('Browser ini tidak mendukung WebGL');
    this.gl = gl; this.canvas = canvas;
    this.main = this.program(VS, FS, ['aPos', 'aNor', 'aCol', 'aSway'],
      ['uVP', 'uModel', 'uTime', 'uOutline', 'uWave', 'uTint', 'uMix', 'uFog', 'uEye', 'uFogR', 'uRainbow',
        'uLightVP', 'uShadowMap', 'uShadow', 'uTexel', 'uLight', 'uGlow']);
    this.depth = this.program(DVS, DFS, ['aPos', 'aNor', 'aCol', 'aSway'], ['uVP', 'uModel', 'uTime']);
    this.skyP = this.program(SVS, SFS, ['aPos'], ['uRight', 'uUp', 'uFwd', 'uFov', 'uSky', 'uStars', 'uTime']);
    this.tri = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tri);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.shadowSize = 0; this.lightVP = new Float32Array(16); this.light = [1, 1, 1]; this.stars = 0;
    this.depthOnly = false; this.shadowOn = false;
    this.points = this.program(PVS, PFS, ['aPos', 'aCol', 'aSize'], ['uVP', 'uScale']);
    this.pbuf = gl.createBuffer();
    this.identity = M4.model(new Float32Array(16), 0, 0, 0, 0, 1);
    this.tmp = new Float32Array(16);
    this.quality = 1; this.outline = true;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
  }
  program(vs, fs, attrs, unis) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    attrs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    for (const n of unis) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  }
  mesh(geo) {
    const gl = this.gl, buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geo.d), gl.STATIC_DRAW);
    return { buf, n: geo.d.length / 10, radius: geo.radius };
  }
  free(mesh) { if (mesh) this.gl.deleteBuffer(mesh.buf); }

  // tekstur bayangan dibuat ulang bila kualitas berubah (rendah = tanpa bayangan)
  setupShadow() {
    const gl = this.gl, size = [0, 1024, 2048][this.quality];
    if (size === this.shadowSize) return;
    if (this.shadowTex) { gl.deleteTexture(this.shadowTex); gl.deleteFramebuffer(this.shadowFB); gl.deleteRenderbuffer(this.shadowRB); }
    this.shadowSize = size;
    const px = size || 1;
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, px, px, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shadowFB = gl.createFramebuffer(); this.shadowRB = gl.createRenderbuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.shadowRB);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, px, px);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.shadowRB);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.shadowBroken = true;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  // gambar semua benda pembuat bayangan dari arah matahari
  shadowPass(center, time, drawCasters) {
    const gl = this.gl;
    this.setupShadow();
    this.shadowOn = this.shadowSize > 0 && !this.shadowBroken;
    if (!this.shadowOn) return;
    const range = this.quality > 1 ? 42 : 32, step = range * 2 / this.shadowSize * 4;
    const c = [Math.round(center[0] / step) * step, 0, Math.round(center[2] / step) * step];
    const view = M4.lookAt([c[0] + SUN[0] * 90, SUN[1] * 90, c[2] + SUN[2] * 90], c);
    this.lightVP = M4.mul(M4.ortho(range, range, 20, 180), view);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFB);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.clearColor(1, 1, 1, 1); gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth.p);
    gl.uniformMatrix4fv(this.depth.u.uVP, false, this.lightVP);
    gl.uniform1f(this.depth.u.uTime, time);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(3);
    gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
    this.depthOnly = true; this.shadowCenter = c; this.shadowRange = range;
    drawCasters();
    this.depthOnly = false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  drawSky(sky) {
    const gl = this.gl, v = this.view, u = this.skyP.u, t = Math.tan(this.fov / 2);
    gl.useProgram(this.skyP.p);
    gl.uniform3f(u.uRight, v[0], v[4], v[8]); gl.uniform3f(u.uUp, v[1], v[5], v[9]); gl.uniform3f(u.uFwd, -v[2], -v[6], -v[10]);
    gl.uniform2f(u.uFov, t * this.canvas.width / Math.max(1, this.canvas.height), t);
    gl.uniform3f(u.uSky, sky[0], sky[1], sky[2]);
    gl.uniform1f(u.uStars, this.stars); gl.uniform1f(u.uTime, this.time);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.tri);
    for (let i = 1; i < 4; i++) gl.disableVertexAttribArray(i);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
  }

  begin(cam, sky, time, fogFar) {
    const gl = this.gl, cv = this.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, [0.8, 1.25, 2][this.quality]);
    const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(sky[0], sky[1], sky[2], 1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const asp = w / Math.max(1, h);
    this.fov = asp < 1 ? 1.15 : 0.9;
    this.proj = M4.perspective(this.fov, asp, 0.5, 600);
    this.view = M4.lookAt(cam.eye, cam.target);
    this.vp = M4.mul(this.proj, this.view);
    this.cam = cam; this.time = time; this.height = h;
    const m = this.vp, row = i => [m[i], m[4 + i], m[8 + i], m[12 + i]], r3 = row(3);
    this.planes = [];
    for (let i = 0; i < 3; i++) for (const sg of [1, -1]) {
      const r = row(i), p = r.map((v, k) => r3[k] + sg * v), l = Math.hypot(p[0], p[1], p[2]);
      this.planes.push(p.map(v => v / l));
    }
    this.fogFar = fogFar;
    this.setupShadow();
    this.drawSky(sky);
    gl.useProgram(this.main.p);
    const u = this.main.u;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.uniform1i(u.uShadowMap, 0);
    gl.uniform1f(u.uShadow, this.shadowOn ? 1 : 0);
    gl.uniform1f(u.uTexel, 1 / Math.max(1, this.shadowSize));
    gl.uniformMatrix4fv(u.uLightVP, false, this.lightVP);
    gl.uniform3f(u.uLight, this.light[0], this.light[1], this.light[2]);
    gl.uniformMatrix4fv(u.uVP, false, this.vp);
    gl.uniform1f(u.uTime, time);
    gl.uniform3f(u.uFog, sky[0], sky[1], sky[2]);
    gl.uniform3f(u.uEye, cam.eye[0], cam.eye[1], cam.eye[2]);
    gl.uniform2f(u.uFogR, fogFar * 0.55, fogFar);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
  }
  visible(x, y, z, r) {
    if (this.depthOnly) return Math.hypot(x - this.shadowCenter[0], z - this.shadowCenter[2]) - r < this.shadowRange;
    for (const p of this.planes) if (p[0] * x + p[1] * y + p[2] * z + p[3] < -r) return false;
    return Math.hypot(x - this.cam.eye[0], z - this.cam.eye[2]) - r < this.fogFar;
  }
  // opt: {m: matriks, tint:[r,g,b,a], mix:[r,g,b,a], rainbow, wave, outline}
  draw(mesh, opt) {
    const gl = this.gl, u = this.main.u;
    opt = opt || {};
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    if (this.depthOnly) {
      if (opt.tint && opt.tint[3] < 1) return;
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
      gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 40, 36);
      gl.uniformMatrix4fv(this.depth.u.uModel, false, opt.m || this.identity);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
      return;
    }
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 40, 24);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 40, 36);
    gl.uniformMatrix4fv(u.uModel, false, opt.m || this.identity);
    const t = opt.tint || [1, 1, 1, 1], mx = opt.mix || [0, 0, 0, 0];
    gl.uniform4f(u.uTint, t[0], t[1], t[2], t[3]);
    gl.uniform4f(u.uMix, mx[0], mx[1], mx[2], mx[3]);
    gl.uniform1f(u.uRainbow, opt.rainbow ? 1 : 0);
    gl.uniform1f(u.uWave, opt.wave ? 1 : 0);
    gl.uniform1f(u.uGlow, opt.glow || 0);
    const blend = t[3] < 1;
    if (blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); }
    if (opt.outline && this.outline) {
      gl.cullFace(gl.FRONT);
      gl.uniform1f(u.uOutline, opt.outline);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
      gl.cullFace(gl.BACK);
    }
    gl.uniform1f(u.uOutline, 0);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
    if (blend) { gl.disable(gl.BLEND); gl.depthMask(true); }
  }
  drawPoints(data) { // x,y,z,r,g,b,a,size
    if (!data.length) return;
    const gl = this.gl;
    gl.useProgram(this.points.p);
    gl.uniformMatrix4fv(this.points.u.uVP, false, this.vp);
    gl.uniform1f(this.points.u.uScale, this.height / (2 * Math.tan(this.fov / 2)));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pbuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW);
    gl.disableVertexAttribArray(3);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 12);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 28);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.drawArrays(gl.POINTS, 0, data.length / 8);
    gl.disable(gl.BLEND); gl.depthMask(true);
  }
  project(x, y, z) {
    const m = this.vp;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (w <= 0.1) return null;
    const px = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, py = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    return { x: (px + 1) / 2 * this.canvas.clientWidth, y: (1 - py) / 2 * this.canvas.clientHeight, d: w };
  }
  // titik di tanah (y=0) di bawah piksel layar
  pick(sx, sy) {
    if (!this.cam) return null;
    const nx = sx / this.canvas.clientWidth * 2 - 1, ny = 1 - sy / this.canvas.clientHeight * 2;
    const t = Math.tan(this.fov / 2), asp = this.canvas.clientWidth / this.canvas.clientHeight, v = this.view;
    const dx = nx * t * asp, dy = ny * t;
    const dir = [v[0] * dx + v[1] * dy - v[2], v[4] * dx + v[5] * dy - v[6], v[8] * dx + v[9] * dy - v[10]];
    if (dir[1] >= -1e-4) return null;
    const k = -this.cam.eye[1] / dir[1];
    return { x: this.cam.eye[0] + dir[0] * k, z: this.cam.eye[2] + dir[2] * k };
  }
}

window.Engine = { M4, Geo, Renderer };
})();
