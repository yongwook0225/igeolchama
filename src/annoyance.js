import { ANNOY, BADGES, COST, MASH, POPUPS } from './config.js';
import { device, onTap } from './touch.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rand = (a, b) => a + Math.random() * (b - a);

const stage = document.getElementById('stage');

// 구역과 상관없이 계속 끼어드는 방해 요소: 가짜 알림, 도망가는 팝업, 연타 감지
export class Annoyance {
  constructor(game) {
    this.game = game;
    this.root = document.getElementById('annoy');
    this.items = [];
    this.presses = [];
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') this.chase(e.clientX, e.clientY); });
    this.reset();
  }

  reset() {
    this.items.forEach((i) => i.el.remove());
    this.items = [];
    this.presses = [];
    this.cool = 0;
    this.next = ANNOY.firstDelay;
  }

  update(dt) {
    this.cool -= dt;
    this.next -= dt;
    if (this.next <= 0) {
      this.next = rand(ANNOY.minGap, ANNOY.maxGap);
      if (this.items.length < ANNOY.max) {
        if (Math.random() < ANNOY.popupChance) this.spawnPopup(); else this.spawnBadge();
      }
    }
    for (const it of [...this.items]) {
      it.life -= dt;
      if (it.life <= 0) {
        this.remove(it);
        this.game.heal(it.reward);
        this.game.ui.toast(`무시 성공. 인내심 +${it.reward}`, 'good');
      }
    }
  }

  remove(it) {
    it.el.remove();
    this.items = this.items.filter((x) => x !== it);
  }

  bait(text) {
    this.game.stats.baited++;
    this.game.hurt(COST.baited);
    this.game.sfx.buzzer();
    this.game.ui.toast(text, 'bad');
  }

  // 방해 요소가 놓일 수 있는 범위. 혈압계, 포기 버튼, 터치 버튼은 가리지 않는다.
  area(el) {
    const [w, h] = [stage.clientWidth - el.offsetWidth, stage.clientHeight - el.offsetHeight];
    let a = { x0: 20, x1: w - 20, y0: 230, y1: h - 100 };
    if (device.touch) {
      a = stage.clientWidth > stage.clientHeight
        ? { x0: 176, x1: w - 150, y0: 84, y1: h - 14 }
        : { x0: 10, x1: w - 10, y0: 222, y1: h - 236 };
    }
    a.x0 = Math.max(6, Math.min(a.x0, w - 6));
    a.y0 = Math.max(6, Math.min(a.y0, h - 6));
    a.x1 = Math.max(a.x0, a.x1);
    a.y1 = Math.max(a.y0, a.y1);
    return a;
  }

  corner(el) {
    const a = this.area(el);
    el.style.left = `${Math.random() < 0.5 ? a.x0 : a.x1}px`;
    el.style.top = `${Math.random() < 0.5 ? a.y0 : a.y1}px`;
  }

  spawnBadge(text = pick(BADGES)) {
    const el = document.createElement('button');
    el.type = 'button';
    el.tabIndex = -1;
    el.className = 'badge';
    const n = document.createElement('i');
    n.textContent = '1';
    el.append(n, text);
    this.root.append(el);
    this.corner(el);
    const it = { el, life: ANNOY.badgeLife, reward: COST.ignoreBadge };
    onTap(el, () => {
      this.remove(it);
      this.bait('알림 없음. 낚였습니다');
    });
    this.items.push(it);
    this.game.sfx.ding();
  }

  spawnPopup() {
    const d = pick(POPUPS);
    const el = document.createElement('div');
    el.className = 'popup';
    const head = document.createElement('header');
    head.textContent = d.title;
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'x'; x.textContent = '✕'; x.tabIndex = -1;
    x.setAttribute('aria-label', '닫기');
    head.append(x);
    const p = document.createElement('p');
    p.textContent = d.body;
    const cta = document.createElement('button');
    cta.type = 'button'; cta.className = 'cta'; cta.textContent = d.cta; cta.tabIndex = -1;
    el.append(head, p, cta);
    this.root.append(el);
    this.corner(el);
    const it = { el, x, p, life: ANNOY.popupLife, reward: COST.ignorePopup, dodges: 0, lock: 0 };
    onTap(x, () => {
      if (it.dodges < ANNOY.dodges) {
        const r = x.getBoundingClientRect();
        this.dodge(it, r.left, r.top);
        return;
      }
      this.remove(it);
      this.game.sfx.pop();
      this.spawnBadge('팝업이 닫혔다는 알림 1');
    });
    onTap(cta, () => {
      this.remove(it);
      this.bait('아무 일도 일어나지 않았습니다');
    });
    this.items.push(it);
    this.game.sfx.ding();
  }

  // 커서가 닫기 버튼에 다가오면 팝업이 도망간다. 몇 번 쫓으면 지쳐서 잡혀준다.
  chase(cx, cy) {
    if (this.game.state !== 'playing') return;
    for (const it of this.items) {
      if (!it.x || it.dodges >= ANNOY.dodges || performance.now() < it.lock) continue;
      const r = it.x.getBoundingClientRect();
      if (Math.hypot(cx - (r.left + r.width / 2), cy - (r.top + r.height / 2)) < 58) this.dodge(it, cx, cy);
    }
  }

  // cx, cy 는 창 기준, 팝업 위치는 게임 화면 기준
  dodge(it, cx, cy) {
    const s = stage.getBoundingClientRect();
    it.dodges++;
    this.game.stats.chased++;
    it.lock = performance.now() + 180;
    it.life = Math.max(it.life, 4);
    const a = this.area(it.el);
    let x = 0;
    let y = 0;
    for (let i = 0; i < 12; i++) {
      x = rand(a.x0, a.x1);
      y = rand(a.y0, a.y1);
      if (Math.hypot(s.left + x + it.el.offsetWidth - cx, s.top + y - cy) > (device.touch ? 110 : 260)) break;
    }
    it.el.style.left = `${x}px`;
    it.el.style.top = `${y}px`;
    this.game.hurt(COST.popupDodge);
    this.game.sfx.pop();
    if (it.dodges >= ANNOY.dodges) it.p.textContent = '졌습니다. 이제 닫으셔도 됩니다.';
  }

  // 키 연타 → 분노 감지
  press() {
    const now = performance.now();
    this.presses.push(now);
    this.presses = this.presses.filter((t) => now - t < MASH.windowMs);
    if (this.presses.length < MASH.count || this.cool > 0) return;
    this.presses = [];
    this.cool = MASH.cooldown;
    const { game } = this;
    const { player } = game;
    if (player.locked) return;
    game.stats.mashes++;
    game.hurt(COST.mash);
    player.knock.copy(player.heading).multiplyScalar(-MASH.knockback);
    if (player.grounded) player.vel.y = 3;
    game.shake(0.35);
    game.sfx.rage();
    game.ui.flash('분노 감지', device.touch ? '화면은 잘못이 없습니다' : '키보드는 잘못이 없습니다');
    for (let i = 0; i < 8; i++) game.fx.steam(player.pos.x, player.pos.y + 1.7, player.pos.z);
  }
}
