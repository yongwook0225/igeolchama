import * as THREE from 'three';
import { signTex } from '../textures.js';
import { buildOutskirts } from './outskirts.js';

// 좌표: 북쪽이 -z. 출발은 남쪽 정류장, 집은 북서쪽 옥탑방.
//   z  6~20  남쪽 인도와 정류장
//   z -6~6   큰길 (횡단보도 x=0)
//   x -5~5   먹자골목 (z=-54에서 공사로 막힘)
//   x -34~-8 공사장 구덩이 (지름길)
//   x 31~36  좁은 골목 (돌아가는 길)
//   z -70~-62 집 앞 길 (서쪽 광장과 동쪽 공원까지 이어진다)
//   서쪽 x -82~-50 지하철역 광장, 동쪽 x 54~104 공원, x 106~118 시장
export const START = [-4.2, 0, 11];
export const SITE_ENTRY = [-3.4, 0, -40];
export const HOME = { x: -28, z: -70.2, door: [-29.4, -79] };
export const PIT = { x0: -34, x1: -8, z0: -60, z1: -32 };

const BRICK = 0xa4533d;
const CREAM = 0xd9c6a5;
const GREY = 0x8e9299;
const PINKISH = 0xc08a78;
const ROOF = 0x3f8f6b; // 초록 방수 페인트
const WARM = 0xffd58a;
const DARK_GLASS = 0x33434f;

const ROT = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export function buildTown(w) {
  seed = 7;
  const signs = [];

  // 벽면 위의 한 점. along 은 벽을 따라가는 좌표, out 은 벽에서 튀어나온 거리
  const at = (face, plane, along, out) => {
    if (face === 's') return [along, plane + out];
    if (face === 'n') return [along, plane - out];
    if (face === 'e') return [plane + out, along];
    return [plane - out, along];
  };
  const panel = (face, plane, along, y, pw, ph, depth, color, out, glow = false) => {
    const [x, z] = at(face, plane, along, out);
    const side = face === 'e' || face === 'w';
    w.box(x, y, z, side ? depth : pw, ph, side ? pw : depth, color, { glow });
  };

  const windows = (face, plane, a0, a1, y0, y1) => {
    const n = Math.max(1, Math.floor((a1 - a0) / 3));
    const gap = (a1 - a0) / n;
    for (let y = y0; y < y1 - 1; y += 2.9) {
      for (let i = 0; i < n; i++) {
        const a = a0 + gap * (i + 0.5);
        const on = rnd() < 0.42;
        panel(face, plane, a, y + 1, 1.5, 1.5, 0.1, 0xe9e4da, 0.02);
        panel(face, plane, a, y + 1, 1.28, 1.28, 0.1, on ? WARM : DARK_GLASS, 0.05, on);
        if (rnd() < 0.2) panel(face, plane, a + 0.2, y - 0.15, 0.9, 0.6, 0.5, 0xdadcd8, 0.3); // 실외기
      }
    }
  };

  const building = (x0, x1, z0, z1, h, color, faces, { shops = false, tank = true } = {}) => {
    const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    w.box(cx, h / 2, cz, x1 - x0, h, z1 - z0, color, { solid: true });
    w.box(cx, h + 0.06, cz, x1 - x0 - 0.5, 0.12, z1 - z0 - 0.5, ROOF);
    for (const [px, pz, pw, pd] of [[cx, z0 + 0.15, x1 - x0, 0.3], [cx, z1 - 0.15, x1 - x0, 0.3], [x0 + 0.15, cz, 0.3, z1 - z0], [x1 - 0.15, cz, 0.3, z1 - z0]]) {
      w.box(px, h + 0.4, pz, pw, 0.8, pd, color);
    }
    if (tank) {
      const [tx, tz] = [x0 + 2 + rnd() * (x1 - x0 - 4), z0 + 2 + rnd() * (z1 - z0 - 4)];
      w.cyl(tx, h + 1.4, tz, 0.9, 0.9, 1.6, rnd() < 0.5 ? 0x2f78b8 : 0xe0b23a);
      w.box(tx, h + 0.35, tz, 1.4, 0.7, 1.4, 0x6b6f73);
    }
    for (const f of faces) {
      const plane = { s: z1, n: z0, e: x1, w: x0 }[f];
      const [a0, a1] = f === 's' || f === 'n' ? [x0, x1] : [z0, z1];
      windows(f, plane, a0 + 0.6, a1 - 0.6, shops ? 4.6 : 1.2, h);
    }
  };

  // 가게: 유리창, 문, 차양, 그리고 비뚤어질 수 있는 간판
  const shop = (face, plane, along, width, name, bg, fg, { crooked = 0, glass = WARM } = {}) => {
    panel(face, plane, along, 1.45, width, 2.7, 0.12, 0x3a3532, 0.03);
    panel(face, plane, along - width * 0.16, 1.5, width * 0.56, 2.1, 0.12, glass, 0.07, true);
    panel(face, plane, along + width * 0.33, 1.25, width * 0.22, 2.3, 0.12, 0xf3e6c8, 0.07, true);
    const g = new THREE.Group();
    const [x, z] = at(face, plane, along, 0.24);
    g.position.set(x, 3.6, z);
    g.rotation.y = ROT[face];
    const pivot = new THREE.Group();
    g.add(pivot);
    const sw = width * 0.94;
    w.mesh(sw, 1.1, 0.2, new THREE.MeshLambertMaterial({ color: bg }), 0, 0, 0, pivot);
    const face2 = new THREE.Mesh(new THREE.PlaneGeometry(sw - 0.1, 1), new THREE.MeshBasicMaterial({ map: signTex(name, { w: 512, h: Math.round(512 / (sw - 0.1)), bg, fg }) }));
    face2.position.z = 0.11;
    pivot.add(face2);
    w.scene.add(g);
    const [fx, fz] = at(face, plane, along, 1.6);
    signs.push({ name, pivot, x: fx, z: fz, crooked });
  };

  // ---- 땅 (구덩이만 비워 둔다) ----
  const slab = (x0, x1, z0, z1, color) => w.box((x0 + x1) / 2, -4, (z0 + z1) / 2, x1 - x0, 8, z1 - z0, color, { solid: true, cam: false });
  const ASPHALT = 0x4a4f57;
  slab(-230, 250, PIT.z1, 45, ASPHALT);
  slab(PIT.x1, 250, PIT.z0, PIT.z1, 0x6d5a48);
  slab(-230, PIT.x0, PIT.z0, PIT.z1, 0x6d5a48);
  slab(-230, 250, -125, PIT.z0, ASPHALT);
  w.box(-21, -8.5, -46, 26, 1, 28, 0x54402f);

  const paint = (x0, x1, z0, z1, color, y = 0.02) => w.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, 0.03, z1 - z0, color);
  paint(-230, 250, 6, 20, 0xa39a8e);
  paint(-230, 250, -12, -6, 0xa39a8e);
  for (const z of [6.1, -6.1]) w.box(10, 0.05, z, 480, 0.1, 0.25, 0xcfc8bb);
  for (let x = -224; x < 244; x += 6) if (Math.abs(x) > 6) paint(x, x + 3, -0.12, 0.12, 0xe8d9a0);
  for (let z = -5.2; z < 5.6; z += 1.3) paint(-3.4, 3.4, z, z + 0.7, 0xeeeae0, 0.03);
  paint(-5, 5, -54, -12, 0x857f7a);
  paint(5, 31, -44, -36, 0x7c7873);
  paint(31, 36, -62, -12, 0x8b8377);
  paint(-106, 118, -70, -62, 0x77746f);
  paint(-82, -50, -62, -12, 0xb5ab9a);
  for (let x = -80; x < -50; x += 4) paint(x, x + 0.12, -62, -12, 0xa0968a, 0.035);
  for (let z = -60; z < -12; z += 4) paint(-82, -50, z, z + 0.12, 0xa0968a, 0.035);
  paint(54, 104, -62, -12, 0xc2ab86);
  paint(106, 118, -62, -12, 0x8f8a84);
  paint(-8, -5, -44, -36, 0x6d5a48, 0.03);

  // ---- 남쪽 건물 ----
  building(-50, -31, 20, 32, 13, CREAM, ['n'], { shops: true });
  building(-31, -13, 20, 31, 17, GREY, ['n'], { shops: true });
  building(-13, 7, 20, 32, 14, BRICK, ['n'], { shops: true });
  building(7, 26, 20, 30, 19, PINKISH, ['n'], { shops: true });
  building(26, 50, 20, 32, 12, GREY, ['n'], { shops: true });
  building(50, 70, 20, 31, 16, CREAM, ['n'], { shops: true });
  building(70, 88, 20, 32, 11, BRICK, ['n'], { shops: true });
  building(88, 108, 20, 30, 18, PINKISH, ['n'], { shops: true });
  building(108, 130, 20, 32, 13, GREY, ['n'], { shops: true });
  building(-70, -50, 20, 31, 15, PINKISH, ['n'], { shops: true });
  building(-88, -70, 20, 32, 12, GREY, ['n'], { shops: true });
  building(-110, -88, 20, 30, 17, BRICK, ['n'], { shops: true });
  shop('n', 20, 60, 9, '곧 여는 빵집', '#b5651d', '#fff6e4', { crooked: 1 });
  shop('n', 20, 79, 8, '아까 닫은 은행', '#2e6fb7', '#ffffff');
  shop('n', 20, 98, 9, '폐업정리 7년째', '#d3201f', '#ffd23f', { crooked: -1 });
  shop('n', 20, 118, 8, '남의 동네 부동산', '#e08b2c', '#1b1b1b');
  shop('n', 20, -60, 9, '24시간 (밤엔 쉼)', '#1f7a4d', '#ffffff', { glass: 0xe6fff0 });
  shop('n', 20, -79, 8, '잠시후 당구장', '#111111', '#7ee08a', { crooked: 1 });
  shop('n', 20, -98, 9, '대기 47번 분식', '#e2442f', '#fff3c4');
  shop('n', 20, -22, 9, '회사', '#4a5560', '#ffffff', { glass: 0xcfe4ee });
  shop('n', 20, -7, 7, '야근 커피', '#3b2a22', '#f5e3c0');
  shop('n', 20, 2, 6.4, '반듯 치과', '#ffffff', '#1f7a8c', { crooked: 1 });
  shop('n', 20, 15, 8, '포기 헬스', '#111111', '#f5c518');

  // ---- 먹자골목 ----
  building(-20, -5, -28, -12, 13, BRICK, ['s', 'e'], { shops: true });
  building(-35, -20, -28, -12, 16, CREAM, ['s'], { shops: true });
  building(-50, -35, -30, -12, 11, GREY, ['s', 'w'], { shops: true });
  building(5, 18, -36, -12, 14, CREAM, ['s', 'w', 'n'], { shops: true });
  building(18, 31, -36, -12, 12, BRICK, ['s', 'n', 'e'], { shops: true });
  building(5, 31, -62, -44, 13, PINKISH, ['s', 'w', 'e', 'n'], { shops: true });
  building(36, 52, -38, -12, 13, GREY, ['s', 'w', 'e']);
  building(36, 52, -62, -38, 15, BRICK, ['w', 'n', 'e']);
  building(118, 138, -62, -12, 22, CREAM, ['s', 'w', 'n']);
  building(-106, -82, -62, -12, 27, CREAM, ['s', 'e', 'n']);
  shop('e', -5, -17.5, 8.4, '편의점 25시', '#1f7a4d', '#ffffff', { glass: 0xe6fff0 });
  shop('e', -5, -25, 5, '세탁', '#2e6fb7', '#ffffff', { crooked: 1 });
  shop('w', 5, -16, 6, '인형뽑기', '#e2559b', '#ffffff', { glass: 0xffc7e6 });
  shop('w', 5, -23.5, 7, '참을만한 국밥', '#7a1f1a', '#ffe9b8', { crooked: -1 });
  shop('w', 5, -31.5, 7, '원조 족발', '#f5c518', '#7a1f1a');
  shop('w', 5, -49, 8, '화 푸는 노래방', '#4b2d8f', '#ffd23f', { glass: 0xc9a8ff });
  shop('s', -12, 11.5, 9, '급하면 약국', '#ffffff', '#1f7a4d', { crooked: 1 });
  shop('s', -12, 24, 8, '수평 사진관', '#1b1b1b', '#ffffff', { crooked: -1 });
  shop('s', -12, -12, 10, '느긋 부동산', '#e08b2c', '#1b1b1b');
  shop('s', -12, -27, 10, '정리정돈 문구', '#d3201f', '#ffffff');
  shop('s', -44, 12, 9, '각잡힌 세차', '#2e6fb7', '#ffffff', { crooked: 1 });
  shop('s', -44, 23, 8, '그냥 분식', '#e2442f', '#fff3c4');
  shop('n', -36, 20, 9, '오래된 철물', '#5a6664', '#ffffff');

  // ---- 집 앞 길 ----
  building(-122, -106, -86, -56, 14, GREY, ['e']);
  building(-106, -86, -86, -70, 13, BRICK, ['s'], { shops: true });
  building(-86, -67, -86, -70, 17, PINKISH, ['s'], { shops: true });
  building(-67, -50, -86, -70, 12, CREAM, ['s'], { shops: true });
  building(-50, -34.6, -56, -30, 12, BRICK, ['n', 'w']);
  building(-50, -36, -86, -70, 15, GREY, ['s'], { shops: true });
  building(-20, -4, -86, -70, 16, CREAM, ['s'], { shops: true });
  building(-4, 14, -86, -70, 14, BRICK, ['s'], { shops: true });
  building(14, 34, -86, -70, 18, GREY, ['s'], { shops: true });
  building(34, 54, -86, -70, 13, PINKISH, ['s'], { shops: true });
  building(54, 74, -86, -70, 15, BRICK, ['s'], { shops: true });
  building(74, 96, -86, -70, 12, CREAM, ['s'], { shops: true });
  building(96, 118, -86, -70, 17, GREY, ['s'], { shops: true });
  building(118, 134, -86, -62, 14, PINKISH, ['w']);
  shop('s', -70, 44, 9, '주인 잠깐 나감', '#5a6664', '#ffffff');
  shop('s', -70, 64, 9, '균형 잡힌 액자', '#1b1b1b', '#f5c518', { crooked: -1 });
  shop('s', -70, 85, 10, '1+1 안 되는 마트', '#f5c518', '#1b1b1b');
  shop('s', -70, 107, 9, '부재중 치킨', '#e2442f', '#ffffff', { crooked: 1 });
  shop('s', -70, -58, 8, '마음수련 헬스', '#2f5d57', '#ffffff');
  shop('s', -70, -76, 9, '거의 다 온 꽃집', '#e2559b', '#ffffff', { crooked: 1 });
  shop('s', -70, -96, 9, '반만 여는 서점', '#3b2a22', '#f5e3c0');
  shop('s', -70, 22, 9, '제자리 이사', '#2f5d57', '#ffffff', { crooked: -1 });
  shop('s', -70, 5, 9, '새벽 슈퍼', '#f5c518', '#1b1b1b');
  shop('s', -70, -12, 9, '균형 필라테스', '#f3d9e2', '#7a2f4f', { crooked: 1 });
  shop('s', -70, -43, 8, '코인 빨래', '#2e8fb7', '#ffffff');

  buildHome(w, windows);
  buildSiteFence(w, building);
  buildStreet(w);
  buildOutskirts(w, board);

  // 먹자골목 북쪽 끝은 공사로 막혀 있다
  w.box(0, 1, -54.4, 10, 2, 0.4, 0xe8762c, { solid: true });
  for (let i = -2; i <= 2; i++) w.box(i * 2, 1, -54.17, 0.9, 2, 0.06, 0xf6f1e6, { rz: 0.5 });
  w.collider(-5, 5, 0, 8, -62, -54.6, false);
  w.box(0, 0.3, -58, 8, 0.8, 5, 0x6d5a48);
  w.box(1, 1.6, -58, 2.6, 1.6, 2.2, 0xf2b01e);
  w.box(-0.6, 3, -58, 0.5, 3.4, 0.5, 0xf2b01e, { rz: 0.7 });
  w.box(-2.6, 2.6, -58, 0.45, 3, 0.45, 0xf2b01e, { rz: -0.5 });
  board(w, '공사 중\n돌아가세요', 0, 2.75, -54.1, 4.4, 1.5, '#f5c518', '#1b1b1b');
  w.box(0, 2, -54.3, 0.2, 2, 0.2, 0x3a3f3d);

  // 동네 끝의 보이지 않는 벽
  w.collider(-106, -105.2, -1, 30, -62, 21, false);
  w.collider(125.2, 126, -1, 30, -62, 21, false);
  w.collider(-107, 120, -1, 30, -88, -86, false);
  w.collider(-107, 127, -1, 30, 20, 21, false);

  // 멀리 보이는 동네
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + rnd() * 0.1;
    const r = rnd() * 40;
    const [x, z, h] = [10 + Math.cos(a) * (165 + r), -30 + Math.sin(a) * (100 + r), 11 + rnd() * 24];
    w.box(x, h / 2, z, 9 + rnd() * 8, h, 9 + rnd() * 8, [0x7d6f7c, 0x8c7a80, 0x6f6878][i % 3], { ry: a });
    for (let k = 0; k < 3; k++) w.box(x + (10 - x) * 0.04, 3 + rnd() * h * 0.8, z + (-30 - z) * 0.07, 1.6, 1.2, 1.6, WARM, { glow: true });
  }
  return signs;
}

export function board(w, text, x, y, z, bw, bh, bg, fg, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: signTex(text, { w: 384, h: Math.round((384 * bh) / bw), bg, fg }) }));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  w.scene.add(m);
  return m;
}

function buildHome(w, windows) {
  const H = 12;
  // 4층 빌라. 옥상이 목적지다.
  w.box(-28, H / 2, -79, 16, H, 14, BRICK, { solid: true });
  w.box(-28, H + 0.02, -79, 15.8, 0.06, 13.8, ROOF);
  windows('s', -72, -35.6, -30.4, 1.2, H);
  windows('s', -72, -25.6, -20.4, 1.2, H);
  for (const [x, z, pw, pd] of [[-33, -72.2, 6, 0.4], [-23, -72.2, 6, 0.4], [-28, -85.8, 16, 0.4], [-35.8, -79, 0.4, 14], [-20.2, -79, 0.4, 14]]) {
    w.box(x, H + 0.5, z, pw, 1, pd, 0xb96a52, { solid: true, cam: false });
  }
  w.collider(-36, -20, H, H + 12, -86.2, -85.8, false);
  // 옥탑방
  w.box(-33, H + 1.5, -79, 5, 3, 6, CREAM, { solid: true });
  w.box(-33, H + 3.1, -79, 5.8, 0.2, 6.8, 0x2f78b8);
  w.box(-30.46, H + 1.15, -79, 0.12, 2.2, 1.2, 0x6b3f2a);
  w.box(-30.4, H + 1.2, -78.6, 0.1, 0.14, 0.14, WARM, { glow: true });
  w.box(-30.46, H + 1.7, -77.2, 0.12, 1, 1.1, WARM, { glow: true });
  w.box(-30.4, H + 2.6, -79, 0.3, 0.2, 0.5, 0xfff3c4, { glow: true });
  board(w, '우리 집', -30.38, H + 2.62, -80.3, 1.3, 0.5, '#fffdf6', '#1b231d', Math.PI / 2);
  // 평상과 빨랫줄
  w.box(-24.5, H + 0.35, -81, 3.2, 0.14, 2.2, 0xb88a55, { solid: true, cam: false });
  for (const [x, z] of [[-26, -80], [-23, -80], [-26, -82], [-23, -82]]) w.box(x, H + 0.15, z, 0.14, 0.4, 0.14, 0x7a5a35);
  for (const x of [-27, -21.5]) w.box(x, H + 1.2, -84, 0.08, 2.4, 0.08, 0x8b8f92);
  w.box(-24.25, H + 2.3, -84, 5.5, 0.03, 0.03, 0xffffff);
  [0xffffff, 0x2e6fb7, 0xe2442f, 0xf5c518].forEach((c, i) => w.box(-26 + i * 1.2, H + 1.8, -84, 0.8, 1, 0.04, c));
  // 바닥 안내
  w.box(-28, 0.04, -67.6, 3, 0.03, 1.4, 0xf5c518);
}

// 공사장 가림막. 입구는 먹자골목 쪽, 출구는 집 앞 길 쪽.
function buildSiteFence(w) {
  const run = (x0, x1, z0, z1) => {
    const along = x1 - x0 > z1 - z0;
    const n = Math.round((along ? x1 - x0 : z1 - z0) / 2);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const x = along ? x0 + (x1 - x0) * t : x0;
      const z = along ? z0 : z0 + (z1 - z0) * t;
      w.box(x, 1.4, z, along ? 1.96 : 0.16, 2.8, along ? 0.16 : 1.96, i % 2 ? 0xe9e4da : 0xe8762c);
    }
    w.collider(x0 - 0.15, (along ? x1 : x0) + 0.15, 0, 9, z0 - 0.15, (along ? z0 : z1) + 0.15, false);
  };
  run(-5, -5, -36, -28);
  run(-5, -5, -62, -44);
  run(-34, -5, -30, -30);
  run(-34, -31, -61, -61);
  run(-21, -5, -61, -61);
  w.collider(-34.6, -34, -8, 9, -61, -30, false);
  board(w, '안전제일', -4.85, 2.2, -33, 3.4, 0.9, '#1f7a4d', '#ffffff', Math.PI / 2);
  board(w, '지름길 아님', -4.85, 2.2, -47, 3.4, 0.9, '#d3201f', '#ffffff', Math.PI / 2);
  // 골조
  for (const [x, z] of [[-32, -34], [-32, -58], [-11, -57], [-11, -34]]) w.box(x, 0, z, 0.8, 16, 0.8, 0x9aa0a3, { solid: true, cam: false });
  w.box(-21.5, 8, -34, 22, 0.7, 0.8, 0x9aa0a3);
  w.box(-32, 8, -46, 0.8, 0.7, 25, 0x9aa0a3);
}

function buildStreet(w) {
  // 정류장
  for (const x of [-14.5, -8.5]) w.box(x, 1.5, 15.6, 0.16, 3, 0.16, 0x5a6664);
  w.box(-11.5, 3.05, 15, 6.8, 0.14, 2.4, 0x2e6fb7);
  w.box(-11.5, 0.5, 15.3, 4, 0.12, 0.8, 0xb88a55);
  w.box(-11.5, 0.25, 15.3, 3.6, 0.4, 0.14, 0x5a6664);
  w.collider(-14.6, -8.4, 0, 1.2, 14.9, 15.8, false);
  w.box(-15.6, 1.7, 14.6, 0.2, 2, 1.5, 0xfff3c4, { glow: true });
  w.box(-6, 1.6, 8.2, 0.12, 3.2, 0.12, 0x5a6664);
  board(w, '막차 끊김', -6, 2.9, 8.3, 1.5, 0.6, '#2e6fb7', '#ffffff');

  // 가로등과 가로수
  for (let x = -99; x <= 121; x += 11) {
    if (Math.abs(x) < 5) continue;
    for (const [z, s] of [[7, -1], [-7, 1]]) {
      w.box(x, 2.8, z, 0.14, 5.6, 0.14, 0x3a3f3d);
      w.box(x, 5.6, z + s * 0.6, 0.14, 0.12, 1.4, 0x3a3f3d);
      w.box(x, 5.5, z + s * 1.2, 0.4, 0.14, 0.7, 0xfff0c2, { glow: true });
    }
    const tx = x + 5.5;
    if (Math.abs(tx) < 6) continue;
    for (const z of [7.4, -7.4]) {
      w.box(tx, 1.1, z, 0.3, 2.2, 0.3, 0x6b4a32, { solid: true, cam: false });
      for (const [dx, dy, dz, r] of [[0, 3, 0, 1.3], [0.7, 2.5, 0.3, 0.9], [-0.6, 3.5, -0.2, 0.9]]) {
        w.geo(new THREE.IcosahedronGeometry(r, 0).translate(tx + dx, dy, z + dz), [0xc9772e, 0xd99a35, 0xb85a2a][Math.abs(tx | 0) % 3]);
      }
    }
  }
  // 전봇대와 전선
  const poles = [[-4.4, -13.5], [-4.4, -27.5], [-4.4, -44.6], [35.4, -14], [35.4, -34], [35.4, -54], [-18, -62.6], [2, -62.6], [22, -62.6], [46, -62.7], [116, -62.7]];
  for (const [x, z] of poles) {
    w.cyl(x, 4, z, 0.14, 0.2, 8, 0x9b958c, { seg: 8 });
    w.collider(x - 0.2, x + 0.2, 0, 8, z - 0.2, z + 0.2, false);
    w.box(x, 7.4, z, 1.6, 0.12, 0.12, 0x5a5550);
    w.box(x, 6.4, z, 0.5, 0.8, 0.5, 0x767b7e);
  }
  for (const dx of [-0.7, 0, 0.7]) {
    w.box(-4.4 + dx, 7.5, -29, 0.03, 0.03, 31.4, 0x22262a);
    w.box(35.4 + dx, 7.5, -34, 0.03, 0.03, 40, 0x22262a);
    w.box(2, 7.5, -62.6 + dx, 40, 0.03, 0.03, 0x22262a);
    w.box(69, 7.5, -62.9 + dx, 94, 0.03, 0.03, 0x22262a);
  }
  // 골목 짐: 화분, 박스, 오토바이 대신 쌓인 상자
  for (const [x, z, c] of [[4.3, -20, 0xb5651d], [4.3, -27.6, 0xb5651d], [-4.3, -21.8, 0x5a6664], [4.2, -45.4, 0xc9a06a], [31.6, -20, 0xb5651d], [35.4, -27, 0xc9a06a]]) {
    w.box(x, 0.4, z, 0.8, 0.8, 0.8, c, { solid: true, cam: false });
    w.geo(new THREE.IcosahedronGeometry(0.5, 0).translate(x, 1.1, z), 0x4f7f4a);
  }
  // 골목 위 전구줄
  for (let z = -15; z > -50; z -= 8) {
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      w.geo(new THREE.IcosahedronGeometry(0.12, 0).translate(-5 + t * 10, 6 - Math.sin(t * Math.PI) * 0.9, z), 0xffdf9a, true);
    }
  }
}
