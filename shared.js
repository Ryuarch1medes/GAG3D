/* grow_a_garden_3d - aturan game. Dipakai server (online) DAN browser (offline). */
(function (root) {
'use strict';

const MAPS = [
  { id: 0, name: 'Padang Bunga', icon: '🌸', desc: 'Musim semi penuh bunga', style: 'round',
    sky: [0.55, 0.83, 1.0], ground: [0.50, 0.80, 0.36], forest: [0.32, 0.64, 0.28], path: [0.93, 0.81, 0.57],
    leaves: [[0.27,0.66,0.27],[0.40,0.76,0.30],[1.0,0.66,0.78]], water: [0.25,0.68,0.95], particle: [1.0,0.74,0.85] },
  { id: 1, name: 'Pantai Tropis', icon: '🌴', desc: 'Pohon kelapa dan pasir hangat', style: 'palm',
    sky: [0.45, 0.85, 0.98], ground: [0.66, 0.83, 0.38], forest: [0.93, 0.83, 0.55], path: [0.98, 0.91, 0.70],
    leaves: [[0.13,0.65,0.35],[0.30,0.74,0.28],[0.10,0.55,0.38]], water: [0.10,0.80,0.85], particle: [1.0,0.95,0.6] },
  { id: 2, name: 'Lembah Gugur', icon: '🍁', desc: 'Daun jingga berguguran', style: 'round',
    sky: [1.0, 0.82, 0.62], ground: [0.74, 0.71, 0.32], forest: [0.66, 0.50, 0.24], path: [0.85, 0.68, 0.46],
    leaves: [[0.93,0.45,0.13],[0.82,0.23,0.15],[0.98,0.72,0.16]], water: [0.28,0.58,0.80], particle: [0.97,0.50,0.12] },
  { id: 3, name: 'Negeri Salju', icon: '❄️', desc: 'Cemara bersalju yang adem', style: 'pine',
    sky: [0.72, 0.83, 0.98], ground: [0.83, 0.90, 0.96], forest: [0.94, 0.96, 1.0], path: [0.70, 0.74, 0.84],
    leaves: [[0.13,0.45,0.38],[0.18,0.53,0.45],[0.30,0.60,0.62]], water: [0.45,0.72,0.95], particle: [1.0,1.0,1.0] },
];

const RARITY = {
  common: { name: 'Umum', color: '#8d99a6' },
  uncommon: { name: 'Tak Biasa', color: '#3fae4a' },
  rare: { name: 'Langka', color: '#2f86e0' },
  epic: { name: 'Epik', color: '#9b4fd6' },
  legendary: { name: 'Legendaris', color: '#f0932b' },
  mythic: { name: 'Mitos', color: '#e8467c' },
};

// r = radius ruang tanam, time = detik tumbuh, regrow = progres setelah dipanen (0 = sekali panen)
const PLANTS = {
  wortel:    { name: 'Wortel',          icon: '🥕', price: 10,   value: 22,   time: 30,  r: 0.55, regrow: 0,    rarity: 'common' },
  stroberi:  { name: 'Stroberi',        icon: '🍓', price: 40,   value: 20,   time: 45,  r: 0.70, regrow: 0.5,  rarity: 'common' },
  tomat:     { name: 'Tomat',           icon: '🍅', price: 100,  value: 48,   time: 70,  r: 0.80, regrow: 0.55, rarity: 'uncommon' },
  jagung:    { name: 'Jagung',          icon: '🌽', price: 220,  value: 100,  time: 100, r: 0.75, regrow: 0.5,  rarity: 'uncommon' },
  matahari:  { name: 'Bunga Matahari',  icon: '🌻', price: 450,  value: 900,  time: 140, r: 0.90, regrow: 0,    rarity: 'rare' },
  semangka:  { name: 'Semangka',        icon: '🍉', price: 900,  value: 2100, time: 200, r: 1.30, regrow: 0,    rarity: 'rare' },
  labu:      { name: 'Labu',            icon: '🎃', price: 2000, value: 4800, time: 260, r: 1.35, regrow: 0,    rarity: 'epic' },
  apel:      { name: 'Pohon Apel',      icon: '🍎', price: 4500, value: 950,  time: 300, r: 1.90, regrow: 0.65, rarity: 'epic' },
  kristal:   { name: 'Mawar Kristal',   icon: '💎', price: 9000, value: 4200, time: 360, r: 1.00, regrow: 0.5,  rarity: 'legendary' },
  pelangi:   { name: 'Pohon Pelangi',   icon: '🌈', price: 30000,value: 9500, time: 480, r: 2.20, regrow: 0.6,  rarity: 'mythic' },
};

const PETS = {
  ayam:    { name: 'Ayam Ceria',     icon: '🐔', rarity: 'common',    price: 300,   desc: 'Tanaman tumbuh +8%',                 grow: 0.08 },
  kelinci: { name: 'Kelinci Lompat', icon: '🐰', rarity: 'common',    price: 400,   desc: 'Lari +20%',                          speed: 0.20 },
  lebah:   { name: 'Lebah Madu',     icon: '🐝', rarity: 'uncommon',  price: 1200,  desc: 'Peluang buah emas +6%',              gold: 0.06 },
  kucing:  { name: 'Kucing Pedagang',icon: '🐱', rarity: 'uncommon',  price: 1800,  desc: 'Harga jual +12%',                    sell: 0.12 },
  kura:    { name: 'Kura Tangki',    icon: '🐢', rarity: 'rare',      price: 4000,  desc: 'Kapasitas tangki +60%',              tank: 0.60 },
  anjing:  { name: 'Anjing Pemanen', icon: '🐶', rarity: 'rare',      price: 6000,  desc: 'Otomatis memanen 1 tanaman tiap 6 detik', harvest: 6 },
  rubah:   { name: 'Rubah Untung',   icon: '🦊', rarity: 'epic',      price: 14000, desc: '25% peluang panen ganda',            double: 0.25 },
  hantu:   { name: 'Burung Hantu',   icon: '🦉', rarity: 'epic',      price: 18000, desc: 'Tanaman tumbuh +30%',                grow: 0.30 },
  naga:    { name: 'Naga Hujan',     icon: '🐲', rarity: 'legendary', price: 60000, desc: 'Tumbuh +20% dan menyiram otomatis',  grow: 0.20, water: 3 },
  unicorn: { name: 'Unicorn',        icon: '🦄', rarity: 'mythic',    price: 150000,desc: 'Peluang buah pelangi +5%, tumbuh +25%', rainbow: 0.05, grow: 0.25 },
};

const EGGS = {
  biasa: { name: 'Telur Biasa', price: 500,   odds: { ayam: 35, kelinci: 35, lebah: 14, kucing: 12, kura: 3, anjing: 1 } },
  emas:  { name: 'Telur Emas',  price: 8000,  odds: { kura: 28, anjing: 28, rubah: 18, hantu: 18, naga: 7, unicorn: 1 } },
};

const ITEMS = {
  pupuk:     { name: 'Pupuk Ajaib', icon: '🧪', price: 80,  desc: 'Satu tanaman tumbuh 1,8x lebih cepat' },
  sprinkler: { name: 'Sprinkler',   icon: '⛲', price: 750, desc: 'Menyiram tanaman di sekitarnya memakai air tandon' },
};

const UPGRADES = {
  tankLv: { name: 'Tangki Punggung', icon: '🎒', costs: [250, 1200, 5000, 18000], desc: 'Bawa air lebih banyak' },
  canLv:  { name: 'Selang Siram',    icon: '🚿', costs: [400, 2000, 9000],        desc: 'Jangkauan siram lebih luas' },
  bootLv: { name: 'Sepatu Lari',     icon: '👟', costs: [350, 1600, 7000],        desc: 'Berjalan lebih cepat' },
};

const LAND = { radius: [9, 11, 13, 15, 17], costs: [500, 2500, 10000, 35000] };
const MUT = { '': { name: '', mult: 1 }, emas: { name: 'Emas', mult: 5 }, pelangi: { name: 'Pelangi', mult: 12 },
  beku: { name: 'Beku', mult: 3 }, listrik: { name: 'Listrik', mult: 8 }, meteor: { name: 'Meteor', mult: 15 },
  bintang: { name: 'Bintang', mult: 25 }, fusi: { name: 'Fusi', mult: 1 } };
const RANKS = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
const POTIONS = { beku: '🧊', emas: '✨', listrik: '⚡', pelangi: '🌈' }; // ramuan yang dijual penjual mutasi

const MAX_PLAYERS = 6, MAX_PLANTS = 160, MAX_SPRINKLERS = 8, MAX_FRUITS = 400, MAX_PETS = 40, MAX_EQUIP = 3;
const TANDON_CAP = 500, SPRINKLER_R = 4.5, WET_TIME = 60, WORLD_R = 118;
const MARKET_R = 21;
const LAKE = { x: Math.cos(Math.PI / 6) * 92, z: Math.sin(Math.PI / 6) * 92, r: 20 };

const STALLS = [
  { id: 'bibit', name: '🌱 Toko Bibit',      deg: 30,  color: [0.35,0.75,0.35] },
  { id: 'alat',  name: '🛠️ Toko Peralatan',  deg: 90,  color: [0.30,0.55,0.92] },
  { id: 'lahan', name: '🗺️ Ekspansi Lahan',  deg: 150, color: [0.72,0.50,0.30] },
  { id: 'jual',  name: '💰 Jual Hasil Panen',deg: 210, color: [0.98,0.72,0.15] },
  { id: 'pet',   name: '🐾 Penjual Pet',     deg: 270, color: [0.95,0.45,0.65] },
  { id: 'trade', name: '🤝 Pos Trading',     deg: 330, color: [0.60,0.40,0.85] },
].map(s => Object.assign(s, { x: Math.cos(s.deg * Math.PI / 180) * 13.5, z: Math.sin(s.deg * Math.PI / 180) * 13.5 }));

const INF_COINS = 1e12;
const isMyUnlimitedPlayer = s => Boolean(s && s.p && s.p.name === 'RyuArch1medes');

function gardenCenter(slot) {
  const a = slot * Math.PI / 3;
  return { x: Math.cos(a) * 52, z: Math.sin(a) * 52, a };
}
const gardenRadius = p => LAND.radius[p.land];
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const num = (v, d, lo, hi) => (typeof v === 'number' && isFinite(v)) ? Math.min(hi, Math.max(lo, v)) : d;
const int = (v, d, lo, hi) => Math.floor(num(v, d, lo, hi));

function petBonus(p) {
  const b = { grow: 0, speed: 0, gold: 0, sell: 0, tank: 0, double: 0, rainbow: 0, water: 0, harvest: 0 };
  for (const uid of p.equipped) {
    const pet = p.pets.find(q => q.uid === uid);
    if (!pet) continue;
    const d = PETS[pet.id];
    for (const k in b) {
      if (!d[k]) continue;
      const boost = pet.f ? 1.25 : 1; // pet hasil fusion lebih kuat
      if (k === 'water' || k === 'harvest') { const v = d[k] / boost; b[k] = b[k] ? Math.min(b[k], v) : v; }
      else b[k] += d[k] * boost;
    }
  }
  return b;
}
const tankCap = p => Math.round([100, 180, 300, 500, 800][p.tankLv] * (1 + petBonus(p).tank));
const waterRadius = p => [2.5, 3.5, 5, 7][p.canLv];
const moveSpeed = p => (8 + p.bootLv * 1.4) * (1 + petBonus(p).speed);
const fruitValue = f => f.m === 'fusi' ? f.v : Math.max(1, Math.round(PLANTS[f.id].value * f.w * MUT[f.m].mult));
const fruitName = f => f.m === 'fusi' ? 'Fusi ' + PLANTS[f.id].name + (f.id2 && f.id2 !== f.id ? '-' + PLANTS[f.id2].name : '')
  : (f.m ? MUT[f.m].name + ' ' : '') + PLANTS[f.id].name;
const potionCost = (f, m) => Math.round(PLANTS[f.id].value * f.w * MUT[m].mult * 0.5);

// Alasan tidak bisa menaruh benda di (x,z) relatif pusat kebun; '' berarti boleh.
function placeError(p, x, z, r) {
  if (Math.hypot(x, z) + r * 0.6 > gardenRadius(p)) return 'Di luar batas kebunmu';
  for (const o of p.plants) if (dist(x, z, o.x, o.z) < r + PLANTS[o.id].r - 1e-6) return 'Bertabrakan dengan ' + PLANTS[o.id].name;
  for (const s of p.sprinklers) if (dist(x, z, s.x, s.z) < r + 0.45 - 1e-6) return 'Bertabrakan dengan sprinkler';
  return '';
}

function newProfile(name) {
  return { name: cleanName(name), look: { shirt: 0, hat: 0, skin: 0 }, coins: 100, tank: 100, tandon: 150,
    tankLv: 0, canLv: 0, bootLv: 0, land: 0, seeds: { wortel: 6, stroberi: 1 }, items: { pupuk: 2, sprinkler: 0 },
    fruits: [], pets: [], equipped: [], plants: [], sprinklers: [], seq: 1, lastSeen: Date.now() };
}
function cleanName(n) {
  const s = String(n == null ? '' : n).replace(/[<>&"'`\u0000-\u001f]/g, '').trim().slice(0, 16);
  return s || 'Petani';
}
function cleanLook(l) {
  l = l || {};
  return { shirt: int(l.shirt, 0, 0, 7), hat: int(l.hat, 0, 0, 4), skin: int(l.skin, 0, 0, 3) };
}
// Rapikan data simpanan supaya file rusak tidak membuat game crash.
function loadProfile(raw, name) {
  const p = newProfile(name);
  if (!raw || typeof raw !== 'object') return p;
  p.coins = int(raw.coins, p.coins, 0, 1e12);
  p.tankLv = int(raw.tankLv, 0, 0, 4); p.canLv = int(raw.canLv, 0, 0, 3); p.bootLv = int(raw.bootLv, 0, 0, 3);
  p.land = int(raw.land, 0, 0, LAND.radius.length - 1);
  p.tank = num(raw.tank, 0, 0, 2000); p.tandon = num(raw.tandon, 0, 0, TANDON_CAP);
  p.seeds = {};
  for (const k in raw.seeds || {}) if (has(PLANTS, k)) p.seeds[k] = int(raw.seeds[k], 0, 0, 9999);
  for (const k in ITEMS) p.items[k] = int((raw.items || {})[k], 0, 0, 9999);
  p.fruits = (raw.fruits || []).filter(f => f && has(PLANTS, f.id) && has(MUT, f.m) &&
    (f.m !== 'fusi' || (Number.isFinite(f.v) && has(PLANTS, f.id2) && RANKS.includes(f.r))));
  if (raw.spin && Number.isFinite(raw.spin.ev)) p.spin = { ev: raw.spin.ev, used: int(raw.spin.used, 0, 0, 3) };
  p.pets = (raw.pets || []).filter(q => q && has(PETS, q.id));
  p.equipped = (raw.equipped || []).filter(u => p.pets.some(q => q.uid === u)).slice(0, MAX_EQUIP);
  p.plants = (raw.plants || []).filter(q => q && has(PLANTS, q.id) && has(MUT, q.m || ''));
  p.sprinklers = (raw.sprinklers || []).filter(Boolean);
  p.seq = int(raw.seq, 1, 1, 1e12);
  // tanaman tetap tumbuh pelan selama pemain tidak main
  const away = Math.max(0, (Date.now() - num(raw.lastSeen, Date.now(), 0, 1e15)) / 1000);
  for (const q of p.plants) { q.g = Math.min(1, q.g + away * 0.5 / PLANTS[q.id].time); q.wet = Math.max(0, (q.wet || 0) - away); }
  return p;
}

// ---------- event admin ----------
const EVENT_TIME = 180, DROP_FALL = 4, DROP_LIFE = 40, PICK_R = 2;
const EVENTS = {
  seed:     { name: 'Bibit Sayur Jatuh', icon: '🎁', every: 1.8, desc: 'Box kecil berisi bibit berjatuhan dari langit' },
  egg:      { name: 'Telur Kejutan',     icon: '🥚', every: 5,   desc: 'Telur biasa atau emas berisi pet berjatuhan' },
  roulette: { name: 'Roulette',          icon: '🎡', desc: 'Roda besar muncul di pasar, 3 kali putar per pemain' },
  fusion:   { name: 'Fusion',            icon: '🔥', desc: 'Mesin fusion: gabungkan 2 hasil panen atau 2 pet' },
  potion:   { name: 'Penjual Mutasi',    icon: '⚗️', desc: 'Penjual ramuan memberi mutasi ke buahmu' },
  misc:     { name: 'Event Biasa',       icon: '📦', every: 2.2, desc: 'Peti berisi hadiah acak berjatuhan' },
  meteor:   { name: 'Hujan Meteor',      icon: '☄️', every: 3,   desc: 'Meteor berisi buah meteor dan hadiah legendaris' },
  stardrop: { name: 'Stardrop',          icon: '🌟', every: 3.5, desc: 'Bintang jatuh berisi buah bintang dan hadiah mitos' },
};
// benda event di sekitar air mancur
const SPOTS = { roulette: { x: 0, z: -7.5 }, fusion: { x: 7.8, z: 0 }, potion: { x: -7.8, z: 0 } };
const SEED_ODDS = { common: 50, uncommon: 28, rare: 14, epic: 6, legendary: 2 };
const EGG_ODDS = { biasa: 80, emas: 20 };
// isi benda jatuh: peluang tingkat, lalu salah satu hadiah di tingkat itu
const LOOT = {
  misc: { odds: { common: 65, uncommon: 28, rare: 7 },
    common: [{ coins: 60 }, { seed: 'wortel', n: 3 }, { seed: 'stroberi', n: 2 }, { item: 'pupuk', n: 1 }],
    uncommon: [{ coins: 300 }, { seed: 'tomat', n: 2 }, { seed: 'jagung', n: 1 }, { item: 'pupuk', n: 3 }],
    rare: [{ coins: 1200 }, { item: 'sprinkler', n: 1 }, { seed: 'matahari', n: 1 }] },
  meteor: { odds: { rare: 55, epic: 33, legendary: 12 },
    rare: [{ coins: 1500 }, { item: 'pupuk', n: 5 }, { seed: 'semangka', n: 1 }],
    epic: [{ coins: 5000 }, { fruit: 'meteor' }, { seed: 'labu', n: 1 }],
    legendary: [{ pet: 'naga' }, { seed: 'kristal', n: 1 }, { coins: 15000 }] },
  stardrop: { odds: { epic: 62, legendary: 30, mythic: 8 },
    epic: [{ coins: 3000 }, { item: 'sprinkler', n: 1 }, { seed: 'apel', n: 1 }],
    legendary: [{ fruit: 'bintang' }, { seed: 'kristal', n: 1 }, { coins: 12000 }],
    mythic: [{ pet: 'unicorn' }, { seed: 'pelangi', n: 1 }] },
};
const WHEEL = [
  { icon: '🪙', label: '500 Koin', w: 22, r: { coins: 500 } },
  { icon: '🧪', label: '5 Pupuk', w: 18, r: { item: 'pupuk', n: 5 } },
  { icon: '🌻', label: 'Bibit Bunga Matahari', w: 15, r: { seed: 'matahari', n: 2 } },
  { icon: '⛲', label: 'Sprinkler', w: 13, r: { item: 'sprinkler', n: 1 } },
  { icon: '💰', label: '3.000 Koin', w: 12, r: { coins: 3000 } },
  { icon: '🥚', label: 'Telur Biasa', w: 11, r: { egg: 'biasa' } },
  { icon: '💎', label: 'Bibit Mawar Kristal', w: 6, r: { seed: 'kristal', n: 1 } },
  { icon: '👑', label: 'JACKPOT Telur Emas', w: 3, r: { egg: 'emas' } },
];
const SPINS = 3, SPIN_TIME = 4.5;
function pick(odds, rng) {
  const list = Object.entries(odds);
  let r = rng() * list.reduce((a, e) => a + e[1], 0);
  return (list.find(e => (r -= e[1]) < 0) || list[0])[0];
}

class Game {
  constructor(mapId, emit, rng) {
    this.mapId = mapId;
    this.emit = emit;               // emit(pid | null untuk semua, pesan)
    this.rng = rng || Math.random;
    this.players = new Map();
    this.nextPid = 1;
    this.trades = new Map();        // pid -> sesi
    this.requests = new Map();      // penerima -> {from, t}
    this.time = 0; this.syncT = 0;
    this.barterT = 0; this.barters = []; this.barterId = 1;
    this.rollBarters();
    this.isAdminCode = null;        // diisi server / klien offline
    this.resetEvents();
  }
  resetEvents() { this.events = {}; this.drops = new Map(); this.dropId = 1; this.spinning = null; }
  get count() { return this.players.size; }

  addPlayer(profile) {
    if (this.players.size >= MAX_PLAYERS) return null;
    const used = new Set([...this.players.values()].map(s => s.slot));
    let slot = 0; while (used.has(slot)) slot++;
    const c = gardenCenter(slot);
    const s = { pid: this.nextPid++, slot, p: profile, x: c.x - Math.cos(c.a) * 6, z: c.z - Math.sin(c.a) * 6,
      ry: 0, mv: 0, dirty: true, petT: 0, harvT: 0, chatT: -1 };
    // kebun menyusut tidak mungkin terjadi, jadi posisi tanaman lama tetap valid
    this.players.set(s.pid, s);
    return s;
  }
  removePlayer(pid) {
    this.cancelTrade(pid, 'Pemain keluar');
    this.requests.delete(pid);
    for (const [k, v] of this.requests) if (v.from === pid) this.requests.delete(k);
    const s = this.players.get(pid);
    if (this.spinning && this.spinning.pid === pid) this.finishSpin(); // hadiah tidak hangus
    if (s) s.p.lastSeen = Date.now();
    this.players.delete(pid);
    if (!this.players.size) this.resetEvents();
    this.emit(null, { t: 'leave', pid });
  }

  publicPlayer(s) {
    return { pid: s.pid, slot: s.slot, x: s.x, z: s.z, ry: s.ry, p: s.p };
  }
  eventsMsg() {
    const left = {}, ids = {};
    for (const k in this.events) { left[k] = Math.ceil(this.events[k].left); ids[k] = this.events[k].stamp; }
    return { t: 'events', left, ids };
  }
  publicDrop(d) { return { id: d.id, kind: d.kind, tier: d.tier, x: d.x, z: d.z, age: d.age }; }
  startEvent(kind) {
    if (this.events[kind]) return EVENTS[kind].name + ' masih berjalan';
    this.events[kind] = { left: EVENT_TIME, next: 0, stamp: Date.now() };
    this.emit(null, this.eventsMsg());
    this.emit(null, { t: 'toast', text: EVENTS[kind].icon + ' Event ' + EVENTS[kind].name + ' dimulai! (3 menit)', kind: 'good' });
  }
  endEvent(kind, why) {
    if (!this.events[kind]) return;
    delete this.events[kind];
    for (const d of this.drops.values()) if (d.kind === kind) { this.drops.delete(d.id); this.emit(null, { t: 'undrop', id: d.id }); }
    this.emit(null, this.eventsMsg());
    this.emit(null, { t: 'toast', text: EVENTS[kind].icon + ' Event ' + EVENTS[kind].name + ' ' + (why || 'selesai'), kind: '' });
  }
  // beri hadiah; kalau tas / kandang penuh, ganti dengan koin bila fallback
  give(s, r, fallback) {
    const p = s.p;
    let text;
    if (r.egg) r = { pet: pick(EGGS[r.egg].odds, this.rng) };
    if (r.pet && p.pets.length >= MAX_PETS) { if (!fallback) return ''; r = { coins: Math.round(PETS[r.pet].price / 2) }; }
    if (r.fruit && p.fruits.length >= MAX_FRUITS) { if (!fallback) return ''; r = { coins: 5000 }; }
    if (r.coins) { p.coins += r.coins; text = '🪙 ' + r.coins + ' koin'; }
    else if (r.item) { p.items[r.item] += r.n; text = ITEMS[r.item].icon + ' ' + ITEMS[r.item].name + ' × ' + r.n; }
    else if (r.seed) { p.seeds[r.seed] = Math.min(9999, (p.seeds[r.seed] || 0) + r.n); text = PLANTS[r.seed].icon + ' Bibit ' + PLANTS[r.seed].name + ' × ' + r.n; }
    else if (r.pet) {
      const pet = { uid: p.seq++, id: r.pet };
      p.pets.push(pet);
      if (p.equipped.length < MAX_EQUIP) p.equipped.push(pet.uid);
      text = PETS[r.pet].icon + ' ' + PETS[r.pet].name + ' (' + RARITY[PETS[r.pet].rarity].name + ')';
    } else {
      const ids = Object.keys(PLANTS), id = ids[Math.floor(this.rng() * 7)];
      const f = { uid: p.seq++, id, m: r.fruit, w: 1 };
      p.fruits.push(f);
      text = PLANTS[id].icon + ' ' + fruitName(f) + ' (nilai ' + fruitValue(f) + ')';
    }
    s.dirty = true;
    return text;
  }
  finishSpin() {
    const sp = this.spinning;
    if (!sp) return;
    this.spinning = null;
    const s = this.players.get(sp.pid);
    if (!s) return;
    const seg = WHEEL[sp.index], got = this.give(s, seg.r, true);
    this.toast(s.pid, '🎡 ' + seg.label + '! Kamu dapat ' + got, 'good');
    this.fx('harvest', s, SPOTS.roulette.x, SPOTS.roulette.z + 1.5);
  }
  nearSpot(s, id) { return dist(s.x, s.z, SPOTS[id].x, SPOTS[id].z) < 7; }

  // titik jatuh hanya di area yang bisa didatangi: pasar, jalan, dan kebun yang dihuni
  dropSpot() {
    const list = [...this.players.values()], rng = this.rng;
    for (let i = 0; i < 20; i++) {
      const roll = rng(), s = list[Math.floor(rng() * list.length)], c = gardenCenter(s.slot);
      let x, z;
      if (roll < 0.4) { const a = rng() * Math.PI * 2, r = 5 + rng() * 14; x = Math.cos(a) * r; z = Math.sin(a) * r; }
      else if (roll < 0.7) { const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * (gardenRadius(s.p) - 0.5); x = c.x + Math.cos(a) * r; z = c.z + Math.sin(a) * r; }
      else { const d = 19 + rng() * 22, side = (rng() - 0.5) * 3; x = Math.cos(c.a) * d - Math.sin(c.a) * side; z = Math.sin(c.a) * d + Math.cos(c.a) * side; }
      if (!STALLS.some(q => dist(x, z, q.x, q.z) < 3.5) && !Object.values(SPOTS).some(q => dist(x, z, q.x, q.z) < 2.8)) return { x, z };
    }
    return { x: 8, z: 0 };
  }
  spawnDrop(kind) {
    let tier;
    tier = pick(kind === 'seed' ? SEED_ODDS : kind === 'egg' ? EGG_ODDS : LOOT[kind].odds, this.rng);
    const d = Object.assign({ id: this.dropId++, kind, tier, age: 0, warned: new Set() }, this.dropSpot());
    this.drops.set(d.id, d);
    this.emit(null, { t: 'drop', drop: this.publicDrop(d) });
  }
  collect(s, d) {
    const p = s.p;
    if (LOOT[d.kind]) {
      const list = LOOT[d.kind][d.tier], got = this.give(s, list[Math.floor(this.rng() * list.length)], false);
      if (!got) {
        if (!d.warned.has(s.pid)) { d.warned.add(s.pid); this.toast(s.pid, 'Tas atau kandang pet penuh', 'bad'); }
        return false;
      }
      this.toast(s.pid, EVENTS[d.kind].icon + ' ' + RARITY[d.tier].name + ': ' + got, 'good');
    } else if (d.kind === 'seed') {
      const ids = Object.keys(PLANTS).filter(k => PLANTS[k].rarity === d.tier);
      const id = ids[Math.floor(this.rng() * ids.length)];
      if ((p.seeds[id] || 0) >= 9999) return false;
      p.seeds[id] = (p.seeds[id] || 0) + 1;
      this.toast(s.pid, '🎁 Box ' + RARITY[d.tier].name + ': ' + PLANTS[id].icon + ' Bibit ' + PLANTS[id].name + '!', 'good');
    } else {
      if (p.pets.length >= MAX_PETS) {
        if (!d.warned.has(s.pid)) { d.warned.add(s.pid); this.toast(s.pid, 'Kandang pet penuh, telur tidak bisa diambil', 'bad'); }
        return false;
      }
      const id = pick(EGGS[d.tier].odds, this.rng), pet = { uid: p.seq++, id };
      p.pets.push(pet);
      if (p.equipped.length < MAX_EQUIP) p.equipped.push(pet.uid);
      this.toast(s.pid, '🥚 ' + EGGS[d.tier].name + ' menetas: ' + PETS[id].icon + ' ' + PETS[id].name + ' (' + RARITY[PETS[id].rarity].name + ')!', 'good');
    }
    s.dirty = true;
    this.fx('harvest', s, d.x, d.z);
    return true;
  }
  tickEvents(dt) {
    if (this.spinning && (this.spinning.left -= dt) <= 0) this.finishSpin();
    for (const kind in this.events) {
      const e = this.events[kind];
      e.left -= dt; e.next -= dt;
      if (e.left <= 0) this.endEvent(kind);
      else if (EVENTS[kind].every && e.next <= 0) { e.next = EVENTS[kind].every; this.spawnDrop(kind); }
    }
    for (const d of this.drops.values()) {
      d.age += dt;
      let gone = d.age > DROP_LIFE;
      if (!gone && d.age >= DROP_FALL) for (const s of this.players.values())
        if (dist(s.x, s.z, d.x, d.z) < PICK_R && this.collect(s, d)) { gone = true; break; }
      if (gone) { this.drops.delete(d.id); this.emit(null, { t: 'undrop', id: d.id }); }
    }
  }

  snapshot() {
    return { t: 'snapshot', players: [...this.players.values()].map(s => this.publicPlayer(s)), barters: this.barters,
      events: this.eventsMsg().left, eventIds: this.eventsMsg().ids, drops: [...this.drops.values()].map(d => this.publicDrop(d)) };
  }
  toast(pid, text, kind) { this.emit(pid, { t: 'toast', text, kind: kind || '' }); }
  fx(kind, s, x, z) { this.emit(null, { t: 'fx', kind, pid: s.pid, x, z }); }

  move(pid, m) {
    const s = this.players.get(pid);
    if (!s) return;
    s.x = num(m.x, s.x, -WORLD_R, WORLD_R); s.z = num(m.z, s.z, -WORLD_R, WORLD_R);
    s.ry = num(m.ry, s.ry, -100, 100); s.mv = m.mv ? 1 : 0;
  }

  nearStall(s, id) { const st = STALLS.find(q => q.id === id); return dist(s.x, s.z, st.x, st.z) < 9; }
  nearGarden(s) { const c = gardenCenter(s.slot); return dist(s.x, s.z, c.x, c.z) < gardenRadius(s.p) + 9; }

  action(pid, m) {
    const s = this.players.get(pid);
    if (!s || !m || !has(ACTIONS, m.a)) return;
    const err = ACTIONS[m.a].call(this, s, m);
    if (isMyUnlimitedPlayer(s) && s.p.coins < INF_COINS) {
      s.p.coins = INF_COINS;
      s.dirty = true;
    }
    if (typeof err === 'string' && err) this.toast(pid, err, 'bad');
  }

  harvest(s, plant, auto) {
    const p = s.p, def = PLANTS[plant.id], b = petBonus(p);
    if (plant.g < 1) return false;
    if (p.fruits.length >= MAX_FRUITS) { if (!auto) this.toast(s.pid, 'Tas penuh, jual dulu di pasar', 'bad'); return false; }
    const n = this.rng() < b.double ? 2 : 1;
    const w = Math.round((0.8 + this.rng() * this.rng() * 1.4) * 100) / 100;
    for (let i = 0; i < n && p.fruits.length < MAX_FRUITS; i++) p.fruits.push({ uid: p.seq++, id: plant.id, m: plant.m, w });
    const label = (plant.m ? MUT[plant.m].name + ' ' : '') + def.name + (n > 1 ? ' x2' : '');
    this.toast(s.pid, (auto ? '🐶 ' : '') + def.icon + ' Panen ' + label + '!', 'good');
    const c = gardenCenter(s.slot);
    this.fx('harvest', s, c.x + plant.x, c.z + plant.z);
    if (def.regrow) { plant.g = def.regrow; plant.m = ''; plant.fz = false; }
    else p.plants.splice(p.plants.indexOf(plant), 1);
    s.dirty = true;
    return true;
  }

  rollMutation(b) {
    const r = this.rng();
    if (r < 0.01 + b.rainbow) return 'pelangi';
    if (r < 0.01 + b.rainbow + 0.04 + b.gold) return 'emas';
    return '';
  }

  rollBarters() {
    const give = ['wortel', 'stroberi', 'tomat', 'jagung', 'matahari', 'semangka'];
    this.barters = [];
    for (let i = 0; i < 3; i++) {
      const id = give[Math.floor(this.rng() * (i === 0 ? 2 : i === 1 ? 4 : 6))];
      const n = 2 + Math.floor(this.rng() * 4);
      const worth = PLANTS[id].value * n * 1.5;
      let get;
      const seeds = Object.keys(PLANTS).filter(k => PLANTS[k].price <= worth);
      if (this.rng() < 0.3 || !seeds.length) get = { item: 'pupuk', n: Math.max(1, Math.floor(worth / ITEMS.pupuk.price)) };
      else {
        const seed = seeds[seeds.length - 1 - Math.floor(this.rng() * Math.min(2, seeds.length))];
        get = { seed, n: Math.max(1, Math.floor(worth / PLANTS[seed].price)) };
      }
      this.barters.push({ id: this.barterId++, give: id, n, get });
    }
  }

  cancelTrade(pid, why) {
    const t = this.trades.get(pid);
    if (!t) return;
    for (const q of t.ids) { this.trades.delete(q); this.emit(q, { t: 'trade', trade: null }); if (why) this.toast(q, 'Trading batal: ' + why, 'bad'); }
  }
  sendTrade(t) {
    for (const q of t.ids) this.emit(q, { t: 'trade', trade: { ids: t.ids, offers: t.offers, ok: t.ok } });
  }

  tick(dt) {
    this.time += dt;
    this.barterT += dt;
    if (this.barterT > 180) { this.barterT = 0; this.rollBarters(); this.emit(null, { t: 'barters', barters: this.barters }); }
    for (const [pid, t] of this.trades) {
      const s = this.players.get(pid);
      if (s && Math.hypot(s.x, s.z) > MARKET_R + 8) { this.cancelTrade(t.ids[0], 'keluar dari pasar'); break; }
    }
    for (const s of this.players.values()) {
      const p = s.p, b = petBonus(p), c = gardenCenter(s.slot);
      if (isMyUnlimitedPlayer(s) && p.coins < INF_COINS) {
        p.coins = INF_COINS;
        s.dirty = true;
      }
      let growing = 0;
      if (p.tandon > 0) for (const sp of p.sprinklers) {
        let used = false;
        for (const q of p.plants) if (q.g < 1 && dist(sp.x, sp.z, q.x, q.z) < SPRINKLER_R) {
          if (q.wet < 5) s.dirty = true;
          q.wet = Math.max(q.wet, 8); used = true;
        }
        if (used) p.tandon = Math.max(0, p.tandon - 0.25 * dt);
      }
      for (const q of p.plants) {
        q.wet = Math.max(0, q.wet - dt);
        if (q.g >= 1) continue;
        growing++;
        const rate = (0.5 + (p.tandon > 0 ? 0.5 : 0) + (q.wet > 0 ? 0.75 : 0)) * (q.fz ? 1.8 : 1) * (1 + b.grow);
        q.g = Math.min(1, q.g + dt * rate / PLANTS[q.id].time);
        if (q.g >= 1) { q.m = this.rollMutation(b); s.dirty = true; }
      }
      if (growing) p.tandon = Math.max(0, p.tandon - 0.15 * dt);
      if (b.water) {
        s.petT += dt;
        if (s.petT >= b.water) {
          s.petT = 0;
          const dry = p.plants.find(q => q.g < 1 && q.wet <= 0);
          if (dry) { dry.wet = WET_TIME; s.dirty = true; this.fx('water', s, c.x + dry.x, c.z + dry.z); }
        }
      }
      if (b.harvest) {
        s.harvT += dt;
        if (s.harvT >= b.harvest) {
          s.harvT = 0;
          const ripe = p.plants.find(q => q.g >= 1);
          if (ripe) this.harvest(s, ripe, true);
        }
      }
      // anti macet: tidak punya apa-apa lagi
      if (p.coins < PLANTS.wortel.price && !p.plants.length && !p.fruits.length && !Object.values(p.seeds).some(n => n > 0)) {
        p.seeds.wortel = 3; s.dirty = true; this.toast(s.pid, '🎁 Bantuan desa: 3 bibit wortel gratis', 'good');
      }
      if (growing) s.growSync = true;
    }
    this.tickEvents(dt);
    this.syncT += dt;
    const periodic = this.syncT >= 2;
    if (periodic) this.syncT = 0;
    for (const s of this.players.values()) {
      if (s.dirty || (periodic && s.growSync)) {
        s.dirty = false; s.growSync = false;
        this.emit(null, { t: 'player', player: this.publicPlayer(s) });
      }
    }
  }
}

function cleanOffer(p, o) {
  o = o || {};
  const out = { coins: int(o.coins, 0, 0, p.coins), seeds: {}, items: {}, pets: [], fruits: [] };
  for (const k in o.seeds || {}) if (has(PLANTS, k)) { const n = int(o.seeds[k], 0, 0, p.seeds[k] || 0); if (n) out.seeds[k] = n; }
  for (const k in o.items || {}) if (has(ITEMS, k)) { const n = int(o.items[k], 0, 0, p.items[k] || 0); if (n) out.items[k] = n; }
  const uniq = a => [...new Set(Array.isArray(a) ? a.slice(0, 500) : [])];
  out.pets = uniq(o.pets).map(u => p.pets.find(q => q.uid === u)).filter(Boolean);
  out.fruits = uniq(o.fruits).map(u => p.fruits.find(q => q.uid === u)).filter(Boolean);
  return out;
}
const offerKey = o => JSON.stringify([o.coins, o.seeds, o.items, o.pets.map(q => q.uid), o.fruits.map(q => q.uid)]);
function transfer(from, to, o) {
  from.coins -= o.coins; to.coins += o.coins;
  for (const [bag, src] of [['seeds', o.seeds], ['items', o.items]])
    for (const k in src) { from[bag][k] -= src[k]; to[bag][k] = (to[bag][k] || 0) + src[k]; }
  for (const key of ['pets', 'fruits']) for (const it of o[key]) {
    from[key] = from[key].filter(q => q.uid !== it.uid);
    to[key].push(Object.assign({}, it, { uid: to.seq++ }));
    if (key === 'pets') from.equipped = from.equipped.filter(u => u !== it.uid);
  }
}

// Semua aksi pemain. Kembalikan string = pesan gagal.
const ACTIONS = {
  plant(s, m) {
    const p = s.p;
    if (!has(PLANTS, m.id) || !(p.seeds[m.id] > 0)) return 'Bibit habis, beli di pasar';
    if (!this.nearGarden(s)) return 'Dekati kebunmu dulu';
    if (p.plants.length >= MAX_PLANTS) return 'Kebun sudah penuh';
    const x = num(m.x, 999, -99, 999), z = num(m.z, 999, -99, 999);
    const e = placeError(p, x, z, PLANTS[m.id].r);
    if (e) return e;
    p.seeds[m.id]--;
    p.plants.push({ uid: p.seq++, id: m.id, x, z, g: 0, wet: 0, fz: false, m: '' });
    s.dirty = true;
    const c = gardenCenter(s.slot); this.fx('plant', s, c.x + x, c.z + z);
  },
  harvest(s, m) {
    const q = s.p.plants.find(o => o.uid === m.uid);
    if (!q) return;
    if (!this.nearGarden(s)) return 'Dekati kebunmu dulu';
    if (q.g < 1) return PLANTS[q.id].name + ' belum matang (' + Math.floor(q.g * 100) + '%)';
    this.harvest(s, q);
  },
  harvestNear(s) {
    if (!this.nearGarden(s)) return 'Dekati kebunmu dulu';
    const c = gardenCenter(s.slot);
    const list = s.p.plants.filter(q => q.g >= 1 && dist(s.x, s.z, c.x + q.x, c.z + q.z) < 5);
    if (!list.length) return 'Tidak ada tanaman matang di dekatmu';
    for (const q of list) if (!this.harvest(s, q)) break;
  },
  water(s, m) {
    const p = s.p, c = gardenCenter(s.slot);
    if (!this.nearGarden(s)) return 'Siram hanya di kebunmu';
    if (p.tank < 5) return 'Tangki kosong! Isi di danau 💧';
    const x = num(m.x, 0, -99, 99), z = num(m.z, 0, -99, 99), r = waterRadius(p);
    const list = p.plants.filter(q => q.g < 1 && q.wet < WET_TIME - 5 && dist(x, z, q.x, q.z) <= r);
    if (!list.length) return 'Tidak ada tanaman yang perlu disiram di situ';
    for (const q of list) { if (p.tank < 5) break; p.tank -= 5; q.wet = WET_TIME; }
    s.dirty = true; this.fx('water', s, c.x + x, c.z + z);
  },
  fertilize(s, m) {
    const p = s.p, q = p.plants.find(o => o.uid === m.uid);
    if (!q) return 'Ketuk tanaman untuk diberi pupuk';
    if (!this.nearGarden(s)) return 'Dekati kebunmu dulu';
    if (!(p.items.pupuk > 0)) return 'Pupuk habis';
    if (q.fz || q.g >= 1) return 'Tanaman ini tidak perlu pupuk';
    p.items.pupuk--; q.fz = true; s.dirty = true;
    const c = gardenCenter(s.slot); this.fx('plant', s, c.x + q.x, c.z + q.z);
  },
  sprinkler(s, m) {
    const p = s.p;
    if (!(p.items.sprinkler > 0)) return 'Beli sprinkler di Toko Peralatan';
    if (!this.nearGarden(s)) return 'Dekati kebunmu dulu';
    if (p.sprinklers.length >= MAX_SPRINKLERS) return 'Maksimal ' + MAX_SPRINKLERS + ' sprinkler';
    const x = num(m.x, 999, -99, 999), z = num(m.z, 999, -99, 999);
    const e = placeError(p, x, z, 0.45);
    if (e) return e;
    p.items.sprinkler--; p.sprinklers.push({ uid: p.seq++, x, z }); s.dirty = true;
  },
  shovel(s, m) {
    const p = s.p;
    if (!this.nearGarden(s)) return 'Dekati kebunmu dulu';
    let i = p.plants.findIndex(q => q.uid === m.uid);
    if (i >= 0) p.plants.splice(i, 1);
    else {
      i = p.sprinklers.findIndex(q => q.uid === m.uid);
      if (i < 0) return;
      p.sprinklers.splice(i, 1); p.items.sprinkler++;
    }
    s.dirty = true;
  },
  fill(s) {
    if (dist(s.x, s.z, LAKE.x, LAKE.z) > LAKE.r + 5) return 'Pergi ke tepi danau dulu';
    s.p.tank = tankCap(s.p); s.dirty = true;
    this.fx('water', s, s.x, s.z); this.toast(s.pid, '💧 Tangki penuh!', 'good');
  },
  pour(s) {
    const p = s.p;
    if (!this.nearGarden(s)) return 'Dekati tandon kebunmu';
    const n = Math.floor(Math.min(p.tank, TANDON_CAP - p.tandon));
    if (n < 1) return p.tank < 1 ? 'Tangki kosong! Isi di danau' : 'Tandon sudah penuh';
    p.tank -= n; p.tandon += n; s.dirty = true;
    this.toast(s.pid, '🪣 ' + n + ' air masuk tandon. Kebun makin subur!', 'good');
  },
  buySeed(s, m) {
    if (!this.nearStall(s, 'bibit')) return 'Pergi ke Toko Bibit';
    if (!has(PLANTS, m.id)) return;
    const n = int(m.n, 1, 1, 50), cost = PLANTS[m.id].price * n;
    if (s.p.coins < cost) return 'Koin tidak cukup';
    s.p.coins -= cost; s.p.seeds[m.id] = (s.p.seeds[m.id] || 0) + n; s.dirty = true;
  },
  buyItem(s, m) {
    if (!this.nearStall(s, 'alat')) return 'Pergi ke Toko Peralatan';
    if (!has(ITEMS, m.id)) return;
    if (s.p.coins < ITEMS[m.id].price) return 'Koin tidak cukup';
    s.p.coins -= ITEMS[m.id].price; s.p.items[m.id]++; s.dirty = true;
  },
  upgrade(s, m) {
    if (!this.nearStall(s, 'alat')) return 'Pergi ke Toko Peralatan';
    if (!has(UPGRADES, m.id)) return;
    const cost = UPGRADES[m.id].costs[s.p[m.id]];
    if (cost === undefined) return 'Sudah level maksimal';
    if (s.p.coins < cost) return 'Koin tidak cukup';
    s.p.coins -= cost; s.p[m.id]++; s.dirty = true;
    this.toast(s.pid, '⬆️ Upgrade berhasil!', 'good');
  },
  expand(s) {
    if (!this.nearStall(s, 'lahan')) return 'Pergi ke kios Ekspansi Lahan';
    const cost = LAND.costs[s.p.land];
    if (cost === undefined) return 'Lahan sudah maksimal';
    if (s.p.coins < cost) return 'Koin tidak cukup';
    s.p.coins -= cost; s.p.land++; s.dirty = true;
    this.toast(s.pid, '🗺️ Kebunmu makin luas!', 'good');
  },
  sell(s, m) {
    if (!this.nearStall(s, 'jual')) return 'Pergi ke kios Jual';
    const p = s.p, bonus = 1 + petBonus(p).sell;
    const list = p.fruits.filter(f => m.all || f.id === m.id);
    if (!list.length) return 'Tidak ada yang bisa dijual';
    const total = Math.round(list.reduce((a, f) => a + fruitValue(f), 0) * bonus);
    p.fruits = p.fruits.filter(f => !list.includes(f));
    p.coins += total; s.dirty = true;
    this.toast(s.pid, '💰 Terjual ' + list.length + ' hasil panen: +' + total, 'good');
  },
  buyPet(s, m) {
    if (!this.nearStall(s, 'pet')) return 'Pergi ke Penjual Pet';
    const p = s.p;
    if (p.pets.length >= MAX_PETS) return 'Kandang pet penuh';
    let id, cost;
    if (has(EGGS, m.egg)) cost = EGGS[m.egg].price;
    else if (has(PETS, m.id)) { id = m.id; cost = PETS[id].price; }
    else return;
    if (p.coins < cost) return 'Koin tidak cukup';
    if (!id) {
      const odds = Object.entries(EGGS[m.egg].odds);
      let r = this.rng() * odds.reduce((a, e) => a + e[1], 0);
      id = (odds.find(e => (r -= e[1]) < 0) || odds[0])[0];
    }
    p.coins -= cost;
    const pet = { uid: p.seq++, id };
    p.pets.push(pet);
    if (p.equipped.length < MAX_EQUIP) p.equipped.push(pet.uid);
    s.dirty = true;
    this.toast(s.pid, PETS[id].icon + ' Dapat ' + PETS[id].name + ' (' + RARITY[PETS[id].rarity].name + ')!', 'good');
  },
  equip(s, m) {
    const p = s.p;
    if (!p.pets.some(q => q.uid === m.uid)) return;
    if (p.equipped.includes(m.uid)) p.equipped = p.equipped.filter(u => u !== m.uid);
    else if (p.equipped.length >= MAX_EQUIP) return 'Maksimal ' + MAX_EQUIP + ' pet aktif';
    else p.equipped.push(m.uid);
    p.tank = Math.min(p.tank, tankCap(p)); s.dirty = true;
  },
  barter(s, m) {
    if (!this.nearStall(s, 'trade')) return 'Pergi ke Pos Trading';
    const b = this.barters.find(q => q.id === m.id);
    if (!b) return 'Tawaran sudah berganti';
    const have = s.p.fruits.filter(f => f.id === b.give && !f.m);
    if (have.length < b.n) return 'Butuh ' + b.n + ' ' + PLANTS[b.give].name + ' (buah mutasi tidak dipakai)';
    const used = new Set(have.slice(0, b.n));
    s.p.fruits = s.p.fruits.filter(f => !used.has(f));
    if (b.get.seed) s.p.seeds[b.get.seed] = (s.p.seeds[b.get.seed] || 0) + b.get.n;
    else s.p.items[b.get.item] += b.get.n;
    s.dirty = true; this.toast(s.pid, '🤝 Barter berhasil!', 'good');
  },
  look(s, m) {
    s.p.look = cleanLook(m.look); s.p.name = cleanName(m.name); s.dirty = true;
  },
  chat(s, m) {
    const text = String(m.text || '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 100);
    if (!text || this.time - s.chatT < 0.7) return;
    s.chatT = this.time;
    // kode rahasia tidak pernah disiarkan ke pemain lain
    const secret = this.isAdminCode ? this.isAdminCode(text) : '';
    if (secret === 'ok') { s.admin = true; this.emit(s.pid, { t: 'admin' }); return; }
    if (secret) return 'Pesan tidak dikirim';
    this.emit(null, { t: 'chat', pid: s.pid, name: s.p.name, text });
  },
  event(s, m) {
    if (!s.admin) return 'Khusus admin';
    if (!has(EVENTS, m.id)) return;
    return this.startEvent(m.id);
  },
  eventStop(s, m) {
    if (!s.admin) return 'Khusus admin';
    if (has(EVENTS, m.id)) this.endEvent(m.id, 'dihentikan admin');
  },
  spin(s) {
    const e = this.events.roulette, p = s.p;
    if (!e) return 'Event Roulette sudah selesai';
    if (!this.nearSpot(s, 'roulette')) return 'Dekati roda putar di pasar';
    if (this.spinning) return 'Roda masih berputar, tunggu giliran';
    if (!p.spin || p.spin.ev !== e.stamp) p.spin = { ev: e.stamp, used: 0 };
    if (p.spin.used >= SPINS) return 'Kesempatanmu sudah habis (3/3)';
    p.spin.used++; s.dirty = true;
    const index = Number(pick(Object.fromEntries(WHEEL.map((q, i) => [i, q.w])), this.rng));
    this.spinning = { pid: s.pid, index, left: SPIN_TIME };
    this.emit(null, { t: 'spin', pid: s.pid, index, name: p.name });
  },
  fusion(s, m) {
    const p = s.p;
    if (!this.events.fusion) return 'Event Fusion sudah selesai';
    if (!this.nearSpot(s, 'fusion')) return 'Dekati mesin fusion di pasar';
    if (this.trades.has(s.pid)) return 'Selesaikan trading dulu';
    const key = m.kind === 'pet' ? 'pets' : m.kind === 'fruit' ? 'fruits' : '';
    if (!key || !Array.isArray(m.uids) || m.uids.length !== 2 || m.uids[0] === m.uids[1]) return 'Pilih 2 barang berbeda';
    const [a, b] = m.uids.map(u => p[key].find(q => q.uid === u));
    if (!a || !b) return 'Barang tidak ditemukan';
    // keberuntungan: naik 0, 1, atau 2 tingkat
    const roll = this.rng(), up = roll < 0.1 ? 2 : roll < 0.5 ? 1 : 0;
    let result, text;
    if (key === 'pets') {
      const rank = Math.min(5, Math.max(RANKS.indexOf(PETS[a.id].rarity), RANKS.indexOf(PETS[b.id].rarity)) + up);
      const ids = Object.keys(PETS).filter(k => PETS[k].rarity === RANKS[rank]);
      result = { uid: p.seq++, id: ids[Math.floor(this.rng() * ids.length)], f: 1 };
      text = PETS[result.id].icon + ' ' + PETS[result.id].name + ' Fusi (' + RARITY[RANKS[rank]].name + ', kemampuan +25%)';
    } else {
      if (a.m === 'fusi' || b.m === 'fusi') return 'Buah hasil fusion tidak bisa difusi lagi';
      const rank = Math.min(5, Math.max(RANKS.indexOf(PLANTS[a.id].rarity), RANKS.indexOf(PLANTS[b.id].rarity)) + up);
      const mult = roll < 0.03 ? 8 : up === 2 ? 4 : up === 1 ? 2.5 : 1.5;
      const [hi, lo] = fruitValue(a) >= fruitValue(b) ? [a, b] : [b, a];
      result = { uid: p.seq++, id: hi.id, id2: lo.id, m: 'fusi', w: 1, r: RANKS[rank],
        v: Math.min(5e6, Math.round((fruitValue(a) + fruitValue(b)) * mult)) };
      text = PLANTS[hi.id].icon + ' ' + fruitName(result) + ' (' + RARITY[result.r].name + ', nilai ' + result.v + ')';
    }
    p[key] = p[key].filter(q => q !== a && q !== b);
    p[key].push(result);
    if (key === 'pets') {
      p.equipped = p.equipped.filter(u => u !== a.uid && u !== b.uid);
      if (p.equipped.length < MAX_EQUIP) p.equipped.push(result.uid);
      p.tank = Math.min(p.tank, tankCap(p));
    }
    s.dirty = true;
    this.toast(s.pid, '🔥 Fusion berhasil: ' + text, 'good');
    this.fx('harvest', s, SPOTS.fusion.x, SPOTS.fusion.z);
  },
  potion(s, m) {
    const p = s.p;
    if (!this.events.potion) return 'Penjual ramuan sudah pergi';
    if (!this.nearSpot(s, 'potion')) return 'Dekati penjual ramuan di pasar';
    if (this.trades.has(s.pid)) return 'Selesaikan trading dulu';
    if (!has(POTIONS, m.m)) return;
    const f = p.fruits.find(q => q.uid === m.uid);
    if (!f) return 'Buah tidak ditemukan';
    if (f.m) return 'Buah ini sudah punya efek';
    const cost = potionCost(f, m.m);
    if (p.coins < cost) return 'Koin tidak cukup';
    p.coins -= cost; f.m = m.m; s.dirty = true;
    this.toast(s.pid, POTIONS[m.m] + ' Jadi ' + fruitName(f) + '! Nilai ' + fruitValue(f), 'good');
    this.fx('water', s, SPOTS.potion.x, SPOTS.potion.z);
  },
  tradeRequest(s, m) {
    const o = this.players.get(m.to);
    if (!o || o === s) return;
    if (Math.hypot(s.x, s.z) > MARKET_R + 4 || Math.hypot(o.x, o.z) > MARKET_R + 4) return 'Kalian berdua harus ada di pasar';
    if (this.trades.has(s.pid) || this.trades.has(o.pid)) return 'Sedang ada trading lain';
    this.requests.set(o.pid, { from: s.pid, t: this.time });
    this.emit(o.pid, { t: 'tradeRequest', from: s.pid, name: s.p.name });
    this.toast(s.pid, 'Ajakan trading dikirim ke ' + o.p.name);
  },
  tradeAccept(s, m) {
    const r = this.requests.get(s.pid);
    if (!r || r.from !== m.from || this.time - r.t > 30) return 'Ajakan sudah kedaluwarsa';
    this.requests.delete(s.pid);
    if (!this.players.has(r.from) || this.trades.has(s.pid) || this.trades.has(r.from)) return 'Tidak bisa trading sekarang';
    const blank = () => ({ coins: 0, seeds: {}, items: {}, pets: [], fruits: [] });
    const t = { ids: [r.from, s.pid], offers: [blank(), blank()], ok: [false, false], changed: this.time };
    this.trades.set(r.from, t); this.trades.set(s.pid, t);
    this.sendTrade(t);
  },
  tradeOffer(s, m) {
    const t = this.trades.get(s.pid);
    if (!t) return;
    t.offers[t.ids.indexOf(s.pid)] = cleanOffer(s.p, m.offer);
    t.ok = [false, false]; t.changed = this.time;
    this.sendTrade(t);
  },
  tradeConfirm(s) {
    const t = this.trades.get(s.pid);
    if (!t) return;
    if (this.time - t.changed < 2) return 'Tunggu 2 detik, cek lagi tawarannya';
    t.ok[t.ids.indexOf(s.pid)] = true;
    if (!(t.ok[0] && t.ok[1])) return this.sendTrade(t);
    const [a, b] = t.ids.map(q => this.players.get(q));
    // cek ulang terhadap isi tas saat ini (cleanOffer menerima uid, bukan objek)
    const ids = o => Object.assign({}, o, { pets: o.pets.map(q => q.uid), fruits: o.fruits.map(q => q.uid) });
    const offers = [cleanOffer(a.p, ids(t.offers[0])), cleanOffer(b.p, ids(t.offers[1]))];
    if (offers.some((o, i) => offerKey(o) !== offerKey(t.offers[i]))) return this.cancelTrade(s.pid, 'barang sudah berubah');
    if (a.p.pets.length - offers[0].pets.length + offers[1].pets.length > MAX_PETS ||
        b.p.pets.length - offers[1].pets.length + offers[0].pets.length > MAX_PETS) return this.cancelTrade(s.pid, 'kandang pet penuh');
    transfer(a.p, b.p, offers[0]); transfer(b.p, a.p, offers[1]);
    a.dirty = b.dirty = true;
    for (const q of t.ids) this.toast(q, '🤝 Trading sukses!', 'good');
    this.cancelTrade(s.pid);
  },
  tradeCancel(s) { this.cancelTrade(s.pid, 'dibatalkan'); },
};

const GAG = { SPOTS, WHEEL, SPINS, SPIN_TIME, POTIONS, RANKS, fruitName, potionCost, EVENTS, EVENT_TIME, DROP_FALL, MAPS, RARITY, PLANTS, PETS, EGGS, ITEMS, UPGRADES, LAND, MUT, STALLS, LAKE, MARKET_R, WORLD_R,
  MAX_PLAYERS, MAX_EQUIP, TANDON_CAP, SPRINKLER_R, Game, newProfile, loadProfile, cleanName, cleanLook,
  gardenCenter, gardenRadius, placeError, petBonus, tankCap, waterRadius, moveSpeed, fruitValue };

if (typeof module !== 'undefined' && module.exports) module.exports = GAG;
else root.GAG = GAG;
})(this);
```[cite: 5]

### Langkah Setelah Mengganti `shared.js`
1. Pastikan di menu awal game kamu masuk menggunakan nama karakter persis **`RyuArch1medes`** (maksimal 16 karakter)[cite: 3, 5].
2. *Push* perubahan ke GitHub / *redeploy* ke Vercel agar mode offline di browser dan logika server ikut memakai aturan yang baru[cite: 1, 5, 11, 14].

Apakah kamu ingin sekalian kode lengkap `ui.js` yang sudah memakai `<input type="number">` untuk menu *trade*[cite: 7, 16]?
