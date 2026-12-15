import * as THREE from 'three';
import { COST, SIGNS } from '../config.js';
import { lam } from '../world.js';

const rad = THREE.MathUtils.degToRad;
// 삐져나올 수 있는 보도블록 자리. 앞의 두 개만 처음부터 나와 있다.
const TILES = [[1.2, -20.5], [33.2, -30], [-1.6, -28.5], [0.5, -38.5], [-2.2, -48], [12, -40], [22, -38.5], [33.8, -52], [8, -66], [-8, -65], [-18, -67], [-1, -9], [2.4, 9.5]];
const MANHOLE = [-1.2, -34.5];

// 비뚤어진 간판과 보도블록, 살짝 열린 맨홀.
// 하나를 고치면 동네의 다른 것들이 조금씩 더 비뚤어진다.
export class Crooked {
  constructor(world, signs) {
    this.signs = signs.map((s) => ({ ...s, tilt: 0, want: 0 }));
    const geo = new THREE.BoxGeometry(1.15, 0.16, 1.15);
    this.tiles = TILES.map(([x, z]) => {
      const mesh = new THREE.Mesh(geo, lam(0xc9b79a));
      mesh.castShadow = mesh.receiveShadow = true;
      world.scene.add(mesh);
      return { x, z, mesh, up: 0, want: 0, stepped: false };
    });
    world.cyl(MANHOLE[0], 0.03, MANHOLE[1], 0.95, 0.95, 0.05, 0x2a2d30, { seg: 20 });
    this.lid = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 20), lam(0x70777b));
    this.lid.castShadow = true;
    world.scene.add(this.lid);
    this.reset();
  }

  reset() {
    this.level = 0;
    this.queue = []; // 잠깐 뒤에 일어날 일
    this.geyser = 0;
    for (const s of this.signs) { s.tilt = s.want = s.crooked * rad(SIGNS.baseDeg); s.fixedT = 0; }
    this.tiles.forEach((t, i) => { t.up = t.want = i < 2 ? 1 : 0; t.stepped = false; });
    this.lidT = 1;
    this.poseLid();
  }

  later(sec, fn) { this.queue.push({ t: sec, fn }); }

  fixSign(s, game) {
    s.want = 0;
    const n = ++game.stats.did.sign;
    game.hurt(COST.fixSign);
    game.sfx.snap();
    game.ui.toast('착. 이제 반듯하다', 'good');
    const shared = game.net.on;
    if (shared) game.net.action('sign', this.signs.indexOf(s));
    this.later(0.8, () => {
      if (!shared) { this.level++; this.tiltAll(s); }
      game.sfx.creak();
      game.shake(0.15);
      game.ui.toast(n === 1 ? '끼익. 옆 간판들이 조금 더 기울었다' : n === 2 ? '이번엔 동네 간판이 다 기울었다' : '그만 고치자. 점점 심해진다', 'bad');
    });
    this.later(9, () => { if (Math.abs(s.want) < 0.01) s.want = rad(SIGNS.baseDeg) * (n % 2 ? 1 : -1); });
  }

  // 고친 횟수(level)만큼 나머지 간판이 기운다
  tiltAll(except) {
    const deg = Math.min(SIGNS.maxDeg, SIGNS.baseDeg + this.level * SIGNS.perFix);
    this.signs.forEach((o, i) => {
      // 처음엔 절반만, 그다음부터는 동네 전체가 기운다
      if (o === except || (this.level <= 1 && i % 2 && !o.crooked)) return;
      const dir = o.want ? Math.sign(o.want) : (i % 3 ? 1 : -1);
      o.want = dir * rad(deg * (0.7 + ((i * 37) % 10) / 16));
    });
  }

  // 서버가 알려준 동네의 기울기. index 는 방금 누가 고친 간판
  sync(level, index = -1) {
    this.level = level;
    if (level > 0) this.tiltAll(this.signs[index]);
    else for (const s of this.signs) s.want = s.crooked * rad(SIGNS.baseDeg);
    if (this.signs[index]) this.signs[index].want = 0;
  }

  fixTile(t, game) {
    t.want = 0;
    game.stats.did.tile++;
    game.hurt(COST.fixTile);
    game.sfx.snap();
    this.later(0.35, () => {
      const down = this.tiles.filter((o) => o !== t && o.want === 0)
        .sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z));
      down.slice(0, 2).forEach((o) => { o.want = 1; });
      game.sfx.pop();
      game.ui.toast(down.length ? '하나를 밀어 넣으니 두 개가 튀어나왔다' : '온 동네 블록이 다 튀어나왔다', 'bad');
    });
  }

  fixManhole(game) {
    this.lidT = 0;
    game.stats.did.manhole++;
    game.player.locked = true;
    game.hurt(COST.manhole);
    game.sfx.snap();
    game.ui.toast('뚜껑을 딱 맞췄다', 'good');
    this.later(0.7, () => {
      this.geyser = 0.9;
      this.lidT = 1;
      game.player.locked = false;
      game.player.vel.y = 15;
      game.player.knock.set(2, 0, 5);
      game.stats.fail(game.place);
      game.sfx.water();
      game.shake(0.5);
      game.ui.flash('뿜!', '살짝 열려 있던 데는 이유가 있었습니다');
    });
  }

  poseLid() {
    const k = this.lidT;
    this.lid.position.set(MANHOLE[0] + 0.38 * k, 0.1 + 0.05 * k, MANHOLE[1] + 0.2 * k);
    this.lid.rotation.set(0.05 * k, 0.4 * k, -0.07 * k);
  }

  update(dt, game) {
    for (const q of [...this.queue]) {
      q.t -= dt;
      if (q.t <= 0) { this.queue.splice(this.queue.indexOf(q), 1); q.fn(); }
    }
    const k = Math.min(1, dt * 9);
    for (const s of this.signs) {
      s.tilt += (s.want - s.tilt) * k;
      s.pivot.rotation.z = s.tilt;
    }
    this.poseLid();
    if (this.geyser > 0) {
      this.geyser -= dt;
      game.fx.burst(MANHOLE[0], 0.4, MANHOLE[1], [0x9fd3e8, 0xe6f6fb], 4, 5, 0.22);
    }

    const { player } = game;
    const p = player.pos;
    if (player.locked || p.y > 4) return;
    let near = null;
    let nd = 7;
    for (const s of this.signs) {
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (Math.abs(s.want) < 0.02) continue;
      if (d < nd) { nd = d; near = s; }
      if (d < SIGNS.reach) game.offer(d, '비뚤어진 간판 바로잡기', () => this.fixSign(s, game));
    }
    if (near) {
      game.see('sign');
      if (nd < SIGNS.reach + 1) game.addBp(COST.stareBpPerSec * dt);
      if (player.idle > 0.5) game.stats.did.stare += dt;
    }
    for (const t of this.tiles) {
      t.up += (t.want - t.up) * Math.min(1, dt * 14);
      t.mesh.position.set(t.x + 0.07 * t.up, -0.03 + 0.13 * t.up, t.z);
      t.mesh.rotation.set(0.05 * t.up, 0.11 * t.up, -0.05 * t.up);
      if (t.want < 0.5) continue;
      const d = Math.hypot(p.x - t.x, p.z - t.z);
      if (d < 2) { game.see('tile'); game.offer(d, '튀어나온 블록 밀어 넣기', () => this.fixTile(t, game)); }
      const on = d < 0.75 && player.grounded;
      if (on && !t.stepped) {
        player.vel.y = 3.4;
        player.vel.x *= 0.2;
        player.vel.z *= 0.2;
        player.trip = 1;
        game.stats.did.trip++;
        game.hurt(COST.tileTrip);
        game.sfx.land();
        game.ui.toast('튀어나온 블록에 발이 걸렸다');
      }
      t.stepped = on || (t.stepped && d < 1.3);
    }
    const dm = Math.hypot(p.x - MANHOLE[0], p.z - MANHOLE[1]);
    if (dm < 2.2 && this.lidT === 1 && this.geyser <= 0) {
      game.see('manhole');
      game.offer(dm, '살짝 열린 맨홀 뚜껑 맞추기', () => this.fixManhole(game));
    }
  }
}
