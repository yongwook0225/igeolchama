import * as THREE from 'three';
import { COST, PIGEON, PREACHER, QUEUE } from '../config.js';
import { bake, lam } from '../world.js';
import { person } from './tempt.js';
import { LAWN, MARKET, PARK, PLAZA } from './outskirts.js';

const inside = (p, r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1;
const UP = new THREE.Vector3(0, 1, 0);

// 광장의 비둘기 떼. 코앞까지 가도 안 비키다가 한꺼번에 얼굴로 날아오른다.
export class Pigeons {
  constructor(world) {
    const geo = bake([
      [0, 0.2, 0, 0.2, 0.2, 0.42, 0x8b93a0], [0, 0.4, 0.2, 0.14, 0.16, 0.16, 0x5d7a78], [0, 0.38, 0.31, 0.05, 0.05, 0.1, 0xe8a13a],
      [0, 0.22, -0.28, 0.16, 0.06, 0.2, 0x5a616c], [-0.12, 0.23, -0.02, 0.06, 0.16, 0.34, 0x6f7784], [0.12, 0.23, -0.02, 0.06, 0.16, 0.34, 0x6f7784],
    ]);
    this.mesh = new THREE.InstancedMesh(geo.geometry, geo.material, PIGEON.count);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    world.scene.add(this.mesh);
    this.birds = Array.from({ length: PIGEON.count }, (_, i) => {
      const a = i * 2.4;
      const r = 0.7 + Math.sqrt(i / PIGEON.count) * 4.4;
      return { hx: PIGEON.x + Math.cos(a) * r, hz: PIGEON.z + Math.sin(a) * r, yaw: i * 1.7, x: 0, y: 0, z: 0, seed: i };
    });
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    this.one = new THREE.Vector3(1, 1, 1);
    this.reset();
  }

  reset() {
    this.t = 0;
    this.fly = -1; // 날아오른 뒤 지난 시간
    this.near = false;
    this.scared = false;
    for (const b of this.birds) { b.x = b.hx; b.y = 0; b.z = b.hz; }
  }

  update(dt, game) {
    const p = game.player.pos;
    const d = Math.hypot(p.x - PIGEON.x, p.z - PIGEON.z);
    if (d > 80) return;
    this.t += dt;
    if (d < 11 && !this.near) { this.near = true; this.scared = false; game.see('pigeon'); }
    if (this.near && d > 15) {
      this.near = false;
      if (!this.scared) game.endure('pigeon', '비둘기가 이겼다. 돌아서 왔다');
    }
    if (this.fly < 0 && d < 4.6 && p.y < 2) {
      this.fly = 0;
      this.scared = true;
      this.from = p.clone();
      game.stats.did.pigeon++;
      game.hurt(COST.pigeon);
      game.sfx.flap();
      game.shake(0.35);
      game.ui.flash('푸드드득', '안 비킬 줄 알았죠');
    }
    if (this.fly >= 0) {
      this.fly += dt;
      if (this.fly > PIGEON.away) this.fly = -1;
    }
    this.birds.forEach((b, i) => {
      let flap = 0;
      if (this.fly >= 0) {
        // 처음엔 사람 쪽으로, 그다음엔 위로 돌다가 제자리로
        const k = Math.min(1, this.fly / 0.5);
        const back = Math.max(0, (this.fly - PIGEON.away + 1.6) / 1.6);
        const a = this.t * 2.2 + i;
        const tx = THREE.MathUtils.lerp(this.from.x + Math.cos(a) * (1 + this.fly * 2), b.hx, back);
        const tz = THREE.MathUtils.lerp(this.from.z + Math.sin(a) * (1 + this.fly * 2), b.hz, back);
        const ty = (1 - back) * (1.2 + this.fly * 2.2 + (i % 5) * 0.4) * k;
        const s = Math.min(1, dt * 5);
        b.yaw = Math.atan2(tx - b.x, tz - b.z);
        b.x += (tx - b.x) * s; b.y += (ty - b.y) * s; b.z += (tz - b.z) * s;
        flap = Math.sin(this.t * 40 + i) * 0.25;
      } else {
        b.y = Math.max(0, b.y - dt * 4);
        b.x += (b.hx - b.x) * dt * 2; b.z += (b.hz - b.z) * dt * 2;
        if (Math.sin(this.t * 0.7 + b.seed * 3) > 0.96) b.yaw += dt * 5;
      }
      const peck = this.fly < 0 && Math.sin(this.t * 3 + b.seed * 2.1) > 0.75 ? 0.06 : 0;
      this.q.setFromAxisAngle(UP, b.yaw);
      this.m.compose(this.v.set(b.x, b.y - peck + flap, b.z), this.q, this.one);
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// "잠시만요, 인상이 참 좋으세요." 대답할 때까지 따라온다.
const LINES = ['"잠시만요, 인상이 참 좋으세요"', '"혹시 요즘 답답한 일 있으시죠?"', '"얼굴에 복이 있는데 막혀 있어요"', '"잠깐이면 돼요, 1분만"', '"조상님이 보고 계세요"'];
export class Preacher {
  constructor(world) {
    this.mesh = bake([...person(0xe9e4da, 0x3a3f3d, 0x2a1c14), [0.42, 0.72, 0.22, 0.3, 0.4, 0.06, 0xd9c6a5]]);
    world.scene.add(this.mesh);
    this.reset();
  }

  reset() {
    this.x = PREACHER.x;
    this.z = PREACHER.z;
    this.state = 'wait'; // wait | follow | talk | done
    this.t = 0;
    this.line = 0;
    this.lineT = 0;
    this.walk = 0;
    this.mesh.position.set(this.x, 0, this.z);
  }

  update(dt, game) {
    const { player, ui } = game;
    const p = player.pos;
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    const d = Math.hypot(dx, dz) || 1;
    let speed = 0;
    if (this.state === 'wait' && d < 9 && inside(p, PLAZA)) {
      this.state = 'follow';
      this.t = 0;
      game.see('preacher');
    } else if (this.state === 'follow') {
      this.t += dt;
      if (d > 1.7) speed = PREACHER.speed;
      if (d < 5) {
        game.addBp(COST.stareBpPerSec * dt);
        this.lineT -= dt;
        if (this.lineT <= 0) {
          this.lineT = 3.4;
          game.sfx.mumble();
          ui.toast(LINES[this.line++ % LINES.length]);
        }
        if (d < 3) {
          game.offer(d + 0.5, '"네? 저요?" 대답하기', () => {
            this.state = 'talk';
            this.t = 0;
            player.locked = true;
            game.stats.did.preacher++;
            game.hurt(COST.preacher);
            ui.toast('1분만이라더니 시작됐다', 'bad');
          });
        }
      }
      if (d > 16 || this.t > PREACHER.giveUpSec) {
        this.state = 'done';
        game.endure('preacher', '대답하지 않았다');
      }
    } else if (this.state === 'talk') {
      this.t += dt;
      this.lineT -= dt;
      if (this.lineT <= 0) { this.lineT = 1.3; game.sfx.mumble(); ui.toast(LINES[this.line++ % LINES.length]); }
      if (this.t > PREACHER.talkSec) {
        this.state = 'done';
        player.locked = false;
        ui.toast('전단지를 세 장 받았다', 'bad');
      }
    } else if (this.state === 'done') {
      // 제자리로 돌아가 다음 사람을 기다린다
      const hx = PREACHER.x - this.x;
      const hz = PREACHER.z - this.z;
      const h = Math.hypot(hx, hz);
      if (h > 0.2) {
        this.x += (hx / h) * 2.4 * dt; this.z += (hz / h) * 2.4 * dt; this.walk += dt;
        this.mesh.rotation.y = Math.atan2(hx, hz);
      }
    }
    if (speed) { this.x += (dx / d) * speed * dt; this.z += (dz / d) * speed * dt; this.walk += dt; }
    if (this.state !== 'done') this.mesh.rotation.y = Math.atan2(dx, dz);
    this.mesh.position.set(this.x, Math.abs(Math.sin(this.walk * 9)) * 0.07, this.z);
  }
}

// 잔디와 자판기
export class ParkLife {
  constructor(world) {
    const [x, z] = [86, -14.2];
    this.vx = x;
    this.vz = z - 1.2;
    world.box(x, 1.1, z, 1.5, 2.2, 0.9, 0xd3201f, { solid: true, cam: false });
    world.box(x, 1.45, z - 0.46, 1.2, 1.1, 0.06, 0xe6fff0, { glow: true });
    for (let i = 0; i < 8; i++) world.box(x - 0.42 + (i % 4) * 0.28, i < 4 ? 1.7 : 1.22, z - 0.52, 0.14, 0.3, 0.08, [0x2e6fb7, 0xf5a623, 0x3fa35c, 0x1b1b1b][(i * 3) % 4]);
    world.box(x, 0.4, z - 0.46, 1, 0.3, 0.06, 0x1b231d);
    this.reset();
  }

  reset() {
    this.enter = null;
    this.stepped = false;
    this.on = false;
    this.whistle = 0;
  }

  update(dt, game) {
    const p = game.player.pos;
    // 공원을 남북으로 가로질렀는데 잔디를 안 밟았으면 참은 것
    const inPark = inside(p, PARK);
    if (inPark && !this.enter) { this.enter = p.z > -37 ? 1 : -1; this.stepped = false; }
    if (!inPark && this.enter) {
      const out = p.z > -37 ? 1 : -1;
      if (out !== this.enter && !this.stepped) game.endure('lawn', '잔디를 안 밟고 돌아왔다');
      this.enter = null;
    }
    if (inPark) game.see('lawn');
    this.whistle -= dt;
    const on = inside(p, LAWN) && p.y < 0.5;
    if (on) {
      if (!this.stepped) { this.stepped = true; game.stats.did.lawn++; game.hurt(COST.lawn); }
      if (this.whistle <= 0) {
        this.whistle = 3.2;
        game.sfx.ref();
        game.ui.toast(['삑! "거기 잔디 밟지 마세요"', '삐익! "들어가지 말라고요"', '삐이익! "다 보고 있어요"'][Math.floor(Math.random() * 3)], 'bad');
        game.addBp(4);
      }
    }
    const d = Math.hypot(p.x - this.vx, p.z - this.vz);
    if (d < 2.2) {
      game.see('vending');
      const n = game.stats.did.vending;
      game.offer(d, n ? '자판기에 또 넣기' : '자판기에 천 원 넣기', () => {
        const k = ++game.stats.did.vending;
        game.sfx.snap();
        if (k % 5 === 0) {
          game.heal(COST.drink);
          game.ui.toast(`덜컹. 미지근한 사이다가 나왔다. 인내심 +${COST.drink}`, 'good');
        } else {
          game.hurt(COST.vending);
          game.ui.toast(['천 원을 먹었다. 아무것도 안 나왔다', '또 먹었다. 불은 들어왔다', '발로 차 봤다. 발만 아프다', '이제 나올 때가 됐다'][(k % 5) - 1], 'bad');
        }
      });
    }
  }
}

// 붕어빵 줄. 자리를 지키면 앞으로 가지만, 누가 자꾸 끼어든다.
const SPOT = (i) => [MARKET.x1 - 3.4, -33.1 + i * 1.5]; // 0 이 맨 앞
const FOLK = [[0x8c3b32, 0x2b3036, 0x5a3a22], [0x4f7f4a, 0x3a4450, 0x1f1a17], [0xc08a78, 0x4a3a2a, 0x777777], [0x2f5d57, 0x2b3036, 0x2a1c14], [0xe0b23a, 0x27323a, 0x1f1a17], [0x7d3fb0, 0x3a3f3d, 0x5a3a22], [0x5a6664, 0x2b3036, 0x2a1c14]];
export class BreadQueue {
  constructor(world) {
    const [x, z] = [MARKET.x1 - 3.4, -35.4];
    world.box(x, 0.55, z, 3.2, 1.1, 1.4, 0xf5c518, { solid: true, cam: false });
    world.box(x, 1.14, z, 3.4, 0.1, 1.6, 0x5a5550);
    for (let i = 0; i < 5; i++) world.box(x - 1.1 + i * 0.55, 1.24, z + 0.1, 0.36, 0.12, 0.2, 0xc98a3a);
    for (const dx of [-1.5, 1.5]) world.box(x + dx, 1.9, z, 0.1, 1.6, 0.1, 0x5a5550);
    world.box(x, 2.75, z, 3.8, 0.12, 2.2, 0xe2442f);
    world.box(x, 2.45, z + 1, 3.6, 0.5, 0.06, 0xfff6e4);
    world.scene.add(bake(person(0xf1f3f0, 0x2b3036, 0x777777, x, z - 1.3)));
    this.folk = FOLK.map((c) => {
      const m = bake(person(...c));
      m.rotation.y = Math.PI;
      world.scene.add(m);
      return { m, i: 0, want: 0 };
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 28), new THREE.MeshBasicMaterial({ color: 0xf5c518 }));
    this.ring.rotation.x = -Math.PI / 2;
    world.scene.add(this.ring);
    this.reset();
  }

  reset() {
    this.joined = false;
    this.done = false;
    this.away = 0;
    this.stepT = QUEUE.stepSec;
    this.cuts = 0;
    this.waited = 0;
    this.ahead = QUEUE.ahead; // 내 앞에 선 사람 수
    this.folk.forEach((f, i) => {
      f.want = f.i = i < QUEUE.ahead ? i : -9;
      f.m.visible = f.want >= 0;
      f.m.position.set(SPOT(f.i)[0], 0, SPOT(f.i)[1]);
    });
    this.ring.visible = false;
  }

  update(dt, game) {
    const p = game.player.pos;
    const [tx, tz] = SPOT(this.ahead);
    const d = Math.hypot(p.x - tx, p.z - tz);
    if (Math.hypot(p.x - tx, p.z + 33) < 60) {
      this.folk.forEach((f) => {
        f.i += (f.want - f.i) * Math.min(1, dt * 3);
        const on = f.want >= 0;
        f.m.visible = on;
        const [x, z] = SPOT(f.i);
        f.m.position.set(x, on && Math.abs(f.want - f.i) > 0.1 ? Math.abs(Math.sin(this.waited * 12)) * 0.06 : 0, z);
      });
    }
    if (this.done) return;
    if (!this.joined) {
      if (d < 3.2) {
        game.see('bread');
        game.offer(d, '붕어빵 줄 서기', () => {
          this.joined = true;
          this.away = 0;
          this.ring.visible = true;
          game.stats.did.queue++;
          game.ui.toast(`앞에 ${this.ahead}명. 노란 자리를 지키면 된다`);
        });
      }
      return;
    }
    this.ring.position.set(tx, 0.06, tz);
    this.waited += dt;
    game.stats.did.queued += dt;
    this.away = d > 1.1 ? this.away + dt : 0;
    if (this.away > 3.5) {
      this.joined = false;
      this.reset();
      game.stats.did.queueLeft++;
      game.hurt(COST.queueLeft);
      game.ui.toast('자리를 비웠다. 줄이 다시 차 버렸다', 'bad');
      return;
    }
    if (this.away) return;
    game.addBp(1.2 * dt);
    this.stepT -= dt;
    if (this.stepT > 0) return;
    this.stepT = QUEUE.stepSec;
    // 앞이 두 명 남았을 때와 한 명 남았을 때 누가 끼어든다
    if (this.cuts < QUEUE.cuts && this.ahead === QUEUE.cuts - this.cuts) {
      this.cuts++;
      const extra = this.folk.find((f) => f.want < 0);
      if (extra) extra.want = extra.i = this.ahead; // 내가 서 있던 자리로 들어온다
      this.ahead++;
      game.hurt(COST.cutIn);
      game.sfx.mumble();
      game.ui.toast(this.cuts === 1 ? '"아까부터 여기 있었어요" 한 명이 끼어들었다. 한 칸 뒤로' : '"일행이에요" 또 끼어들었다. 또 뒤로', 'bad');
      return;
    }
    if (this.ahead > 0) {
      const front = this.folk.find((f) => f.want === 0);
      for (const f of this.folk) if (f.want >= 0) f.want -= 1;
      if (front) front.want = -9;
      this.ahead--;
      game.sfx.tick(true);
      game.ui.toast(this.ahead ? `한 칸 앞으로. ${this.ahead}명 남았다` : '다음이 나다');
      return;
    }
    this.done = true;
    this.ring.visible = false;
    game.stats.bread = true;
    game.heal(COST.bread);
    game.sfx.zone();
    game.ui.toast(`팥은 떨어졌고 슈크림만 있었다. 인내심 +${COST.bread}`, 'good');
  }
}
