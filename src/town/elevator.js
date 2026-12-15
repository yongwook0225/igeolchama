import * as THREE from 'three';
import { COST, ELEVATOR as E, FAKE_WARNINGS } from '../config.js';
import { lam } from '../world.js';
import { FONT } from '../textures.js';
import { HOME } from './map.js';

const R = 1.7; // 승강기 반폭
const ROOM = R - 0.48; // 타고 있을 때 몸이 움직일 수 있는 폭
const WARN_AT = [0.7, 1.35, 2];

// 빌라 바깥에 붙은 유리 엘리베이터. 99%에서 멈추고, 거기서 움직이면 1층으로 돌아간다.
export class Elevator {
  constructor(world) {
    const { x, z } = HOME;
    const glass = new THREE.MeshLambertMaterial({ color: 0xbfe0ea, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    const top = E.top + 3.6;
    for (const [dx, dz] of [[-R, -R], [R, -R], [-R, R], [R, R]]) world.box(x + dx, top / 2, z + dz, 0.16, top, 0.16, 0x3a3f3d);
    world.box(x, top, z, R * 2 + 0.3, 0.2, R * 2 + 0.3, 0x3a3f3d);

    this.cab = new THREE.Group();
    this.cab.position.set(x, 0, z);
    world.scene.add(this.cab);
    world.mesh(R * 2 - 0.2, 0.12, R * 2 - 0.2, lam(0xd8dcd9), 0, 0, 0, this.cab);
    world.mesh(R * 2 - 0.2, 0.1, R * 2 - 0.2, lam(0xd8dcd9), 0, 2.9, 0, this.cab);
    const light = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 1.6), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
    light.position.y = 2.83;
    this.cab.add(light);
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(R * 2 - 0.2, 2.8), glass);
      m.position.set(s * (R - 0.1), 1.45, 0);
      m.rotation.y = Math.PI / 2;
      this.cab.add(m);
    }
    this.doors = [-1, 1].map((s) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(R - 0.1, 2.8), new THREE.MeshLambertMaterial({ color: 0x9fb9c2, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
      m.position.set(0, 1.45, R - 0.1);
      m.userData.s = s;
      this.cab.add(m);
      return m;
    });

    this.cv = document.createElement('canvas');
    this.cv.width = 256;
    this.cv.height = 112;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.MeshBasicMaterial({ map: this.tex });
    const inCab = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.66), sm);
    inCab.position.set(0, 2.35, -R + 0.2);
    this.cab.add(inCab);
    const outside = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.87), sm);
    outside.position.set(x, 3.75, z + R + 0.12);
    world.scene.add(outside);

    this.floor = world.collider(x - R, x + R, -1, 0.06, z - R, z + R, false);
    world.collider(x - R - 0.2, x - R + 0.08, 0, E.top + 4, z - R, z + R, false);
    world.collider(x + R - 0.08, x + R + 0.2, 0, E.top + 4, z - R, z + R, false);
    this.gate = world.collider(x - R, x + R, 0, E.top + 4, z + R - 0.08, z + R + 0.2, false);
    this.back = world.collider(x - R, x + R, 0, E.top + 4, z - R - 0.2, z - R + 0.05, false);
    this.reset();
  }

  reset() {
    this.state = 'down';
    this.y = 0;
    this.t = 0;
    this.stall = 0;
    this.settle = 0;
    this.riding = false;
    this.note = 0;
    this.noteT = 0;
    this.warned = 0;
    this.open = 1;
    this.apply();
    this.draw('1층', '타세요', '#ffd23f');
  }

  draw(big, small, color) {
    const key = big + small + color;
    if (key === this.drawn) return;
    this.drawn = key;
    const g = this.cv.getContext('2d');
    g.fillStyle = '#10191a';
    g.fillRect(0, 0, 256, 112);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.font = `900 58px ${FONT}`;
    g.fillText(big, 128, 42);
    g.font = `700 22px ${FONT}`;
    g.fillText(small, 128, 90);
    this.tex.needsUpdate = true;
  }

  apply() {
    this.cab.position.y = this.y;
    this.floor.max.y = this.y + 0.06;
    this.floor.min.y = this.y - 1;
    this.gate.enabled = this.state !== 'down';
    this.back.enabled = this.state !== 'open';
    for (const d of this.doors) {
      d.position.x = d.userData.s * ((R - 0.1) / 2 + this.open * 0.78);
      d.scale.x = 1 - this.open * 0.8;
    }
  }

  update(dt, game) {
    const { player, ui } = game;
    const p = player.pos;
    const dx = Math.abs(p.x - HOME.x);
    const dz = p.z - HOME.z;
    const prev = this.y;
    this.open += ((this.state === 'down' ? 1 : 0) - this.open) * Math.min(1, dt * 6);

    if (this.state === 'down') {
      const aboard = dx < R && dz < R - 0.1 && dz > -R - 0.2 && p.y < 1.5;
      this.settle = aboard && player.grounded ? this.settle + dt : 0;
      this.draw('1층', aboard ? '문이 닫힙니다' : dx < 2.2 && dz < 3.4 ? '한 걸음 더 안으로' : '타세요', '#ffd23f');
      if (this.settle > 0.45) this.go(game);
    } else if (this.state === 'up') this.rise(dt, game);
    else if (this.state === 'stall') this.stalled(dt, game);
    else if (this.state === 'drop') {
      this.y = Math.max(0, this.y - dt * 9);
      this.draw(`${this.storey()}층`, '내려갑니다', '#ff5a4a');
      if (this.y === 0) this.go(game);
    } else if (this.state === 'open' && p.y < 4) this.reset(); // 옥상에서 떨어졌으면 다시 부른다

    // 출발하면 문에 걸치거나 벽에 붙어 있어도 반드시 같이 탄다
    if (this.state === 'open') this.riding = false;
    if (this.riding) {
      p.x = Math.min(HOME.x + ROOM, Math.max(HOME.x - ROOM, p.x));
      p.z = Math.min(HOME.z + ROOM, Math.max(HOME.z - ROOM, p.z));
    }
    // 바닥이 움직인 만큼 같이 움직인다
    if ((this.riding || (dx < R && Math.abs(dz) < R)) && this.y !== prev && (player.ground === this.floor || p.y < this.y + 0.06)) p.y = this.y + 0.06;
    this.apply();
    if (this.state === 'down' || this.state === 'open') ui.progress(null);
  }

  storey() { return Math.min(4, 1 + Math.floor((this.y / E.top) * 4)); }

  go(game) {
    this.state = 'up';
    this.riding = true;
    this.t = 0;
    this.warned = 0;
    this.settle = 0;
    game.see('elevator');
    game.sfx.ding();
    game.ui.toast('옥상까지 15초면 간다');
  }

  rise(dt, game) {
    this.t += dt;
    this.noteT -= dt;
    if (this.noteT <= 0) {
      this.noteT = 0.26;
      game.sfx.holdMusic(this.note++);
    }
    const k = Math.min(1, this.t / E.stallAt);
    this.y = E.top * 0.985 * k;
    const pct = Math.min(99, Math.floor(k * 99));
    const sec = Math.min(E.stallAt, Math.floor(this.t));
    this.draw(`${this.storey()}층`, `${pct}%`, '#7ee08a');
    game.ui.progress(pct, `올라가는 중 · ${sec} / ${E.total}초`);
    if (k >= 1) {
      this.state = 'stall';
      this.stall = 0;
      game.ui.flash('움직이면 초기화', '손 떼세요');
      game.sfx.buzzer();
    }
  }

  stalled(dt, game) {
    const { ui } = game;
    this.stall += dt;
    this.y = E.top * 0.985 + Math.sin(this.stall * 40) * 0.015;
    const pct = this.stall > 1.9 && this.stall < 2.5 ? 98 : 99; // 내려가는 척
    this.draw('4층', `${pct}%`, '#ff5a4a');
    ui.progress(pct, '응답 없음 · 움직이면 초기화', true);
    game.shake(0.1 + 0.12 * Math.abs(Math.sin(this.stall * 5)));
    game.addBp(6 * dt);
    if (this.stall > WARN_AT[this.warned]) {
      ui.warning(FAKE_WARNINGS[this.warned], this.warned);
      this.warned++;
      game.sfx.ding();
    }
    if (this.stall > E.grace && game.input.anyMove()) {
      ui.clearWarnings();
      ui.flash('0%', '움직였네요. 1층으로 돌아갑니다');
      game.sfx.buzzer();
      game.shake(0.5);
      game.stats.did.reset99++;
      game.stats.fail(game.place);
      game.hurt(COST.reset99);
      this.state = 'drop';
      this.y = E.top * 0.985;
    } else if (this.stall >= E.hold) {
      this.state = 'open';
      this.y = E.top;
      ui.clearWarnings();
      ui.flash('옥상입니다', '참으니까 열리잖아요', 'good');
      this.draw('옥상', '문이 열립니다', '#7ee08a');
      game.sfx.door();
      if (!game.stats.did.reset99) game.endure('elevator', '가만히 있었다');
    }
  }
}
