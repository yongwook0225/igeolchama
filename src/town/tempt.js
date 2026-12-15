import * as THREE from 'three';
import { COST, TEMPT } from '../config.js';
import { bake } from '../world.js';
import { canvasTex } from '../textures.js';
import { board } from './map.js';

export const person = (shirt, pants, hair, x = 0, z = 0) => [
  [x - 0.14, 0.32, z, 0.22, 0.64, 0.24, pants], [x + 0.14, 0.32, z, 0.22, 0.64, 0.24, pants],
  [x, 0.98, z, 0.6, 0.7, 0.36, shirt], [x - 0.39, 1, z, 0.16, 0.62, 0.2, shirt], [x + 0.39, 1, z, 0.16, 0.62, 0.2, shirt],
  [x, 1.62, z, 0.52, 0.56, 0.5, 0xf1c27d], [x, 1.88, z - 0.03, 0.58, 0.16, 0.56, hair],
];

// 흡연 구역과 포장마차. 지나가면 발이 느려지고, 손을 대면 빨라지는 대신 인내심이 탄다.
export class Temptations {
  constructor(world) {
    this.time = 0;
    this.spots = [
      { key: 'smoke', x: -3.2, z: -18.5, r: 6.5, prompt: '꾹 눌러서 한 대만', say: '담배 냄새. 발이 느려진다' },
      { key: 'eat', x: 2.6, z: -33, r: 6.5, prompt: '꾹 눌러서 한 입에 한 잔만', say: '닭꼬치 냄새. 발이 안 떨어진다' },
    ];
    this.buildSmokers(world);
    this.buildCart(world);
    this.reset();
  }

  buildSmokers(w) {
    const g = bake([
      ...person(0x5a6664, 0x2b3036, 0x1f1a17, -3.9, -17.6),
      ...person(0x8c3b32, 0x3a4450, 0x2a1c14, -3.7, -19.6),
    ]);
    w.scene.add(g);
    w.collider(-4.4, -3.3, 0, 1.9, -20, -17.2, false);
    this.mouths = [[-3.5, -17.5], [-3.3, -19.5]];
    for (const [x, z] of this.mouths) {
      w.box(x + 0.05, 1.56, z, 0.3, 0.06, 0.06, 0xffffff);
      w.box(x + 0.22, 1.56, z, 0.06, 0.07, 0.07, 0xff5a1f, { glow: true });
    }
    // 거대한 담배 모양 재떨이
    w.cyl(-3.5, 0.5, -21.3, 0.36, 0.36, 1, 0xd98a3a);
    w.cyl(-3.5, 1.5, -21.3, 0.36, 0.36, 1, 0xf7f5ee);
    w.cyl(-3.5, 2.06, -21.3, 0.37, 0.37, 0.14, 0xff5a1f, { glow: true });
    w.collider(-3.9, -3.1, 0, 2.1, -21.7, -20.9, false);
  }

  buildCart(w) {
    const [x, z] = [3.4, -33];
    w.box(x, 0.55, z, 1.7, 1.1, 4, 0xc23a22, { solid: true, cam: false });
    w.box(x, 1.14, z, 2, 0.1, 4.3, 0xe8c99a);
    for (const pz of [-1.9, 1.9]) w.box(x + 0.7, 1.9, z + pz, 0.1, 2.4, 0.1, 0x5a5550);
    const stripes = canvasTex(256, 64, (g) => {
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff6e4' : '#e2442f'; g.fillRect(i * 32, 0, 32, 64); }
    });
    const roof = w.mesh(4.8, 0.12, 2.6, new THREE.MeshLambertMaterial({ map: stripes }), x - 0.2, 3.05, z);
    roof.rotation.set(0, Math.PI / 2, 0);
    board(w, '딱 한 잔만', x - 0.88, 0.6, z, 2.8, 0.7, '#1b1b1b', '#ffd23f', -Math.PI / 2);
    w.box(x - 0.4, 2.7, z, 0.3, 0.3, 0.3, 0xfff0c2, { glow: true });
    // 소주병과 닭꼬치
    for (let i = 0; i < 4; i++) w.cyl(x + 0.4, 1.45, z - 1.6 + i * 0.35, 0.07, 0.11, 0.5, 0x3fa35c, { seg: 8 });
    this.skewers = new THREE.Group();
    this.skewers.position.set(x - 0.2, 1.7, z + 0.7);
    for (let i = 0; i < 3; i++) {
      const s = bake([[0, 0, 0, 0.05, 1.3, 0.05, 0xe8c99a], [0, 0.1, 0, 0.26, 0.24, 0.26, 0xb5651d], [0, 0.38, 0, 0.26, 0.24, 0.26, 0x9a4f16], [0, 0.62, 0, 0.22, 0.2, 0.22, 0xb5651d]]);
      s.position.set(Math.cos(i * 2.1) * 0.35, 0, Math.sin(i * 2.1) * 0.35);
      this.skewers.add(s);
    }
    w.scene.add(this.skewers);
    const cook = bake(person(0xf1f3f0, 0x2b3036, 0x5a4a42, x + 1.3, z));
    w.scene.add(cook);
  }

  reset() {
    this.boost = 0;
    this.emit = 0;
    this.sfxT = 0;
    this.active = null;
    this.drink = 0;
    for (const s of this.spots) { s.inside = false; s.touched = false; }
  }

  indulge(spot, dt, game) {
    const smoke = spot.key === 'smoke';
    const { player, fx, stats } = game;
    const p = player.pos;
    spot.touched = true;
    this.now = spot.key;
    this.boost = TEMPT.boostLinger;
    game.vitals.patience -= (smoke ? COST.smokePerSec : COST.eatPerSec) * dt;
    game.addBp(COST.indulgeBpPerSec * dt);
    stats.did[smoke ? 'smoke' : 'eat'] += dt;
    if (this.puff) {
      if (smoke) { fx.smoke(p.x, p.y + 1.6, p.z, 0.3); fx.smoke(p.x, p.y + 1.5, p.z, 0.22); }
      else fx.burst(p.x, p.y + 1.3, p.z, [0xb5651d, 0xe8c99a], 3, 1.6, 0.1);
    }
    if (this.active !== spot.key) game.ui.toast(smoke ? '딱 한 대만. 인내심이 타는 중' : '딱 한 입만. 인내심이 녹는 중', 'bad');
    this.sfxT -= dt;
    if (this.sfxT <= 0) {
      this.sfxT = smoke ? 0.5 : 0.22;
      if (smoke) game.sfx.puff(); else game.sfx.munch();
    }
    if (!smoke) {
      this.drink += dt;
      if (this.drink > TEMPT.drunkAfter && player.invertT <= 0) {
        game.ui.flash('한 잔 했다', '왼쪽이 오른쪽입니다', 'odd');
        game.sfx.invert();
      }
      if (this.drink > TEMPT.drunkAfter) player.invertT = TEMPT.drunkSec;
    }
  }

  update(dt, game) {
    this.time += dt;
    this.skewers.rotation.y = this.time * 1.2;
    const { player, fx } = game;
    const p = player.pos;
    this.active = this.now; // 지난 스텝에 손댄 것
    this.now = null;
    player.cig.visible = this.active === 'smoke';
    player.snack.visible = this.active === 'eat';
    this.emit -= dt;
    this.puff = this.emit <= 0;
    if (this.puff) {
      this.emit = 0.1;
      if (p.z < 10 && p.z > -62) {
        const m = this.mouths[Math.random() < 0.5 ? 0 : 1];
        if (Math.random() < 0.6) fx.smoke(m[0] + 0.3, 1.7, m[1], 0.26);
        if (Math.random() < 0.5) fx.smoke(3.2, 2, -32.3, 0.24);
      }
    }
    for (const s of this.spots) {
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      const inside = d < s.r && p.y < 3;
      if (inside !== s.inside) {
        s.inside = inside;
        if (inside) { game.see(s.key); game.ui.toast(s.say); s.entry = p.clone(); }
        else if (!s.touched && s.entry.distanceTo(p) > s.r) game.endure(s.key, s.key === 'smoke' ? '안 피우고 지나왔다' : '안 먹고 지나왔다');
      }
      if (!inside) continue;
      game.mods.speed = Math.min(game.mods.speed, TEMPT.slow);
      if (!(this.active === s.key)) game.addBp(COST.resistBpPerSec * dt);
      game.offer(d + 1.5, s.prompt, (step) => this.indulge(s, step, game), true);
    }
    this.boost -= dt;
    if (this.boost > 0) game.mods.speed = TEMPT.boost;
  }
}
