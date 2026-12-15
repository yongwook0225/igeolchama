// 터치 조작: 왼쪽 조이스틱, 오른쪽 점프와 E 버튼.
// 마지막으로 쓴 입력 장치에 맞춰 화면 배치와 문구를 바꾼다.

const $ = (id) => document.getElementById(id);
const STICK_R = 52; // 손잡이가 움직이는 반경(px)
const DEAD = 0.2;

export const device = { touch: false };

function setTouch(on) {
  if (device.touch === on) return;
  device.touch = on;
  document.body.classList.toggle('touch', on);
  dispatchEvent(new Event('devicechange'));
}

// 다른 손가락이 조이스틱을 누르고 있으면 브라우저가 click 을 만들지 않는다.
// 그래서 터치는 pointerup 으로 직접 처리하고, 뒤따르는 click 은 막는다.
export function onTap(el, fn) {
  let id = null;
  el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') id = e.pointerId; });
  el.addEventListener('pointercancel', () => { id = null; });
  el.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || e.pointerId !== id) return;
    id = null;
    const r = el.getBoundingClientRect();
    const m = 12; // 손가락이 살짝 미끄러져도 인정
    if (e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m) fn(e);
  });
  el.addEventListener('touchend', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  el.addEventListener('click', fn);
}

export class TouchPads {
  constructor(input) {
    this.input = input;
    this.stickId = null;
    this.held = new Map(); // pointerId -> { code, el }
    this.area = $('stickArea');
    this.base = $('stick');
    this.knob = $('stickKnob');

    this.area.addEventListener('pointerdown', (e) => {
      if (this.stickId !== null) return;
      e.preventDefault();
      this.stickId = e.pointerId;
      // 손가락이 닿은 곳이 조이스틱 중심이 된다
      const a = this.area.getBoundingClientRect();
      const half = this.base.offsetWidth / 2;
      this.cx = Math.min(Math.max(e.clientX, a.left + half), a.right - half);
      this.cy = Math.min(Math.max(e.clientY, a.top + half), a.bottom - half);
      this.base.style.left = `${this.cx - a.left - half}px`;
      this.base.style.top = `${this.cy - a.top - half}px`;
      this.base.style.bottom = 'auto';
      this.base.classList.add('on');
      this.moveStick(e);
    });
    this.bindButton($('padJump'), 'Space');
    this.bindButton($('padE'), 'KeyE');

    addEventListener('pointermove', (e) => { if (e.pointerId === this.stickId) this.moveStick(e); });
    const end = (e) => this.release(e.pointerId);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.reset(); });

    // 길게 눌러도 메뉴나 글자 선택이 뜨지 않게
    for (const id of ['hud', 'scene', 'annoy']) $(id).addEventListener('contextmenu', (e) => { if (device.touch) e.preventDefault(); });

    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') setTouch(true); }, true);
    addEventListener('keydown', (e) => { if (e.target.tagName !== 'INPUT') setTouch(false); }, true);
    setTouch(matchMedia('(pointer: coarse)').matches);
  }

  bindButton(el, code) {
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.held.set(e.pointerId, { code, el });
      el.classList.add('on');
      this.input.press(code, e);
    });
  }

  moveStick(e) {
    let x = (e.clientX - this.cx) / STICK_R;
    let y = (e.clientY - this.cy) / STICK_R;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    this.knob.style.transform = `translate(${x * STICK_R}px, ${y * STICK_R}px)`;
    const mag = Math.min(1, len);
    // 끝까지 밀지 않아도 전속력이 나온다
    const k = mag < DEAD ? 0 : Math.min(1, (mag - DEAD) / 0.5) / mag;
    this.input.setStick(x * k, y * k);
  }

  release(id) {
    if (id === this.stickId) {
      this.stickId = null;
      this.base.classList.remove('on');
      this.base.removeAttribute('style');
      this.knob.style.transform = '';
      this.input.setStick(0, 0);
    }
    const h = this.held.get(id);
    if (h) {
      this.held.delete(id);
      h.el.classList.remove('on');
      this.input.release(h.code);
    }
  }

  reset() {
    this.release(this.stickId);
    for (const id of [...this.held.keys()]) this.release(id);
  }
}
