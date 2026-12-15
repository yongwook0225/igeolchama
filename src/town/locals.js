import * as THREE from 'three';
import { COST, CROWD } from '../config.js';
import { bake, lam } from '../world.js';
import { person } from './tempt.js';

const ALLEY = { x: 33.5, from: -44, to: -61 };

// 좁은 골목을 셋이 나란히 막고 걷는 사람들
export class SlowWalkers {
  constructor(world) {
    this.people = [[-1.45, 0x2e6fb7, 0x2b3036], [0, 0xe0b23a, 0x3a4450], [1.45, 0xc08a78, 0x4a3a2a]].map(([dx, s, p], i) => {
      const m = bake(person(s, p, [0x1f1a17, 0x5a3a22, 0x2a1c14][i]));
      m.rotation.y = Math.PI;
      world.scene.add(m);
      return { m, dx };
    });
    this.col = world.collider(0, 0, 0, 3.2, 0, 0, false);
    this.reset();
  }

  reset() {
    this.z = ALLEY.from;
    this.x = ALLEY.x;
    this.pause = 0;
    this.walk = 0;
    this.turn = 0;
    this.pushed = false;
    this.done = false;
    this.behind = 0;
    this.pose(0);
  }

  pose(t) {
    this.people.forEach(({ m, dx }, i) => {
      m.position.set(this.x + dx, Math.abs(Math.sin(t * 5 + i)) * 0.06, this.z + Math.sin(i * 2) * 0.12);
      const want = this.turn > 0 ? 0 : this.done ? Math.PI / 2 : Math.PI;
      m.rotation.y += (want - m.rotation.y) * 0.15;
    });
    this.col.min.set(this.x - 2.45, 0, this.z - 0.4);
    this.col.max.set(this.x + 2.45, 3.2, this.z + 0.4);
  }

  update(dt, game) {
    const p = game.player.pos;
    const gap = p.z - this.z;
    const inAlley = Math.abs(p.x - ALLEY.x) < 4 && p.z < -12 && p.z > -62;
    this.col.enabled = !this.done;
    if (this.done) {
      // 넓은 길로 나가면 옆으로 비켜 사라진다
      if (this.x < 47) { this.x += CROWD.speed * 1.6 * dt; this.walk += dt; this.pose(this.walk); }
      return;
    }
    const close = inAlley && gap > 0 && gap < 9;
    if (close) {
      game.see('crowd');
      this.behind += dt;
      game.stats.did.behind += dt;
      game.addBp(COST.stareBpPerSec * dt);
      if (gap < 3) {
        game.offer(gap, '"저기요, 좀 지나갈게요"', () => {
          this.turn = 3.6;
          this.pushed = true;
          const n = ++game.stats.did.push;
          game.hurt(COST.pushPeople);
          game.sfx.mumble();
          game.ui.toast(['"네? 저희요?" 셋 다 멈춰 섰다', '"아니 뭐가 그렇게 급하세요?"', '"우리 사진 한 장만 찍고 갈게요"'][Math.min(n - 1, 2)], 'bad');
        });
      }
    }
    this.turn -= dt;
    if (this.turn > 0 || !inAlley || gap > 16 || (gap < 0 && gap > -2.2)) { this.pose(0); return; }
    // 걷다가 자꾸 멈춰서 휴대폰을 본다
    this.pause -= dt;
    if (this.pause < -CROWD.pauseEvery) {
      this.pause = CROWD.pauseSec;
      if (close) game.ui.toast('앞사람들이 갑자기 멈췄다');
    }
    if (this.pause <= 0) {
      this.z -= CROWD.speed * dt;
      this.walk += dt;
    }
    this.pose(this.walk);
    if (this.z < ALLEY.to) {
      this.done = true;
      if (!this.pushed && this.behind > 4) game.endure('crowd', '끝까지 뒤에서 걸었다');
    }
  }
}

// 쓰다듬으려 하면 도망가는 고양이. 끝까지 따라가면 한 번 만지게 해 준다.
const SPOTS = [[9, -9], [17, -8.4], [26, -9.5], [33, -15], [33.4, -26], [33.2, -38.5], [20, -41.5], [10, -38]];
export class Cat {
  constructor(world) {
    this.mesh = new THREE.Group();
    this.body = bake([
      [0, 0.3, 0, 0.34, 0.32, 0.7, 0xe08b2c], [0, 0.56, 0.42, 0.36, 0.34, 0.32, 0xe89a44],
      [-0.12, 0.78, 0.42, 0.1, 0.12, 0.08, 0xe08b2c], [0.12, 0.78, 0.42, 0.1, 0.12, 0.08, 0xe08b2c],
      [0, 0.31, 0.06, 0.36, 0.34, 0.12, 0xb5651d], [0, 0.31, -0.18, 0.36, 0.34, 0.12, 0xb5651d],
      [-0.08, 0.6, 0.59, 0.05, 0.07, 0.02, 0x1b231d], [0.08, 0.6, 0.59, 0.05, 0.07, 0.02, 0x1b231d],
      [-0.1, 0.08, 0.25, 0.1, 0.16, 0.1, 0xf7ead2], [0.1, 0.08, 0.25, 0.1, 0.16, 0.1, 0xf7ead2],
      [-0.1, 0.08, -0.25, 0.1, 0.16, 0.1, 0xf7ead2], [0.1, 0.08, -0.25, 0.1, 0.16, 0.1, 0xf7ead2],
    ]);
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0.4, -0.34);
    this.tail.add(bake([[0, 0.25, -0.05, 0.09, 0.5, 0.09, 0xe08b2c]]));
    this.mesh.add(this.body, this.tail);
    world.scene.add(this.mesh);
    this.reset();
  }

  reset() {
    this.i = 0;
    this.pos = new THREE.Vector3(SPOTS[0][0], 0, SPOTS[0][1]);
    this.happy = false;
    this.t = 0;
    this.mesh.position.copy(this.pos);
  }

  update(dt, game) {
    this.t += dt;
    const p = game.player.pos;
    const [tx, tz] = SPOTS[this.i];
    const dx = tx - this.pos.x;
    const dz = tz - this.pos.z;
    const left = Math.hypot(dx, dz);
    const running = left > 0.2;
    let want;
    if (running) {
      const v = Math.min(left, 10 * dt);
      this.pos.x += (dx / left) * v;
      this.pos.z += (dz / left) * v;
      want = Math.atan2(dx, dz);
    } else want = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
    this.mesh.position.set(this.pos.x, running ? Math.abs(Math.sin(this.t * 16)) * 0.22 : 0, this.pos.z);
    let diff = ((want - this.mesh.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    this.mesh.rotation.y += diff * Math.min(1, dt * 12);
    this.tail.rotation.z = Math.sin(this.t * (this.happy ? 9 : 3)) * 0.5;

    const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    if (running || d > 2.6 || this.happy) return;
    game.see('cat');
    game.offer(d, '고양이 쓰다듬기', () => {
      game.stats.did.cat++;
      if (this.i < SPOTS.length - 1) {
        this.i++;
        game.hurt(COST.cat);
        game.sfx.meow(1);
        game.ui.toast(['고양이가 피했다', '조금만 더 가면 될 것 같다', '이쯤이면 일부러다'][Math.min(this.i - 1, 2)]);
      } else {
        this.happy = true;
        game.stats.catPetted = true;
        game.heal(COST.catReward);
        game.sfx.meow(0.7);
        game.ui.toast(`골골골. 드디어 만졌다. 인내심 +${COST.catReward}`, 'good');
        game.fx.burst(this.pos.x, 0.9, this.pos.z, [0xff8fa3, 0xffc2cd], 16, 2.4, 0.16);
      }
    });
  }
}

// 99%에서 놓치는 인형뽑기
export class ClawMachine {
  constructor(world) {
    const [x, z] = [3.9, -12.9];
    this.x = x - 1.4;
    this.z = z;
    world.box(x, 0.5, z, 1.4, 1, 1.4, 0xe2559b, { solid: true, cam: false });
    world.box(x, 2.6, z, 1.5, 0.3, 1.5, 0xe2559b);
    for (const [dx, dz] of [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]]) world.box(x + dx, 1.7, z + dz, 0.1, 1.5, 0.1, 0xf1f3f0);
    world.box(x, 2.43, z, 1.3, 0.04, 1.3, 0xffe6f3, { glow: true });
    world.collider(x - 0.75, x + 0.75, 1, 2.8, z - 0.75, z + 0.75, false);
    [[-0.3, -0.35, 0x2e6fb7], [0.35, -0.2, 0xf5c518], [0.3, 0.35, 0x3f9b63]].forEach(([dx, dz, c]) => world.box(x + dx, 1.15, z + dz, 0.36, 0.34, 0.36, c));
    this.claw = world.mesh(0.34, 0.16, 0.34, lam(0x8b9094), x - 0.1, 2.2, z);
    this.doll = world.mesh(0.38, 0.4, 0.38, lam(0xd3201f), x - 0.1, 1.2, z + 0.1);
    this.reset();
  }

  reset() { this.t = -1; }

  update(dt, game) {
    const p = game.player.pos;
    if (this.t >= 0) {
      this.t += dt;
      const t = this.t;
      const down = t < 0.9 ? t / 0.9 : t < 2.4 ? 1 - (t - 0.9) / 1.5 : 0;
      this.claw.position.y = 2.25 - down * 0.78;
      const held = t > 0.9 && t < 2.3;
      this.doll.position.y = held ? this.claw.position.y - 0.28 : Math.max(1.2, this.doll.position.y - dt * 4);
      if (t > 2.3 && !this.dropped) {
        this.dropped = true;
        game.sfx.fall();
        game.hurt(COST.claw);
        game.ui.toast(game.stats.did.claw < 3 ? '거의 다 올라왔는데 놓쳤다' : `${game.stats.did.claw}번째. 원래 안 뽑히는 기계다`, 'bad');
      }
      if (t > 3) this.t = -1;
      return;
    }
    const d = Math.hypot(p.x - this.x, p.z - this.z);
    if (d > 2.2) return;
    game.see('claw');
    game.offer(d, game.stats.did.claw ? '한 판만 더' : '인형 한 판만', () => {
      this.t = 0;
      this.dropped = false;
      game.stats.did.claw++;
      game.sfx.tick(true);
    });
  }
}
