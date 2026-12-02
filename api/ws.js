const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const G = require('../shared.js');

const ADMIN_CODE = process.env.ADMIN_CODE || 'admin123';

// State di memori instance Vercel (terbatas umur instance & tidak terbagi antar instance)
const state = globalThis.__GAG_STATE || (globalThis.__GAG_STATE = (() => {
  const clients = new Set();
  const profiles = {};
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

  return { clients, profiles, games };
})());

const wss = new WebSocketServer({ noServer: true });

function lobbyMsg() {
  return JSON.stringify({ t: 'lobby', counts: state.games.map((g) => g.count) });
}
function broadcastLobby() {
  const msg = lobbyMsg();
  for (const c of state.clients) {
    if (c.ws.readyState === 1) c.ws.send(msg);
  }
}

wss.on('connection', (ws) => {
  const client = { ws, mapId: -1, pid: 0, token: '' };
  state.clients.add(client);
  ws.send(lobbyMsg());

  function leaveCurrent() {
    if (client.mapId >= 0 && client.pid) {
      const g = state.games[client.mapId];
      const s = g.players.get(client.pid);
      if (s && client.token) {
        s.p.lastSeen = Date.now();
        state.profiles[client.token] = s.p;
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
      if (!state.games[mapId]) return;
      const g = state.games[mapId];
      const token = String(m.token || '').slice(0, 64) || crypto.randomUUID();
      client.token = token;
      const prof = G.loadProfile(state.profiles[token] || null, m.name);
      prof.name = G.cleanName(m.name);
      prof.look = G.cleanLook(m.look);
      const s = g.addPlayer(prof);
      if (!s) {
        ws.send(JSON.stringify({ t: 'full' }));
        return;
      }
      client.mapId = mapId;
      client.pid = s.pid;
      state.profiles[token] = s.p;
      ws.send(JSON.stringify({ t: 'welcome', pid: s.pid, slot: s.slot, map: mapId, x: s.x, z: s.z }));
      ws.send(JSON.stringify(g.snapshot()));
      broadcastLobby();
    } else if (m.t === 'leave') {
      leaveCurrent();
    } else if (m.t === 'pos' && client.mapId >= 0) {
      state.games[client.mapId].move(client.pid, m);
    } else if (m.t === 'act' && client.mapId >= 0) {
      state.games[client.mapId].action(client.pid, m);
    }
  });

  ws.on('close', () => {
    leaveCurrent();
    state.clients.delete(client);
  });
});

module.exports = (req, res) => {
  if (req.headers.upgrade && req.headers.upgrade.toLowerCase() === 'websocket') {
    wss.handleUpgrade(req, req.socket, Buffer.alloc(0), (ws) => {
      wss.emit('connection', ws, req);
    });
  } else {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: true, maps: state.games.map((g) => g.count) }));
  }
};
