// e.code 기준이라 한글 입력 상태에서도 WASD가 그대로 먹는다.
const ALIAS = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'];

export class Input {
  constructor() {
    this.keys = new Set();
    this.stick = { x: 0, y: 0 }; // 터치 조이스틱 (-1 ~ 1)
    this.listeners = [];
    this.captureKeys = false; // 플레이 중에만 스페이스/방향키 기본 동작을 막는다
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return;
      const code = ALIAS[e.code] || e.code;
      if (this.captureKeys && MOVE.includes(code)) e.preventDefault();
      if (!e.repeat) this.press(code, e);
    });
    addEventListener('keyup', (e) => {
      const code = ALIAS[e.code] || e.code;
      if (this.captureKeys && MOVE.includes(code)) e.preventDefault();
      this.release(code);
    });
    addEventListener('blur', () => this.clear());
  }
  press(code, e) {
    this.keys.add(code);
    for (const fn of this.listeners) fn(code, e);
  }
  release(code) { this.keys.delete(code); }
  setStick(x, y) { this.stick.x = x; this.stick.y = y; }
  onPress(fn) { this.listeners.push(fn); }
  down(code) { return this.keys.has(code); }
  axisX() { return this.stick.x || (this.down('KeyD') ? 1 : 0) - (this.down('KeyA') ? 1 : 0); }
  axisZ() { return this.stick.y || (this.down('KeyS') ? 1 : 0) - (this.down('KeyW') ? 1 : 0); }
  anyMove() { return !!(this.stick.x || this.stick.y) || MOVE.some((k) => this.keys.has(k)); }
  clear() {
    this.keys.clear();
    this.setStick(0, 0);
  }
}
