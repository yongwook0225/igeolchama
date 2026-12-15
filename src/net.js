import { EMOTES, PLACES, SERVER_URL } from './config.js';

// 실시간 서버 연결. 바이트 구성은 server/index.js 와 짝이다.
// 서버가 없거나 끊기면 게임은 혼자 하기로 그냥 이어진다.
const URL_WS = import.meta.env.VITE_GAME_SERVER || (import.meta.env.DEV ? `ws://${location.hostname}:5192` : SERVER_URL);
const ACTION = { emote: 1, button: 2, sign: 3, gaveUp: 4, won: 5 };
const TAU = Math.PI * 2;
export const FLAG = { ground: 4, moving: 8, cig: 16, snack: 32, exploding: 64, drunk: 128 };

export class Net {
  constructor(game) {
    this.game = game;
    this.enabled = !!URL_WS;
    this.on = false;
    this.ws = null;
    this.room = 0;
    this.me = -1;
    this.names = new Map();
    this.signal = { green: false, left: 18 };
    this.level = 0;
    this.sendT = 0;
    this.quietT = 0;
    this.lastSent = '';
    this.retry = 0;
    this.feedAt = {};
  }

  get count() { return this.on ? this.names.size + 1 : 0; }

  // 방마다 몇 명 있는지. 서버가 안 열리면 null
  async rooms() {
    if (!this.enabled) return null;
    try {
      const r = await fetch(`${URL_WS.replace(/^ws/, 'http')}/rooms`, { signal: AbortSignal.timeout(5000) });
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  }

  // 'ok' | 'full' | 'fail'
  connect(room, name) {
    this.leave();
    this.room = room;
    this.name = name;
    return new Promise((resolve) => {
      let ws;
      try {
        ws = new WebSocket(`${URL_WS}/?room=${room}&name=${encodeURIComponent(name)}`);
      } catch {
        resolve('fail');
        return;
      }
      ws.binaryType = 'arraybuffer';
      this.ws = ws;
      const timer = setTimeout(() => { if (!this.on) ws.close(); }, 6000);
      ws.onmessage = (e) => {
        if (ws !== this.ws) return;
        if (typeof e.data !== 'string') { this.snapshot(new DataView(e.data)); return; }
        const m = JSON.parse(e.data);
        if (m.t === 'hi') {
          clearTimeout(timer);
          this.on = true;
          this.retry = 0;
          this.lastSent = '';
          this.me = m.id;
          this.level = m.level;
          this.names.clear();
          this.game.others.clear();
          for (const [id, n, c] of m.players) this.add(id, n, c);
          this.game.crooked.sync(m.level);
          resolve('ok');
        } else this.message(m);
      };
      ws.onclose = (e) => {
        clearTimeout(timer);
        resolve(e.code === 4003 ? 'full' : 'fail');
        if (ws !== this.ws) return;
        const was = this.on;
        this.drop();
        if (was || this.retry) this.reconnect(was);
      };
    });
  }

  drop() {
    this.on = false;
    this.ws = null;
    this.names.clear();
    this.game.others.clear();
  }

  leave() {
    clearTimeout(this.timer);
    this.retry = 0;
    const ws = this.ws;
    this.drop();
    ws?.close();
  }

  // 놀던 중에 끊기면 같은 방으로 몇 번 다시 들어가 본다
  reconnect(first) {
    if (first) this.game.ui.toast('연결이 끊겼다. 잠깐 혼자 걷는다');
    if (this.retry >= 6) return;
    const n = ++this.retry;
    this.timer = setTimeout(async () => {
      if (document.hidden) { this.retry--; this.reconnect(false); return; }
      const { room, name } = this;
      const keep = this.retry;
      const r = await this.connect(room, name);
      if (r === 'ok') this.game.ui.toast('다시 연결됐다', 'good');
      else if (!this.on) { this.retry = keep; if (!this.ws) this.reconnect(false); }
    }, 1500 * n);
  }

  add(id, name, color) {
    this.names.set(id, name);
    this.game.others.add(id, name, color);
  }

  snapshot(v) {
    this.signal.green = v.getUint8(1) === 1;
    this.signal.left = v.getUint8(2) / 4;
    for (let o = 3; o + 9 <= v.byteLength; o += 9) {
      this.game.others.move(v.getUint8(o), v.getInt16(o + 1, true) / 100, v.getInt16(o + 3, true) / 100, v.getInt16(o + 5, true) / 100, (v.getUint8(o + 7) / 255) * TAU, v.getUint8(o + 8));
    }
  }

  // 같은 종류의 소식이 쏟아지면 걸러 낸다
  feed(kind, text, gap) {
    const now = performance.now();
    if (now - (this.feedAt[kind] || -1e9) < gap) return;
    this.feedAt[kind] = now;
    this.game.ui.feed(text);
  }

  message(m) {
    const { game } = this;
    const who = this.names.get(m.id);
    if (m.t === 'join') {
      this.add(m.id, m.name, m.color);
      this.feed('join', `${m.name} 퇴근 시작`, 2500);
    } else if (m.t === 'leave') {
      this.names.delete(m.id);
      game.others.remove(m.id);
    } else if (m.t === 'emote') {
      if (m.id !== this.me) game.others.say(m.id, EMOTES[m.n]);
    } else if (m.t === 'button') {
      if (m.id === this.me) {
        if (!m.add) game.ui.toast('다들 너무 눌러서 이제 안 늘어난다');
      } else if (who && game.place < 3) this.feed('button', m.add ? `${who}: 신호등 버튼 누름. ${m.add}초 늘었다` : `${who}: 신호등 버튼 또 누름`, 1200);
    } else if (m.t === 'sign') {
      this.level = m.level;
      game.crooked.sync(m.level, m.n);
      if (who) this.feed('sign', `${who}: 간판 고침. 동네가 더 기운다`, 3000);
    } else if (m.t === 'gaveUp') {
      game.others.boom(m.id, game);
      if (who) this.feed('gaveUp', `${who}: ${PLACES[m.place]}에서 빡쳐서 포기`, 400);
    } else if (m.t === 'won') {
      game.others.cheer(m.id, game);
      if (who) this.feed('won', `${who}: 집에 도착. 독하다`, 300);
    }
  }

  action(kind, arg = 0) {
    if (this.on && this.ws.readyState === 1) this.ws.send(new Uint8Array([2, ACTION[kind], arg]));
  }

  // 초당 10번, 달라졌을 때만 내 위치를 보낸다
  update(dt) {
    if (!this.on || this.ws.readyState !== 1) return;
    this.sendT -= dt;
    this.quietT += dt;
    if (this.sendT > 0) return;
    this.sendT = 0.1;
    const { player: p, vitals, state } = this.game;
    const cm = (n) => Math.max(-32000, Math.min(32000, Math.round(n * 100)));
    const v = new DataView(new ArrayBuffer(9));
    v.setUint8(0, 1);
    v.setInt16(1, cm(p.pos.x), true);
    v.setInt16(3, cm(p.pos.y), true);
    v.setInt16(5, cm(p.pos.z), true);
    const yaw = (((p.yaw + p.spin) % TAU) + TAU) % TAU;
    v.setUint8(7, Math.round((yaw / TAU) * 255));
    const gone = state === 'exploding' || (state === 'result' && !p.group.visible);
    v.setUint8(8, p.mood | (p.grounded ? FLAG.ground : 0) | (p.moving && !p.locked ? FLAG.moving : 0) | (p.cig.visible ? FLAG.cig : 0)
      | (p.snack.visible ? FLAG.snack : 0) | (gone ? FLAG.exploding : 0) | (p.invertT > 0 ? FLAG.drunk : 0));
    const key = String(new Uint8Array(v.buffer));
    if (key === this.lastSent && this.quietT < 5) return;
    this.lastSent = key;
    this.quietT = 0;
    this.ws.send(v.buffer);
  }
}
