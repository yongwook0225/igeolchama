import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const VERTEX_LIT = new THREE.MeshLambertMaterial({ vertexColors: true });
const VERTEX_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

function painted(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// [x, y, z, w, h, d, color] 목록을 메시 하나로 굽는다
export function bake(list) {
  const mesh = new THREE.Mesh(mergeGeometries(list.map(([x, y, z, w, h, d, c]) => painted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c))), VERTEX_LIT);
  mesh.castShadow = true;
  return mesh;
}

// 정적인 것은 전부 한 덩어리로 합쳐 그린다. 휴대폰에서도 그리기 호출이 늘지 않는다.
export class World {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.lit = [];
    this.glowing = [];
  }

  // cam: 카메라가 뚫고 지나가지 못하는 벽인지
  collider(x0, x1, y0, y1, z0, z1, cam = true) {
    const c = { enabled: true, cam, min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1) };
    this.colliders.push(c);
    return c;
  }

  geo(geometry, color, glow = false) {
    (glow ? this.glowing : this.lit).push(painted(geometry, color));
  }

  // 중심 좌표와 크기
  box(x, y, z, w, h, d, color, { solid = false, cam = true, glow = false, ry = 0, rz = 0, rx = 0 } = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    this.geo(g.translate(x, y, z), color, glow);
    return solid ? this.collider(x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2, cam) : null;
  }

  cyl(x, y, z, r0, r1, h, color, { seg = 12, glow = false } = {}) {
    this.geo(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z), color, glow);
  }

  // 움직일 것은 따로 메시로 만든다
  mesh(w, h, d, mat, x, y, z, parent = this.scene) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // 40m 칸마다 한 덩어리로 굽는다. 안 보이는 칸은 그리지 않는다
  flush() {
    const bakeChunks = (list, mat, shadow) => {
      const chunks = new Map();
      for (const g of list) {
        g.computeBoundingBox();
        const b = g.boundingBox;
        const key = b.max.x - b.min.x > 60 ? 'big' : `${Math.floor((b.min.x + b.max.x) / 80)},${Math.floor((b.min.z + b.max.z) / 80)}`;
        if (!chunks.has(key)) chunks.set(key, []);
        chunks.get(key).push(g);
      }
      for (const part of chunks.values()) {
        const m = new THREE.Mesh(mergeGeometries(part), mat);
        m.castShadow = m.receiveShadow = shadow;
        this.scene.add(m);
      }
    };
    bakeChunks(this.lit, VERTEX_LIT, true);
    bakeChunks(this.glowing, VERTEX_GLOW, false);
    this.lit = [];
    this.glowing = [];
  }

  // from → to 사이에 벽이 있으면 그 앞까지의 비율(0~1)을 돌려준다
  clip(from, to) {
    let best = 1;
    for (const c of this.colliders) {
      if (!c.enabled || !c.cam) continue;
      let t0 = 0;
      let t1 = best;
      for (const a of ['x', 'y', 'z']) {
        const d = to[a] - from[a];
        const lo = c.min[a] - 0.25;
        const hi = c.max[a] + 0.25;
        if (Math.abs(d) < 1e-6) {
          if (from[a] < lo || from[a] > hi) t1 = -1;
        } else {
          const u = (lo - from[a]) / d;
          const v = (hi - from[a]) / d;
          t0 = Math.max(t0, Math.min(u, v));
          t1 = Math.min(t1, Math.max(u, v));
        }
      }
      if (t0 < t1 && t0 > 0) best = t0;
    }
    return best;
  }
}
