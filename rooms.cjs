const { WebSocketServer } = require('ws');
const { randomBytes } = require('node:crypto');
const rooms = new Map();
const http = require('node:http').createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  if (
    [
      '/',
      '/health',
      '/snowpark-rooms',
      '/snowpark-rooms/',
      '/snowpark-rooms/health',
    ].includes(req.url)
  )
    return res.end('{"service":"snow-park","ok":true}');
  res.writeHead(404).end();
});
const server = new WebSocketServer({
  server: http,
  verifyClient: ({ origin }) =>
    !origin ||
    origin === 'https://github-suriya.github.io' ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin),
  maxPayload: 131072,
});
const send = (p, data) => {
  if (p.ws.readyState === 1 && p.ws.bufferedAmount < 300000)
    p.ws.send(JSON.stringify(data));
};
const broadcast = (room, data, skip) =>
  room.forEach((p) => {
    if (p !== skip) send(p, data);
  });
const number = (v, min = 0, max = 1) =>
  Number.isFinite(v) && v >= min && v <= max;
const validScene = require('./scene.cjs');
function roster(room) {
  broadcast(room, {
    type: 'players',
    list: [...room.values()].map(({ id, x, y, battle, score }) => ({
      id,
      x,
      y,
      battle,
      score,
    })),
  });
}
server.on('connection', (ws) => {
  if (server.clients.size > 200) return ws.close(1013, 'Server busy');
  ws.alive = true;
  ws.on('pong', () => {
    ws.alive = true;
  });
  let room,
    code,
    p,
    count = 0,
    stamp = Date.now();
  const timeout = setTimeout(() => ws.close(), 8000);
  ws.on('error', () => ws.terminate());
  ws.on('close', () => {
    clearTimeout(timeout);
    if (!p) return;
    room.delete(p.id);
    if (!room.size) rooms.delete(code);
    else roster(room);
  });
  ws.on('message', (buf) => {
    try {
      const now = Date.now();
      if (now - stamp > 1000) {
        count = 0;
        stamp = now;
      }
      if (++count > 55) return ws.close(1008);
      const d = JSON.parse(buf);
      if (buf.length > 1024 && d.type !== 'scene') return ws.close(1008);
      if (d.type === 'scene' && p) {
        if (now - (p.lastScene || 0) < 150) return;
        p.lastScene = now;
      }
      if (!p) {
        if (d.type !== 'join') return ws.close();
        code = d.code;
        if (code === '') {
          do {
            code = randomBytes(3).toString('hex').toUpperCase();
          } while (rooms.has(code));
          rooms.set(code, new Map());
        }
        room = rooms.get(code);
        if (!room || room.size >= 4)
          return ws.close(4001, 'Room missing or full');
        clearTimeout(timeout);
        const id = [1, 2, 3, 4].find((n) => !room.has(n));
        p = { ws, id, x: 0.5, y: 0.5, battle: false, score: 0, last: 0 };
        send(p, { type: 'joined', id, code });
        for (const other of room.values())
          if (other.scene) send(p, other.scene);
        room.set(id, p);
        roster(room);
        return;
      }

      if (d.type === 'move' && number(d.x) && number(d.y)) {
        p.x = d.x;
        p.y = d.y;
        roster(room);
      } else if (d.type === 'scene' && validScene(d.scene)) {
        p.scene = { type: 'scene', id: p.id, scene: d.scene };
        broadcast(room, p.scene, p);
      } else if (d.type === 'battle') {
        p.battle = d.active === true;
        roster(room);
      } else if (
        d.type === 'shot' &&
        now - p.last > 400 &&
        number(d.x) &&
        number(d.y) &&
        number(d.vx, -3, 3) &&
        number(d.vy, -3, 3)
      ) {
        p.last = now;
        const { x, y, vx, vy } = d;
        broadcast(room, { type: 'shot', x, y, vx, vy }, p);
        if (!p.battle) return;
        let sampled = 0;
        const timer = setInterval(() => {
          const until = (Date.now() - now) / 1000;
          // Sample the whole arc even when the event loop stalls between ticks.
          while (sampled <= until) {
            const t = sampled;
            sampled += 0.008;
            const a = x + t * vx,
              b = y + t * vy + 0.65 * t * t;
            if (
              !p.battle ||
              ws.readyState !== 1 ||
              t > 2 ||
              b > 1 ||
              a < 0 ||
              a > 1
            )
              return clearInterval(timer);
            for (const q of room.values())
              if (q !== p && q.battle && Math.hypot(a - q.x, b - q.y) < 0.045) {
                p.score++;
                broadcast(room, { type: 'hit', from: p.id, to: q.id });
                roster(room);
                clearInterval(timer);
                return;
              }
          }
        }, 20);
      }
    } catch {
      ws.close(1008);
    }
  });
});

setInterval(() => {
  for (const client of server.clients) {
    if (!client.alive) {
      client.terminate();
      continue;
    }
    client.alive = false;
    client.ping();
  }
}, 30000).unref();
http.listen(Number(process.env.PORT || 8787), '0.0.0.0');
