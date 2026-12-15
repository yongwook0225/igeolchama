import { PLACES } from './config.js';
import { FONT } from './textures.js';
import { device } from './touch.js';

const root = document.getElementById('result');
const sec = (t) => `${t.toFixed(1)}초`;

const fmtLong = (t) => {
  const m = Math.floor(t / 60);
  return m ? `${m}분 ${Math.floor(t % 60)}초` : `${Math.floor(t)}초`;
};
const worstName = (stats) => {
  const w = stats.worst();
  return w < 0 ? '없음' : PLACES[w];
};

function figures(stats) {
  return `
    <dl class="figures">
      <div><dt>버틴 시간</dt><dd>${fmtLong(stats.time)}</dd></div>
      <div><dt>추락 / 실패</dt><dd>${stats.falls} / ${stats.fails}</dd></div>
      <div><dt>가장 많이 빡친 곳</dt><dd class="word">${worstName(stats)}</dd></div>
    </dl>`;
}

// 플레이 중에는 말하지 않았던 관찰 기록
function observed({ held, broke }) {
  const list = (items, empty) => (items.length ? `<ul>${items.map((t) => `<li>${t}</li>`).join('')}</ul>` : `<p class="note">${empty}</p>`);
  return `
    <p class="reveal">집에 가는 동안 몰래 재고 있었습니다.</p>
    <div class="observed">
      <section class="held"><h3>참은 것 ${held.length}</h3>${list(held, '아직 없습니다.')}</section>
      <section class="broke"><h3>못 참은 것 ${broke.length}</h3>${list(broke, '없습니다. 무섭습니다.')}</section>
    </div>`;
}

function details(stats, life) {
  const w = stats.worst();
  const max = Math.max(1, ...stats.places.map((z) => z.rage));
  const rows = stats.places.map((z, i) => (z.time < 0.05 ? '' : `
    <tr class="${i === w ? 'top' : ''}">
      <td>${PLACES[i]}</td>
      <td>${sec(z.time)}</td>
      <td>${z.fails}회</td>
      <td class="rage"><i style="width:${Math.round((z.rage / max) * 100)}%"></i></td>
    </tr>`)).join('');
  return `
    <table class="zones">
      <thead><tr><th>장소</th><th>머문 시간</th><th>실패</th><th>빡침</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="note">최고 혈압 ${Math.round(stats.maxBp)}mmHg. 지금까지 ${life.runs}판, 추락 ${life.falls}회, 실패 ${life.fails}회, 총 ${fmtLong(life.time)} 버팀${life.best !== null ? `, 최고 기록 ${sec(life.best)}` : ''}.</p>`;
}

function shareText(headline, stats, { held, broke }) {
  const lines = [`[이걸참아?] ${headline}`];
  if (held.length) lines.push(`참은 것: ${held.slice(0, 2).join(', ')}`);
  if (broke.length) lines.push(`못 참은 것: ${broke.slice(0, 2).join(', ')}`);
  lines.push(`가장 빡친 곳: ${worstName(stats)}`);
  if (!/^(localhost|127\.|\[::1\])/.test(location.hostname)) lines.push(location.href);
  return lines.join('\n');
}

async function copy(text, btn) {
  let ok = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    document.body.append(t);
    t.select();
    ok = document.execCommand('copy');
    t.remove();
  }
  const old = btn.dataset.label || (btn.dataset.label = btn.textContent);
  btn.textContent = ok ? '복사했습니다' : '복사하지 못했습니다';
  setTimeout(() => { btn.textContent = old; }, 1600);
}

function drawCertificate(stats, { held, broke }) {
  const c = document.createElement('canvas');
  c.width = 1200;
  c.height = 820;
  const g = c.getContext('2d');
  const W = c.width;
  const H = c.height;
  g.fillStyle = '#fdf8e7';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#b3862b';
  g.lineWidth = 14;
  g.strokeRect(30, 30, W - 60, H - 60);
  g.lineWidth = 3;
  g.strokeRect(52, 52, W - 104, H - 104);
  g.fillStyle = '#b3862b';
  for (const [x, y] of [[52, 52], [W - 52, 52], [52, H - 52], [W - 52, H - 52]]) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI / 4);
    g.fillRect(-20, -20, 40, 40);
    g.restore();
  }
  // 배경의 참을 인
  g.fillStyle = 'rgba(179,134,43,0.09)';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 560px ${FONT}`;
  g.fillText('忍', W / 2, H / 2 + 24);

  g.fillStyle = '#1b231d';
  g.font = `900 66px ${FONT}`;
  g.fillText('ㅇ걸 참은 독한 놈 인증서', W / 2, 158);

  const fit = (text, y, size, weight) => {
    g.font = `${weight} ${size}px ${FONT}`;
    const tw = g.measureText(text).width;
    if (tw > W - 240) g.font = `${weight} ${(size * (W - 240)) / tw}px ${FONT}`;
    g.fillText(text, W / 2, y);
  };
  const body = [['위 사람은 퇴근하고 집에 가는 동안', 600], ...held.slice(0, 3).map((t) => [t, 800])];
  if (!held.length) body.push(['아무것도 참지 못했으나', 800]);
  if (broke.length) body.push([`(단, ${broke[0]})`, 600]);
  body.push(['결국 집에 도착했으므로 독한 놈임을 인증합니다.', 600]);
  const gap = Math.min(54, 290 / body.length);
  body.forEach(([text, weight], i) => fit(text, 246 + i * gap, 33, weight));

  [['버틴 시간', fmtLong(stats.time)], ['참은 것 / 못 참은 것', `${held.length} / ${broke.length}`], ['가장 빡친 곳', worstName(stats)]].forEach(([k, v], i) => {
    const x = W / 2 + (i - 1) * 290;
    g.font = `600 24px ${FONT}`;
    g.fillText(k, x, 572);
    g.font = `900 38px ${FONT}`;
    g.fillText(v, x, 618);
  });

  const d = new Date();
  g.font = `600 28px ${FONT}`;
  g.fillText(`${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`, W / 2, 694);
  g.font = `900 32px ${FONT}`;
  g.fillText('이걸참아? 인내심 측정소', W / 2, 738);

  // 도장
  g.save();
  g.translate(W - 170, 704);
  g.rotate(-0.14);
  g.strokeStyle = g.fillStyle = 'rgba(205,30,28,0.88)';
  g.lineWidth = 8;
  g.strokeRect(-52, -52, 104, 104);
  g.font = `900 76px ${FONT}`;
  g.fillText('忍', 0, 5);
  g.restore();
  return c;
}

const button = (label, cls, fn) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn ${cls}`;
  b.textContent = label;
  b.addEventListener('click', () => fn(b));
  return b;
};

export function hideResult() {
  root.hidden = true;
  root.replaceChildren();
}

export function showResult({ cleared, place, reason, stats, life, onRestart, onLeave }) {
  const sheet = document.createElement('div');
  const actions = document.createElement('div');
  actions.className = 'actions';
  const again = button(device.touch ? '다시 퇴근하기' : '다시 퇴근하기 (R)', 'primary', onRestart);
  const rep = stats.report();
  let headline;

  if (cleared) {
    headline = `ㅇ걸 참은 독한 놈 인증서 발급 (버틴 시간: ${Math.floor(stats.time)}초)`;
    sheet.className = 'sheet cert';
    const cv = drawCertificate(stats, rep);
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', headline);
    const below = document.createElement('div');
    below.className = 'below';
    below.innerHTML = `<h2 id="resultTitle">${headline}</h2>${observed(rep)}${details(stats, life)}`;
    actions.append(again, button('인증서 저장', '', () => {
      cv.toBlob((b) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = '이걸참아_인증서.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
    }));
    below.prepend(actions);
    sheet.append(cv, below);
  } else {
    headline = `${PLACES[place]}에서 빡쳐서 포기함 (버틴 시간: ${Math.floor(stats.time)}초)`;
    sheet.className = 'sheet';
    sheet.innerHTML = `
      <div class="doc-head"><span>빡침 진단서</span><small>${reason === 'button' ? '사유: 본인이 버튼을 누름' : '사유: 인내심 0%'}</small></div>
      <h2 id="resultTitle">${headline}</h2>${figures(stats)}`;
    sheet.append(actions);
    sheet.insertAdjacentHTML('beforeend', observed(rep) + details(stats, life));
    actions.append(again);
  }
  actions.append(button('결과 복사', '', (b) => copy(shareText(headline, stats, rep), b)));
  if (onLeave) actions.append(button('서버 바꾸기', '', onLeave));
  root.replaceChildren(sheet);
  root.hidden = false;
  root.scrollTop = 0;
  // 연타하던 손이 바로 다시 시작을 누르지 않도록 조금 뒤에 포커스를 준다
  setTimeout(() => { if (!root.hidden && !device.touch) again.focus({ preventScroll: true }); }, 500);
}
