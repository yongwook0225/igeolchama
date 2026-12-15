import * as THREE from 'three';

// 넓어진 동네: 동쪽 공원과 시장, 서쪽 지하철역 광장.
// map.js 가 건물과 땅을 깔고, 여기서는 그 안을 채운다.
export const PARK = { x0: 54, x1: 104, z0: -62, z1: -12, gate: [75, 83] };
export const LAWN = { x0: 62, x1: 96, z0: -53, z1: -20 };
export const MARKET = { x0: 106, x1: 118, z0: -62, z1: -12 };
export const PLAZA = { x0: -82, x1: -50, z0: -62, z1: -12 };

const tree = (w, x, z, color, k = 1) => {
  w.box(x, 1.2 * k, z, 0.4, 2.4 * k, 0.4, 0x6b4a32, { solid: true, cam: false });
  for (const [dx, dy, dz, r] of [[0, 3.4, 0, 1.7], [0.9, 2.8, 0.4, 1.1], [-0.8, 4, -0.3, 1.2]]) {
    w.geo(new THREE.IcosahedronGeometry(r * k, 0).translate(x + dx * k, dy * k, z + dz * k), color);
  }
};
const bench = (w, x, z, along) => {
  const [a, b] = along ? [0.7, 2.4] : [2.4, 0.7];
  w.box(x, 0.5, z, a, 0.12, b, 0xb88a55, { solid: true, cam: false });
  w.box(x, 0.24, z, a * 0.6, 0.44, b * 0.7, 0x5a6664);
};
const lamp = (w, x, z) => {
  w.box(x, 1.9, z, 0.14, 3.8, 0.14, 0x3a3f3d, { solid: true, cam: false });
  w.geo(new THREE.IcosahedronGeometry(0.34, 1).translate(x, 4, z), 0xfff0c2, true);
};

function buildPark(w, board) {
  const { x0, x1, z0, z1, gate } = PARK;
  // 담장. 가운데 문으로만 드나든다
  const fence = (a0, a1, z) => {
    w.box((a0 + a1) / 2, 0.35, z, a1 - a0, 0.7, 0.5, 0x8b8377);
    w.box((a0 + a1) / 2, 1.5, z, a1 - a0, 1.7, 0.36, 0x3f6b3f);
    w.collider(a0, a1, 0, 6, z - 0.25, z + 0.25, false);
  };
  for (const z of [z1 - 0.4, z0 + 0.4]) {
    fence(x0, gate[0], z);
    fence(gate[1], x1, z);
    for (const x of gate) w.box(x, 1.5, z, 0.8, 3, 0.8, 0xa4533d, { solid: true, cam: false });
  }
  for (const x of [x0 - 0.8, x1 + 1]) {
    w.box(x, 1.2, (z0 + z1) / 2, 1.4, 2.4, z1 - z0, 0x3f6b3f);
    w.collider(x - 0.7, x + 0.7, 0, 6, z0, z1, false);
  }
  // 문에서 문까지 똑바로 가려면 잔디를 밟아야 한다
  const L = LAWN;
  w.box((L.x0 + L.x1) / 2, 0.04, (L.z0 + L.z1) / 2, L.x1 - L.x0, 0.08, L.z1 - L.z0, 0x5f9a4c);
  for (let x = L.x0; x <= L.x1; x += 2) for (const z of [L.z0, L.z1]) w.box(x, 0.2, z, 0.1, 0.4, 0.1, 0xf1f3f0);
  for (let z = L.z0; z <= L.z1; z += 3) for (const x of [L.x0, L.x1]) w.box(x, 0.2, z, 0.1, 0.4, 0.1, 0xf1f3f0);
  for (const [z, ry] of [[L.z1 + 0.2, 0], [L.z0 - 0.2, Math.PI]]) {
    w.box(79, 0.7, z, 0.12, 1.4, 0.12, 0x6b4a32);
    board(w, '잔디 보호 중\n돌아가세요', 79, 1.6, z + (ry ? -0.08 : 0.08), 2.6, 1, '#1f7a4d', '#ffffff', ry);
  }
  // 잔디 한가운데 나무와 언덕. 질러가는 사람들이 낸 길
  w.box(79, 0.085, -36.5, 1.5, 0.02, 32, 0x9c8a5c);
  for (const [x, z, c, k] of [[67, -27, 0xc9772e, 1.1], [70, -45, 0xd99a35, 1], [90, -30, 0xb85a2a, 1.2], [91, -46, 0xc9772e, 1], [58, -20, 0xd99a35, 0.9], [57.5, -40, 0xb85a2a, 1], [58, -56, 0xc9772e, 0.9], [100, -22, 0xb85a2a, 1], [100.5, -42, 0xd99a35, 1], [100, -56, 0xc9772e, 0.9]]) tree(w, x, z, c, k);
  for (const [x, z] of [[55.4, -28], [55.4, -48], [102.6, -32], [102.6, -50]]) bench(w, x, z, true);
  for (const [x, z] of [[68, -16], [90, -16], [68, -57.5], [90, -57.5], [60.5, -36], [97.6, -36]]) lamp(w, x, z);
  board(w, '조용한 공원', 79, 4.1, z1 - 0.1, 5, 1.1, '#f1f3f0', '#2b5d3a');
  board(w, '조용한 공원', 79, 4.1, z0 + 0.1, 5, 1.1, '#f1f3f0', '#2b5d3a', Math.PI);
  for (const z of [z1 - 0.4, z0 + 0.4]) w.box(79, 4.1, z, 8.8, 1.3, 0.3, 0xa4533d);
}

function buildMarket(w, board) {
  const { x0, x1, z0, z1 } = MARKET;
  const mid = (x0 + x1) / 2;
  // 아케이드 지붕 뼈대
  for (let z = z1 - 3; z > z0 + 2; z -= 7) {
    for (const x of [x0 + 0.3, x1 - 0.3]) w.box(x, 2.6, z, 0.24, 5.2, 0.24, 0x5a6664, { solid: true, cam: false });
    w.box(mid, 5.3, z, x1 - x0, 0.24, 0.24, 0x5a6664);
    w.box(mid, 5.5, z - 3.2, x1 - x0, 0.08, 2.6, z % 2 ? 0xe2442f : 0xf1f3f0);
    w.geo(new THREE.IcosahedronGeometry(0.22, 1).translate(mid, 4.7, z), 0xffdf9a, true);
  }
  // 좌판
  const goods = [[0xe2442f, 0xf5a623], [0x4f9a4c, 0xf1f3f0], [0x2e6fb7, 0xb8bec2], [0xf5c518, 0xb85a2a], [0x8e5aa8, 0xe9e4da], [0xe8c99a, 0xd3201f]];
  for (let i = 0; i < 6; i++) {
    const z = z1 - 7 - i * 8;
    for (const s of [-1, 1]) {
      if (s > 0 && i > 1 && i < 4) continue; // 붕어빵 줄이 서는 자리
      const x = s < 0 ? x0 + 1.3 : x1 - 1.3;
      w.box(x, 0.45, z, 1.7, 0.9, 4.4, 0x8a6a48, { solid: true, cam: false });
      for (let k = 0; k < 8; k++) w.geo(new THREE.IcosahedronGeometry(0.27, 0).translate(x + (k % 2 ? 0.35 : -0.35), 1.08, z - 1.7 + Math.floor(k / 2) * 1.1), goods[(i + (s > 0 ? 3 : 0)) % 6][k % 2]);
      w.box(x, 2.5, z, 2.1, 0.1, 4.8, goods[i][0], { rz: s * 0.14 });
    }
  }
  board(w, '참고참은 시장', mid, 6.6, z1 + 0.05, 10, 1.7, '#d3201f', '#fff6e4');
  board(w, '참고참은 시장', mid, 6.6, z0 - 0.05, 10, 1.7, '#d3201f', '#fff6e4', Math.PI);
  for (const z of [z1 - 0.1, z0 + 0.1]) w.box(mid, 6.6, z, 10.4, 2, 0.24, 0x7a1f1a);
}

function buildPlaza(w, board) {
  const cx = -66;
  // 분수
  w.cyl(cx, 0.3, -46, 4, 4.2, 0.6, 0xb8b2a6, { seg: 24 });
  w.cyl(cx, 0.62, -46, 3.6, 3.6, 0.06, 0x7fb9cf, { seg: 24 });
  w.cyl(cx, 1.1, -46, 0.5, 0.7, 1.6, 0xb8b2a6, { seg: 12 });
  w.cyl(cx, 1.95, -46, 1.4, 0.9, 0.2, 0xb8b2a6, { seg: 16 });
  w.collider(cx - 3.6, cx + 3.6, 0, 0.6, -49.6, -42.4, false);
  // 지하철 출입구. 내려가는 계단은 셔터로 막혀 있다
  const [sx, sz] = [-76, -24];
  w.box(sx - 2.4, 1.1, sz, 0.3, 2.2, 8, 0x8e9299, { solid: true, cam: false });
  w.box(sx + 2.4, 1.1, sz, 0.3, 2.2, 8, 0x8e9299, { solid: true, cam: false });
  w.box(sx, 1.1, sz - 3.9, 5, 2.2, 0.3, 0x8e9299, { solid: true, cam: false });
  w.box(sx, 3.1, sz, 5.6, 0.2, 8.6, 0x2f78b8);
  for (const [dx, dz] of [[-2.4, 3.9], [2.4, 3.9], [-2.4, -3.9], [2.4, -3.9]]) w.box(sx + dx, 2.4, sz + dz, 0.2, 1.4, 0.2, 0x5a6664);
  w.box(sx, 1, sz + 2.6, 4.5, 2, 0.1, 0xb8bec2, { solid: true, cam: false });
  for (let y = 0.2; y < 2; y += 0.3) w.box(sx, y, sz + 2.68, 4.5, 0.05, 0.05, 0x8b9094);
  board(w, '막차 떠남', sx, 1.2, sz + 2.75, 2.2, 0.7, '#ffffff', '#d3201f');
  w.box(sx, 3.8, sz + 4.1, 4.4, 1.1, 0.2, 0x1b231d);
  board(w, '참을역 3번 출구', sx, 3.8, sz + 4.23, 4.2, 0.95, '#f5c518', '#1b1b1b');
  // 나무 화단과 벤치
  for (const [x, z, c] of [[-54, -20, 0xd99a35], [-54, -34, 0xb85a2a], [-54, -50, 0xc9772e], [-78.5, -38, 0xd99a35], [-78.5, -54, 0xb85a2a]]) {
    w.box(x, 0.25, z, 2.2, 0.5, 2.2, 0xb8b2a6, { solid: true, cam: false });
    tree(w, x, z, c, 0.95);
  }
  for (const [x, z] of [[-60, -56], [-72, -56], [-60, -17], [-68, -17]]) bench(w, x, z, false);
  for (const [x, z] of [[-57, -27], [-57, -43], [-75, -34], [-75, -49]]) lamp(w, x, z);
}

export function buildOutskirts(w, board) {
  buildPark(w, board);
  buildMarket(w, board);
  buildPlaza(w, board);
  // 동네 끝. 길은 이어지지만 우리 동네는 여기까지다
  for (const [x, ry] of [[-105, Math.PI / 2], [125, -Math.PI / 2]]) {
    for (const z of [13, -9]) {
      const d = z > 0 ? 13 : 5.4;
      w.box(x, 0.5, z, 0.5, 1, d, 0xe8762c);
      w.box(x, 0.5, z, 0.54, 0.3, d, 0xf6f1e6);
    }
    board(w, '여기부터 남의 동네\n집은 반대쪽', x + (ry > 0 ? 0.4 : -0.4), 2.1, 11, 4.4, 1.5, '#f5c518', '#1b1b1b', ry);
    w.box(x, 1.1, 11, 0.12, 2.2, 0.12, 0x5a6664);
  }
}
