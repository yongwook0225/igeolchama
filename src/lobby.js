// 첫 화면의 이름과 서버 선택. 서버가 안 열려 있으면 숨고, 혼자 하기로 시작한다.
const $ = (id) => document.getElementById(id);
const KEY = 'igeolchama.name';
const BUSY = 85; // 자동으로 고를 때 이보다 붐비는 곳은 피한다

export class Lobby {
  constructor(game) {
    this.game = game;
    this.room = 0;
    this.picked = false; // 직접 골랐는지
    this.cells = [];
    try { $('nick').value = localStorage.getItem(KEY) || ''; } catch { /* 저장이 막혀 있어도 된다 */ }
    $('gate').addEventListener('submit', (e) => { e.preventDefault(); this.go(); });
    addEventListener('title', () => { this.picked = false; this.refresh(); });
    setInterval(() => { if (game.state === 'title' && !document.hidden) this.refresh(); }, 5000);
    this.refresh();
  }

  async refresh() {
    const r = await this.game.net.rooms();
    if (this.game.state !== 'title') return;
    $('lobby').hidden = !r;
    $('gate').classList.toggle('solo', !r);
    this.rooms = r;
    if (!r) return;
    if (!this.cells.length) this.build(r.rooms.length);
    // 사람이 있는 곳으로 모은다. 다 비었으면 1번
    if (!this.picked || r.rooms[this.room - 1] >= r.cap) {
      const open = r.rooms.map((n, i) => [n, i + 1]).filter(([n]) => n < BUSY);
      this.room = (open.length ? open : r.rooms.map((n, i) => [n, i + 1]).filter(([n]) => n < r.cap)).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0]?.[1] ?? 0;
    }
    $('total').textContent = `지금 ${r.rooms.reduce((a, b) => a + b, 0)}명 퇴근 중`;
    this.paint();
  }

  build(n) {
    this.cells = Array.from({ length: n }, (_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.innerHTML = `<b>${i + 1}</b><span></span><i></i>`;
      b.addEventListener('click', () => { this.room = i + 1; this.picked = true; this.paint(); });
      $('servers').append(b);
      return b;
    });
  }

  paint() {
    const { rooms, cap } = this.rooms;
    this.cells.forEach((b, i) => {
      const full = rooms[i] >= cap;
      b.disabled = full;
      b.setAttribute('aria-checked', this.room === i + 1);
      b.setAttribute('aria-label', `${i + 1}번 서버, ${cap}명 중 ${rooms[i]}명`);
      b.children[1].textContent = full ? '꽉 참' : `${rooms[i]}명`;
      b.children[2].style.transform = `scaleX(${rooms[i] / cap})`;
    });
  }

  note(text) {
    $('gateNote').hidden = !text;
    $('gateNote').textContent = text;
  }

  async go() {
    const { game } = this;
    if (game.state !== 'title' || this.going) return;
    game.sfx.unlock(); // 소리는 누른 바로 그 순간에만 켤 수 있다
    this.note('');
    $('nick').blur();
    if (this.rooms && this.room) {
      this.going = true;
      $('start').disabled = true;
      $('start').textContent = '접속 중';
      const name = $('nick').value.trim();
      try { localStorage.setItem(KEY, name); } catch { /* 괜찮다 */ }
      const r = await game.net.connect(this.room, name);
      this.going = false;
      $('start').disabled = false;
      $('start').textContent = '퇴근하기';
      if (r === 'full') {
        this.picked = false;
        await this.refresh();
        this.note(`그 사이에 꽉 찼어요. ${this.room}번 서버로 골라 놨어요.`);
        return;
      }
      game.start();
      if (r === 'fail') game.ui.toast('서버에 못 들어갔다. 혼자 퇴근한다');
      return;
    }
    game.start();
  }
}
