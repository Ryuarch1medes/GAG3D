/* Klien: jaringan (online/offline), gerak, kamera, render dunia, input, suara. */
(function () {
'use strict';
const G = window.GAG, MD = window.Models, { M4, Geo, Renderer } = window.Engine;
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('gag3d.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('gag3d.' + k, JSON.stringify(v)); } catch (e) { /* mode privat */ } },
};
let token = store.get('token', '');
if (!token) { token = Array.from({ length: 24 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.random() * 36 | 0]).join(''); store.set('token', token); }

const settings = Object.assign({ name: '', look: { shirt: 1, hat: 0, skin: 0 }, quality: 1, outline: true, sound: true, music: false,
  sens: 1, joystick: true, server: '' }, store.get('settings', {}));

const App = window.App = {
  settings, store, saveSettings: () => store.set('settings', settings),
  mode: 'menu', mapId: 0, pid: 0, slot: 0, players: new Map(), barters: [], trade: null,
  admin: false, events: {}, eventIds: {}, drops: new Map(),
  tool: 'hand', serverUp: false, lobby: null, forcedOffline: false,
  onNet: () => {}, toast: () => {},
};
App.me = () => App.players.get(App.pid);

// ================= SUARA =================
let actx = null;
function tone(freq, dur, type, vol, when) {
  if (!actx) return;
  const t = actx.currentTime + (when || 0), o = actx.createOscillator(), v = actx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
  v.gain.setValueAtTime(vol || 0.08, t); v.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(v); v.connect(actx.destination); o.start(t); o.stop(t + dur);
}
const SOUNDS = { plant: [[260, 0.12], [390, 0.12]], harvest: [[520, 0.1], [660, 0.1], [880, 0.16]], water: [[900, 0.07], [700, 0.07], [800, 0.09]], good: [[600, 0.1], [900, 0.14]], bad: [[200, 0.15]] };
App.sound = name => { if (settings.sound) (SOUNDS[name] || []).forEach(([f, d], i) => tone(f, d, name === 'bad' ? 'square' : 'triangle', 0.07, i * 0.07)); };
const SCALE = [523, 587, 659, 784, 880, 1047];
let note = 2;
setInterval(() => {
  if (!settings.music || !actx || document.hidden) return;
  note = Math.max(0, Math.min(SCALE.length - 1, note + (Math.random() * 5 | 0) - 2));
  tone(SCALE[note], 0.5, 'sine', 0.035);
  if (Math.random() < 0.25) tone(SCALE[note] / 4, 0.9, 'triangle', 0.045);
}, 420);
addEventListener('pointerdown', () => {
  try { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); } catch (e) { actx = null; }
});

// ================= JARINGAN =================
let ws = null, lastMsg = 0, local = null, retryT = 0;

function serverUrl() {
  let s = settings.server.trim();
  if (s) {
    s = s.replace(/^https?:\/\//, '').replace(/^wss?:\/\//, '').replace(/\/.*$/, '');
    return 'ws://' + s + '/ws';
  }
  if (location.protocol === 'http:') return 'ws://' + location.host + '/ws';
  if (location.protocol === 'https:') return 'wss://' + location.host + '/ws';
  return null; // dibuka langsung dari file
}

function connect() {
  if (App.forcedOffline) return;
  if (ws && ws.readyState <= 1) return;
  const url = serverUrl();
  if (!url) { App.serverUp = false; return App.onNet(); }
  let sock;
  try { sock = new WebSocket(url); } catch (e) { App.serverUp = false; return App.onNet(); }
  ws = sock;
  const timer = setTimeout(() => { if (sock.readyState === 0) drop(sock); }, 3500);
  sock.onopen = () => { clearTimeout(timer); lastMsg = performance.now(); };
  sock.onmessage = e => {
    if (sock !== ws) return;
    lastMsg = performance.now();
    let m; try { m = JSON.parse(e.data); } catch (err) { return; }
    if (m.t === 'lobby') {
      const was = App.serverUp;
      App.serverUp = true; App.lobby = m; App.onNet();
      if (!was && App.mode === 'offline') App.toast('🌐 Server tersedia! Buka ⚙️ → Menu utama untuk main online', 'good');
    } else if (m.t !== 'pong' && (m.t === 'welcome' || App.mode === 'online')) handle(m);
  };
  sock.onclose = () => { clearTimeout(timer); drop(sock); };
}
function drop(sock) {
  if (sock !== ws) return;
  ws = null;
  sock.onclose = sock.onmessage = null;
  try { sock.close(); } catch (e) { /* sudah tertutup */ }
  App.serverUp = false; App.lobby = null; App.pending = null;
  if (App.mode === 'online') {
    App.toast('📴 Koneksi server putus. Pindah ke mode offline', 'bad');
    startOffline(App.mapId);
  }
  App.onNet();
}
const wsSend = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };

setInterval(() => {
  const now = performance.now();
  if (ws && ws.readyState === 1) {
    wsSend({ t: 'ping' });
    if (!document.hidden && now - lastMsg > 9000) drop(ws);
  } else if (now - retryT > 8000) { retryT = now; connect(); }
}, 2500);
addEventListener('offline', () => { if (ws && !/^(localhost|127\.)/.test(location.hostname)) drop(ws); });

App.reconnect = () => { App.forcedOffline = false; if (ws) drop(ws); connect(); App.onNet(); };
App.goOffline = () => { App.forcedOffline = true; if (ws) drop(ws); App.onNet(); };

App.play = mapId => {
  if (App.serverUp) {
    App.pending = mapId;
    wsSend({ t: 'join', map: mapId, token, name: settings.name, look: settings.look });
  } else startOffline(mapId);
};

// Kode admin versi offline: yang disimpan hanya sidiknya, bukan kodenya.
function sidik(s) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  const a = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  const b = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
}
const checkCodeOffline = text => sidik(text) === '19c36111607a3ec4' ? 'ok' : sidik(text.trim().toLowerCase()) === 'd21a6d2894edc934' ? 'mirip' : '';

function startOffline(mapId) {
  local = null;
  const game = new G.Game(mapId, (pid, msg) => { if (local && local.game === game) handle(msg); });
  game.isAdminCode = checkCodeOffline;
  const profile = G.loadProfile(store.get('offline', null), settings.name);
  profile.name = G.cleanName(settings.name); profile.look = G.cleanLook(settings.look);
  const s = game.addPlayer(profile);
  local = { game, s };
  handle({ t: 'welcome', pid: s.pid, slot: s.slot, map: mapId, x: s.x, z: s.z, offline: true });
  handle(game.snapshot());
}
function saveOffline() {
  if (!local) return;
  local.s.p.lastSeen = Date.now();
  store.set('offline', local.s.p);
}
setInterval(saveOffline, 4000);
addEventListener('pagehide', () => { if (local) local.game.finishSpin(); saveOffline(); });
document.addEventListener('visibilitychange', () => { lastMsg = performance.now(); if (document.hidden) saveOffline(); });

App.act = (a, data) => {
  const msg = Object.assign({ a }, data);
  if (App.mode === 'online') { sendPos(true); wsSend(Object.assign({ t: 'act' }, msg)); }
  else if (local) {
    local.game.move(App.pid, pos);
    local.game.action(App.pid, msg);
    local.game.tick(0);
    saveOffline();
  }
};

App.leave = () => {
  if (local) local.game.finishSpin();
  saveOffline();
  if (App.mode === 'online') wsSend({ t: 'leave' });
  local = null; App.mode = 'menu'; App.players.clear(); App.trade = null;
  App.onMode();
};

function entity(d) {
  return { pid: d.pid, slot: d.slot, x: d.x, z: d.z, ry: d.ry || 0, tx: d.x, tz: d.z, try: d.ry || 0, mv: 0, p: d.p, walk: 0, pets: [], bubble: null };
}
// waktu disimpan sebagai jam lokal supaya hitung mundur mulus
function setEvents(left, ids) {
  for (const k in left || {}) if (!App.events[k] && G.SPOTS[k]) burst('harvest', G.SPOTS[k].x, G.SPOTS[k].z);
  App.eventIds = ids || {};
  App.events = {};
  for (const k in left || {}) App.events[k] = performance.now() + left[k] * 1000;
}
function addDrop(d) { App.drops.set(d.id, Object.assign({}, d, { born: performance.now() - d.age * 1000 })); }
function upsert(d) {
  const e = App.players.get(d.pid);
  if (!e) App.players.set(d.pid, entity(d));
  else { e.p = d.p; e.slot = d.slot; }
}

function handle(m) {
  if (m.t === 'welcome') {
    if (!m.offline) { local = null; App.pending = null; }
    App.mode = m.offline ? 'offline' : 'online';
    App.mapId = m.map; App.pid = m.pid; App.slot = m.slot;
    App.players.clear(); App.trade = null; App.tool = 'hand';
    App.admin = false; App.events = {}; App.drops.clear();
    loadMap(m.map);
    const c = G.gardenCenter(m.slot);
    pos.x = m.x; pos.z = m.z; pos.ry = c.a; goal = null;
    cam.yaw = Math.atan2(-Math.cos(c.a), -Math.sin(c.a));
    App.onMode();
  } else if (m.t === 'snapshot') {
    App.players.clear();
    m.players.forEach(upsert);
    App.barters = m.barters;
    setEvents(m.events, m.eventIds);
    App.drops.clear(); (m.drops || []).forEach(addDrop);
    App.refresh();
  } else if (m.t === 'player') { upsert(m.player); App.refresh(); }
  else if (m.t === 'moves') {
    for (const [pid, x, z, ry, mv] of m.list) {
      const e = App.players.get(pid);
      if (e && pid !== App.pid) { e.tx = x; e.tz = z; e.try = ry; e.mv = mv; }
    }
  } else if (m.t === 'leave') { App.players.delete(m.pid); App.refresh(); }
  else if (m.t === 'toast') { App.toast(m.text, m.kind); App.sound(m.kind); }
  else if (m.t === 'fx') { burst(m.kind, m.x, m.z); if (m.pid === App.pid) App.sound(m.kind); }
  else if (m.t === 'events') { setEvents(m.left, m.ids); App.refresh(); }
  else if (m.t === 'spin') {
    // roda berhenti dengan hadiah terpilih tepat di bawah jarum (atas)
    const n = G.WHEEL.length, stop = Math.PI / 2 - (m.index + 0.5) * Math.PI * 2 / n;
    const turns = Math.ceil((wheel.angle - stop) / (Math.PI * 2)) + 5;
    wheel.spin = { from: wheel.angle, to: stop + turns * Math.PI * 2, t: performance.now() };
    if (m.pid !== App.pid) App.toast('🎡 ' + m.name + ' memutar roda!');
  }
  else if (m.t === 'drop') addDrop(m.drop);
  else if (m.t === 'undrop') App.drops.delete(m.id);
  else if (m.t === 'admin') { App.admin = true; App.onAdmin(); }
  else if (m.t === 'barters') { App.barters = m.barters; App.refresh(); }
  else if (m.t === 'chat') {
    const e = App.players.get(m.pid);
    if (e) e.bubble = { text: m.text, until: performance.now() + 5000 };
    App.onChat(m.name, m.text);
  } else if (m.t === 'trade') App.onTrade(m.trade);
  else if (m.t === 'tradeRequest') App.onTradeRequest(m);
  else if (m.t === 'full') { App.pending = null; App.toast('Peta penuh (6/6). Pilih peta lain', 'bad'); }
}

// ================= DUNIA & RENDER =================
const canvas = $('view');
let R;
try { R = new Renderer(canvas); }
catch (e) {
  document.body.innerHTML = '<p style="padding:30px;font-size:18px">Maaf, game 3D ini butuh browser dengan WebGL (Chrome/Firefox/Edge terbaru).<br><br>' + String(e.message).replace(/</g, '&lt;') + '</p>';
  return;
}
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 500); });

let world = null, loadedMap = -1;
const gardens = [], cache = new Map(), solidGrid = new Map();
const mesh = (key, build) => { let m = cache.get(key); if (!m) cache.set(key, m = R.mesh(build())); return m; };

function loadMap(id) {
  if (loadedMap === id) return;
  if (world) [world.ground, world.water, world.hills, world.clouds, ...world.chunks].forEach(o => R.free(o.mesh || o));
  gardens.forEach(g => g && R.free(g.mesh)); gardens.length = 0;
  loadedMap = id;
  const w = MD.world(id);
  world = { ground: R.mesh(w.ground), water: R.mesh(w.water), hills: R.mesh(w.hills), clouds: R.mesh(w.clouds),
    chunks: w.chunks.map(c => ({ mesh: R.mesh(c.geo), x: c.x, z: c.z })), solids: w.solids };
  solidGrid.clear();
  for (const s of w.solids) {
    const k = Math.floor(s.x / 8) + ',' + Math.floor(s.z / 8);
    if (!solidGrid.has(k)) solidGrid.set(k, []);
    solidGrid.get(k).push(s);
  }
}

const shadowMesh = mesh('shadow', () => new Geo().ring([0, 0, 0], 0, 1, [0.1, 0.15, 0.1], 18));
const soilMesh = mesh('soil', () => new Geo().ring([0, 0, 0], 0, 1, [0.36, 0.24, 0.16], 18));
const ringMesh = mesh('ring', () => new Geo().ring([0, 0, 0], 0.86, 1, [1, 1, 1], 40));
const tmp = new Float32Array(16);
const mat = (x, y, z, ry, s, sy, sz, rx) => M4.model(tmp, x, y, z, ry, s, sy, sz, rx);

// ---------- kamera & pemain lokal ----------
const cam = { yaw: 0, pitch: 0.62, dist: 17, eye: [0, 10, 10], target: [0, 0, 0] };
const pos = { x: 0, z: 0, ry: 0, mv: 0 };
let goal = null, posT = 0, lastSent = '';
const keys = {}, joy = { x: 0, y: 0 };
App.cam = cam; App.pos = pos;

function sendPos(force) {
  const m = { t: 'pos', x: +pos.x.toFixed(2), z: +pos.z.toFixed(2), ry: +pos.ry.toFixed(2), mv: pos.mv };
  const s = JSON.stringify(m);
  if (force || s !== lastSent) { lastSent = s; wsSend(m); }
}

function collide() {
  const gx = Math.floor(pos.x / 8), gz = Math.floor(pos.z / 8);
  const push = s => {
    const dx = pos.x - s.x, dz = pos.z - s.z, d = Math.hypot(dx, dz), min = s.r + 0.42;
    if (d < min && d > 0.001) { pos.x = s.x + dx / d * min; pos.z = s.z + dz / d * min; }
  };
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) (solidGrid.get((gx + i) + ',' + (gz + j)) || []).forEach(push);
  for (let i = 0; i < 6; i++) if (gardens[i]) push({ x: gardens[i].tandon.x, z: gardens[i].tandon.z, r: 1.1 });
  if (App.events.roulette) for (const x of [-2.3, 0, 2.3]) push({ x, z: G.SPOTS.roulette.z - 0.4, r: 1.1 });
  if (App.events.fusion) push({ x: G.SPOTS.fusion.x, z: G.SPOTS.fusion.z, r: 2 });
  if (App.events.potion) push({ x: G.SPOTS.potion.x, z: G.SPOTS.potion.z, r: 1.6 });
  // danau: hanya boleh lewat dermaga
  const L = G.LAKE, dx = pos.x - L.x, dz = pos.z - L.z, d = Math.hypot(dx, dz);
  if (d < L.r + 0.3) {
    const l = Math.hypot(L.x, L.z), ux = -L.x / l, uz = -L.z / l;
    const along = dx * ux + dz * uz, side = Math.abs(dx * uz - dz * ux);
    if (!(along > L.r - 6.5 && side < 1.4) && d > 0.001) { pos.x = L.x + dx / d * (L.r + 0.3); pos.z = L.z + dz / d * (L.r + 0.3); }
  }
  const r = Math.hypot(pos.x, pos.z);
  if (r > G.WORLD_R) { pos.x *= G.WORLD_R / r; pos.z *= G.WORLD_R / r; }
}

function movePlayer(dt) {
  const me = App.me();
  if (!me) return;
  let jx = joy.x, jy = joy.y;
  if (!App.typing()) {
    if (keys.KeyA || keys.ArrowLeft) jx -= 1;
    if (keys.KeyD || keys.ArrowRight) jx += 1;
    if (keys.KeyW || keys.ArrowUp) jy -= 1;
    if (keys.KeyS || keys.ArrowDown) jy += 1;
    if (keys.KeyQ) cam.yaw += dt * 2;
    if (keys.KeyR) cam.yaw -= dt * 2;
  }
  const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
  let vx = c * jx + s * jy, vz = -s * jx + c * jy;
  let len = Math.hypot(vx, vz);
  if (len > 0.05) goal = null;
  else if (goal) {
    vx = goal.x - pos.x; vz = goal.z - pos.z;
    const d = Math.hypot(vx, vz);
    if (d < 0.4) { goal = null; vx = vz = 0; } else { vx /= d; vz /= d; }
    len = Math.hypot(vx, vz);
  }
  pos.mv = len > 0.05 ? 1 : 0;
  if (pos.mv) {
    const k = Math.min(1, len) / len * G.moveSpeed(me.p) * dt;
    const ox = pos.x, oz = pos.z;
    pos.x += vx * k; pos.z += vz * k;
    pos.ry = Math.atan2(vx, vz);
    collide();
    if (goal) { goal.stuck = Math.hypot(pos.x - ox, pos.z - oz) < G.moveSpeed(me.p) * dt * 0.2 ? (goal.stuck || 0) + dt : 0; if (goal.stuck > 0.8) goal = null; }
  }
  me.x = pos.x; me.z = pos.z; me.ry = pos.ry; me.mv = pos.mv;
}

App.travel = where => {
  const c = G.gardenCenter(App.slot);
  if (where === 'home') { pos.x = c.x - Math.cos(c.a) * 6; pos.z = c.z - Math.sin(c.a) * 6; cam.yaw = Math.atan2(-Math.cos(c.a), -Math.sin(c.a)); }
  else if (where === 'market') { pos.x = 5 + (Math.random() - 0.5) * 2; pos.z = 6.5 + (Math.random() - 0.5) * 2; }
  else { const L = G.LAKE, l = Math.hypot(L.x, L.z), k = (l - L.r - 2.5) / l; pos.x = L.x * k; pos.z = L.z * k; cam.yaw = Math.atan2(-L.x, -L.z); }
  goal = null;
};

// ---------- partikel ----------
const parts = [], ambient = [];
function burst(kind, x, z) {
  const col = kind === 'water' ? [0.35, 0.75, 1] : kind === 'harvest' ? [1, 0.85, 0.15] : [0.62, 0.42, 0.25];
  const n = kind === 'water' ? 40 : 22;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, s = Math.random() * 3;
    parts.push({ x: x + Math.cos(a) * 0.3, y: kind === 'water' ? 1.8 : 0.5, z: z + Math.sin(a) * 0.3, vx: Math.cos(a) * s, vy: 2 + Math.random() * 3, vz: Math.sin(a) * s, life: 0.9, col, size: 0.22 });
  }
}
function stepParticles(dt, time) {
  const data = [];
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life -= dt; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.life <= 0 || p.y < 0) { parts.splice(i, 1); continue; }
    data.push(p.x, p.y, p.z, p.col[0], p.col[1], p.col[2], 1, p.size);
  }
  const map = G.MAPS[App.mapId], count = [40, 90, 160][settings.quality];
  while (ambient.length < count) ambient.push({ x: (Math.random() - 0.5) * 60, y: Math.random() * 14, z: (Math.random() - 0.5) * 60, s: Math.random() * 6 });
  ambient.length = count;
  for (const a of ambient) {
    a.y -= dt * (App.mapId === 1 ? -0.4 : 0.9);
    if (a.y < 0) a.y = 14; if (a.y > 14) a.y = 0;
    const wx = cam.target[0] + ((a.x + Math.sin(time * 0.7 + a.s) * 1.5 - cam.target[0]) % 60 + 90) % 60 - 30;
    const wz = cam.target[2] + ((a.z + Math.cos(time * 0.5 + a.s) - cam.target[2]) % 60 + 90) % 60 - 30;
    data.push(wx, a.y, wz, map.particle[0], map.particle[1], map.particle[2], 0.9, App.mapId === 1 ? 0.1 : 0.17);
  }
  return data;
}

// ---------- gambar pemain, pet, kebun ----------
function drawCharacter(e, time) {
  const look = e.p.look, key = look.shirt + '_' + look.hat + '_' + look.skin;
  let parts3 = cache.get('char' + key);
  if (!parts3) {
    const g = MD.character(look);
    cache.set('char' + key, parts3 = { body: R.mesh(g.body), head: R.mesh(g.head), arm: R.mesh(g.arm), leg: R.mesh(g.leg) });
  }
  const swing = e.mv ? Math.sin(e.walk) * 0.8 : Math.sin(time * 2) * 0.05;
  const bob = e.mv ? Math.abs(Math.sin(e.walk)) * 0.12 : 0;
  const c = Math.cos(e.ry), s = Math.sin(e.ry);
  const put = (m, lx, ly, rx) => R.draw(m, { m: mat(e.x + c * lx, ly, e.z - s * lx, e.ry, 1, 1, 1, rx), outline: 0.035 });
  if (!R.shadowOn) R.draw(shadowMesh, { m: mat(e.x, 0.12, e.z, 0, 0.65), tint: [1, 1, 1, 0.25] });
  put(parts3.body, 0, bob); put(parts3.head, 0, bob);
  put(parts3.arm, 0.47, 1.2 + bob, swing); put(parts3.arm, -0.47, 1.2 + bob, -swing);
  put(parts3.leg, 0.18, 0.62 + bob * 0.4, -swing); put(parts3.leg, -0.18, 0.62 + bob * 0.4, swing);
  put(mesh('tank' + e.p.tankLv, () => MD.backTank(e.p.tankLv)), 0, bob);
}
function drawPets(e, dt, time) {
  const p = e.p;
  p.equipped.forEach((uid, i) => {
    const owned = p.pets.find(q => q.uid === uid);
    if (!owned) return;
    const side = [-1.35, 1.35, 0][i], back = [1.1, 1.1, 2.1][i];
    const tx = e.x - Math.sin(e.ry) * back + Math.cos(e.ry) * side, tz = e.z - Math.cos(e.ry) * back - Math.sin(e.ry) * side;
    let st = e.pets[i];
    if (!st || Math.hypot(st.x - tx, st.z - tz) > 14) st = e.pets[i] = { x: tx, z: tz, ry: e.ry };
    const dx = tx - st.x, dz = tz - st.z, d = Math.hypot(dx, dz), k = Math.min(1, dt * 4);
    st.x += dx * k; st.z += dz * k;
    st.ry = d > 0.25 ? Math.atan2(dx, dz) : st.ry + Math.atan2(Math.sin(e.ry - st.ry), Math.cos(e.ry - st.ry)) * k;
    const fly = ['lebah', 'hantu', 'naga'].includes(owned.id);
    const y = fly ? 0.9 + Math.sin(time * 3 + i) * 0.2 : (d > 0.25 ? Math.abs(Math.sin(time * 9 + i * 2)) * 0.3 : 0);
    const rare = G.PETS[owned.id].rarity;
    R.draw(shadowMesh, { m: mat(st.x, 0.12, st.z, 0, 0.4), tint: [1, 1, 1, 0.22] });
    R.draw(mesh('pet' + owned.id, () => MD.pet(owned.id)), { m: mat(st.x, y, st.z, st.ry, 1), outline: 0.028 });
    if ((rare === 'legendary' || rare === 'mythic' || owned.f) && Math.random() < dt * 6)
      parts.push({ x: st.x + Math.random() - 0.5, y: y + 0.4, z: st.z + Math.random() - 0.5, vx: 0, vy: 2, vz: 0, life: 0.5, col: [1, 0.9, 0.35], size: 0.18 });
  });
}

const stageOf = g => g >= 1 ? 3 : g > 0.6 ? 2 : g > 0.25 ? 1 : 0;
const stageScale = g => g >= 1 ? 1 : g > 0.6 ? 0.8 + (g - 0.6) * 0.4 : g > 0.25 ? 0.6 + (g - 0.25) * 0.8 : 0.6 + g * 2;
const plantMesh = (id, st) => mesh(st === 0 ? 'sprout' : 'plant_' + id + st, () => MD.plant(id, st));

function drawGardens(time, dt) {
  const bySlot = [];
  for (const e of App.players.values()) bySlot[e.slot] = e;
  for (let i = 0; i < 6; i++) {
    const e = bySlot[i], land = e ? e.p.land : 0, key = land + (e ? 'o' : 'v');
    if (!gardens[i] || gardens[i].key !== key) {
      if (gardens[i]) R.free(gardens[i].mesh);
      gardens[i] = { key, mesh: R.mesh(MD.garden(App.mapId, i, land, !!e)), tandon: MD.tandonPos(i, land) };
    }
    const c = G.gardenCenter(i), rad = G.LAND.radius[land];
    if (!R.visible(c.x, 0, c.z, rad + 5)) continue;
    R.draw(gardens[i].mesh);
    if (!e) continue;
    for (const q of e.p.plants) {
      const x = c.x + q.x, z = c.z + q.z, r = G.PLANTS[q.id].r;
      if (!R.visible(x, 1.5, z, 4)) continue;
      const st = stageOf(q.g), scale = stageScale(q.g);
      R.draw(soilMesh, { m: mat(x, 0.11, z, 0, r * 0.8), tint: q.wet > 0 ? [0.55, 0.65, 0.95, 1] : [1.1, 1.05, 1, 1] });
      const opt = { m: mat(x, 0.08, z, q.uid % 7, scale), outline: st === 3 && settings.quality > 1 ? 0.025 : 0 };
      if (st === 3 && q.m === 'emas') opt.mix = [1, 0.82, 0.1, 0.68];
      if (st === 3 && q.m === 'pelangi') opt.rainbow = true;
      R.draw(plantMesh(q.id, st), opt);
      if ((q.m && st === 3 && Math.random() < dt * 5) || (q.fz && Math.random() < dt * 2) || (st === 3 && Math.random() < dt * 0.5))
        parts.push({ x: x + (Math.random() - 0.5) * r, y: 0.5 + Math.random() * r, z: z + (Math.random() - 0.5) * r, vx: 0, vy: 2.5, vz: 0, life: 0.55, col: q.fz && q.g < 1 ? [0.55, 1, 0.45] : [1, 0.95, 0.45], size: 0.17 });
    }
    for (const sp of e.p.sprinklers) {
      const x = c.x + sp.x, z = c.z + sp.z;
      R.draw(mesh('sprinkler', MD.sprinkler), { m: mat(x, 0.08, z, time * 3, 1), outline: 0.02 });
      if (e.p.tandon > 0 && Math.random() < dt * 14) {
        const a = time * 5 + sp.uid;
        parts.push({ x, y: 0.8, z, vx: Math.cos(a) * 3.5, vy: 2.5, vz: Math.sin(a) * 3.5, life: 0.8, col: [0.45, 0.8, 1], size: 0.15 });
      }
    }
  }
}

// benda yang jatuh dari langit
function drawDrops(time, now, dt) {
  for (const d of App.drops.values()) {
    const age = (now - d.born) / 1000, falling = Math.max(0, 1 - age / G.DROP_FALL);
    const slant = d.kind === 'meteor' || d.kind === 'stardrop';
    const x = d.x + (slant ? falling * 16 : 0);
    const y = falling > 0 ? falling * 24 : 0.08 + (d.kind === 'meteor' ? 0 : Math.abs(Math.sin(time * 2.5 + d.id)) * 0.18);
    if (!R.visible(x, y, d.z, 3)) continue;
    if (!R.shadowOn) R.draw(shadowMesh, { m: mat(d.x, 0.2, d.z, 0, 0.85 - falling * 0.5), tint: [1, 1, 1, 0.3] });
    const spin = time * (falling > 0 ? 3 : d.kind === 'meteor' ? 0 : 0.8) + d.id;
    R.draw(mesh('drop_' + d.kind + d.tier, () => MD.drop(d.kind, d.tier)),
      { m: mat(x, y, d.z, spin, 1), outline: 0.035, glow: d.kind === 'stardrop' ? 0.65 : 0 });
    if (slant && falling > 0 && dt) for (let i = 0; i < 3; i++)
      parts.push({ x: x + Math.random() * 1.2, y: y + 0.6 + Math.random() * 1.2, z: d.z + Math.random() - 0.5, vx: 2, vy: 6, vz: 0, life: 0.55,
        col: d.kind === 'meteor' ? [1, 0.45 + Math.random() * 0.4, 0.05] : [1, 0.95, 0.6 + Math.random() * 0.4], size: 0.45 });
    const special = ['epic', 'legendary', 'mythic', 'emas'].includes(d.tier);
    if (Math.random() < dt * (special ? 9 : 2))
      parts.push({ x: x + Math.random() - 0.5, y: y + 0.8, z: d.z + Math.random() - 0.5, vx: 0, vy: 2.6, vz: 0, life: 0.6, col: [1, 0.95, 0.45], size: 0.2 });
  }
}

// ---------- roda putar, mesin fusion, penjual ramuan ----------
const wheel = { angle: 0, spin: null }, WHEEL_R = 3.4, WHEEL_Y = 5.0;
function drawEventProps(time, now, dt) {
  const S = G.SPOTS;
  if (wheel.spin) {
    const k = Math.min(1, (now - wheel.spin.t) / ((G.SPIN_TIME - 0.3) * 1000));
    wheel.angle = wheel.spin.from + (wheel.spin.to - wheel.spin.from) * (1 - Math.pow(1 - k, 3));
    if (k >= 1) { wheel.spin = null; burst('harvest', S.roulette.x, S.roulette.z + 1); }
  }
  if (App.events.roulette) {
    const x = S.roulette.x, z = S.roulette.z;
    R.draw(mesh('wstand', () => MD.wheelStand(WHEEL_R, WHEEL_Y)), { m: mat(x, 0, z, 0, 1), outline: 0.04 });
    R.draw(mesh('wheel', () => MD.wheel(WHEEL_R)), { m: M4.spinZ(tmp, x, WHEEL_Y, z, wheel.angle), glow: 0.35 });
    if (Math.random() < dt * 14) parts.push({ x: x + (Math.random() - 0.5) * 8, y: 1 + Math.random() * 8, z: z + 0.6, vx: 0, vy: 2, vz: 0, life: 0.8, col: [0.85, 0.5, 1], size: 0.22 });
  }
  if (App.events.fusion) {
    const x = S.fusion.x, z = S.fusion.z;
    R.draw(mesh('fusion', MD.fusionMachine), { m: mat(x, 0, z, 0, 1), outline: 0.04 });
    R.draw(mesh('core', MD.fusionCore), { m: mat(x, 3.25 + Math.sin(time * 3) * 0.2, z, time * 2.5, 1 + Math.sin(time * 6) * 0.07), glow: 0.8 });
    if (Math.random() < dt * 16) { const a = Math.random() * 6.28; parts.push({ x: x + Math.cos(a) * 1.8, y: 0.7, z: z + Math.sin(a) * 1.8, vx: -Math.cos(a) * 2, vy: 6, vz: -Math.sin(a) * 2, life: 0.8, col: [1, 0.55, 0.08], size: 0.24 }); }
  }
  if (App.events.potion) {
    const x = S.potion.x, z = S.potion.z;
    R.draw(mesh('potion', MD.potionStall), { m: mat(x, 0, z, Math.PI / 2, 1), outline: 0.035 });
    if (Math.random() < dt * 9) parts.push({ x: x + 0.6 + (Math.random() - 0.5) * 0.6, y: 1.2, z: z - 2.2 + (Math.random() - 0.5) * 0.6, vx: 0, vy: 3.2, vz: 0, life: 0.9, col: [0.45, 1, 0.6], size: 0.3 });
  }
}

// bayangan tempat tanam: hijau boleh, merah bertabrakan
let hover = null;
function drawGhost() {
  const me = App.me(), seed = App.tool.startsWith('seed:') ? App.tool.slice(5) : null;
  if (!me || !(seed || App.tool === 'sprinkler' || App.tool === 'water')) return;
  const c = G.gardenCenter(App.slot);
  let x = hover ? hover.x : pos.x + Math.sin(pos.ry) * 2, z = hover ? hover.z : pos.z + Math.cos(pos.ry) * 2;
  const lx = x - c.x, lz = z - c.z;
  if (Math.hypot(lx, lz) > G.gardenRadius(me.p) + 3) return;
  if (App.tool === 'water') return R.draw(ringMesh, { m: mat(x, 0.16, z, 0, G.waterRadius(me.p)), tint: [0.3, 0.7, 1, 0.85] });
  const r = seed ? G.PLANTS[seed].r : 0.45;
  const bad = G.placeError(me.p, lx, lz, r);
  const col = bad ? [1, 0.2, 0.2, 0.85] : [0.3, 1, 0.3, 0.85];
  R.draw(ringMesh, { m: mat(x, 0.17, z, 0, r), tint: col });
  // lingkaran ruang tanaman lain supaya jelas batas tabrakannya
  for (const q of me.p.plants) R.draw(ringMesh, { m: mat(c.x + q.x, 0.14, c.z + q.z, 0, G.PLANTS[q.id].r), tint: [1, 1, 1, 0.45] });
  R.draw(seed ? plantMesh(seed, 3) : mesh('sprinkler', MD.sprinkler), { m: mat(x, 0.08, z, 0, seed ? 0.75 : 1), tint: [1, 1, 1, 0.5], mix: [col[0], col[1], col[2], 0.35] });
}

// ---------- label HTML ----------
const labelBox = $('labels'), labels = new Map();
let labelSeen = new Set();
function label(key, text, x, y, z, cls) {
  const p = R.project(x, y, z);
  if (!p || p.d > 75) return;
  let el = labels.get(key);
  if (!el) { el = document.createElement('div'); labelBox.appendChild(el); labels.set(key, el); }
  if (el.textContent !== text) el.textContent = text;
  el.className = 'label ' + (cls || '');
  el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
  el.style.zIndex = String(1000 - Math.round(p.d));
  labelSeen.add(key);
}
function drawLabels(now) {
  labelSeen = new Set();
  if (App.mode !== 'menu') {
    for (const s of G.STALLS) if (Math.hypot(s.x - pos.x, s.z - pos.z) < 32 && !(s.id === 'pet' && App.events.roulette)) label('st' + s.id, s.name, s.x, 4.5, s.z, 'stall');
    label('lake', '💧 Danau', G.LAKE.x, 3, G.LAKE.z, 'stall');
    for (const d of App.drops.values()) if (Math.hypot(d.x - pos.x, d.z - pos.z) < 14 && (now - d.born) / 1000 >= G.DROP_FALL)
      label('d' + d.id, d.kind === 'egg' ? G.EGGS[d.tier].name : G.EVENTS[d.kind].icon + ' ' + G.RARITY[d.tier].name, d.x, 2.1, d.z, 'plant');
    const near = k => App.events[k] && Math.hypot(G.SPOTS[k].x - pos.x, G.SPOTS[k].z - pos.z) < 32;
    if (near('roulette')) {
      G.WHEEL.forEach((seg, i) => {
        const a = wheel.angle + (i + 0.5) * Math.PI * 2 / G.WHEEL.length;
        label('w' + i, seg.icon, G.SPOTS.roulette.x + Math.cos(a) * WHEEL_R * 0.68, WHEEL_Y + Math.sin(a) * WHEEL_R * 0.68 - 0.3, G.SPOTS.roulette.z + 0.35, 'wheel');
      });
      label('ev_r', '🎡 Roda Keberuntungan', G.SPOTS.roulette.x, WHEEL_Y + WHEEL_R + 1.4, G.SPOTS.roulette.z, 'stall');
    }
    if (near('fusion')) label('ev_f', '🔥 Mesin Fusion', G.SPOTS.fusion.x, 4.5, G.SPOTS.fusion.z, 'stall');
    if (near('potion')) label('ev_p', '⚗️ Penjual Mutasi', G.SPOTS.potion.x, 5, G.SPOTS.potion.z, 'stall');
    for (const e of App.players.values()) {
      const pets = e.p.equipped.map(u => { const q = e.p.pets.find(o => o.uid === u); return q ? G.PETS[q.id].icon : ''; }).join('');
      label('p' + e.pid, e.p.name + (e.pid === App.pid ? ' (kamu)' : '') + ' · 🪙' + App.fmt(e.p.coins) + (pets ? ' ' + pets : ''), e.x, 3.15, e.z);
      if (e.bubble && e.bubble.until > now) label('b' + e.pid, e.bubble.text, e.x, 4.1, e.z, 'bubble');
      const c = G.gardenCenter(e.slot), rr = G.gardenRadius(e.p) + 1;
      label('g' + e.pid, '🏡 Kebun ' + e.p.name, c.x - Math.cos(c.a) * rr, 2.2, c.z - Math.sin(c.a) * rr, 'stall');
    }
    const t = gardens[App.slot];
    if (t && App.me()) label('tandon', '🪣 ' + Math.floor(App.me().p.tandon), t.tandon.x, 4.2, t.tandon.z);
    // info tanaman di dekat kursor / pemain
    let best = null, bd = 2.2;
    const fx = hover ? hover.x : pos.x, fz = hover ? hover.z : pos.z;
    for (const e of App.players.values()) {
      const c = G.gardenCenter(e.slot);
      for (const q of e.p.plants) { const d = Math.hypot(c.x + q.x - fx, c.z + q.z - fz); if (d < bd) { bd = d; best = { q, x: c.x + q.x, z: c.z + q.z }; } }
    }
    if (best) {
      const q = best.q, def = G.PLANTS[q.id];
      label('plant', def.icon + ' ' + (q.m ? G.MUT[q.m].name + ' ' : '') + def.name + ' · ' + (q.g >= 1 ? 'Siap panen!' : Math.floor(q.g * 100) + '%') + (q.wet > 0 ? ' 💧' : '') + (q.fz ? ' 🧪' : ''), best.x, 1.6 + def.r, best.z, 'plant');
    }
  }
  for (const [k, el] of labels) if (!labelSeen.has(k)) { el.remove(); labels.delete(k); }
}

// ---------- minimap ----------
const mini = $('minimap').getContext('2d');
function drawMinimap() {
  const k = 75 / 112, X = v => 75 + v * k;
  mini.clearRect(0, 0, 150, 150);
  const rgb = c => 'rgb(' + c.map(v => v * 255 | 0).join(',') + ')';
  const dot = (x, z, r, col) => { mini.beginPath(); mini.arc(X(x), X(z), r, 0, 7); mini.fillStyle = col; mini.fill(); };
  const map = G.MAPS[App.mapId];
  dot(0, 0, 75, rgb(map.leaves[0]));
  mini.strokeStyle = rgb(map.path); mini.lineWidth = 4;
  for (let i = 0; i < 6; i++) { const c = G.gardenCenter(i); mini.beginPath(); mini.moveTo(75, 75); mini.lineTo(X(c.x), X(c.z)); mini.stroke(); }
  dot(0, 0, G.MARKET_R * k, rgb(map.path));
  dot(G.LAKE.x, G.LAKE.z, G.LAKE.r * k, rgb(map.water));
  for (let i = 0; i < 6; i++) { const c = G.gardenCenter(i); dot(c.x, c.z, 9, i === App.slot ? '#ffc933' : '#a97850'); }
  for (const e of App.players.values()) if (e.pid !== App.pid) dot(e.x, e.z, 3.5, '#fff');
  for (const d of App.drops.values()) dot(d.x, d.z, 2.5, d.kind === 'egg' ? (d.tier === 'emas' ? '#ffd21e' : '#fff8e6') : G.RARITY[d.tier].color);
  dot(pos.x, pos.z, 5, '#e8344e');
  mini.fillStyle = '#3b2a4a'; mini.font = 'bold 13px sans-serif'; mini.textAlign = 'center';
  mini.fillText('🏪', 75, 80);
}

// ---------- loop utama ----------
let last = performance.now(), time = 0, miniT = 0;

// suasana saat event: warna langit, awan, cahaya (angka RGB 0..1, boleh diganti)
const EVENT_SKY = {
  seed:     { sky: [1.0, 0.55, 0.25],  cloud: [1.0, 0.82, 0.45, 1], light: [1.08, 1.0, 0.86] },
  egg:      { sky: [0.95, 0.55, 0.78], cloud: [1.0, 0.8, 0.92, 1],  light: [1.06, 0.95, 1.04] },
  roulette: { sky: [0.46, 0.22, 0.74], cloud: [0.9, 0.6, 1.0, 1],   light: [0.98, 0.82, 1.14] }, // ungu
  fusion:   { sky: [1.0, 0.50, 0.10],  cloud: [1.0, 0.72, 0.3, 1],  light: [1.16, 0.95, 0.74] }, // jingga
  potion:   { sky: [0.24, 0.62, 0.48], cloud: [0.7, 1.0, 0.78, 1],  light: [0.9, 1.08, 0.98] },
  misc:     { sky: [0.38, 0.82, 0.92], cloud: [1.0, 1.0, 1.0, 1],   light: [1.02, 1.04, 1.04] },
  meteor:   { sky: [0.42, 0.12, 0.14], cloud: [0.75, 0.3, 0.2, 1],  light: [1.08, 0.74, 0.68], stars: 0.5 },
  stardrop: { sky: [0.09, 0.10, 0.30], cloud: [0.4, 0.42, 0.8, 1],  light: [0.66, 0.72, 1.06], stars: 1 },
};
let skyNow = null, cloudNow = [1, 1, 1, 1], lightNow = [1, 1, 1], starsNow = 0;
function updateSky(map, dt) {
  const active = App.mode === 'menu' ? [] : Object.keys(App.events).filter(k => EVENT_SKY[k]);
  // beberapa event sekaligus: suasana bergantian tiap 6 detik
  const mood = active.length ? EVENT_SKY[active[Math.floor(time / 6) % active.length]] : { sky: map.sky, cloud: [1, 1, 1, 1], light: [1, 1, 1] };
  if (!skyNow || App.mode === 'menu') skyNow = mood.sky.slice();
  const k = Math.min(1, dt * 3), ease = (now, to) => now.map((v, i) => v + (to[i] - v) * k);
  skyNow = ease(skyNow, mood.sky); cloudNow = ease(cloudNow, mood.cloud); lightNow = ease(lightNow, mood.light);
  starsNow += ((mood.stars || 0) - starsNow) * k;
}
// semua benda yang punya bayangan (dipanggil dua kali: bayangan, lalu tampilan)
function drawSolids(time, now, dt) {
  for (const c of world.chunks) if (R.visible(c.x, 3, c.z, 25)) R.draw(c.mesh);
  if (App.mode === 'menu') return;
  drawGardens(time, dt);
  for (const e of App.players.values()) if (R.visible(e.x, 1.5, e.z, 5)) { drawCharacter(e, time); drawPets(e, dt, time); }
  drawEventProps(time, now, dt);
  drawDrops(time, now, dt);
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; time += dt;
  R.quality = settings.quality; R.outline = settings.outline;
  if (App.mode === 'menu') {
    loadMap(App.previewMap || 0);
    const a = time * 0.06;
    cam.target = [0, 2, 0]; cam.eye = [Math.sin(a) * 48, 27, Math.cos(a) * 48];
  } else {
    movePlayer(dt);
    posT += dt;
    if (App.mode === 'online' && posT > 0.1) { posT = 0; sendPos(false); }
    for (const e of App.players.values()) {
      if (e.pid !== App.pid) {
        const k = Math.min(1, dt * 10);
        e.x += (e.tx - e.x) * k; e.z += (e.tz - e.z) * k;
        e.ry += Math.atan2(Math.sin(e.try - e.ry), Math.cos(e.try - e.ry)) * k;
      }
      e.walk += dt * 11;
    }
    const portrait = canvas.clientHeight > canvas.clientWidth;
    const d = cam.dist * (portrait ? 1.1 : 1);
    cam.target = [pos.x, 1.4, pos.z];
    cam.eye = [pos.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d, 1.4 + Math.sin(cam.pitch) * d, pos.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d];
  }
  const map = G.MAPS[loadedMap];
  const far = [75, 120, 180][settings.quality] + (App.mode === 'menu' ? 60 : 0);
  updateSky(map, dt);
  R.light = lightNow; R.stars = starsNow;
  R.shadowPass(cam.target, time, () => drawSolids(time, now, 0));
  R.begin(cam, skyNow, time, far);
  R.fogFar = 600; R.draw(world.hills, { tint: [1.08, 1.12, 1.18, 1] });
  R.draw(world.clouds, { m: mat(Math.sin(time * 0.012) * 18, 0, Math.cos(time * 0.009) * 14, 0, 1), tint: cloudNow, glow: 0.4 });
  R.fogFar = far;
  R.draw(world.ground);
  drawSolids(time, now, dt);
  R.draw(world.water, { wave: true });
  // bebek di danau
  const duck = mesh('duck', () => MD.pet('ayam'));
  for (let i = 0; i < 3; i++) {
    const a = time * 0.14 + i * 2.1, r = 8 + i * 3;
    R.draw(duck, { m: mat(G.LAKE.x + Math.cos(a) * r, 0.05 + Math.sin(time * 2 + i) * 0.05, G.LAKE.z + Math.sin(a) * r, -a, 1.1), tint: [1, 0.95, 0.5, 1], outline: 0.03 });
  }
  if (App.mode !== 'menu') {
    if (goal) R.draw(ringMesh, { m: mat(goal.x, 0.18, goal.z, 0, 0.5 + Math.sin(time * 8) * 0.08), tint: [1, 1, 1, 0.8] });
    drawGhost();
    R.drawPoints(stepParticles(dt, time));
    miniT += dt;
    if (miniT > 0.12) { miniT = 0; drawMinimap(); App.updateHud(); }
  }
  drawLabels(now);
}
setInterval(() => {
  if (!local) return;
  const now = performance.now(), dt = Math.min(5, (now - (local.last || now)) / 1000);
  local.last = now;
  local.game.move(App.pid, pos);
  local.game.tick(dt);
}, 100);

// ================= INPUT =================
const pointers = new Map();
let pinch = 0;
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, button: e.button });
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); a.moved = b.moved = true; }
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse') hover = R.pick(e.clientX, e.clientY); return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (Math.hypot(p.x - p.sx, p.y - p.sy) > 10) p.moved = true;
  if (pointers.size >= 2) {
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch > 0 && d > 0) cam.dist = Math.max(7, Math.min(34, cam.dist * pinch / d));
    pinch = d;
  } else if (p.moved && App.mode !== 'menu') {
    cam.yaw -= dx * 0.006 * settings.sens;
    cam.pitch = Math.max(0.2, Math.min(1.35, cam.pitch + dy * 0.004 * settings.sens));
  }
});
function up(e) {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (p && e.type === 'pointerup' && !p.moved && p.button === 0 && performance.now() - p.t < 600) tap(e.clientX, e.clientY, e.pointerType);
}
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.dist = Math.max(7, Math.min(34, cam.dist + e.deltaY * 0.015)); }, { passive: false });

// cari tanaman/sprinkler yang diketuk (berdasarkan posisi di layar, jadi tanaman tinggi tetap kena)
function pickOwn(sx, sy, withSprinkler) {
  const me = App.me(), c = G.gardenCenter(App.slot), ground = R.pick(sx, sy);
  let best = null, bs = 1;
  const test = (o, r, h) => {
    const p = R.project(c.x + o.x, h, c.z + o.z);
    let score = p ? Math.hypot(p.x - sx, p.y - sy) / 40 : 9;
    if (ground) score = Math.min(score, Math.hypot(ground.x - c.x - o.x, ground.z - c.z - o.z) / r);
    if (score < bs) { bs = score; best = o; }
  };
  for (const q of me.p.plants) test(q, G.PLANTS[q.id].r, 0.3 + G.PLANTS[q.id].r * 0.5 * stageScale(q.g));
  if (withSprinkler) for (const s of me.p.sprinklers) test(s, 0.6, 0.6);
  return best;
}

function tap(sx, sy, type) {
  const me = App.me();
  if (!me || App.mode === 'menu') return;
  const g = R.pick(sx, sy);
  // pemain lain
  for (const e of App.players.values()) {
    if (e.pid === App.pid) continue;
    const p = R.project(e.x, 1.4, e.z);
    if (p && Math.hypot(p.x - sx, p.y - sy) < 30) return App.openPanel('inspect', e.pid);
  }
  for (const s of G.STALLS) {
    const p = R.project(s.x, 2, s.z);
    if (p && p.d < 45 && Math.hypot(p.x - sx, p.y - sy) < 45) {
      if (Math.hypot(s.x - pos.x, s.z - pos.z) < 8.5) return App.openPanel(s.id);
      goal = { x: s.x * 0.68, z: s.z * 0.68 }; return;
    }
  }
  if (!g) return;
  if (type !== 'mouse') hover = g;
  const c = G.gardenCenter(App.slot), lx = g.x - c.x, lz = g.z - c.z, tool = App.tool;
  const inside = Math.hypot(lx, lz) <= G.gardenRadius(me.p) + 1;
  if (tool === 'hand' || tool === 'fert' || tool === 'shovel') {
    const o = pickOwn(sx, sy, tool === 'shovel');
    if (o) {
      if (tool === 'hand') App.act('harvest', { uid: o.uid });
      else if (tool === 'fert') App.act('fertilize', { uid: o.uid });
      else if (!o.id) App.act('shovel', { uid: o.uid });
      else App.confirm('Cabut ' + G.PLANTS[o.id].name + '? Tanaman akan hilang.', () => App.act('shovel', { uid: o.uid }));
      return;
    }
  } else if (inside) {
    if (tool.startsWith('seed:')) return App.act('plant', { id: tool.slice(5), x: +lx.toFixed(3), z: +lz.toFixed(3) });
    if (tool === 'sprinkler') return App.act('sprinkler', { x: +lx.toFixed(3), z: +lz.toFixed(3) });
    if (tool === 'water') return App.act('water', { x: +lx.toFixed(2), z: +lz.toFixed(2) });
  }
  const d = Math.hypot(g.x - pos.x, g.z - pos.z);
  if (d < 70) goal = { x: g.x, z: g.z };
}

// joystick
const jEl = $('joystick'), knob = jEl.firstElementChild;
let jid = null;
const jmove = e => {
  const r = jEl.getBoundingClientRect(), half = r.width / 2;
  let x = (e.clientX - r.left - half) / (half * 0.7), y = (e.clientY - r.top - half) / (half * 0.7);
  const l = Math.hypot(x, y);
  if (l > 1) { x /= l; y /= l; }
  joy.x = x; joy.y = y;
  knob.style.transform = 'translate(' + x * 36 + 'px,' + y * 36 + 'px)';
};
jEl.addEventListener('pointerdown', e => { jid = e.pointerId; jEl.setPointerCapture(jid); jmove(e); });
jEl.addEventListener('pointermove', e => { if (e.pointerId === jid) jmove(e); });
const jend = e => { if (e.pointerId !== jid) return; jid = null; joy.x = joy.y = 0; knob.style.transform = ''; };
jEl.addEventListener('pointerup', jend); jEl.addEventListener('pointercancel', jend);

addEventListener('keydown', e => { if (!App.typing()) { keys[e.code] = true; App.onKey(e); } });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; joy.x = joy.y = 0; });

App.start = () => { connect(); loadMap(0); requestAnimationFrame(frame); };
})();
