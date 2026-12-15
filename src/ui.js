import { device } from './touch.js';

const $ = (id) => document.getElementById(id);

// ---- 7세그먼트 숫자 ----
const SEGS = {
  a: '2,0 10,0 8,2.4 4,2.4', b: '11,1 11,9 8.7,8 8.7,3', c: '11,10 11,18 8.7,16 8.7,11',
  d: '2,19 10,19 8,16.6 4,16.6', e: '1,10 1,18 3.3,16 3.3,11', f: '1,1 1,9 3.3,8 3.3,3',
  g: '2.4,9.5 4,8.3 8,8.3 9.6,9.5 8,10.7 4,10.7',
};
const ON = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
const digit = (ch) => {
  if (ch === '/') return '<svg viewBox="0 0 9 19"><polygon class="on" points="6.6,1 8.6,1 2.4,18 0.4,18"/></svg>';
  const on = ch === ' ' ? '' : ON[+ch];
  return `<svg viewBox="0 0 12 19">${Object.entries(SEGS).map(([k, p]) => `<polygon class="${on.includes(k) ? 'on' : 'off'}" points="${p}"/>`).join('')}</svg>`;
};

const CELLS = 25;

export class UI {
  constructor() {
    this.cache = {};
    $('patienceBar').innerHTML = '<i></i>'.repeat(CELLS);
    this.cells = [...$('patienceBar').children];
  }

  // 값이 바뀔 때만 DOM을 건드린다
  set(key, value, apply) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    apply(value);
  }
  text(id, v) { this.set(id, v, () => { $(id).textContent = v; }); }
  show(id, on) { this.set(`show:${id}`, !!on, () => { $(id).hidden = !on; }); }

  hud({ patience, bp, time, falls, fails, invertT, home, bearing, phone, crowd }) {
    const p = Math.max(0, Math.ceil(patience));
    this.set('p', p, () => {
      $('patienceNum').innerHTML = [...String(p).padStart(3, ' ')].map(digit).join('');
      const on = Math.ceil((p / 100) * CELLS);
      this.cells.forEach((c, i) => c.classList.toggle('on', i < on));
      $('patienceBar').classList.toggle('low', p <= 30);
      $('patienceBar').setAttribute('aria-valuenow', p);
    });
    const sys = Math.round(bp);
    const dia = Math.round(78 + (bp - 118) * 0.42);
    this.set('bp', `${sys}/${dia}`, (v) => {
      $('bpNum').innerHTML = [...v].map(digit).join('');
      $('vignette').style.opacity = Math.max(0, (bp - 150) / 90).toFixed(2);
    });
    this.text('clock', `${time.toFixed(1)}초`);
    this.text('fails', `추락 ${falls} · 실패 ${fails}`);
    this.text('homeText', home);
    this.show('crowdText', crowd);
    this.show('say', crowd);
    if (crowd) this.text('crowdText', crowd);
    const deg = Math.round((bearing * 180) / Math.PI / 5) * 5;
    this.set('arrow', deg, () => { $('homeArrow').style.transform = `rotate(${deg}deg)`; });
    this.show('debuff', invertT > 0);
    if (invertT > 0) this.text('debuff', `좌우 반전 ${invertT.toFixed(1)}초`);
    this.show('phone', phone > 0);
    if (phone) this.text('phoneN', phone);
  }

  beat() {
    const h = $('heart');
    h.classList.add('beat');
    setTimeout(() => h.classList.remove('beat'), 120);
  }

  prompt(text) {
    this.show('prompt', text);
    this.show('padE', text);
    if (text) this.text('promptText', text);
  }

  progress(pct, note, stuck = false) {
    this.show('progress', pct !== null);
    if (pct === null) return;
    this.text('progressPct', `${pct}%`);
    this.text('progressNote', note);
    this.set('pf', pct, () => { $('progressFill').style.transform = `scaleX(${pct / 100})`; });
    this.set('stuck', stuck, () => $('progress').classList.toggle('stuck', stuck));
  }

  toast(text, kind = '') {
    const box = $('toasts');
    while (box.children.length >= 2) box.firstChild.remove();
    const t = document.createElement('div');
    t.className = `toast ${kind}`;
    t.textContent = text;
    box.append(t);
    setTimeout(() => t.classList.add('out'), 2200);
    setTimeout(() => t.remove(), 2500);
  }

  // 다른 사람들 소식
  feed(text) {
    const box = $('feed');
    while (box.children.length >= 3) box.firstChild.remove();
    const t = document.createElement('p');
    t.textContent = text;
    box.append(t);
    setTimeout(() => t.remove(), 5000);
  }

  flash(big, small = '', kind = '') {
    const f = $('flash');
    clearTimeout(this.flashTimer);
    f.hidden = true;
    void f.offsetWidth; // 애니메이션 재시작
    f.className = kind;
    $('flashBig').textContent = big;
    $('flashSmall').textContent = small;
    $('flashSmall').hidden = !small;
    f.hidden = false;
    this.flashTimer = setTimeout(() => { f.hidden = true; }, 1300);
  }

  warning({ title, body, touch }, i) {
    const w = document.createElement('div');
    w.className = 'warning';
    const h = document.createElement('header');
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = (device.touch && touch) || body;
    w.append(h, p);
    w.style.top = ['46%', '38%', '62%'][i % 3];
    $('warnings').append(w);
    const room = $('stage').clientWidth;
    w.style.left = `${Math.max(8, Math.min(room * [0.12, 0.58, 0.34][i % 3], room - w.offsetWidth - 8))}px`;
  }
  clearWarnings() { $('warnings').replaceChildren(); }

  clear() {
    clearTimeout(this.flashTimer);
    $('flash').hidden = true;
    $('toasts').replaceChildren();
    $('sayList').hidden = true;
    this.clearWarnings();
    this.progress(null);
    this.prompt(null);
  }
}
