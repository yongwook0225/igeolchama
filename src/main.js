import { Game } from './game.js';
import { EMOTES } from './config.js';
import { Lobby } from './lobby.js';
import { loadLifetime } from './stats.js';
import { onTap, TouchPads } from './touch.js';

const $ = (id) => document.getElementById(id);
const game = new Game($('scene'));
game.pads = new TouchPads(game.input);

new Lobby(game);
EMOTES.forEach((text, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.tabIndex = -1;
  b.innerHTML = `<i>${i + 1}</i>`;
  b.append(text);
  onTap(b, () => { $('sayList').hidden = true; game.say(i); });
  $('sayList').append(b);
});
onTap($('sayBtn'), () => { $('sayList').hidden = !$('sayList').hidden; });
onTap($('giveUp'), () => game.giveUp('button'));
onTap($('phone'), () => game.tapPhone());
// 포기 버튼 위에서 망설인 횟수도 몰래 센다
$('giveUp').addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && game.state === 'playing') game.stats.did.hover++; });
onTap($('mute'), () => game.toggleMute());
addEventListener('devicechange', () => game.resize());
game.resize();

// 마우스로 누른 버튼에 포커스가 남으면 스페이스 점프가 그 버튼을 다시 누르게 된다
addEventListener('click', (e) => { if (e.detail && game.state === 'playing') e.target.closest('button')?.blur(); });
for (const a of document.querySelectorAll('.nb')) a.addEventListener('click', () => a.blur());

const life = loadLifetime();
$('lifetime').textContent = life.runs
  ? `지금까지 ${life.runs}판 도전, ${life.clears}번 인증${life.best !== null ? `, 최고 기록 ${life.best.toFixed(1)}초` : ''}`
  : '';
$('start').focus({ preventScroll: true });

let last = performance.now();
const loop = (now) => {
  game.frame(Math.max(0, (now - last) / 1000));
  last = now;
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);

if (import.meta.env.DEV) window.__game = game; // 개발 중 점검용
