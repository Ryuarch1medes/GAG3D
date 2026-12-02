const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const G = require('./shared.js');

const PORT = process.env.PORT || 3000;
const ADMIN_CODE = process.env.ADMIN_CODE || 'admin123';
const DATA_FILE = path.join(__dirname, 'saves.json');

// Simpanan profil online di disk (opsional)
let profiles = {};
try {
  if (fs.existsSync(DATA_FILE)) profiles = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
} catch (e) {
  profiles = {};
}
function saveDisk() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(profiles));
  } catch (e) {}
}
setInterval(saveDisk, 15000);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

const clients = new Set();
const games = G.MAPS.map((m) => {
  const game = new G.Game(m.id, (pid, msg) => {
    const raw = JSON.stringify(msg);
    for (const c of clients) {
      if (c.mapId === m.id && (pid === null || c.pid === pid) && c.ws.readyState === 1) {
        c.ws.send(raw);
      }
    }
  });
  game.isAdminCode = (text) => {
    if (text === ADMIN_CODE) return 'ok';
    if (text.trim().toLowerCase() === ADMIN_CODE.toLowerCase()) return 'mirip';
    return '';
  };
  return game;
});

function lobbyMsg() {
  return JSON.stringify({ t: 'lobby', counts: games.map((g) => g.count) });
}
function broadcastLobby() {
  const msg = lobbyMsg();
  for (const c of clients) {
    if (c.ws.readyState === 1) c.ws.send(msg);
  }
}

const server = http.createServer((req, res) => {
  const urlPath = req.url.split('?')[0];
  let filePath = path.join(__dirname, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('Not Found');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  const client = { ws, mapId: -1, pid: 0, token: '' };
  clients.add(client);
  ws.send(lobbyMsg());

  function leaveCurrent() {
    if (client.mapId >= 0 && client.pid) {
      const g = games[client.mapId];
      const s = g.players.get(client.pid);
      if (s && client.token) {
        s.p.lastSeen = Date.now();
        profiles[client.token] = s.p;
      }
      g.removePlayer(client.pid);
      client.mapId = -1;
      client.pid = 0;
      broadcastLobby();
    }
  }

  ws.on('message', (buf) => {
    let m;
    try { m = JSON.parse(buf.toString()); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;

    if (m.t === 'ping') {
      ws.send('{"t":"pong"}');
    } else if (m.t === 'join') {
      leaveCurrent();
      const mapId = Number(m.map);
      if (!games[mapId]) return;
      const g = games[mapId];
      const token = String(m.token || '').slice(0, 64) || crypto.randomUUID();
      client.token = token;
      const prof = G.loadProfile(profiles[token] || null, m.name);
      prof.name = G.cleanName(m.name);
      prof.look = G.cleanLook(m.look);
      const s = g.addPlayer(prof);
      if (!s) {
        ws.send(JSON.stringify({ t: 'full' }));
        return;
      }
      client.mapId = mapId;
      client.pid = s.pid;
      profiles[token] = s.p;
      ws.send(JSON.stringify({ t: 'welcome', pid: s.pid, slot: s.slot, map: mapId, x: s.x, z: s.z }));
      ws.send(JSON.stringify(g.snapshot()));
      broadcastLobby();
    } else if (m.t === 'leave') {
      leaveCurrent();
    } else if (m.t === 'pos' && client.mapId >= 0) {
      games[client.mapId].move(client.pid, m);
    } else if (m.t === 'act' && client.mapId >= 0) {
      games[client.mapId].action(client.pid, m);
    }
  });

  ws.on('close', () => {
    leaveCurrent();
    clients.delete(client);
  });
});

// Game loop & sinkronisasi posisi pemain
let last = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  for (const g of games) {
    if (g.count > 0) {
      g.tick(dt);
      const list = [...g.players.values()].map((s) => [s.pid, +s.x.toFixed(2), +s.z.toFixed(2), +s.ry.toFixed(2), s.mv]);
      const raw = JSON.stringify({ t: 'moves', list });
      for (const c of clients) {
        if (c.mapId === g.mapId && c.ws.readyState === 1) c.ws.send(raw);
      }
    }
  }
}, 100);

server.listen(PORT, () => {
  console.log('Server grow_a_garden_3d berjalan di http://localhost:' + PORT);
});
