/* Semua model kartun dibuat dari kode (tanpa file gambar). */
(function () {
'use strict';
const { Geo } = window.Engine;
const G = window.GAG;
const TAU = Math.PI * 2;

// acak tetap supaya semua pemain melihat dunia yang sama
function seeded(seed) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}
const shade = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];

const SHIRTS = [[0.95,0.30,0.30],[0.20,0.55,0.95],[0.30,0.75,0.35],[0.98,0.75,0.10],[0.65,0.35,0.85],[0.98,0.50,0.70],[0.10,0.75,0.75],[0.98,0.52,0.15]];
const SKINS = [[1.0,0.82,0.66],[0.91,0.68,0.48],[0.70,0.48,0.32],[0.48,0.31,0.22]];
const HATS = ['Caping', 'Topi Merah', 'Pita', 'Mahkota', 'Tanpa Topi'];
const DARK = [0.13, 0.09, 0.12], WHITE = [1, 1, 1], WOOD = [0.62, 0.40, 0.22], STEM = [0.24, 0.60, 0.20], LEAF = [0.36, 0.74, 0.24];

function face(g, y, z, sx) {
  for (const s of [-1, 1]) {
    g.ball([s * sx, y, z], [0.075, 0.1, 0.05], DARK);
    g.ball([s * sx + 0.025, y + 0.035, z + 0.045], 0.026, WHITE, { seg: 6, rings: 4 });
    g.ball([s * (sx + 0.12), y - 0.12, z - 0.04], [0.07, 0.045, 0.03], [1.0, 0.5, 0.55]);
  }
}

// ---------- karakter ----------
function character(look) {
  const shirt = SHIRTS[look.shirt], skin = SKINS[look.skin], pants = [0.24, 0.32, 0.62];
  const body = new Geo();
  body.ball([0, 0.98, 0], [0.42, 0.46, 0.34], shirt);
  body.box([0, 0.82, 0.30], [0.4, 0.3, 0.08], pants);
  for (const s of [-1, 1]) body.box([s * 0.15, 1.1, 0.31], [0.07, 0.34, 0.05], pants);
  body.ball([0, 0.72, 0], [0.38, 0.24, 0.31], pants);

  const head = new Geo();
  head.ball([0, 1.74, 0], [0.52, 0.48, 0.48], skin, { seg: 14, rings: 10 });
  face(head, 1.76, 0.45, 0.17);
  head.ball([0, 1.58, 0.45], [0.09, 0.035, 0.035], [0.55, 0.15, 0.18]);
  head.ball([0, 1.87, -0.1], [0.55, 0.40, 0.47], [0.34, 0.20, 0.11], { seg: 12, rings: 8 });
  if (look.hat === 0) {
    head.cone([0, 2.32, 0], 0.85, 0.42, [0.94, 0.78, 0.36], { seg: 14 });
    head.cyl([0, 2.1, 0], 0.5, 0.07, [0.85, 0.30, 0.25], { seg: 14 });
  } else if (look.hat === 1) {
    head.ball([0, 2.07, 0], [0.50, 0.28, 0.48], [0.92, 0.22, 0.22]);
    head.box([0, 2.05, 0.46], [0.5, 0.06, 0.35], [0.92, 0.22, 0.22]);
  } else if (look.hat === 2) {
    for (const s of [-1, 1]) head.cone([s * 0.17, 2.24, 0], 0.17, 0.34, [1.0, 0.35, 0.6], { r: [0, 0, s * 1.57] });
    head.ball([0, 2.24, 0], 0.09, [1.0, 0.75, 0.2]);
  } else if (look.hat === 3) {
    head.cyl([0, 2.2, 0], 0.32, 0.18, [1.0, 0.82, 0.1], { seg: 10 });
    for (let i = 0; i < 5; i++) head.cone([Math.cos(i / 5 * TAU) * 0.27, 2.38, Math.sin(i / 5 * TAU) * 0.27], 0.09, 0.2, [1.0, 0.82, 0.1]);
  }

  // anggota gerak: titik putar di (0,0,0)
  const arm = new Geo().cyl([0, -0.22, 0], 0.11, 0.42, shirt).ball([0, -0.48, 0], 0.12, skin);
  const leg = new Geo().cyl([0, -0.25, 0], 0.14, 0.42, pants).ball([0, -0.47, 0.06], [0.17, 0.12, 0.24], [0.52, 0.30, 0.18]);
  return { body, head, arm, leg };
}
function backTank(level) {
  const g = new Geo(), s = 1 + level * 0.1, col = [[0.55,0.75,0.9],[0.3,0.7,0.95],[0.2,0.5,0.95],[0.55,0.35,0.9],[1.0,0.75,0.15]][level];
  g.cyl([0, 1.05, -0.45], 0.23 * s, 0.58 * s, col);
  g.ball([0, 1.05 + 0.29 * s, -0.45], [0.23 * s, 0.12, 0.23 * s], col);
  g.cyl([0, 1.05 + 0.4 * s, -0.45], 0.08, 0.1, [0.9, 0.9, 0.95]);
  return g;
}

// ---------- pet ----------
function pet(id) {
  const g = new Geo();
  const base = (c, headC) => {
    g.ball([0, 0.36, -0.05], [0.30, 0.28, 0.36], c);
    g.ball([0, 0.70, 0.18], [0.29, 0.27, 0.27], headC || c, { seg: 11, rings: 8 });
    face(g, 0.73, 0.43, 0.11);
    for (const s of [-1, 1]) for (const z of [-0.2, 0.15]) g.ball([s * 0.19, 0.1, z], [0.09, 0.12, 0.11], shade(c, 0.85));
  };
  const ears = (c, h, w) => { for (const s of [-1, 1]) g.cone([s * 0.17, 0.98 + h / 4, 0.16], w, h, c, { r: [0, 0, -s * 0.2] }); };
  if (id === 'ayam') {
    base([1.0, 0.97, 0.9]);
    g.cone([0, 0.66, 0.52], 0.09, 0.18, [1.0, 0.65, 0.1], { r: [1.57, 0, 0] });
    for (let i = 0; i < 3; i++) g.ball([0, 0.98 - Math.abs(i - 1) * 0.03, 0.06 + i * 0.1], 0.08, [0.95, 0.2, 0.2]);
    g.cone([0, 0.55, -0.42], 0.15, 0.35, [1.0, 0.9, 0.75], { r: [-0.8, 0, 0] });
  } else if (id === 'kelinci') {
    base([0.96, 0.92, 0.95]);
    for (const s of [-1, 1]) { g.ball([s * 0.13, 1.15, 0.1], [0.08, 0.3, 0.06], [0.96, 0.92, 0.95]); g.ball([s * 0.13, 1.15, 0.15], [0.04, 0.22, 0.03], [1.0, 0.6, 0.7]); }
    g.ball([0, 0.38, -0.44], 0.13, WHITE);
  } else if (id === 'lebah') {
    base([1.0, 0.82, 0.1]);
    for (const z of [-0.18, 0.05]) g.ball([0, 0.37, z], [0.31, 0.29, 0.07], DARK);
    for (const s of [-1, 1]) { g.ball([s * 0.33, 0.72, -0.15], [0.26, 0.04, 0.17], [0.85, 0.95, 1.0], { r: [0, 0, s * 0.5] }); g.cyl([s * 0.1, 1.02, 0.2], 0.02, 0.2, DARK); g.ball([s * 0.1, 1.13, 0.2], 0.05, DARK); }
  } else if (id === 'kucing') {
    base([0.98, 0.62, 0.25]); ears([0.98, 0.62, 0.25], 0.24, 0.12);
    g.cyl([0, 0.62, -0.43], 0.06, 0.5, [0.98, 0.62, 0.25], { r: [-0.5, 0, 0] });
    g.ball([0, 0.65, 0.43], [0.11, 0.07, 0.05], WHITE);
  } else if (id === 'kura') {
    base([0.5, 0.8, 0.35]);
    g.ball([0, 0.5, -0.1], [0.40, 0.30, 0.42], [0.2, 0.52, 0.3]);
    g.cyl([0, 0.82, -0.12], 0.14, 0.2, [0.3, 0.65, 0.95]);
  } else if (id === 'anjing') {
    base([0.78, 0.55, 0.32]);
    for (const s of [-1, 1]) g.ball([s * 0.28, 0.72, 0.13], [0.09, 0.22, 0.12], [0.45, 0.28, 0.16]);
    g.ball([0, 0.63, 0.43], [0.13, 0.09, 0.09], [0.95, 0.85, 0.7]); g.ball([0, 0.67, 0.51], 0.045, DARK);
    g.cyl([0, 0.55, -0.4], 0.06, 0.28, [0.78, 0.55, 0.32], { r: [-0.8, 0, 0] });
  } else if (id === 'rubah') {
    base([0.95, 0.42, 0.12]); ears([0.95, 0.42, 0.12], 0.34, 0.14);
    g.cone([0, 0.64, 0.47], 0.13, 0.2, WHITE, { r: [1.57, 0, 0] }); g.ball([0, 0.65, 0.56], 0.045, DARK);
    g.ball([0, 0.52, -0.52], [0.18, 0.18, 0.34], [0.95, 0.42, 0.12], { r: [0.6, 0, 0] }); g.ball([0, 0.7, -0.75], 0.12, WHITE);
  } else if (id === 'hantu') {
    base([0.55, 0.38, 0.26]); ears([0.55, 0.38, 0.26], 0.2, 0.1);
    for (const s of [-1, 1]) { g.ball([s * 0.12, 0.73, 0.40], [0.13, 0.13, 0.05], [1.0, 0.95, 0.75]); g.ball([s * 0.12, 0.73, 0.455], 0.06, DARK); g.ball([s * 0.32, 0.4, -0.05], [0.08, 0.2, 0.28], [0.42, 0.28, 0.2]); }
    g.cone([0, 0.62, 0.47], 0.05, 0.13, [1.0, 0.65, 0.1], { r: [2.2, 0, 0] });
  } else if (id === 'naga') {
    base([0.2, 0.72, 0.75]);
    for (const s of [-1, 1]) { g.cone([s * 0.14, 1.03, 0.12], 0.07, 0.28, [1.0, 0.85, 0.3]); g.cone([s * 0.45, 0.65, -0.15], 0.28, 0.5, [0.55, 0.9, 0.95], { r: [0, 0, -s * 1.1], depth: 0.04 }); }
    for (let i = 0; i < 4; i++) g.cone([0, 0.62 - i * 0.09, -0.2 - i * 0.15], 0.07, 0.15, [1.0, 0.85, 0.3]);
    g.cone([0, 0.3, -0.58], 0.13, 0.55, [0.2, 0.72, 0.75], { r: [-1.57, 0, 0] });
  } else if (id === 'unicorn') {
    base([1.0, 0.96, 1.0]); ears([1.0, 0.96, 1.0], 0.2, 0.09);
    g.cone([0, 1.12, 0.26], 0.07, 0.42, [1.0, 0.82, 0.2], { r: [0.3, 0, 0] });
    const mane = [[1,0.4,0.5],[1,0.7,0.3],[0.5,0.85,0.4],[0.35,0.65,1],[0.7,0.45,0.95]];
    for (let i = 0; i < 5; i++) g.ball([0, 0.95 - i * 0.12, -0.02 - i * 0.07], 0.12, mane[i]);
    for (let i = 0; i < 4; i++) g.ball([0, 0.5 - i * 0.07, -0.42 - i * 0.08], 0.1, mane[i]);
  }
  return g;
}

// ---------- tanaman ----------
function leaves(g, n, y, len, c, tilt) {
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    g.ball([Math.cos(a) * len * 0.7, y, Math.sin(a) * len * 0.7], [len * 0.75, 0.05, len * 0.35], c, { r: [0, -a, tilt || 0.3], w: 0.25 });
  }
}
function fruitTree(g, trunk, crown, ripe, fruit) {
  g.cyl([0, 0.9, 0], 0.22, 1.8, trunk, { top: 0.7 });
  g.ball([0, 2.35, 0], [1.2, 0.95, 1.2], crown[0], { w: 0.2, seg: 12, rings: 8 });
  g.ball([0.75, 2.05, 0.2], 0.7, crown[1 % crown.length], { w: 0.2 });
  g.ball([-0.7, 2.15, -0.25], 0.75, crown[2 % crown.length], { w: 0.2 });
  g.ball([0.05, 3.1, 0], 0.65, crown[1 % crown.length], { w: 0.25 });
  if (ripe) for (let i = 0; i < 9; i++) {
    const a = i * 2.4, y = 1.8 + (i % 4) * 0.32, r = 1.15 - Math.abs(y - 2.35) * 0.35;
    g.ball([Math.cos(a) * r, y, Math.sin(a) * r], 0.19, fruit[i % fruit.length], { w: 0.2 });
  }
}
// stage: 0 tunas, 1 muda, 2 dewasa, 3 siap panen
function plant(id, stage) {
  const g = new Geo();
  if (stage === 0) {
    g.cyl([0, 0.15, 0], 0.035, 0.3, STEM);
    for (const s of [-1, 1]) g.ball([s * 0.13, 0.31, 0], [0.15, 0.04, 0.09], LEAF, { r: [0, 0, s * 0.45], w: 0.15 });
    return g;
  }
  const ripe = stage === 3;
  if (id === 'wortel') {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.cone([Math.cos(a) * 0.13, 0.52, Math.sin(a) * 0.13], 0.11, 0.7, i % 2 ? LEAF : STEM, { r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35], w: 0.2 }); }
    if (ripe) g.cone([0, 0.1, 0], 0.27, 0.55, [1.0, 0.52, 0.08], { r: [Math.PI, 0, 0] });
  } else if (id === 'stroberi') {
    leaves(g, 7, 0.2, 0.42, STEM);
    g.ball([0, 0.28, 0], [0.28, 0.24, 0.28], LEAF, { w: 0.1 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.4, p = [Math.cos(a) * 0.42, 0.27, Math.sin(a) * 0.42];
      if (ripe) { g.cone(p, 0.14, 0.26, [0.95, 0.14, 0.2], { r: [Math.PI, 0, 0] }); g.ball([p[0], 0.4, p[2]], [0.14, 0.07, 0.14], [0.95, 0.14, 0.2]); }
      else if (stage === 2) g.ball([p[0], 0.34, p[2]], 0.08, WHITE); }
  } else if (id === 'tomat') {
    g.cyl([0, 0.65, 0], 0.045, 1.3, WOOD);
    for (let i = 0; i < 5; i++) { const a = i * 2.4; g.ball([Math.cos(a) * 0.2, 0.3 + i * 0.22, Math.sin(a) * 0.2], [0.34, 0.2, 0.34], i % 2 ? STEM : LEAF, { w: 0.15 }); }
    if (stage >= 2) for (let i = 0; i < 6; i++) { const a = i * 2.1; g.ball([Math.cos(a) * 0.46, 0.35 + (i % 3) * 0.28, Math.sin(a) * 0.46], ripe ? 0.17 : 0.09, ripe ? [0.95, 0.18, 0.12] : [0.6, 0.85, 0.3]); }
  } else if (id === 'jagung') {
    for (const [x, z, h] of [[0, 0, 1.9], [0.3, 0.2, 1.5], [-0.28, -0.15, 1.6]]) {
      g.cyl([x, h / 2, z], 0.07, h, STEM, { top: 0.6, w: 0.1 });
      for (let i = 0; i < 3; i++) g.ball([x + Math.cos(i * 2.4) * 0.22, h * (0.3 + i * 0.22), z + Math.sin(i * 2.4) * 0.22], [0.34, 0.04, 0.1], LEAF, { r: [0, -i * 2.4, 0.5], w: 0.3 });
      g.cone([x, h + 0.14, z], 0.08, 0.3, [0.85, 0.75, 0.4], { w: 0.2 });
      if (ripe) { g.ball([x + 0.13, h * 0.6, z + 0.08], [0.13, 0.32, 0.13], [1.0, 0.85, 0.12], { r: [0, 0, -0.25] }); g.ball([x + 0.09, h * 0.52, z + 0.07], [0.12, 0.22, 0.12], LEAF); }
    }
  } else if (id === 'matahari') {
    g.cyl([0, 0.9, 0], 0.08, 1.8, STEM, { w: 0.05 });
    leaves(g, 3, 0.7, 0.45, LEAF);
    if (ripe) {
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.ball([Math.cos(a) * 0.46, 2.0 + Math.sin(a) * 0.46, 0.05], [0.25, 0.11, 0.05], [1.0, 0.83, 0.08], { r: [0, 0, a], w: 0.08 }); }
      g.ball([0, 2.0, 0.1], [0.36, 0.36, 0.13], [0.45, 0.25, 0.1], { w: 0.08 }); face(g, 2.05, 0.23, 0.12);
    } else g.ball([0, 1.9, 0], [0.22, 0.28, 0.22], stage === 2 ? [0.75, 0.8, 0.2] : LEAF, { w: 0.1 });
  } else if (id === 'semangka') {
    leaves(g, 8, 0.12, 0.8, STEM, 0.12);
    if (stage >= 2) {
      const r = ripe ? 0.72 : 0.35;
      g.ball([0, r * 0.8, 0], [r, r * 0.85, r], [0.18, 0.62, 0.2], { seg: 14, rings: 10 });
      for (let i = 0; i < 7; i++) g.ball([0, r * 0.8, 0], [r * 1.015, r * 0.862, r * 0.09], [0.07, 0.36, 0.12], { r: [0, i / 7 * Math.PI, 0], seg: 14, rings: 10 });
      g.cyl([0, r * 1.7, 0], 0.05, 0.18, WOOD);
    } else g.ball([0, 0.2, 0], [0.4, 0.2, 0.4], LEAF);
  } else if (id === 'labu') {
    leaves(g, 7, 0.12, 0.85, STEM, 0.15);
    if (stage >= 2) {
      const r = ripe ? 0.52 : 0.26, c = ripe ? [1.0, 0.50, 0.06] : [0.85, 0.75, 0.2];
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.ball([Math.cos(a) * r * 0.45, r * 0.85, Math.sin(a) * r * 0.45], [r * 0.7, r * 0.85, r * 0.7], i % 2 ? c : shade(c, 0.9)); }
      g.cyl([0, r * 1.8, 0], 0.09, 0.3, [0.35, 0.45, 0.12], { r: [0, 0, 0.3], top: 0.6 });
    } else g.ball([0, 0.2, 0], [0.4, 0.2, 0.4], LEAF);
  } else if (id === 'apel') {
    if (stage === 1) { g.cyl([0, 0.5, 0], 0.1, 1, WOOD); g.ball([0, 1.2, 0], 0.55, LEAF, { w: 0.2 }); }
    else fruitTree(g, WOOD, [[0.28, 0.68, 0.24], [0.38, 0.76, 0.28], [0.22, 0.6, 0.22]], ripe, [[0.92, 0.12, 0.14]]);
  } else if (id === 'kristal') {
    g.cyl([0, 0.55, 0], 0.06, 1.1, [0.2, 0.6, 0.55]);
    leaves(g, 4, 0.45, 0.5, [0.3, 0.78, 0.66]);
    if (stage >= 2) {
      const k = ripe ? 1 : 0.55;
      g.cone([0, 1.1 + 0.35 * k, 0], 0.3 * k, 0.5 * k, [0.55, 0.9, 1.0], { seg: 5, w: 0.06 });
      g.cone([0, 1.1 - 0.05 * k, 0], 0.3 * k, 0.3 * k, [0.4, 0.7, 1.0], { seg: 5, r: [Math.PI, 0, 0], w: 0.06 });
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.cone([Math.cos(a) * 0.34 * k, 1.2, Math.sin(a) * 0.34 * k], 0.16 * k, 0.55 * k, [0.85, 0.65, 1.0], { seg: 4, r: [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7], w: 0.06 }); }
    }
  } else if (id === 'pelangi') {
    if (stage === 1) { g.cyl([0, 0.5, 0], 0.1, 1, [0.8, 0.7, 0.9]); g.ball([0, 1.2, 0], 0.55, [0.7, 0.6, 1.0], { w: 0.2 }); }
    else fruitTree(g, [0.82, 0.7, 0.92], [[1.0, 0.6, 0.78], [0.6, 0.82, 1.0], [0.75, 0.95, 0.6]], ripe, [[1,0.25,0.3],[1,0.65,0.1],[1,0.9,0.15],[0.25,0.8,0.35],[0.25,0.5,1],[0.65,0.3,0.9]]);
  }
  return g;
}
function sprinkler() {
  const g = new Geo();
  g.cyl([0, 0.08, 0], 0.4, 0.16, [0.45, 0.5, 0.6]);
  g.cyl([0, 0.4, 0], 0.08, 0.55, [0.75, 0.8, 0.88]);
  g.ball([0, 0.72, 0], 0.16, [0.2, 0.65, 1.0]);
  for (const s of [-1, 1]) g.cyl([s * 0.22, 0.7, 0], 0.05, 0.3, [0.75, 0.8, 0.88], { r: [0, 0, 1.57] });
  return g;
}

// ---------- dekorasi dunia ----------
function tree(g, map, x, z, s, rnd) {
  const L = map.leaves, c = L[Math.floor(rnd() * L.length)], o = { w: 0.22, seg: 7, rings: 5 };
  if (map.style === 'palm') {
    const h = 4.2 * s, lean = (rnd() - 0.5) * 0.22;
    g.cyl([x, h / 2, z], 0.28 * s, h, [0.65, 0.45, 0.26], { top: 0.6, seg: 6, r: [0, 0, lean] });
    const tx = x - Math.sin(lean) * h / 2;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rnd(); g.ball([tx + Math.cos(a) * 1.2 * s, h - 0.15, z + Math.sin(a) * 1.2 * s], [1.45 * s, 0.1, 0.42 * s], c, { r: [0, -a, -0.3], w: 0.25, seg: 6, rings: 4 }); }
    g.ball([tx, h - 0.2, z], 0.3 * s, [0.55, 0.35, 0.15], { seg: 6, rings: 4 });
  } else if (map.style === 'pine') {
    g.cyl([x, 0.6 * s, z], 0.26 * s, 1.2 * s, [0.48, 0.32, 0.22], { seg: 6 });
    for (let i = 0; i < 3; i++) {
      const y = (1.5 + i * 1.05) * s, r = (1.7 - i * 0.4) * s;
      g.cone([x, y, z], r, 1.7 * s, c, { seg: 8, w: 0.05 * i });
      g.cone([x, y + 0.5 * s, z], r * 0.5, 0.78 * s, [0.96, 0.98, 1.0], { seg: 8, w: 0.05 * i });
    }
  } else {
    g.cyl([x, 1.0 * s, z], 0.3 * s, 2.0 * s, [0.55, 0.36, 0.2], { top: 0.7, seg: 6 });
    g.ball([x, 2.9 * s, z], [1.55 * s, 1.35 * s, 1.55 * s], c, o);
    g.ball([x + 0.9 * s, 2.35 * s, z + 0.3 * s], 0.9 * s, shade(c, 0.9), o);
    g.ball([x - 0.55 * s, 3.75 * s, z - 0.2 * s], 0.85 * s, shade(c, 1.12), o);
  }
}
function decor(g, map, x, z, rnd) {
  const k = rnd(), o = { seg: 6, rings: 4 };
  if (k < 0.45) {
    const petals = map.id === 3 ? [[0.55,0.75,1],[0.85,0.9,1]] : [[1,0.4,0.55],[1,0.85,0.2],[0.75,0.5,1],[1,1,1]];
    const c = petals[Math.floor(rnd() * petals.length)];
    g.cyl([x, 0.18, z], 0.03, 0.36, STEM, { seg: 4, w: 0.1 });
    g.ball([x, 0.4, z], [0.2, 0.08, 0.2], c, { seg: 6, rings: 4, w: 0.12 });
    g.ball([x, 0.46, z], 0.07, [1, 0.8, 0.1], { seg: 5, rings: 3, w: 0.12 });
  } else if (k < 0.72) {
    for (let i = 0; i < 3; i++) g.cone([x + (rnd() - 0.5) * 0.5, 0.2, z + (rnd() - 0.5) * 0.5], 0.1, 0.45, shade(map.forest, map.id === 3 ? 0.85 : 0.82), { seg: 4, w: 0.15 });
  } else if (k < 0.9) {
    const s = 0.4 + rnd() * 0.5;
    g.ball([x, s * 0.5, z], [s, s * 0.8, s], map.leaves[Math.floor(rnd() * 3)], { seg: 7, rings: 5, w: 0.06 });
  } else if (k < 0.96) {
    g.cyl([x, 0.2, z], 0.12, 0.4, [0.96, 0.9, 0.8], o);
    g.ball([x, 0.42, z], [0.36, 0.24, 0.36], [0.92, 0.2, 0.2], o);
    for (let i = 0; i < 3; i++) g.ball([x + Math.cos(i * 2.1) * 0.2, 0.6, z + Math.sin(i * 2.1) * 0.2], 0.07, WHITE, o);
  } else {
    const s = 0.4 + rnd() * 0.6;
    g.ball([x, s * 0.35, z], [s, s * 0.65, s * 0.8], [0.62, 0.65, 0.72], { seg: 6, rings: 4, r: [0, rnd() * 3, 0] });
  }
}

function stall(def) {
  const g = new Geo(), c = def.color;
  g.box([0, 0.7, 0.9], [4.2, 1.4, 0.8], WOOD);
  g.box([0, 1.45, 0.9], [4.5, 0.16, 1.05], [0.85, 0.62, 0.38]);
  for (const x of [-2.05, 2.05]) for (const z of [-1.2, 1.1]) g.cyl([x, 1.75, z], 0.11, 3.5, [0.98, 0.93, 0.82]);
  for (let i = 0; i < 8; i++) {
    const x = -2.2 + i * 0.63;
    g.box([x, 3.65, 0], [0.63, 0.18, 3.2], i % 2 ? c : [1.0, 0.97, 0.9], { r: [0.17, 0, 0] });
    g.ball([x, 3.3, 1.62], [0.31, 0.26, 0.09], i % 2 ? c : [1.0, 0.97, 0.9]);
  }
  g.box([0, 1.2, -1.25], [4.1, 2.4, 0.15], shade(c, 0.85));
  // penjual
  g.ball([0, 1.35, -0.2], [0.5, 0.65, 0.4], c);
  g.ball([0, 2.35, -0.2], 0.52, SKINS[0], { seg: 12, rings: 8 });
  face(g, 2.37, 0.29, 0.18);
  g.cone([0, 2.9, -0.2], 0.72, 0.4, shade(c, 1.15), { seg: 12 });
  // pajangan
  const cols = { bibit: [[0.9,0.75,0.45],[0.5,0.8,0.3]], alat: [[0.3,0.65,1],[0.7,0.72,0.8]], lahan: [[0.6,0.85,0.35],[0.75,0.5,0.3]],
    jual: [[1,0.5,0.1],[0.95,0.2,0.15],[1,0.85,0.1]], pet: [[1,0.95,0.85],[1,0.75,0.85]], trade: [[1,0.82,0.15],[0.7,0.5,0.95]] }[def.id];
  for (let i = 0; i < 6; i++) {
    const x = -1.6 + i * 0.64;
    if (i === 3) continue;
    if (def.id === 'pet') g.ball([x, 1.82, 0.9], [0.22, 0.29, 0.22], cols[i % cols.length]);
    else if (def.id === 'alat') g.cyl([x, 1.78, 0.9], 0.2, 0.46, cols[i % cols.length]);
    else if (def.id === 'jual') g.ball([x, 1.74, 0.9], 0.23, cols[i % cols.length]);
    else g.box([x, 1.75, 0.9], [0.4, 0.42, 0.35], cols[i % cols.length]);
  }
  return g;
}

function groundDisc(g, x, z, y, r, c, seg) { g.ring([x, y, z], 0, r, c, seg || 48); }

// Dunia statis. Hasil: potongan mesh per petak (untuk culling) + daftar penghalang.
function world(mapId) {
  const map = G.MAPS[mapId], rnd = seeded(1234 + mapId * 999);
  const ground = new Geo(), chunks = new Map(), solids = [];
  const CH = 30;
  const chunk = (x, z) => {
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH), k = cx + ',' + cz;
    if (!chunks.has(k)) chunks.set(k, { geo: new Geo(), x: (cx + 0.5) * CH, z: (cz + 0.5) * CH });
    return chunks.get(k).geo;
  };

  groundDisc(ground, 0, 0, -0.02, 175, map.forest, 64);
  // jalan
  const paths = [];
  for (let i = 0; i < 6; i++) { const c = G.gardenCenter(i); paths.push([0, 0, c.x, c.z]); }
  paths.push([0, 0, G.LAKE.x * 0.8, G.LAKE.z * 0.8]);
  paths.forEach(([ax, az, bx, bz], i) => {
    const len = Math.hypot(bx - ax, bz - az);
    ground.box([(ax + bx) / 2, 0.004 + i * 0.0015, (az + bz) / 2], [len, 0.02, 4.6], map.path, { r: [0, -Math.atan2(bz - az, bx - ax), 0] });
  });
  // pasar
  groundDisc(ground, 0, 0, 0.04, G.MARKET_R, shade(map.path, 0.9));
  groundDisc(ground, 0, 0, 0.05, G.MARKET_R - 1.2, map.path);
  for (let i = 0; i < 90; i++) { const a = rnd() * TAU, r = 5 + rnd() * 14; groundDisc(ground, Math.cos(a) * r, Math.sin(a) * r, 0.06, 0.35 + rnd() * 0.35, shade(map.path, 0.92 + rnd() * 0.14), 8); }
  // lapangan di sekitar kebun
  for (let i = 0; i < 6; i++) { const c = G.gardenCenter(i); groundDisc(ground, c.x, c.z, 0.045 + i * 0.001, 20, map.ground); }
  // pantai danau
  groundDisc(ground, G.LAKE.x, G.LAKE.z, 0.055, G.LAKE.r + 4.5, [0.96, 0.87, 0.62]);
  groundDisc(ground, G.LAKE.x, G.LAKE.z, 0.07, G.LAKE.r + 0.6, shade(map.water, 0.7));

  const segDist = (x, z, [ax, az, bx, bz]) => {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t);
  };
  const free = (x, z, pad) => {
    if (Math.hypot(x, z) < G.MARKET_R + pad) return false;
    if (Math.hypot(x - G.LAKE.x, z - G.LAKE.z) < G.LAKE.r + 3 + pad) return false;
    for (let i = 0; i < 6; i++) { const c = G.gardenCenter(i); if (Math.hypot(x - c.x, z - c.z) < 19.5 + pad) return false; }
    return paths.every(p => segDist(x, z, p) > 2.6 + pad);
  };
  // hutan pemisah
  for (let gx = -132; gx <= 132; gx += 5.6) for (let gz = -132; gz <= 132; gz += 5.6) {
    const x = gx + (rnd() - 0.5) * 3.6, z = gz + (rnd() - 0.5) * 3.6, r = Math.hypot(x, z);
    if (r > 134 || !free(x, z, 0.8)) continue;
    const s = 0.8 + rnd() * 0.6;
    tree(chunk(x, z), map, x, z, s, rnd);
    if (r < G.WORLD_R + 2) solids.push({ x, z, r: 0.45 * s });
  }
  for (let i = 0; i < 1400; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 120, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (free(x, z, -0.2)) decor(chunk(x, z), map, x, z, rnd);
  }
  // rumpun rumput supaya tanah tidak datar
  const grass = shade(map.ground, map.id === 3 ? 0.96 : 0.9);
  for (let i = 0; i < 4200; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 112, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x, z) < G.MARKET_R + 0.5 || Math.hypot(x - G.LAKE.x, z - G.LAKE.z) < G.LAKE.r + 4.5) continue;
    if (paths.some(p => segDist(x, z, p) < 2.7)) continue;
    if ([0, 1, 2, 3, 4, 5].some(k => { const c = G.gardenCenter(k); return Math.hypot(x - c.x, z - c.z) < 18.3; })) continue;
    const q = chunk(x, z), c = shade(grass, 0.88 + rnd() * 0.3);
    for (let j = 0; j < 3; j++) q.cone([x + (j - 1) * 0.16, 0.2, z + (rnd() - 0.5) * 0.2], 0.07, 0.34 + rnd() * 0.24, c, { seg: 3, w: 0.2, r: [0, rnd() * 3, (j - 1) * -0.28] });
  }
  // bunga tipis di pinggir kebun
  for (let i = 0; i < 6; i++) {
    const c = G.gardenCenter(i);
    for (let j = 0; j < 26; j++) { const a = rnd() * TAU, r = 18.6 + rnd() * 1.4, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      if (paths.every(p => segDist(x, z, p) > 2.8)) decor(chunk(x, z), map, x, z, rnd); }
  }
  // air mancur
  const f = chunk(0, 0);
  f.cyl([0, 0.4, 0], 3.2, 0.8, [0.82, 0.84, 0.9], { seg: 18 });
  f.cyl([0, 0.82, 0], 2.8, 0.1, map.water, { seg: 18 });
  f.cyl([0, 1.6, 0], 0.45, 2.0, [0.9, 0.92, 0.96]);
  f.cyl([0, 2.6, 0], 1.3, 0.3, [0.82, 0.84, 0.9], { seg: 14 });
  f.ball([0, 3.2, 0], 0.5, [1.0, 0.75, 0.2]);
  solids.push({ x: 0, z: 0, r: 3.3 });
  // lampu & bangku pasar
  for (let i = 0; i < 12; i++) {
    const a = (i + 0.5) / 12 * TAU, x = Math.cos(a) * 19.4, z = Math.sin(a) * 19.4;
    if (paths.some(p => segDist(x, z, p) < 2.4)) continue;
    const q = chunk(x, z);
    q.cyl([x, 1.6, z], 0.12, 3.2, [0.3, 0.32, 0.45]); q.ball([x, 3.35, z], 0.38, [1.0, 0.92, 0.5]); q.cone([x, 3.8, z], 0.48, 0.4, [0.3, 0.32, 0.45]);
    solids.push({ x, z, r: 0.2 });
  }
  // kios
  for (const s of G.STALLS) {
    const a = s.deg * Math.PI / 180, ry = Math.atan2(-Math.cos(a), -Math.sin(a));
    const part = stall(s), q = chunk(s.x, s.z), c = Math.cos(ry), sn = Math.sin(ry);
    for (let i = 0; i < part.d.length; i += 10) {
      const d = part.d, x = d[i], z = d[i + 2], nx = d[i + 3], nz = d[i + 5];
      q.d.push(x * c + z * sn + s.x, d[i + 1], -x * sn + z * c + s.z, nx * c + nz * sn, d[i + 4], -nx * sn + nz * c, d[i + 6], d[i + 7], d[i + 8], d[i + 9]);
    }
    solids.push({ x: s.x, z: s.z, r: 2.2 });
  }
  // dermaga, teratai, alang-alang
  const L = G.LAKE, dir = Math.atan2(-L.z, -L.x);
  const at = (a, r) => [L.x + Math.cos(a) * r, L.z + Math.sin(a) * r];
  for (let i = 0; i < 9; i++) { const [x, z] = at(dir, L.r + 1.5 - i * 0.9); chunk(x, z).box([x, 0.32, z], [0.78, 0.18, 3.2], i % 2 ? WOOD : shade(WOOD, 1.15), { r: [0, -dir, 0] }); }
  for (let i = 0; i < 70; i++) {
    const a = rnd() * TAU;
    if (Math.abs(Math.atan2(Math.sin(a - dir), Math.cos(a - dir))) < 0.35) continue;
    const [x, z] = at(a, L.r + 0.4 + rnd()), q = chunk(x, z);
    q.cyl([x, 0.55, z], 0.05, 1.1, STEM, { seg: 4, w: 0.25 }); q.cyl([x, 1.2, z], 0.1, 0.35, [0.55, 0.32, 0.15], { seg: 6, w: 0.25 });
  }
  for (let i = 0; i < 18; i++) {
    const [x, z] = at(rnd() * TAU, 4 + rnd() * 13), q = chunk(x, z);
    q.cyl([x, 0.24, z], 0.6 + rnd() * 0.5, 0.06, [0.2, 0.66, 0.3], { seg: 10 });
    if (rnd() < 0.5) q.ball([x, 0.42, z], [0.25, 0.2, 0.25], [1.0, 0.6, 0.78]);
  }
  // bukit & awan di kejauhan
  const hills = new Geo(), clouds = new Geo();
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = 155 + rnd() * 10; hills.ball([Math.cos(a) * r, -4, Math.sin(a) * r], [26 + rnd() * 10, 18 + rnd() * 14, 26], shade(map.forest, 0.9 + rnd() * 0.15), { seg: 10, rings: 7 }); }
  for (let i = 0; i < 16; i++) {
    const a = rnd() * TAU, r = 30 + rnd() * 100, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 34 + rnd() * 14;
    for (let j = 0; j < 4; j++) clouds.ball([x + j * 3 - 4.5, y + (j % 2) * 1.2, z], [3.2, 2.2 + (j % 2), 2.8], [1, 1, 1]);
  }
  const water = new Geo();
  for (let i = 0; i < 10; i++) water.ring([L.x, 0.25, L.z], i * L.r / 10, (i + 1) * L.r / 10, map.water, 48);
  return { ground, chunks: [...chunks.values()], solids, water, hills, clouds };
}

// kebun milik satu pemain: tanah bundar + pagar + tandon
function garden(mapId, slot, land, occupied) {
  const map = G.MAPS[mapId], g = new Geo(), c = G.gardenCenter(slot), R = G.LAND.radius[land];
  const y = 0.075 + slot * 0.001;
  g.ring([c.x, y, c.z], 0, R + 0.5, [0.46, 0.31, 0.2], 56);
  g.ring([c.x, y + 0.01, c.z], 0, R, occupied ? [0.65, 0.45, 0.28] : shade(map.ground, 0.94), 56);
  const rnd = seeded(77 + slot);
  for (let i = 0; i < R * R * 0.7; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * (R - 0.4); g.ring([c.x + Math.cos(a) * r, y + 0.015, c.z + Math.sin(a) * r], 0, 0.12 + rnd() * 0.22, occupied ? [0.57, 0.38, 0.23] : map.forest, 6); }
  const gate = c.a + Math.PI, n = Math.round(R * 4.2), fence = slot % 2 ? [0.98, 0.95, 0.88] : [0.85, 0.62, 0.38];
  const open = a => Math.abs(Math.atan2(Math.sin(a - gate), Math.cos(a - gate))) < 3.2 / R;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, b = (i + 1) / n * TAU, rr = R + 0.75;
    if (open(a)) continue;
    const x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
    g.box([x, 0.5, z], [0.24, 1.0, 0.24], fence, { r: [0, -a, 0] });
    g.cone([x, 1.14, z], 0.2, 0.28, fence, { seg: 4 });
    if (!open(b)) {
      const m = (a + b) / 2, len = rr * TAU / n;
      for (const h of [0.4, 0.78]) g.box([c.x + Math.cos(m) * rr, h, c.z + Math.sin(m) * rr], [0.09, 0.13, len], fence, { r: [0, -m, 0] });
    }
  }
  const t = tandonPos(slot, land);
  for (const dx of [-0.7, 0.7]) for (const dz of [-0.7, 0.7]) g.box([t.x + dx, 0.5, t.z + dz], [0.18, 1.0, 0.18], WOOD);
  g.cyl([t.x, 1.95, t.z], 1.1, 1.9, [0.3, 0.68, 0.95], { seg: 14 });
  g.cone([t.x, 3.2, t.z], 1.25, 0.65, [0.95, 0.35, 0.3], { seg: 14 });
  for (const h of [1.3, 2.6]) g.cyl([t.x, h, t.z], 1.16, 0.12, [0.85, 0.9, 0.95], { seg: 14 });
  return g;
}
function tandonPos(slot, land) {
  const c = G.gardenCenter(slot), a = c.a + Math.PI + 0.62, r = G.LAND.radius[land] + 2.2;
  return { x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r };
}

// ---------- benda event ----------
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
// roda putar: cakram tegak di bidang XY, menghadap +Z
function wheel(R) {
  const g = new Geo(), n = G.WHEEL.length, step = TAU / n;
  const cols = [[0.55, 0.25, 0.85], [0.80, 0.60, 1.0], [0.38, 0.16, 0.65], [0.93, 0.50, 0.95]];
  for (let i = 0; i < n; i++) {
    const front = [], back = [], c = i === n - 1 ? [1.0, 0.78, 0.15] : cols[i % cols.length];
    for (let k = 0; k < 6; k++) {
      const a = (i + k / 6) * step, b = (i + (k + 1) / 6) * step;
      const A = [Math.cos(a) * R, Math.sin(a) * R], B = [Math.cos(b) * R, Math.sin(b) * R];
      front.push([[0, 0, 0.22], [0, 0, 1]], [[A[0], A[1], 0.22], [0, 0, 1]], [[B[0], B[1], 0.22], [0, 0, 1]]);
      back.push([[0, 0, -0.22], [0, 0, -1]], [[B[0], B[1], -0.22], [0, 0, -1]], [[A[0], A[1], -0.22], [0, 0, -1]]);
    }
    g.add(front, { c }); g.add(back, { c: [0.3, 0.12, 0.5] });
    const a = i * step;
    g.box([Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0.24], [R, 0.07, 0.05], [1, 0.92, 0.6], { r: [0, 0, a] });
  }
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * TAU;
    g.box([Math.cos(a) * R, Math.sin(a) * R, 0], [0.24, R * TAU / 40 + 0.06, 0.62], [0.42, 0.18, 0.7], { r: [0, 0, a] });
    if (i % 2 === 0) g.ball([Math.cos(a) * R, Math.sin(a) * R, 0.38], 0.15, [1, 0.9, 0.45], { seg: 8, rings: 6 });
  }
  g.ball([0, 0, 0.3], [0.55, 0.55, 0.35], [1.0, 0.8, 0.2]);
  return g;
}
function wheelStand(R, h) {
  const g = new Geo();
  for (const s of [-1, 1]) g.cyl([s * 1.6, h / 2, -0.65], 0.28, h + 0.3, [0.35, 0.15, 0.6], { r: [0, 0, s * 0.28], top: 0.7 });
  g.cyl([0, h, -0.45], 0.25, 0.5, [0.9, 0.7, 0.2], { r: [1.57, 0, 0] });
  g.box([0, 0.2, -0.6], [5, 0.4, 1.6], [0.48, 0.24, 0.75]);
  g.cone([0, h + R + 0.15, 0.5], 0.42, 0.9, [1.0, 0.25, 0.4], { r: [Math.PI, 0, 0] });
  for (const s of [-1, 1]) { g.cyl([s * 3.2, 1.2, 0], 0.2, 2.4, [0.55, 0.3, 0.8]); g.ball([s * 3.2, 2.6, 0], 0.36, [0.95, 0.6, 1.0]); }
  return g;
}
function fusionMachine() {
  const g = new Geo(), o = [0.98, 0.52, 0.1], dark = [0.35, 0.25, 0.28], metal = [0.78, 0.8, 0.86];
  g.cyl([0, 0.25, 0], 2.1, 0.5, dark, { seg: 20 });
  g.cyl([0, 0.58, 0], 1.8, 0.18, o, { seg: 20 });
  for (const s of [-1, 1]) {
    g.cyl([s * 1.25, 1.55, 0], 0.55, 1.8, [0.6, 0.85, 1.0]);
    for (const y of [0.75, 2.45]) g.cyl([s * 1.25, y, 0], 0.66, 0.3, o);
    g.ball([s * 1.25, 2.7, 0], [0.5, 0.32, 0.5], metal);
    g.cyl([s * 0.68, 2.85, 0], 0.13, 1.35, metal, { r: [0, 0, s * 1.15] });
  }
  g.cyl([0, 1.5, 0], 0.4, 1.7, dark, { top: 0.55 });
  g.cyl([0, 2.45, 0], 0.55, 0.22, metal);
  return g;
}
function fusionCore() { return new Geo().ball([0, 0, 0], 0.62, [1.0, 0.72, 0.15]).ball([0, 0, 0], [0.9, 0.09, 0.9], [1, 0.45, 0.05]); }
function potionStall() {
  const g = new Geo(), green = [0.2, 0.62, 0.45], purple = [0.45, 0.25, 0.65];
  g.box([0, 0.65, 0.7], [3.2, 1.3, 0.75], [0.45, 0.3, 0.22]);
  g.box([0, 1.37, 0.7], [3.45, 0.14, 0.95], [0.66, 0.46, 0.3]);
  for (const x of [-1.55, 1.55]) g.cyl([x, 1.7, -0.7], 0.1, 3.4, [0.4, 0.28, 0.2]);
  g.cone([0, 3.9, -0.5], 2.3, 1.3, green, { seg: 8 });
  ['beku', 'emas', 'listrik', 'pelangi'].forEach((k, i) => {
    const c = { beku: [0.5, 0.85, 1], emas: [1, 0.8, 0.15], listrik: [1, 0.95, 0.3], pelangi: [0.95, 0.4, 0.85] }[k], x = -1.2 + i * 0.8;
    g.ball([x, 1.68, 0.7], 0.25, c); g.cyl([x, 1.97, 0.7], 0.08, 0.22, c); g.ball([x, 2.1, 0.7], 0.09, [0.5, 0.3, 0.2]);
  });
  g.ball([0, 1.4, -0.35], [0.5, 0.75, 0.42], purple);
  g.ball([0, 2.4, -0.35], 0.5, SKINS[1]);
  face(g, 2.42, 0.12, 0.17);
  g.cyl([0, 2.8, -0.35], 0.75, 0.08, purple);
  g.cone([0, 3.3, -0.35], 0.45, 1.0, purple, { r: [0, 0, 0.12] });
  g.ball([2.2, 0.6, 0.6], [0.65, 0.55, 0.65], [0.18, 0.17, 0.22]);
  g.cyl([2.2, 1.05, 0.6], 0.55, 0.1, [0.4, 1.0, 0.55]);
  return g;
}
// benda jatuh: box bibit, telur, peti, meteor, bintang
function drop(kind, tier) {
  const g = new Geo(), rar = G.RARITY[tier] ? rgb(G.RARITY[tier].color) : null, cream = [1, 0.97, 0.85];
  if (kind === 'seed') {
    g.box([0, 0.5, 0], [0.9, 0.8, 0.9], rar);
    g.box([0, 0.94, 0], [1.02, 0.18, 1.02], rar);
    g.box([0, 0.54, 0], [0.2, 1.02, 1.05], cream);
    g.box([0, 0.54, 0], [1.05, 1.02, 0.2], cream);
    for (const s of [-1, 1]) g.ball([s * 0.17, 1.16, 0], [0.2, 0.11, 0.12], cream, { r: [0, 0, s * 0.5] });
  } else if (kind === 'egg') {
    const gold = tier === 'emas', shell = gold ? [1, 0.8, 0.15] : [1, 0.95, 0.85], dot = gold ? [1, 0.97, 0.7] : [0.4, 0.75, 0.95];
    g.ball([0, 0.65, 0], [0.5, 0.66, 0.5], shell, { seg: 16, rings: 12 });
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, y = 0.35 + (i % 4) * 0.2, k = Math.sqrt(1 - ((y - 0.65) / 0.66) ** 2) * 0.48;
      g.ball([Math.cos(a) * k, y, Math.sin(a) * k], 0.1, dot, { seg: 7, rings: 5 });
    }
  } else if (kind === 'misc') {
    g.box([0, 0.5, 0], [0.95, 0.9, 0.95], [0.72, 0.5, 0.28]);
    for (const y of [0.12, 0.88]) g.box([0, y, 0], [1.05, 0.14, 1.05], rar);
    for (const s of [-1, 1]) { g.box([0, 0.5, s * 0.49], [1.15, 0.12, 0.05], WOOD, { r: [0, 0, s * 0.75] }); g.box([s * 0.49, 0.5, 0], [0.05, 0.12, 1.15], WOOD, { r: [s * 0.75, 0, 0] }); }
  } else if (kind === 'meteor') {
    const rock = [0.24, 0.18, 0.2];
    g.ball([0, 0.65, 0], [0.7, 0.62, 0.66], rock, { seg: 7, rings: 5 });
    for (let i = 0; i < 6; i++) { const a = i * 2.4; g.ball([Math.cos(a) * 0.5, 0.4 + (i % 3) * 0.28, Math.sin(a) * 0.5], 0.27, rock, { seg: 5, rings: 4 }); }
    for (let i = 0; i < 9; i++) { const a = i * 1.7, y = 0.3 + (i % 4) * 0.24; g.ball([Math.cos(a) * 0.66, y, Math.sin(a) * 0.66], 0.13, i % 2 ? rar : [1.0, 0.5, 0.08], { seg: 6, rings: 4 }); }
    g.cone([0, 1.45, 0], 0.22, 0.6, rar, { seg: 5 });
  } else {
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + i * TAU / 5;
      g.cone([Math.cos(a) * 0.55, 0.9 + Math.sin(a) * 0.55, 0], 0.3, 0.75, rar, { r: [0, 0, a - Math.PI / 2], depth: 0.18, seg: 8 });
    }
    g.ball([0, 0.9, 0], [0.45, 0.45, 0.26], [1.0, 0.93, 0.55]);
    face(g, 0.95, 0.24, 0.13);
  }
  return g;
}

window.Models = { wheel, wheelStand, fusionMachine, fusionCore, potionStall, drop, character, backTank, pet, plant, sprinkler, world, garden, tandonPos, seeded, SHIRTS, SKINS, HATS };
})();
