/* Antarmuka: menu awal, HUD, toko, tas, trading, pemain, pengaturan. */
(function () {
'use strict';
const G = window.GAG, App = window.App;
if (!App || !App.start) return; // WebGL gagal
const $ = id => document.getElementById(id);
const S = App.settings;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = App.fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'jt' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'rb' : String(Math.floor(n));
const html = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
const tag = r => '<span class="tag" style="background:' + G.RARITY[r].color + '">' + G.RARITY[r].name + '</span>';
const btn = (label, act, arg, cls, off) => '<button class="btn small ' + (cls || '') + '" data-act="' + act + '" data-arg="' + esc(arg === undefined ? '' : arg) + '"' + (off ? ' disabled' : '') + '>' + label + '</button>';
const item = (ico, title, sub, btns) => '<div class="item"><div class="ico">' + ico + '</div><div class="info"><b>' + title + '</b>' + (sub || '') + '</div><div class="btns">' + (btns || '') + '</div></div>';
const empty = t => '<div class="empty">' + t + '</div>';

App.toast = (text, kind) => {
  const box = $('toasts'), el = document.createElement('div');
  el.className = 'toast ' + (kind || ''); el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => el.remove(), 3000);
};
App.typing = () => document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);

// ================= MENU AWAL =================
const nameEl = $('name');
nameEl.value = S.name || 'Petani' + (100 + Math.random() * 900 | 0);
S.name = nameEl.value; App.saveSettings();
nameEl.oninput = () => { S.name = nameEl.value; App.saveSettings(); };
function lookLabels() {
  $('lookShirt').textContent = '👕 Baju ' + (S.look.shirt + 1);
  $('lookShirt').style.background = 'rgb(' + window.Models.SHIRTS[S.look.shirt].map(v => v * 255 | 0).join(',') + ')';
  $('lookSkin').textContent = '🙂 Kulit ' + (S.look.skin + 1);
  $('lookSkin').style.background = 'rgb(' + window.Models.SKINS[S.look.skin].map(v => v * 255 | 0).join(',') + ')';
  $('lookHat').textContent = '🎩 ' + window.Models.HATS[S.look.hat];
}
const cycle = (k, n) => { S.look[k] = (S.look[k] + 1) % n; App.saveSettings(); lookLabels(); };
$('lookShirt').onclick = () => cycle('shirt', 8);
$('lookSkin').onclick = () => cycle('skin', 4);
$('lookHat').onclick = () => cycle('hat', 5);
lookLabels();

function renderStart() {
  html($('netStatus'), App.serverUp ? '🟢 Online — server terhubung' : '🔴 Server tidak terhubung — otomatis <b>mode offline</b>');
  const h = G.MAPS.map(m => {
    const n = App.lobby ? App.lobby.counts[m.id] : 0, full = App.serverUp && n >= G.MAX_PLAYERS;
    const col = 'rgb(' + m.sky.map(v => v * 255 | 0).join(',') + ')';
    return '<button class="map" data-map="' + m.id + '" style="background:' + col + '"' + (full ? ' disabled' : '') + '><b>' + m.icon + ' ' + m.name + '</b><small>' + m.desc + '</small><small>' +
      (App.serverUp ? '👥 ' + n + ' / ' + G.MAX_PLAYERS : '📴 Main offline') + '</small></button>';
  }).join('');
  html($('maps'), h);
}
$('maps').onclick = e => { const b = e.target.closest('[data-map]'); if (b) App.play(+b.dataset.map); };
$('maps').onpointerover = e => { const b = e.target.closest('[data-map]'); if (b) App.previewMap = +b.dataset.map; };
$('retry').onclick = () => { App.reconnect(); App.toast('Mencoba menyambung…'); };
$('offlineBtn').onclick = () => { App.goOffline(); App.toast('Mode offline aktif'); };
$('startSettings').onclick = () => App.openPanel('settings');

App.onNet = () => { renderStart(); updateMode(); App.refresh(); };
App.onMode = () => {
  const menu = App.mode === 'menu';
  $('start').classList.toggle('hidden', !menu);
  $('hud').classList.toggle('hidden', menu);
  $('joystick').classList.toggle('hidden', !S.joystick);
  $('chatlog').innerHTML = '';
  closePanel(true);
  $('adminBtn').classList.add('hidden'); $('eventbar').innerHTML = '';
  renderStart(); updateMode();
  if (!menu) {
    const m = G.MAPS[App.mapId];
    App.toast(m.icon + ' ' + m.name + (App.mode === 'offline' ? ' (offline)' : ''), 'good');
    if (!App.store.get('seenHelp', false)) { App.store.set('seenHelp', true); App.openPanel('help'); }
    App.updateHud();
  }
};
function updateMode() { html($('mode'), (App.mode === 'online' ? '🟢 Online ' + App.players.size + '/6' : '📴 Offline') + ' · ' + G.MAPS[App.mapId].icon); }

// ================= HUD =================
let actions = [];
App.updateHud = () => {
  const me = App.me();
  if (!me) return;
  const p = me.p, cap = G.tankCap(p), pos = App.pos;
  html($('eventbar'), Object.entries(App.events).map(([k, end]) => {
    const t = Math.max(0, Math.ceil((end - performance.now()) / 1000));
    return '<div class="chip">' + G.EVENTS[k].icon + ' ' + (Object.keys(App.events).length > 2 ? '' : G.EVENTS[k].name + ' ') + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + '</div>';
  }).join(''));
  html($('coins'), '🪙 ' + fmt(p.coins));
  $('tankBar').style.width = Math.min(100, p.tank / cap * 100) + '%';
  html($('tankText'), Math.floor(p.tank) + '/' + cap);
  $('tandonBar').style.width = p.tandon / G.TANDON_CAP * 100 + '%';
  html($('tandonText'), String(Math.floor(p.tandon)));
  updateMode();

  // hotbar
  const slots = [['hand', '✋', 'Panen', ''], ['water', '🚿', 'Siram', '']];
  for (const id in G.PLANTS) if (p.seeds[id] > 0) slots.push(['seed:' + id, G.PLANTS[id].icon, 'Bibit', p.seeds[id]]);
  if (p.items.pupuk > 0) slots.push(['fert', '🧪', 'Pupuk', p.items.pupuk]);
  if (p.items.sprinkler > 0) slots.push(['sprinkler', '⛲', 'Sprinkler', p.items.sprinkler]);
  slots.push(['shovel', '⛏️', 'Cabut', '']);
  if (!slots.some(s => s[0] === App.tool)) App.tool = 'hand';
  html($('hotbar'), slots.map(s => '<button class="slot' + (s[0] === App.tool ? ' on' : '') + '" data-tool="' + s[0] + '">' + s[1] + '<em>' + s[3] + '</em><small>' + s[2] + '</small></button>').join(''));

  // tombol kontekstual
  actions = [];
  const c = G.gardenCenter(App.slot), inGarden = Math.hypot(pos.x - c.x, pos.z - c.z) < G.gardenRadius(p) + 3;
  const stall = G.STALLS.find(s => Math.hypot(s.x - pos.x, s.z - pos.z) < 8.5);
  if (stall) actions.push(['Buka ' + stall.name, () => App.openPanel(stall.id), 'gold']);
  if (Math.hypot(pos.x - G.LAKE.x, pos.z - G.LAKE.z) < G.LAKE.r + 4) actions.push(['💧 Isi Tangki', () => App.act('fill'), '']);
  for (const [k, label] of [['roulette', '🎡 Roda Putar'], ['fusion', '🔥 Mesin Fusion'], ['potion', '⚗️ Beli Ramuan']])
    if (App.events[k] && Math.hypot(pos.x - G.SPOTS[k].x, pos.z - G.SPOTS[k].z) < 6.8) actions.unshift([label, () => App.openPanel(k), 'gold']);
  const t = window.Models.tandonPos(App.slot, p.land);
  if (Math.hypot(pos.x - t.x, pos.z - t.z) < 4.5) actions.push(['🪣 Tuang ke Tandon', () => App.act('pour'), '']);
  if (inGarden) {
    if (p.plants.some(q => q.g >= 1 && Math.hypot(pos.x - c.x - q.x, pos.z - c.z - q.z) < 5)) actions.push(['🧺 Panen Sekitar', () => App.act('harvestNear'), 'gold']);
    if (p.plants.some(q => q.g < 1 && q.wet < 55 && Math.hypot(pos.x - c.x - q.x, pos.z - c.z - q.z) <= G.waterRadius(p)))
      actions.push(['🚿 Siram Sekitar', () => App.act('water', { x: +(pos.x - c.x).toFixed(2), z: +(pos.z - c.z).toFixed(2) }), '']);
  }
  if (App.mode === 'online' && !App.trade && Math.hypot(pos.x, pos.z) <= G.MARKET_R + 3) {
    let best = null, bd = 5;
    for (const e of App.players.values()) { const d = Math.hypot(e.x - pos.x, e.z - pos.z); if (e.pid !== App.pid && d < bd && Math.hypot(e.x, e.z) <= G.MARKET_R + 3) { bd = d; best = e; } }
    if (best) actions.push(['🤝 Trade ' + esc(best.p.name), () => App.act('tradeRequest', { to: best.pid }), 'alt']);
  }
  html($('actions'), actions.map((a, i) => '<button class="btn big ' + a[2] + '" data-i="' + i + '">' + a[0] + '</button>').join(''));

  // petunjuk
  let hint = '';
  if (App.tool.startsWith('seed:')) hint = inGarden ? 'Ketuk tanah di kebunmu. Lingkaran hijau = boleh tanam' : 'Pergi ke kebunmu (🏡) untuk menanam';
  else if (App.tool === 'water') hint = 'Ketuk area kebun untuk menyiram';
  else if (App.tool === 'fert') hint = 'Ketuk tanaman untuk memberi pupuk';
  else if (App.tool === 'shovel') hint = 'Ketuk tanaman/sprinkler untuk mencabut';
  else if (App.tool === 'sprinkler') hint = 'Ketuk tanah untuk memasang sprinkler';
  else if (inGarden && p.tandon < 30) hint = 'Tandon hampir kering! Ambil air di 💧 Danau';
  html($('hint'), hint);
};
$('hotbar').onclick = e => { const b = e.target.closest('[data-tool]'); if (b) { App.tool = b.dataset.tool; App.updateHud(); } };
// pointerup supaya tombol tetap responsif walau jari lain di joystick
$('actions').addEventListener('pointerup', e => { const b = e.target.closest('[data-i]'); if (b && actions[+b.dataset.i]) actions[+b.dataset.i][1](); });
$('menu').onclick = e => { const b = e.target.closest('[data-panel]'); if (b) App.openPanel(b.dataset.panel); };
$('travel').onclick = e => { const b = e.target.closest('[data-go]'); if (b) App.travel(b.dataset.go); };

App.onKey = e => {
  if (App.mode === 'menu') return;
  if (e.code === 'Escape') return closePanel();
  if (e.code === 'KeyE' && actions[0]) actions[0][1]();
  if (e.code === 'KeyF') toggleFullscreen();
  if (e.code === 'Enter') { e.preventDefault(); App.openPanel('chat'); }
  const n = /^Digit([1-9])$/.exec(e.code);
  if (n) { const b = $('hotbar').children[n[1] - 1]; if (b) { App.tool = b.dataset.tool; App.updateHud(); } }
};

App.onAdmin = () => {
  $('adminBtn').classList.remove('hidden');
  App.openPanel('admin');
};

// ================= CHAT =================
const chat = [];
App.onChat = (name, text) => {
  chat.push([name, text]);
  if (chat.length > 40) chat.shift();
  const el = document.createElement('div');
  el.textContent = name + ': ' + text;
  $('chatlog').appendChild(el);
  while ($('chatlog').children.length > 4) $('chatlog').firstChild.remove();
  setTimeout(() => el.remove(), 9000);
  const log = $('chatHistory');
  if (log) log.appendChild(el.cloneNode(true));
};

// ================= PANEL =================
let panel = null, arg = null;
const modal = $('modal'), body = $('panelBody');
App.openPanel = (name, a) => {
  if (panel === 'trade' && name !== 'trade') return App.toast('Selesaikan atau batalkan trading dulu', 'bad');
  panel = name; arg = a;
  body._h = null; body.scrollTop = 0;
  modal.classList.remove('hidden');
  App.refresh();
};
function closePanel(silent) {
  if (panel === 'trade' && !silent) App.act('tradeCancel');
  panel = null;
  modal.classList.add('hidden');
  if (App.typing()) document.activeElement.blur();
}
$('panelClose').onclick = () => closePanel();
modal.addEventListener('pointerdown', e => { if (e.target === modal && panel !== 'trade') closePanel(); });

let confirmFn = null, confirmText = '';
let fsel = { kind: 'fruit', uids: [] };
App.confirm = (text, fn) => { confirmText = text; confirmFn = fn; App.openPanel('confirm'); };

const STATIC = { chat: 1, settings: 1, help: 1, trade: 1 };
App.refresh = () => {
  if (!panel) return;
  const v = VIEWS[panel];
  if (!v) return;
  if (STATIC[panel] && body._h === 'static:' + panel) {
    if (panel === 'trade') syncTradeStatus();
    return;
  }
  const me = App.me();
  if (!me && !['settings', 'help'].includes(panel)) return closePanel(true);
  const [title, content] = v(me && me.p, me);
  $('panelTitle').textContent = title;
  if (STATIC[panel]) {
    body._h = 'static:' + panel;
    body.innerHTML = content;
    if (panel === 'settings') bindSettings();
    if (panel === 'chat') bindChat();
    if (panel === 'trade') bindTrade();
  } else html(body, content);
};

const fruitGroups = p => {
  const g = {};
  for (const f of p.fruits) { const x = g[f.id] || (g[f.id] = { n: 0, value: 0, mut: 0 }); x.n++; x.value += G.fruitValue(f); if (f.m) x.mut++; }
  return g;
};
const petRow = (q, p, mine) => {
  const d = G.PETS[q.id], on = p.equipped.includes(q.uid);
  return item(d.icon, d.name + (q.f ? ' 🔥Fusi' : '') + tag(d.rarity), d.desc + (q.f ? ' (+25%)' : '') + (on ? ' · <b style="display:inline;font-size:12px">✅ aktif</b>' : ''), mine ? btn(on ? 'Lepas' : 'Pakai', 'equip', q.uid, on ? 'alt' : '') : '');
};
function inventory(p, mine) {
  let h = '<h3>🌱 Bibit</h3>';
  const seeds = Object.keys(G.PLANTS).filter(k => p.seeds[k] > 0);
  h += seeds.map(k => item(G.PLANTS[k].icon, G.PLANTS[k].name + ' × ' + p.seeds[k] + tag(G.PLANTS[k].rarity))).join('') || empty('Tidak ada bibit');
  h += '<h3>🧺 Hasil panen (' + p.fruits.length + ')</h3>';
  const fr = fruitGroups(p);
  h += Object.keys(fr).map(k => item(G.PLANTS[k].icon, G.PLANTS[k].name + ' × ' + fr[k].n, 'Nilai 🪙' + fmt(fr[k].value) + (fr[k].mut ? ' · ✨ ' + fr[k].mut + ' mutasi' : ''))).join('') || empty('Belum ada');
  const special = p.fruits.filter(f => f.m).sort((a, b) => G.fruitValue(b) - G.fruitValue(a)).slice(0, 25);
  if (special.length) h += '<h3>✨ Buah spesial</h3>' + special.map(f => item(G.PLANTS[f.id].icon, G.fruitName(f) + (f.r ? tag(f.r) : ''), 'Nilai 🪙' + fmt(G.fruitValue(f)))).join('');
  h += '<h3>🐾 Pet (maks ' + G.MAX_EQUIP + ' aktif)</h3>' + (p.pets.map(q => petRow(q, p, mine)).join('') || empty('Belum punya pet'));
  h += '<h3>🛠️ Peralatan & lahan</h3>';
  h += item('🧪', 'Pupuk Ajaib × ' + p.items.pupuk) + item('⛲', 'Sprinkler × ' + p.items.sprinkler, p.sprinklers.length + ' terpasang');
  for (const k in G.UPGRADES) h += item(G.UPGRADES[k].icon, G.UPGRADES[k].name + ' Lv ' + (p[k] + 1));
  h += item('🗺️', 'Lahan Lv ' + (p.land + 1), 'Radius ' + G.gardenRadius(p) + ' m · ' + p.plants.length + ' tanaman');
  const cnt = {};
  for (const q of p.plants) cnt[q.id] = (cnt[q.id] || 0) + 1;
  h += '<h3>🪴 Ditanam di kebun</h3>' + (Object.keys(cnt).map(k => item(G.PLANTS[k].icon, G.PLANTS[k].name + ' × ' + cnt[k])).join('') || empty('Kebun masih kosong'));
  return h;
}

function offerHtml(o) {
  const out = [];
  if (o.coins) out.push('🪙 ' + o.coins);
  for (const k in o.seeds) out.push(G.PLANTS[k].icon + ' Bibit ' + G.PLANTS[k].name + ' × ' + o.seeds[k]);
  for (const k in o.items) out.push(G.ITEMS[k].icon + ' ' + G.ITEMS[k].name + ' × ' + o.items[k]);
  for (const q of o.pets) out.push(G.PETS[q.id].icon + ' ' + G.PETS[q.id].name + (q.f ? ' 🔥' : '') + tag(G.PETS[q.id].rarity));
  const fr = {};
  for (const f of o.fruits) { const k = G.PLANTS[f.id].icon + ' ' + G.fruitName(f) + (f.m === 'fusi' ? ' (🪙' + f.v + ')' : ''); fr[k] = (fr[k] || 0) + 1; }
  for (const k in fr) out.push(k + ' × ' + fr[k]);
  return out.map(x => '<div>' + x + '</div>').join('') || empty('(kosong)');
}

// tawaran trading milik sendiri
let draft = null;
const blankDraft = () => ({ coins: 0, seeds: {}, items: {}, pets: [], fruits: [] });
App.onTrade = t => {
  const was = App.trade;
  App.trade = t;
  if (t) {
    if (!was) { draft = blankDraft(); panel = null; App.openPanel('trade'); }
    else App.refresh();
  } else { draft = null; if (panel === 'trade') closePanel(true); }
};
App.onTradeRequest = m => App.confirm('🤝 ' + m.name + ' mengajakmu trading. Terima?', () => App.act('tradeAccept', { from: m.from }));

const VIEWS = {
  roulette: p => {
    const e = App.eventIds.roulette, used = p.spin && p.spin.ev === e ? p.spin.used : 0, left = G.SPINS - used;
    const sum = G.WHEEL.reduce((a, q) => a + q.w, 0);
    return ['🎡 Roda Keberuntungan', !App.events.roulette ? empty('Event sudah selesai') :
      '<div class="row">' + btn(left > 0 ? '🎡 PUTAR! (sisa ' + left + ')' : 'Kesempatan habis', 'spin', '', 'gold', left <= 0) + '</div><h3>Isi roda</h3>' +
      G.WHEEL.map(q => item(q.icon, q.label, 'Peluang ' + Math.round(q.w / sum * 100) + '%')).join('')];
  },
  fusion: p => {
    if (!App.events.fusion) return ['🔥 Mesin Fusion', empty('Event sudah selesai')];
    const list = fsel.kind === 'pet' ? p.pets : p.fruits.filter(f => f.m !== 'fusi');
    fsel.uids = fsel.uids.filter(u => list.some(q => q.uid === u));
    const name = q => fsel.kind === 'pet' ? G.PETS[q.id].icon + ' ' + G.PETS[q.id].name : G.PLANTS[q.id].icon + ' ' + G.fruitName(q);
    let h = '<div class="row">' + btn('🧺 Hasil panen', 'fkind', 'fruit', fsel.kind === 'fruit' ? 'gold' : 'alt') + btn('🐾 Pet', 'fkind', 'pet', fsel.kind === 'pet' ? 'gold' : 'alt') + '</div>' +
      '<p>Gabungkan 2 barang menjadi 1. Peluang: 50% tingkat tetap, 40% naik 1 tingkat, 10% naik 2 tingkat. Kedua barang asli akan hilang.</p>' +
      '<div class="grid2">' + [0, 1].map(i => { const q = list.find(o => o.uid === fsel.uids[i]); return '<div class="offer">' + (q ? name(q) + ' ' + btn('✖', 'fpick', q.uid, 'warn') : empty('Pilih barang ' + (i + 1))) + '</div>'; }).join('') + '</div>' +
      '<div class="row">' + btn('🔥 FUSION!', 'fgo', '', 'gold', fsel.uids.length !== 2) + '</div>';
    const rest = list.filter(q => !fsel.uids.includes(q.uid));
    if (fsel.kind === 'pet') h += rest.map(q => item(G.PETS[q.id].icon, G.PETS[q.id].name + tag(G.PETS[q.id].rarity), '', btn('Pilih', 'fpick', q.uid, '', fsel.uids.length >= 2))).join('');
    else {
      const groups = {};
      for (const f of rest) (groups[f.id + '|' + f.m] || (groups[f.id + '|' + f.m] = [])).push(f);
      h += Object.values(groups).map(g => item(G.PLANTS[g[0].id].icon, G.fruitName(g[0]) + ' × ' + g.length + tag(G.PLANTS[g[0].id].rarity), 'Nilai 🪙' + fmt(G.fruitValue(g[0])), btn('Pilih', 'fpick', g[0].uid, '', fsel.uids.length >= 2))).join('');
    }
    return ['🔥 Mesin Fusion', h + (rest.length ? '' : empty('Tidak ada barang lain'))];
  },
  potion: p => {
    if (!App.events.potion) return ['⚗️ Penjual Mutasi', empty('Penjual sudah pergi')];
    const groups = {};
    for (const f of p.fruits) if (!f.m) (groups[f.id] || (groups[f.id] = [])).push(f);
    return ['⚗️ Penjual Mutasi · 🪙 ' + fmt(p.coins), '<p>Pilih ramuan untuk satu buah. Pengali nilai: ' +
      Object.keys(G.POTIONS).map(m => G.POTIONS[m] + ' ' + G.MUT[m].name + ' x' + G.MUT[m].mult).join(' · ') + '</p>' +
      (Object.values(groups).map(g => { const f = g[0];
        return item(G.PLANTS[f.id].icon, G.PLANTS[f.id].name + ' × ' + g.length, 'Nilai sekarang 🪙' + fmt(G.fruitValue(f)),
          Object.keys(G.POTIONS).map(m => { const c = G.potionCost(f, m); return btn(G.POTIONS[m] + ' ' + fmt(c), 'potion', f.uid + ':' + m, '', p.coins < c); }).join(''));
      }).join('') || empty('Belum ada buah polos. Panen dulu di kebunmu'))];
  },
  confirm: () => ['Konfirmasi', '<p>' + esc(confirmText) + '</p><div class="row">' + btn('✔ Ya', 'yes') + btn('✖ Tidak', 'no', '', 'warn') + '</div>'],
  bag: p => ['🎒 Tas ' + p.name, '<p>🪙 ' + p.coins + ' koin · 💧 ' + Math.floor(p.tank) + '/' + G.tankCap(p) + '</p>' + inventory(p, true)],
  players: () => ['👥 Pemain di peta (' + App.players.size + '/6)', [...App.players.values()].map(e =>
    item('🧑‍🌾', esc(e.p.name) + (e.pid === App.pid ? ' (kamu)' : ''), '🪙 ' + fmt(e.p.coins) + ' · 🪴 ' + e.p.plants.length + ' · 🐾 ' + e.p.pets.length,
      btn('👀 Lihat', 'inspect', e.pid) + (e.pid !== App.pid ? btn('🤝 Trade', 'ask', e.pid, 'gold') : ''))).join('') +
    (App.mode === 'offline' ? '<p>Mode offline: hanya kamu di sini. Barter tetap bisa di 🤝 Pos Trading.</p>' : '<p>Trade antar pemain: kalian berdua harus berada di pasar.</p>')],
  inspect: () => {
    const e = App.players.get(arg);
    if (!e) return ['Pemain', empty('Pemain sudah keluar')];
    return ['👀 Milik ' + e.p.name, '<p>🪙 ' + e.p.coins + ' koin · 💧 tangki ' + Math.floor(e.p.tank) + ' · 🪣 tandon ' + Math.floor(e.p.tandon) + '</p>' + inventory(e.p, false)];
  },
  bibit: p => ['🌱 Toko Bibit · 🪙 ' + fmt(p.coins), Object.entries(G.PLANTS).map(([k, d]) => item(d.icon, d.name + tag(d.rarity),
    '🪙' + d.price + ' · matang ±' + d.time + ' dtk · jual ±🪙' + d.value + (d.regrow ? ' · panen berulang' : '') + ' · kamu punya ' + (p.seeds[k] || 0),
    btn('Beli 1', 'buySeed', k + ':1', '', p.coins < d.price) + btn('×5', 'buySeed', k + ':5', 'alt', p.coins < d.price * 5))).join('')],
  alat: p => ['🛠️ Toko Peralatan · 🪙 ' + fmt(p.coins),
    Object.entries(G.ITEMS).map(([k, d]) => item(d.icon, d.name, d.desc + ' · punya ' + p.items[k], btn('Beli 🪙' + d.price, 'buyItem', k, '', p.coins < d.price))).join('') +
    Object.entries(G.UPGRADES).map(([k, d]) => {
      const cost = d.costs[p[k]];
      return item(d.icon, d.name + ' Lv ' + (p[k] + 1), d.desc, cost === undefined ? btn('Maksimal', 'none', '', 'alt', true) : btn('Upgrade 🪙' + cost, 'upgrade', k, '', p.coins < cost));
    }).join('')],
  lahan: p => {
    const cost = G.LAND.costs[p.land];
    return ['🗺️ Ekspansi Lahan', item('🗺️', 'Lahan Lv ' + (p.land + 1) + ' — radius ' + G.gardenRadius(p) + ' m',
      cost === undefined ? 'Lahanmu sudah paling luas!' : 'Perluas jadi radius ' + G.LAND.radius[p.land + 1] + ' m',
      cost === undefined ? '' : btn('Perluas 🪙' + cost, 'expand', '', '', p.coins < cost))];
  },
  jual: p => {
    const fr = fruitGroups(p), bonus = 1 + G.petBonus(p).sell;
    const total = Math.round(p.fruits.reduce((a, f) => a + G.fruitValue(f), 0) * bonus);
    return ['💰 Jual Hasil Panen', (bonus > 1 ? '<p>🐱 Bonus pet +' + Math.round((bonus - 1) * 100) + '%</p>' : '') +
      (Object.keys(fr).map(k => item(G.PLANTS[k].icon, G.PLANTS[k].name + ' × ' + fr[k].n, fr[k].mut ? '✨ ' + fr[k].mut + ' mutasi' : '', btn('Jual 🪙' + Math.round(fr[k].value * bonus), 'sell', k))).join('') || empty('Belum ada hasil panen')) +
      (total ? '<div class="row">' + btn('💰 Jual Semua 🪙' + total, 'sellAll', '', 'gold') + '</div>' : '')];
  },
  pet: p => ['🐾 Penjual Pet · 🪙 ' + fmt(p.coins),
    '<h3>🥚 Telur kejutan</h3>' + Object.entries(G.EGGS).map(([k, e]) => {
      const sum = Object.values(e.odds).reduce((a, b) => a + b, 0);
      return item('🥚', e.name, Object.entries(e.odds).map(([id, w]) => G.PETS[id].icon + Math.round(w / sum * 100) + '%').join(' '), btn('Buka 🪙' + e.price, 'buyEgg', k, 'gold', p.coins < e.price));
    }).join('') +
    '<h3>Beli langsung</h3>' + Object.entries(G.PETS).map(([k, d]) => item(d.icon, d.name + tag(d.rarity), d.desc, btn('🪙' + fmt(d.price), 'buyPet', k, '', p.coins < d.price))).join('') +
    '<h3>Pet milikmu</h3>' + (p.pets.map(q => petRow(q, p, true)).join('') || empty('Belum punya pet'))],
  trade: p => App.trade ? tradeView(p) : ['🤝 Pos Trading',
    '<h3>Barter dengan pedagang (berganti tiap 3 menit)</h3>' + App.barters.map(b => {
      const get = b.get.seed ? G.PLANTS[b.get.seed].icon + ' Bibit ' + G.PLANTS[b.get.seed].name : G.ITEMS[b.get.item].icon + ' ' + G.ITEMS[b.get.item].name;
      const have = p.fruits.filter(f => f.id === b.give && !f.m).length;
      return item(G.PLANTS[b.give].icon, b.n + ' ' + G.PLANTS[b.give].name + ' → ' + b.get.n + ' ' + get, 'Kamu punya ' + have, btn('Barter', 'barter', b.id, '', have < b.n));
    }).join('') + '<h3>Trade dengan pemain</h3>' + ([...App.players.values()].filter(e => e.pid !== App.pid).map(e =>
      item('🧑‍🌾', esc(e.p.name), Math.hypot(e.x, e.z) <= G.MARKET_R + 3 ? 'Ada di pasar' : 'Sedang tidak di pasar', btn('Ajak', 'ask', e.pid, 'gold'))).join('') ||
      empty(App.mode === 'offline' ? 'Mode offline: trade pemain butuh server' : 'Belum ada pemain lain di peta ini'))],
  chat: () => ['💬 Chat', '<div id="chatHistory" style="font-size:14px;font-weight:700;margin-bottom:8px">' + chat.map(c => '<div>' + esc(c[0]) + ': ' + esc(c[1]) + '</div>').join('') + '</div>' +
    '<form id="chatForm" class="row"><input id="chatInput" maxlength="100" placeholder="Tulis pesan…" autocomplete="off" style="flex:1"><button class="btn">Kirim</button></form>' +
    '<div class="row">' + ['Halo! 👋', 'Mau trade? 🤝', 'Kebunmu keren! 🌻', 'Terima kasih 🙏'].map(t => btn(t, 'say', t, 'alt')).join('') + '</div>'],
  admin: () => ['👑 Menu Admin', !App.admin ? empty('Khusus admin') :
    '<p>Event berlaku untuk semua pemain di peta ini, selama 3 menit.</p>' +
    Object.entries(G.EVENTS).map(([k, e]) => item(e.icon, e.name, e.desc,
      App.events[k] ? btn('■ Stop', 'eventStop', k, 'warn') : btn('▶ Mulai', 'event', k, 'gold'))).join('')],
  help: () => ['❓ Cara bermain', [
    '🏡 Kebunmu ada di ujung jalan. Pilih bibit di bawah, lalu ketuk tanah di mana saja. Tidak ada kotak; syaratnya hanya tidak menabrak tanaman lain.',
    '✋ Ketuk tanaman matang untuk memanen, lalu jual di 💰 pasar.',
    '💧 Isi tangki di Danau. Pakai 🚿 untuk menyiram, atau tuang ke tandon kebun supaya subur (juga untuk sprinkler).',
    '🏪 Pasar di tengah: bibit, peralatan, ekspansi lahan, jual, pet, dan trading.',
    '📱 HP: joystick untuk jalan, geser layar untuk memutar kamera, cubit untuk zoom, ketuk tanah untuk berjalan.',
    '🎉 Saat admin memulai event, datang ke sekitar air mancur (roda, fusion, ramuan) atau pungut benda yang jatuh.',
    '⌨️ PC: WASD jalan, tarik mouse memutar, scroll zoom, E aksi, 1–9 pilih alat, F layar penuh, Enter chat.',
  ].map(t => '<p>' + t + '</p>').join('')],
  settings: () => ['⚙️ Pengaturan',
    '<div class="row">' + btn('⛶ Layar penuh', 'fullscreen', '', 'gold') + '</div>' +
    '<div class="row"><label>Grafik <select id="sQuality"><option value="0">Rendah (HP lama)</option><option value="1">Sedang</option><option value="2">Tinggi</option></select></label></div>' +
    '<div class="row"><label><input type="checkbox" id="sOutline"> Garis kartun</label><label><input type="checkbox" id="sSound"> Efek suara</label><label><input type="checkbox" id="sMusic"> Musik</label><label><input type="checkbox" id="sJoystick"> Joystick</label></div>' +
    '<div class="row"><label>Kepekaan kamera <input type="range" id="sSens" min="0.4" max="2.2" step="0.1"></label></div>' +
    '<h3>🌐 Server</h3><p>Kosongkan jika game dibuka dari alamat server. Jika dibuka dari file, isi misalnya 192.168.1.10:3000</p>' +
    '<div class="row"><input id="sServer" placeholder="IP:port server" style="flex:1">' + btn('Sambungkan', 'server') + '</div>' +
    (App.mode !== 'menu' ? '<div class="row">' + btn('🏠 Menu utama / ganti peta', 'leave', '', 'alt') + '</div>' : '') +
    '<div class="row">' + btn('🗑️ Hapus simpanan offline', 'wipe', '', 'warn') + '</div>' +
    '<p>Simpanan online ada di server. Simpanan offline ada di perangkat ini; keduanya terpisah.</p>'],
};

function tradeView(p) {
  const t = App.trade, mine = t.ids.indexOf(App.pid), other = App.players.get(t.ids[1 - mine]);
  const numInput = (ico, title, sub, have, val, spec) =>
    '<div class="item"><div class="ico">' + ico + '</div><div class="info"><b>' + title + '</b>' + sub +
    '</div><div class="btns"><input type="number" class="tr-num" data-tr="' + esc(spec) + '" min="0" max="' + have +
    '" step="1" value="' + val + '" style="width:110px;text-align:right;padding:5px 8px"></div></div>';

  let h = '<div id="tradeBoxes" class="grid2">' +
    '<div class="offer' + (t.ok[mine] ? ' ok' : '') + '"><b>Tawaranmu ' + (t.ok[mine] ? '✅' : '') + '</b>' + offerHtml(t.offers[mine]) + '</div>' +
    '<div class="offer' + (t.ok[1 - mine] ? ' ok' : '') + '"><b>' + esc(other ? other.p.name : '?') + ' ' + (t.ok[1 - mine] ? '✅' : '') + '</b>' + offerHtml(t.offers[1 - mine]) + '</div></div>' +
    '<div class="row">' + btn('✔ Setuju', 'tradeOk') + btn('✖ Batal', 'tradeCancel', '', 'warn') + '</div>' +
    '<p>Ketik jumlah lalu tekan Enter / keluar kolom. Setiap perubahan membatalkan persetujuan.</p>';

  h += numInput('🪙', 'Koin', 'Punya ' + fmt(p.coins) + ' (' + p.coins + ')', p.coins, draft.coins, 'coins:');
  for (const k in G.PLANTS) if (p.seeds[k] > 0)
    h += numInput(G.PLANTS[k].icon, 'Bibit ' + G.PLANTS[k].name, 'Maks ' + p.seeds[k], p.seeds[k], draft.seeds[k] || 0, 'seeds:' + k);
  for (const k in G.ITEMS) if (p.items[k] > 0)
    h += numInput(G.ITEMS[k].icon, G.ITEMS[k].name, 'Maks ' + p.items[k], p.items[k], draft.items[k] || 0, 'items:' + k);

  const groups = {};
  for (const f of p.fruits) (groups[f.id + '|' + f.m] || (groups[f.id + '|' + f.m] = [])).push(f.uid);
  for (const k in groups) {
    const [id, m] = k.split('|');
    const used = groups[k].filter(u => draft.fruits.includes(u)).length;
    h += numInput(G.PLANTS[id].icon, (m ? G.MUT[m].name + ' ' : '') + G.PLANTS[id].name, 'Maks ' + groups[k].length, groups[k].length, used, 'fruit:' + k);
  }

  for (const q of p.pets)
    h += item(G.PETS[q.id].icon, G.PETS[q.id].name + tag(G.PETS[q.id].rarity), '',
      btn(draft.pets.includes(q.uid) ? 'Batal tawar' : 'Tawarkan', 'tr', 'pet:' + q.uid, draft.pets.includes(q.uid) ? 'warn' : ''));
  return ['🤝 Trading', h];
}

function syncTradeStatus() {
  const t = App.trade, box = $('tradeBoxes');
  if (!t || !box) return;
  const mine = t.ids.indexOf(App.pid), other = App.players.get(t.ids[1 - mine]);
  box.innerHTML =
    '<div class="offer' + (t.ok[mine] ? ' ok' : '') + '"><b>Tawaranmu ' + (t.ok[mine] ? '✅' : '') + '</b>' + offerHtml(t.offers[mine]) + '</div>' +
    '<div class="offer' + (t.ok[1 - mine] ? ' ok' : '') + '"><b>' + esc(other ? other.p.name : '?') + ' ' + (t.ok[1 - mine] ? '✅' : '') + '</b>' + offerHtml(t.offers[1 - mine]) + '</div>';
}

function setOfferExact(spec, rawVal) {
  const me = App.me();
  if (!me || !draft) return;
  const p = me.p, [type, key] = spec.split(':');
  const clean = Math.max(0, Math.floor(Number(rawVal) || 0));

  if (type === 'coins') {
    draft.coins = Math.min(p.coins, clean);
  } else if (type === 'seeds' || type === 'items') {
    const maxHave = p[type][key] || 0;
    draft[type][key] = Math.min(maxHave, clean);
  } else if (type === 'fruit') {
    const [id, m] = key.split('|');
    const all = p.fruits.filter(f => f.id === id && f.m === m).map(f => f.uid);
    const target = Math.min(all.length, clean);
    const others = draft.fruits.filter(u => !all.includes(u));
    draft.fruits = others.concat(all.slice(0, target));
  }
  App.act('tradeOffer', { offer: draft });
}

function editOffer(spec) {
  const me = App.me();
  if (!me || !draft) return;
  const p = me.p, [type, key] = spec.split(':');
  if (type === 'pet') {
    const u = +key;
    draft.pets = draft.pets.includes(u) ? draft.pets.filter(x => x !== u) : draft.pets.concat(u);
    App.act('tradeOffer', { offer: draft });
  }
}

function bindTrade() {
  const applyInput = inp => {
    const max = Number(inp.max);
    let v = Math.max(0, Math.floor(Number(inp.value) || 0));
    if (Number.isFinite(max)) v = Math.min(max, v);
    inp.value = v;
    setOfferExact(inp.dataset.tr, v);
  };
  body.querySelectorAll('.tr-num').forEach(inp => {
    inp.addEventListener('change', () => applyInput(inp));
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); applyInput(inp); inp.blur(); }
    });
  });
}

const ACT = {
  yes: () => { const f = confirmFn; closePanel(); if (f) f(); },
  no: () => closePanel(),
  equip: a => App.act('equip', { uid: +a }),
  inspect: a => App.openPanel('inspect', +a),
  ask: a => App.act('tradeRequest', { to: +a }),
  buySeed: a => { const [id, n] = a.split(':'); App.act('buySeed', { id, n: +n }); },
  buyItem: a => App.act('buyItem', { id: a }),
  upgrade: a => App.act('upgrade', { id: a }),
  expand: () => App.act('expand'),
  sell: a => App.act('sell', { id: a }),
  sellAll: () => App.act('sell', { all: true }),
  buyEgg: a => App.act('buyPet', { egg: a }),
  buyPet: a => App.act('buyPet', { id: a }),
  barter: a => App.act('barter', { id: +a }),
  tr: editOffer,
  event: a => App.act('event', { id: a }),
  eventStop: a => App.act('eventStop', { id: a }),
  spin: () => { closePanel(); App.cam.yaw = 0; App.cam.pitch = 0.35; App.act('spin'); },
  fkind: a => { fsel = { kind: a, uids: [] }; },
  fpick: a => { const u = +a; fsel.uids = fsel.uids.includes(u) ? fsel.uids.filter(x => x !== u) : fsel.uids.concat(u).slice(0, 2); },
  fgo: () => { App.act('fusion', { kind: fsel.kind, uids: fsel.uids }); fsel.uids = []; },
  potion: a => { const [uid, m] = a.split(':'); App.act('potion', { uid: +uid, m }); },
  tradeOk: () => App.act('tradeConfirm'),
  tradeCancel: () => closePanel(),
  say: a => { App.act('chat', { text: a }); closePanel(); },
  fullscreen: () => toggleFullscreen(),
  server: () => { S.server = $('sServer').value; App.saveSettings(); App.reconnect(); App.toast('Menyambung ke server…'); },
  leave: () => App.leave(),
  wipe: () => App.confirm('Hapus semua kemajuan offline? Tidak bisa dibatalkan.', () => {
    if (App.mode === 'offline') App.leave();
    App.store.set('offline', null); App.toast('Simpanan offline dihapus');
  }),
};
body.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled || !ACT[b.dataset.act]) return;
  ACT[b.dataset.act](b.dataset.arg);
  App.refresh();
  if (App.mode !== 'menu') App.updateHud();
});

function bindChat() {
  $('chatForm').onsubmit = e => {
    e.preventDefault();
    const v = $('chatInput').value.trim();
    $('chatInput').value = ''; // kosongkan dulu: kode admin offline langsung mengganti panel
    if (v) App.act('chat', { text: v });
  };
}
function bindSettings() {
  $('sQuality').value = S.quality; $('sSens').value = S.sens; $('sServer').value = S.server;
  $('sQuality').onchange = e => { S.quality = +e.target.value; App.saveSettings(); };
  $('sSens').oninput = e => { S.sens = +e.target.value; App.saveSettings(); };
  for (const [id, key] of [['sOutline', 'outline'], ['sSound', 'sound'], ['sMusic', 'music'], ['sJoystick', 'joystick']]) {
    $(id).checked = S[key];
    $(id).onchange = e => { S[key] = e.target.checked; App.saveSettings(); $('joystick').classList.toggle('hidden', !S.joystick); };
  }
}

function toggleFullscreen() {
  const d = document, el = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) return (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return App.toast('Browser ini tidak mendukung layar penuh. Pakai "Tambahkan ke layar utama"', 'bad');
  Promise.resolve(req.call(el)).then(() => {
    if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
  }).catch(() => App.toast('Layar penuh ditolak browser', 'bad'));
}

// service worker hanya tersedia di localhost / https
if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:' && !window.GAG_STANDALONE)
  navigator.serviceWorker.register('sw.js').catch(() => {});

renderStart();
App.start();
})();
