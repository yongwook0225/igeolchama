// 이걸참아? 실시간 서버. 방 10개, 방마다 최대 100명.
// 위치와 신호등은 10Hz 바이너리로, 입장과 퇴장 같은 드문 일은 JSON으로 보낸다.
// 바이트 구성은 src/net.js 와 짝이다. 한쪽을 바꾸면 다른 쪽도 바꾼다.
import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 5192;
const ROOMS = 10;
const CAP = 100;
const MAX_PER_IP = Number(process.env.MAX_PER_IP) || 40; // 학교나 회사는 주소 하나를 같이 쓴다
const ORIGINS = (process.env.ORIGINS || 'https://zhfpdlwmej-creator.github.io,http://localhost:5191,http://127.0.0.1:5191').split(',');
const TICK_MS = 100;
const NEAR = 48; // 이 거리 안은 매번, 밖은 FAR_EVERY 번에 한 번
const FAR_EVERY = 6;
const IDLE_MS = 180_000; // 창을 덮어두고 간 사람은 자리를 비워 준다
const SIGNAL = { red: 18, green: 11, stuckSec: 5, perPress: 3, maxExtra: 18 };
const SIGN_MAX = 9;
const SIGN_HEAL_MS = 45_000; // 한동안 아무도 안 고치면 간판이 조금씩 돌아온다
const PLACES = 12;
const EMOTES = 8;
const SIGNS = 60;

const ACTION = { emote: 1, button: 2, sign: 3, gaveUp: 4, won: 5 };
const COOLDOWN = { 1: 900, 2: 350, 3: 700, 4: 4000, 5: 15000 };

const BAD = /시발|씨발|ㅅㅂ|병신|ㅂㅅ|좆|새끼|개년|보지|자지|섹스|강간|니애미|느금|fuck|shit|bitch|nigg|sex|porn|운영자|관리자|admin/i;
const cleanName = (raw) => {
  const s = String(raw ?? '').normalize('NFC').replace(/[^가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 8);
  return s && !BAD.test(s.replace(/ /g, '')) ? s : `참는사람${100 + Math.floor(Math.random() * 900)}`;
};

class Room {
  constructor(no) {
    this.no = no;
    this.slots = new Array(CAP).fill(null);
    this.count = 0;
    this.tickNo = 0;
    this.signLevel = 0;
    this.signAt = 0;
    this.feedAt = 0;
    this.red();
  }

  red() { this.green = false; this.left = SIGNAL.red; this.stuck = 0; this.extra = 0; }

  join(ws, name) {
    const id = this.slots.indexOf(null);
    if (id < 0) return null;
    const p = { id, ws, name, color: Math.floor(Math.random() * 10), bytes: null, x: 0, z: 0, dirty: false, at: Date.now(), seenAt: {}, msgs: 0 };
    this.slots[id] = p;
    this.count++;
    ws.send(JSON.stringify({
      t: 'hi', id, room: this.no, level: this.signLevel,
      players: this.slots.filter((o) => o && o !== p).map((o) => [o.id, o.name, o.color]),
    }));
    this.send({ t: 'join', id, name, color: p.color }, p);
    // 새로 온 사람에게 지금 있는 사람들의 자리를 바로 알려준다
    this.snapshot(p, true);
    return p;
  }

  leave(p) {
    if (this.slots[p.id] !== p) return;
    this.slots[p.id] = null;
    this.count--;
    this.send({ t: 'leave', id: p.id });
    if (!this.count) { this.signLevel = 0; this.red(); }
  }

  send(msg, except) {
    const s = JSON.stringify(msg);
    for (const o of this.slots) if (o && o !== except && o.ws.readyState === 1) o.ws.send(s);
  }

  // [1, x i16, y i16, z i16, yaw u8, flags u8] 좌표는 cm 단위
  move(p, buf) {
    const x = buf.readInt16LE(1);
    const z = buf.readInt16LE(5);
    const b = Buffer.allocUnsafe(9);
    b[0] = p.id;
    buf.copy(b, 1, 1, 9);
    if (!p.bytes || !p.bytes.equals(b)) p.dirty = true;
    p.bytes = b;
    p.x = x / 100;
    p.z = z / 100;
    p.at = Date.now();
  }

  action(p, code, arg) {
    const now = Date.now();
    if (!COOLDOWN[code] || now - (p.seenAt[code] || 0) < COOLDOWN[code]) return;
    p.seenAt[code] = now;
    if (code === ACTION.emote) {
      if (arg < EMOTES) this.send({ t: 'emote', id: p.id, n: arg });
    } else if (code === ACTION.button) {
      if (this.green) return;
      // 여럿이 계속 눌러도 영영 안 바뀌지는 않게 한 번의 빨간불에서 늘어나는 시간은 정해 둔다
      const add = Math.min(SIGNAL.perPress, SIGNAL.maxExtra - this.extra);
      this.extra += add;
      this.left = Math.ceil(this.left) + add;
      if (add) this.stuck = 0;
      this.send({ t: 'button', id: p.id, add });
    } else if (code === ACTION.sign) {
      if (arg >= SIGNS) return;
      this.signLevel = Math.min(SIGN_MAX, this.signLevel + 1);
      this.signAt = now;
      this.send({ t: 'sign', id: p.id, n: arg, level: this.signLevel });
    } else if (arg < PLACES) {
      this.send({ t: code === ACTION.won ? 'won' : 'gaveUp', id: p.id, place: arg }, p);
    }
  }

  tick(dt) {
    if (!this.count) return;
    this.tickNo++;
    this.left -= dt;
    if (this.green) {
      if (this.left <= 0) this.red();
    } else if (this.left <= 1) {
      this.left = 1;
      this.stuck += dt;
      if (this.stuck >= SIGNAL.stuckSec) { this.green = true; this.left = SIGNAL.green; }
    }
    const now = Date.now();
    if (this.signLevel && now - this.signAt > SIGN_HEAL_MS) {
      this.signAt = now;
      this.signLevel--;
      this.send({ t: 'sign', id: -1, n: 255, level: this.signLevel });
    }
    for (const p of this.slots) if (p) this.snapshot(p, false);
    for (const p of this.slots) if (p) p.dirty = false;
  }

  // [1, green u8, left*4 u8, (id, x, y, z, yaw, flags) * n]
  snapshot(to, all) {
    if (to.ws.readyState !== 1 || to.ws.bufferedAmount > 60_000) return; // 느린 회선에는 밀린 걸 더 얹지 않는다
    const far = (this.tickNo + to.id) % FAR_EVERY === 0;
    const parts = [Buffer.from([1, this.green ? 1 : 0, Math.min(255, Math.max(0, Math.round(this.left * 4)))])];
    for (const o of this.slots) {
      if (!o || o === to || !o.bytes) continue;
      if (!all && !far && (!o.dirty || Math.abs(o.x - to.x) > NEAR || Math.abs(o.z - to.z) > NEAR)) continue;
      parts.push(o.bytes);
    }
    to.ws.send(Buffer.concat(parts));
  }
}

const rooms = Array.from({ length: ROOMS }, (_, i) => new Room(i + 1));
const perIp = new Map();

// 프록시 뒤에서는 프록시가 적어 준 주소를 쓴다 (마지막 값이 프록시가 본 실제 상대)
const ipOf = (req) => req.headers['x-real-ip'] || req.headers['x-forwarded-for']?.split(',').pop().trim() || req.socket.remoteAddress;

const server = http.createServer((req, res) => {
  const path = req.url.split('?')[0];
  if (path === '/rooms') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ cap: CAP, rooms: rooms.map((r) => r.count) }));
  } else {
    res.writeHead(path === '/' ? 200 : 404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(path === '/' ? '이걸참아? 서버 켜져 있음' : '없음');
  }
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 64, perMessageDeflate: false });

server.on('upgrade', (req, socket, head) => {
  const deny = (code) => { socket.write(`HTTP/1.1 ${code}\r\nConnection: close\r\n\r\n`); socket.destroy(); };
  if (!ORIGINS.includes('*') && !ORIGINS.includes(req.headers.origin)) return deny('403 Forbidden');
  const ip = ipOf(req);
  if ((perIp.get(ip) || 0) >= MAX_PER_IP) return deny('429 Too Many Requests');
  wss.handleUpgrade(req, socket, head, (ws) => {
    perIp.set(ip, (perIp.get(ip) || 0) + 1);
    ws.on('close', () => {
      const n = perIp.get(ip) - 1;
      if (n > 0) perIp.set(ip, n); else perIp.delete(ip);
    });
    enter(ws, new URL(req.url, 'http://x').searchParams);
  });
});

function enter(ws, query) {
  ws.on('error', () => {});
  const room = rooms[Number(query.get('room')) - 1];
  if (!room) return ws.close(4004, 'no room');
  const p = room.join(ws, cleanName(query.get('name')));
  if (!p) return ws.close(4003, 'full');
  p.alive = true;
  ws.on('pong', () => { p.alive = true; });
  ws.on('message', (data, binary) => {
    if (++p.msgs > 40) return ws.close(4008, 'too fast'); // 1초마다 0으로 되돌린다
    if (!binary || !data.length) return;
    if (data[0] === 1 && data.length === 9) room.move(p, data);
    else if (data[0] === 2 && data.length === 3) room.action(p, data[1], data[2]);
  });
  ws.on('close', () => room.leave(p));
}

let last = performance.now();
setInterval(() => {
  const now = performance.now();
  const dt = Math.min(1, (now - last) / 1000);
  last = now;
  for (const r of rooms) r.tick(dt);
}, TICK_MS);

setInterval(() => { for (const r of rooms) for (const p of r.slots) if (p) p.msgs = 0; }, 1000);

// 끊긴 줄 모르는 연결과 자리만 차지한 사람을 정리한다
setInterval(() => {
  const now = Date.now();
  for (const r of rooms) for (const p of r.slots) {
    if (!p) continue;
    if (!p.alive) { p.ws.terminate(); continue; }
    if (now - p.at > IDLE_MS) { p.ws.close(4001, 'idle'); continue; }
    p.alive = false;
    p.ws.ping();
  }
}, 25_000);

server.listen(PORT, () => console.log(`서버 ${ROOMS}개, 각 ${CAP}명. 포트 ${PORT}`));

const stop = () => {
  for (const c of wss.clients) c.close(1012, 'restart');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
