// 가짜 접속자로 서버를 채워 본다. 서버를 MAX_PER_IP=2000 ORIGINS=* 로 켜고 실행한다.
//   node load-test.js [주소] [방마다 인원] [초] [방 개수]
import { WebSocket } from 'ws';

const [url = 'ws://localhost:5192', per = 100, sec = 20, roomCount = 10] = process.argv.slice(2);
const total = per * roomCount;
let open = 0;
let bytes = 0;
let msgs = 0;
let closed = 0;
const gaps = [];
const bots = [];

for (let i = 0; i < total; i++) {
  const ws = new WebSocket(`${url}/?room=${(i % roomCount) + 1}&name=${encodeURIComponent(`봇${i}`)}`, { perMessageDeflate: false });
  const b = { ws, x: -20 + Math.random() * 40, z: -60 + Math.random() * 72, a: Math.random() * 6.3, last: 0 };
  ws.on('open', () => { open++; });
  ws.on('close', () => { closed++; });
  ws.on('error', () => {});
  ws.on('message', (d, bin) => {
    bytes += d.length;
    msgs++;
    if (!bin) return;
    const now = performance.now();
    if (b.last && i % 20 === 0) gaps.push(now - b.last);
    b.last = now;
  });
  bots.push(b);
  if (i % 50 === 49) await new Promise((r) => setTimeout(r, 40));
}
setInterval(() => {
  for (const b of bots) {
    if (b.ws.readyState !== 1) continue;
    b.a += (Math.random() - 0.5) * 0.8;
    b.x = Math.max(-100, Math.min(120, b.x + Math.sin(b.a) * 0.6));
    b.z = Math.max(-69, Math.min(15, b.z + Math.cos(b.a) * 0.6));
    const m = Buffer.alloc(9);
    m[0] = 1;
    m.writeInt16LE(Math.round(b.x * 100), 1);
    m.writeInt16LE(0, 3);
    m.writeInt16LE(Math.round(b.z * 100), 5);
    m[7] = Math.round((((b.a % 6.283) + 6.283) % 6.283) / 6.283 * 255);
    m[8] = (Math.floor(Math.random() * 1.02) * 3) | 4 | 8;
    b.ws.send(m);
    if (Math.random() < 0.004) b.ws.send(Buffer.from([2, 1, Math.floor(Math.random() * 8)]));
  }
}, 100);

await new Promise((r) => setTimeout(r, 3000));
bytes = 0; msgs = 0; gaps.length = 0;
await new Promise((r) => setTimeout(r, sec * 1000));
gaps.sort((a, b) => a - b);
const at = (q) => Math.round(gaps[Math.floor(gaps.length * q)] ?? 0);
console.log(JSON.stringify({
  접속: `${open - closed}/${total}`, 초당메시지: Math.round(msgs / sec), '초당MB(전체)': +(bytes / sec / 1e6).toFixed(2),
  '1명당KB/s': +(bytes / sec / 1e3 / total).toFixed(1), '갱신간격ms(중간/99%/최대)': [at(0.5), at(0.99), at(0.9999)].join(' / '),
}));
process.exit(0);
