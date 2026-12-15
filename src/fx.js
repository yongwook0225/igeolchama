import * as THREE from 'three';

const m = new THREE.Matrix4();
const q = new THREE.Quaternion();
const e = new THREE.Euler();
const p = new THREE.Vector3();
const s = new THREE.Vector3();

class Pool {
  constructor(scene, count, geo, mat) {
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;
    this.items = Array.from({ length: count }, () => ({ life: 0 }));
    this.next = 0;
    const white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < count; i++) {
      this.mesh.setColorAt(i, white);
      this.mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
    }
    scene.add(this.mesh);
  }
  emit(o) {
    const i = this.next;
    this.next = (i + 1) % this.items.length;
    this.items[i] = { vx: 0, vy: 0, vz: 0, size: 0.2, grow: 0, gravity: 0, drag: 0, max: o.life, rot: Math.random() * 6, spin: (Math.random() - 0.5) * 6, ...o };
    this.mesh.setColorAt(i, o.color);
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    this.items.forEach((a, i) => {
      if (a.life <= 0) return;
      a.life -= dt;
      const k = 1 - a.drag * dt;
      a.vx *= k; a.vz *= k;
      a.vy = a.vy * k - a.gravity * dt;
      a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
      a.rot += a.spin * dt;
      const t = Math.max(0, a.life / a.max);
      const size = a.life <= 0 ? 0 : (a.size + a.grow * (1 - t)) * Math.min(1, t * 2.5);
      q.setFromEuler(e.set(a.rot, a.rot * 0.7, 0));
      this.mesh.setMatrixAt(i, m.compose(p.set(a.x, a.y, a.z), q, s.set(size, size, size)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() { this.items.forEach((a) => { if (a.life > 0) a.life = 0.0001; }); }
}

const SMOKE = new THREE.Color(0xd9dcda);
const STEAM = new THREE.Color(0xffffff);
const r = (a) => (Math.random() - 0.5) * 2 * a;

export class Fx {
  constructor(scene) {
    this.smokePool = new Pool(scene, 220, new THREE.IcosahedronGeometry(0.5, 1),
      new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.5, depthWrite: false }));
    this.chunks = new Pool(scene, 420, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial());
  }
  smoke(x, y, z, size = 0.35) {
    this.smokePool.emit({ x: x + r(0.1), y, z: z + r(0.1), vx: r(0.5), vy: 1.2 + Math.random(), vz: r(0.5), life: 1.2 + Math.random() * 0.7, size, grow: size * 2.4, color: SMOKE });
  }
  steam(x, y, z) {
    this.smokePool.emit({ x: x + r(0.35), y, z: z + r(0.2), vx: r(1), vy: 2.4, vz: r(0.4), life: 0.55, size: 0.16, grow: 0.3, color: STEAM });
  }
  burst(x, y, z, colors, n = 20, power = 4, size = 0.16) {
    for (let i = 0; i < n; i++) {
      const c = new THREE.Color(colors[i % colors.length]);
      const a = Math.random() * Math.PI * 2;
      const up = Math.random() * 2 - 0.6;
      const v = power * (0.4 + Math.random() * 0.8);
      this.chunks.emit({ x, y, z, vx: Math.cos(a) * v, vy: up * v, vz: Math.sin(a) * v, life: 0.7 + Math.random() * 0.8, size: size * (0.5 + Math.random()), gravity: 9, drag: 0.6, color: c });
    }
  }
  explode(x, y, z) {
    this.burst(x, y, z, [0xffd23f, 0xff7a1a, 0xd3201f, 0xfff3c4, 0x2b2b2b], 190, 13, 0.5);
    for (let i = 0; i < 40; i++) {
      this.smokePool.emit({ x: x + r(1), y: y + r(1), z: z + r(1), vx: r(5), vy: r(5), vz: r(5), life: 1.5 + Math.random(), size: 0.9, grow: 2.4, drag: 1.5, color: SMOKE });
    }
  }
  confetti(x, y, z) {
    const cols = [0xd3201f, 0xf5c518, 0x2e6fb7, 0xffffff, 0x3f9b63];
    for (let i = 0; i < 120; i++) {
      this.chunks.emit({ x: x + r(4), y: y + Math.random() * 2, z: z + r(2), vx: r(4), vy: 6 + Math.random() * 6, vz: r(4), life: 2 + Math.random() * 1.6, size: 0.2, gravity: 7, drag: 0.8, color: new THREE.Color(cols[i % 5]) });
    }
  }
  update(dt) { this.smokePool.update(dt); this.chunks.update(dt); }
  clear() { this.smokePool.clear(); this.chunks.clear(); }
}
