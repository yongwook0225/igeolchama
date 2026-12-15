import * as THREE from 'three';
import { PLAYER } from './config.js';
import { faceTex } from './textures.js';

const EPS = 1e-4;
const SKIN = new THREE.Color(0xf1c27d);
const ANGRY = new THREE.Color(0xe2442f);

export class Player {
  constructor(scene) {
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.knock = new THREE.Vector3();
    this.heading = new THREE.Vector3(0, 0, -1); // 마지막 이동 방향
    this.build(scene);
    this.reset([0, 0, 4]);
  }

  build(scene) {
    const g = (this.group = new THREE.Group());
    const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
    const add = (parent, w, h, d, mat, x, y, z) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      b.position.set(x, y, z); b.castShadow = true; parent.add(b); return b;
    };
    this.shirt = lam(0x2e6fb7);
    const pants = lam(0x27323a);
    this.rig = new THREE.Group(); g.add(this.rig);
    add(this.rig, 0.62, 0.55, 0.38, this.shirt, 0, 0.68, 0);
    const limb = (x, y, mat, w, h) => {
      const j = new THREE.Group(); j.position.set(x, y, 0); this.rig.add(j);
      add(j, w, h, w, mat, 0, -h / 2, 0); return j;
    };
    this.legL = limb(-0.16, 0.42, pants, 0.24, 0.42);
    this.legR = limb(0.16, 0.42, pants, 0.24, 0.42);
    this.armL = limb(-0.42, 0.92, this.shirt, 0.18, 0.46);
    this.armR = limb(0.42, 0.92, this.shirt, 0.18, 0.46);

    this.faces = [0, 1, 2, 3].map(faceTex);
    this.skinMat = new THREE.MeshLambertMaterial({ color: SKIN });
    this.faceMat = new THREE.MeshLambertMaterial({ color: SKIN, map: this.faces[0] });
    this.head = new THREE.Group(); this.head.position.y = 0.96; this.rig.add(this.head);
    const s = this.skinMat;
    add(this.head, 0.78, 0.7, 0.7, [s, s, s, s, this.faceMat, s], 0, 0.35, 0);
    add(this.head, 0.84, 0.18, 0.76, lam(0x2a1c14), 0, 0.68, -0.02);

    this.cig = new THREE.Group(); this.cig.position.set(0.12, 0.14, 0.36); this.head.add(this.cig);
    add(this.cig, 0.06, 0.06, 0.26, lam(0xffffff), 0, 0, 0.13);
    const tip = add(this.cig, 0.07, 0.07, 0.05, new THREE.MeshBasicMaterial({ color: 0xff5a1f }), 0, 0, 0.28);
    tip.castShadow = false;
    this.snack = new THREE.Group(); this.snack.position.set(0.1, 0.1, 0.45); this.head.add(this.snack);
    add(this.snack, 0.26, 0.22, 0.22, lam(0xb5651d), 0, 0, 0);
    add(this.snack, 0.2, 0.07, 0.07, lam(0xf7ead2), 0.2, 0, 0);

    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2;
    scene.add(g, this.blob);
  }

  reset(p) {
    this.place(p);
    this.grounded = false; this.ground = null;
    this.locked = false; this.ghost = false;
    this.invertT = 0; this.coyote = 0; this.buffer = 0; this.idle = 0; this.walk = 0; this.yaw = Math.PI;
    this.spin = 0; this.mood = 0; this.trip = 0; this.air = 0; this.amp = 0;
    this.rig.rotation.set(0, 0, 0);
    this.group.visible = true; this.blob.visible = true;
    this.cig.visible = this.snack.visible = false;
  }
  place(p) {
    this.pos.set(p[0], p[1], p[2]);
    this.vel.set(0, 0, 0); this.knock.set(0, 0, 0);
    this.heading.set(0, 0, -1);
  }
  pressJump() { this.buffer = 0.12; }

  overlaps(c) {
    const { half, height } = PLAYER;
    const p = this.pos;
    return p.x + half > c.min.x + EPS && p.x - half < c.max.x - EPS
      && p.y + height > c.min.y + EPS && p.y < c.max.y - EPS
      && p.z + half > c.min.z + EPS && p.z - half < c.max.z - EPS;
  }

  move(axis, d, colliders) {
    if (!d) return;
    this.pos[axis] += d;
    if (this.ghost) return;
    const { half, height } = PLAYER;
    for (const c of colliders) {
      if (!c.enabled || !this.overlaps(c)) continue;
      if (axis === 'y') {
        if (d < 0) { this.pos.y = c.max.y; this.grounded = true; this.ground = c; } else this.pos.y = c.min.y - height;
        this.vel.y = 0;
      } else if (this.canStep && c.max.y - this.pos.y < 0.3) {
        this.pos.y = c.max.y; // 낮은 턱은 그냥 올라선다
      } else {
        this.pos[axis] = d > 0 ? c.min[axis] - half : c.max[axis] + half;
        this.vel[axis] = 0; this.knock[axis] = 0;
      }
    }
  }

  // 반환값: 이번 스텝에 일어난 일 { jumped, landed }
  update(dt, move, mods, colliders) {
    const ev = { jumped: false, landed: false };
    const ix = move.x;
    const iz = move.z;
    const mag = Math.hypot(ix, iz);
    const len = Math.max(1, mag); // 조이스틱을 살짝 밀면 천천히 걷는다
    const speed = PLAYER.speed * mods.speed;
    const k = Math.min(1, dt * (this.grounded ? 14 : 7));
    this.vel.x += ((ix / len) * speed - this.vel.x) * k;
    this.vel.z += ((iz / len) * speed - this.vel.z) * k;
    if (mag) { this.heading.set(ix / mag, 0, iz / mag); this.idle = 0; } else this.idle += dt;

    this.coyote = this.grounded ? 0.1 : this.coyote - dt;
    this.buffer -= dt;
    if (this.buffer > 0 && this.coyote > 0 && !this.locked) {
      this.vel.y = PLAYER.jump; this.buffer = 0; this.coyote = 0; ev.jumped = true;
    }

    const wasGrounded = this.grounded;
    const fallV = this.vel.y;
    this.canStep = wasGrounded;
    this.grounded = false; this.ground = null;
    this.move('x', (this.vel.x + this.knock.x) * dt, colliders);
    this.move('z', (this.vel.z + this.knock.z) * dt, colliders);
    let dy = this.vel.y * dt - 0.5 * PLAYER.gravity * dt * dt;
    // dt가 아주 짧으면 거의 안 내려가서 바닥을 놓친다. 서 있던 중이면 발밑을 조금 더 짚어 본다.
    if (wasGrounded && this.vel.y <= 0) dy = Math.min(dy, -0.01);
    this.vel.y -= PLAYER.gravity * dt;
    this.move('y', dy, colliders);
    this.knock.multiplyScalar(Math.max(0, 1 - dt * 5));
    if (this.grounded && !wasGrounded && fallV < -2) ev.landed = true;
    this.moving = mag > 0;
    this.speedMul = mods.speed * Math.min(1, mag);
    return ev;
  }

  // 보이는 부분만 갱신
  animate(dt, bp, colliders, camYaw) {
    const t = Math.min(1, Math.max(0, (bp - 125) / 85));
    this.skinMat.color.copy(SKIN).lerp(ANGRY, t);
    this.faceMat.color.copy(this.skinMat.color);
    const mood = bp < 135 ? 0 : bp < 160 ? 1 : bp < 190 ? 2 : 3;
    if (mood !== this.mood) { this.mood = mood; this.faceMat.map = this.faces[mood]; }

    // 가만히 있으면 카메라를 돌아본다
    const want = this.idle > 0.7 ? camYaw : Math.atan2(this.heading.x, this.heading.z);
    let diff = ((want - this.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
    this.yaw += diff * Math.min(1, dt * 12);

    const walking = this.moving && this.grounded;
    this.amp += ((walking ? 0.6 : 0) - this.amp) * Math.min(1, dt * 14);
    if (walking) this.walk += dt * 11 * Math.sqrt(this.speedMul);
    const sw = Math.sin(this.walk) * this.amp;
    this.air += ((this.grounded ? 0 : 1) - this.air) * Math.min(1, dt * 14);
    const air = this.air;
    this.legL.rotation.x = sw - air * 0.5; this.legR.rotation.x = -sw + air * 0.6;
    this.armL.rotation.x = -sw - air * 2.4; this.armR.rotation.x = sw - air * 2.4;
    this.trip = Math.max(0, this.trip - dt * 3);
    const shake = t > 0.5 ? Math.sin(performance.now() * 0.06) * 0.025 * t : 0;
    this.rig.position.x = shake;
    this.rig.rotation.x = this.trip * 0.6;
    this.group.position.copy(this.pos);
    this.group.rotation.y = this.yaw + this.spin;

    // 발밑 그림자: 착지 위치 확인용
    let top = -Infinity;
    for (const c of colliders) {
      if (c.enabled && c.max.y <= this.pos.y + 0.05 && c.max.y > top
        && this.pos.x > c.min.x && this.pos.x < c.max.x && this.pos.z > c.min.z && this.pos.z < c.max.z) top = c.max.y;
    }
    this.blob.visible = this.group.visible && top > -50;
    if (this.blob.visible) this.blob.position.set(this.pos.x, top + 0.07, this.pos.z);
  }
}
