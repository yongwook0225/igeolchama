import * as THREE from 'three';
import { COST, SITE } from '../config.js';
import { lam } from '../world.js';
import { canvasTex } from '../textures.js';
import { PIT, SITE_ENTRY } from './map.js';

// [종류, x, 윗면 y, z, 폭, 깊이]
const LAYOUT = [
  ['steel', -10.9, 0, -40, 2.6, 2.6],
  ['plank', -14.6, 0.2, -41.3, 2.5, 2.2],
  ['box', -18.5, 0.8, -40.6, 3, 2.6],
  ['plank', -22.4, 1, -42.8, 2.4, 2.3],
  ['plank', -21.6, 1.1, -46.8, 2.4, 2.3],
  ['box', -24.6, 1.3, -50.8, 3.2, 3],
  ['plank', -28, 1, -54, 2.3, 2.3],
  ['steel', -26.4, 0.6, -57.6, 2, 2],
];

// 공사장 지름길. 널빤지는 밟으면 0.3초 뒤에 꺼진다.
export class Site {
  constructor(world) {
    const wood = canvasTex(128, 128, (g) => {
      g.fillStyle = '#d9b27a';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#b58a52';
      for (let i = 1; i < 5; i++) g.fillRect(i * 26, 0, 3, 128);
      g.strokeStyle = '#7a5528';
      g.lineWidth = 3;
      for (const l of [[8, 30, 60, 44, 52, 84, 92, 120], [60, 44, 120, 34], [52, 84, 12, 100]]) {
        g.beginPath();
        g.moveTo(l[0], l[1]);
        for (let i = 2; i < l.length; i += 2) g.lineTo(l[i], l[i + 1]);
        g.stroke();
      }
    });
    this.plats = LAYOUT.map(([type, x, top, z, pw, pd]) => {
      const plank = type === 'plank';
      const h = plank ? 0.2 : type === 'box' ? 1.6 : 0.5;
      const mat = plank ? new THREE.MeshLambertMaterial({ map: wood, transparent: true }) : lam(type === 'box' ? 0x2e6fb7 : 0x9aa0a3);
      const mesh = world.mesh(pw, h, pd, mat, x, top - h / 2, z);
      if (!plank) world.box(x, (top - h - 8) / 2, z, 0.5, top - h + 8, 0.5, 0x7b7f82);
      const col = world.collider(x - pw / 2, x + pw / 2, top - h, top, z - pd / 2, z + pd / 2, false);
      return { plank, x, top, z, h, size: pw, mesh, col, t: -1 };
    });
    this.reset();
  }

  reset() {
    this.time = 0;
    this.entered = false;
    this.plats.forEach((p) => this.restore(p));
  }

  restore(p) {
    p.t = -1;
    p.col.enabled = true;
    p.mesh.position.set(p.x, p.top - p.h / 2, p.z);
    p.mesh.material.opacity = 1;
  }

  update(dt, game) {
    this.time += dt;
    const { player } = game;
    const p = player.pos;
    if (p.x > 0 || p.z > -28 || p.z < -64) return;
    for (const q of this.plats) if (q.plank) this.updatePlank(q, player.grounded && player.ground === q.col, dt, game);

    const inPit = p.x < PIT.x1 && p.x > PIT.x0 && p.z < PIT.z1 && p.z > PIT.z0;
    if (inPit && !this.entered) {
      this.entered = true;
      game.see('site');
      game.stats.did.shortcut++;
      game.ui.toast('지름길 아니라고 써 있었는데');
    }
    if (this.entered && p.z < PIT.z0 - 0.5 && player.grounded) {
      this.entered = false;
      game.ui.toast('공사장을 빠져나왔다', 'good');
    }
    if (p.y < SITE.killY) {
      game.sfx.fall();
      game.shake(0.3);
      game.stats.fall(game.place);
      game.hurt(COST.fall);
      game.ui.flash('추락', `오늘 ${game.stats.falls}번째`);
      this.plats.forEach((q) => this.restore(q));
      this.entered = false;
      game.teleport(SITE_ENTRY);
    }
  }

  updatePlank(q, on, dt, game) {
    if (q.t < 0) {
      if (!on) return;
      q.t = 0;
      game.sfx.tick(true);
    }
    q.t += dt;
    if (q.col.enabled) {
      q.mesh.position.x = q.x + Math.sin(this.time * 90) * 0.05;
      if (q.t >= SITE.vanishDelay) {
        q.col.enabled = false;
        game.sfx.vanish();
        game.fx.burst(q.x, q.top, q.z, [0xd9b27a, 0xb58a52], 12, 3, 0.22);
      }
      return;
    }
    q.mesh.position.y -= dt * 9;
    q.mesh.material.opacity = Math.max(0, 1 - (q.t - SITE.vanishDelay) * 4);
    const p = game.player.pos;
    const clear = Math.abs(p.x - q.x) > q.size || Math.abs(p.z - q.z) > q.size || p.y > q.top;
    if (q.t > SITE.vanishDelay + SITE.respawn && clear) this.restore(q);
  }
}
