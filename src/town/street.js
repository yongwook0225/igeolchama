import * as THREE from 'three';
import { COST, SIGNAL } from '../config.js';
import { bake } from '../world.js';
import { FONT } from '../textures.js';

const ROAD = 5.5; // |z| 이 이보다 작으면 차도
const LOOP = 170;
const PER_LANE = 5;
const CAR_COLORS = [0xe9e4da, 0x2f3b45, 0xb8bec2, 0x5a6664, 0xd9c6a5, 0xd3201f, 0xf5a623, 0x2e6fb7, 0x2b3036, 0xe9e4da];

// 안 바뀌는 신호등과 큰길의 차들
export class Street {
  constructor(world) {
    this.world = world;
    this.cv = document.createElement('canvas');
    this.cv.width = 128;
    this.cv.height = 192;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.MeshBasicMaterial({ map: this.tex });
    for (const [x, z, ry] of [[4.3, -6.8, 0], [4.3, 7.2, Math.PI]]) {
      world.box(x, 1.9, z, 0.18, 3.8, 0.18, 0x3a3f3d, { solid: true, cam: false });
      world.box(x, 3.3, z, 1.3, 1.9, 0.34, 0x23282b);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 1.7), screen);
      m.position.set(x, 3.3, z + (ry ? -0.18 : 0.18));
      m.rotation.y = ry;
      world.scene.add(m);
    }
    // 보행자 버튼
    world.box(4.3, 1.15, 7.36, 0.34, 0.5, 0.16, 0xf5c518);
    this.button = world.mesh(0.2, 0.2, 0.1, new THREE.MeshBasicMaterial({ color: 0xd3201f }), 4.3, 1.15, 7.48);

    this.cars = [3, -3].flatMap((z, lane) => Array.from({ length: PER_LANE }, (_, i) => {
      const dir = lane ? -1 : 1;
      const c = CAR_COLORS[lane * PER_LANE + i];
      const mesh = bake([
        [0, 0.62, 0, 4.2, 0.7, 1.8, c], [-0.2, 1.2, 0, 2.3, 0.62, 1.6, 0x2b3640], [-0.2, 1.55, 0, 2.1, 0.1, 1.5, c],
        [1.3, 0.34, 0.8, 0.7, 0.68, 0.24, 0x16191b], [-1.3, 0.34, 0.8, 0.7, 0.68, 0.24, 0x16191b],
        [1.3, 0.34, -0.8, 0.7, 0.68, 0.24, 0x16191b], [-1.3, 0.34, -0.8, 0.7, 0.68, 0.24, 0x16191b],
        [2.1, 0.7, 0.6, 0.08, 0.22, 0.36, 0xfff6cf], [2.1, 0.7, -0.6, 0.08, 0.22, 0.36, 0xfff6cf],
        [-2.1, 0.7, 0.6, 0.08, 0.2, 0.36, 0xff3b2a], [-2.1, 0.7, -0.6, 0.08, 0.2, 0.36, 0xff3b2a],
      ]);
      mesh.rotation.y = dir > 0 ? 0 : Math.PI;
      world.scene.add(mesh);
      return { mesh, z, dir, x0: dir * (-LOOP + 30 + i * 66 + lane * 13 + (i % 2) * 9), x: 0, v: 14 };
    }));
    this.reset();
  }

  reset() {
    this.state = 'red';
    this.left = SIGNAL.red;
    this.stuck = 0;
    this.started = false;
    this.mode = null; // 길을 건너는 중이면 'legal' | 'jay'
    this.side = 1;
    this.hitCool = 0;
    this.hinted = false;
    for (const c of this.cars) { c.x = c.x0; c.v = 14; }
    this.draw();
  }

  draw() {
    const n = Math.max(1, Math.ceil(this.left));
    const key = this.state + n;
    if (key === this.drawn) return;
    this.drawn = key;
    const g = this.cv.getContext('2d');
    g.fillStyle = '#0d1112';
    g.fillRect(0, 0, 128, 192);
    const red = this.state === 'red';
    g.fillStyle = red ? '#ff4a3a' : '#43e07c';
    // 사람 모양
    g.beginPath(); g.arc(64, 22, 12, 0, 7); g.fill();
    g.fillRect(52, 37, 24, 30);
    if (red) { g.fillRect(52, 67, 10, 28); g.fillRect(66, 67, 10, 28); } else { g.save(); g.translate(64, 66); g.rotate(0.45); g.fillRect(-5, 0, 10, 30); g.rotate(-0.9); g.fillRect(-5, 0, 10, 30); g.restore(); }
    g.font = `900 78px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(n, 64, 146);
    this.tex.needsUpdate = true;
  }

  update(dt, game) {
    const p = game.player.pos;
    if (!this.started && Math.abs(p.x) < 8 && p.z > 4 && p.z < 12) {
      this.started = true;
      game.see('signal');
    }
    if (game.net.on) this.followServer(game);
    else if (this.started) this.tickSignal(dt, game);
    this.draw();
    this.updateCrossing(game);
    this.updateCars(dt, game);

    const d = Math.hypot(p.x - 4.3, p.z - 8);
    if (d < 2.6 && this.state === 'red') {
      game.offer(d, '신호등 버튼 누르기', () => {
        if (game.net.on) game.net.action('button');
        else { this.left = Math.min(SIGNAL.max, Math.ceil(this.left) + SIGNAL.perPress); this.stuck = 0; }
        const n = ++game.stats.did.button;
        game.hurt(COST.signalButton);
        game.sfx.tick(true);
        game.ui.toast(n === 1 ? '눌렀다. 3초 늘었다' : n < 4 ? '또 눌렀다. 또 3초 늘었다' : `${n}번째. 누를수록 늘어난다니까`);
      });
    }
    this.button.position.z = 7.48 - (game.pressed.has('KeyE') && d < 2.6 ? 0.04 : 0);
  }

  // 같은 서버 사람들은 같은 신호를 본다
  followServer(game) {
    const was = this.state + Math.ceil(this.left);
    const before = this.state;
    this.state = game.net.signal.green ? 'green' : 'red';
    this.left = game.net.signal.left;
    if (game.place !== 1) return;
    if (before !== this.state && this.state === 'green') game.sfx.ding();
    else if (was !== this.state + Math.ceil(this.left)) game.sfx.tick(this.state === 'green');
  }

  tickSignal(dt, game) {
    const was = Math.ceil(this.left);
    this.left -= dt;
    if (this.state === 'red' && this.left <= 1) {
      if (this.stuck < SIGNAL.stuckSec) {
        this.left = 1; // 1초에서 안 넘어간다
        this.stuck += dt;
        if (this.stuck > 2 && !this.hinted && game.place === 1) {
          this.hinted = true;
          game.ui.toast('1초가 왜 이렇게 길지');
        }
      } else if (this.left <= 0.9) {
        this.state = 'green';
        this.left = SIGNAL.green;
        game.sfx.ding();
      }
    } else if (this.state === 'green' && this.left <= 0) {
      this.state = 'red';
      this.left = SIGNAL.red;
      this.stuck = 0;
    }
    if (Math.ceil(this.left) !== was && game.place === 1) game.sfx.tick(this.state === 'green');
  }

  updateCrossing(game) {
    const { player: { pos: p, knock } } = game;
    const on = Math.abs(p.z) < ROAD && p.y < 1;
    if (!on) {
      if (this.mode === 'legal' && Math.sign(p.z) !== this.side && Math.abs(p.z) < 8) game.endure('signal', '기다렸다가 건넜다');
      if (Math.abs(p.z) >= ROAD) this.mode = null;
      return;
    }
    if (this.mode === null && Math.abs(knock.z) < 3) {
      this.side = Math.sign(p.z) || 1;
      this.mode = this.state === 'green' && Math.abs(p.x) < 4 ? 'legal' : 'jay';
      if (this.mode === 'jay') {
        game.see('signal');
        game.stats.did.jaywalk++;
        game.hurt(COST.jaywalk);
        game.sfx.honk();
        game.ui.toast('무단횡단. 급하긴 했다', 'bad');
      }
    }
  }

  updateCars(dt, game) {
    const { player } = game;
    const p = player.pos;
    const hold = this.state === 'green' || this.mode === 'legal';
    this.hitCool -= dt;
    for (const c of this.cars) {
      let want = 14;
      const line = (-c.dir * 6.6 - c.x) * c.dir;
      if (hold && line > 0 && line < 14) want = Math.max(0, (line - 1) * 1.8);
      for (const o of this.cars) {
        if (o === c || o.dir !== c.dir) continue;
        const gap = (o.x - c.x) * c.dir;
        if (gap > 0 && gap < 12) want = Math.min(want, Math.max(0, (gap - 5.6) * 2));
      }
      c.v += (want - c.v) * Math.min(1, dt * (want < c.v ? 7 : 1.4));
      c.x += c.v * c.dir * dt;
      if (c.x * c.dir > LOOP) c.x -= c.dir * LOOP * 2;
      c.mesh.position.set(c.x, 0, c.z);

      if (this.hitCool <= 0 && c.v > 3 && p.y < 1.4 && Math.abs(p.x - c.x) < 2.5 && Math.abs(p.z - c.z) < 1.3) {
        this.hitCool = 1.5;
        player.knock.set(c.dir * 7, 0, this.side * 26);
        player.vel.y = 8;
        game.stats.did.hit++;
        game.stats.fail(game.place);
        game.hurt(COST.carHit);
        game.sfx.honk();
        game.sfx.land();
        game.shake(0.7);
        game.ui.flash('빵!', '건너온 만큼 되돌아갔습니다');
        game.fx.burst(p.x, 1, p.z, [0xffffff, 0xf5c518], 20, 6);
      }
    }
  }
}
