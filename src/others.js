import * as THREE from 'three';
import { canvasTex, faceTex, FONT } from './textures.js';
import { FLAG } from './net.js';

// 같은 서버의 다른 사람들. 몸의 부위마다 한 번에 그려서 100명이어도 가볍다.
const MAX = 100;
const SHOW = 85; // 이보다 멀면 안 그린다
const LABEL_NEAR = 20;
const LABEL_MAX = 24;
const SHIRTS = [0xd3201f, 0xf5a623, 0x3f9b63, 0x7d3fb0, 0xe2559b, 0x1f7a8c, 0xe9e4da, 0x5a6664, 0xe0b23a, 0x8c3b32].map((c) => new THREE.Color(c));
const SKINS = [0, 0.3, 0.65, 1].map((t) => new THREE.Color(0xf1c27d).lerp(new THREE.Color(0xe2442f), t));
const WHITE = new THREE.Color(0xffffff);

const base = new THREE.Matrix4();
const part = new THREE.Matrix4();
const out = new THREE.Matrix4();
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

function textSprite(text, { bg, fg, size = 34, h = 0.42 }) {
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `800 ${size}px ${FONT}`;
  const w = Math.ceil(probe.measureText(text).width) + 36;
  const map = canvasTex(w, 60, (g) => {
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(0, 2, w, 56, 12);
    g.fill();
    g.fillStyle = fg;
    g.font = probe.font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, 32);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, fog: false }));
  s.scale.set((h * w) / 60, h, 1);
  return s;
}

export class Others {
  constructor(scene) {
    this.scene = scene;
    this.people = new Map();
    this.time = 0;
    this.boomAt = -9;
    this.frameAt = 0;
    const lam = (o = {}) => new THREE.MeshLambertMaterial(o);
    const make = (geo, mat, shadow = false) => {
      const m = new THREE.InstancedMesh(geo, mat, MAX);
      m.frustumCulled = false;
      m.castShadow = shadow;
      m.count = 0;
      m.setColorAt(0, WHITE);
      scene.add(m);
      return m;
    };
    this.torso = make(box(0.62, 0.55, 0.38, 0, 0.68, 0), lam(), true);
    this.legs = [-0.16, 0.16].map((x) => [x, 0.42, make(box(0.24, 0.42, 0.24, 0, -0.21, 0), lam({ color: 0x27323a }), true)]);
    this.arms = [-0.42, 0.42].map((x) => [x, 0.92, make(box(0.18, 0.46, 0.18, 0, -0.23, 0), lam())]);
    this.head = make(box(0.78, 0.7, 0.7, 0, 1.31, 0), lam(), true);
    this.hair = make(box(0.84, 0.18, 0.76, 0, 1.64, -0.02), lam({ color: 0x2a1c14 }));
    this.faces = [0, 1, 2, 3].map((i) => make(new THREE.PlaneGeometry(0.78, 0.7).translate(0, 1.31, 0.352), lam({ map: faceTex(i) })));
    this.cig = make(box(0.06, 0.06, 0.3, 0.12, 1.1, 0.5), new THREE.MeshBasicMaterial());
    this.snack = make(box(0.26, 0.22, 0.22, 0.1, 1.06, 0.45), lam({ color: 0xb5651d }));
    this.all = [this.torso, this.head, this.hair, this.cig, this.snack, ...this.legs.map((l) => l[2]), ...this.arms.map((a) => a[2]), ...this.faces];
  }

  add(id, name, color) {
    this.remove(id);
    this.people.set(id, {
      name, shirt: SHIRTS[color % SHIRTS.length], ready: false, gone: false, flags: FLAG.ground,
      pos: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, span: 0.1, at: 0,
      yaw: 0, yawTo: 0, walk: id, amp: 0, air: 0, label: null, bubble: null, bubbleT: 0,
    });
  }

  dispose(sprite) {
    if (!sprite) return;
    this.scene.remove(sprite);
    sprite.material.map.dispose();
    sprite.material.dispose();
  }

  remove(id) {
    const o = this.people.get(id);
    if (!o) return;
    this.dispose(o.label);
    this.dispose(o.bubble);
    this.people.delete(id);
  }

  clear() { for (const id of [...this.people.keys()]) this.remove(id); }

  move(id, x, y, z, yaw, flags) {
    const o = this.people.get(id);
    if (!o) return;
    const jump = !o.ready || Math.hypot(x - o.pos.x, z - o.pos.z) > 14;
    o.to.set(x, y, z);
    if (jump) { o.pos.copy(o.to); o.yaw = yaw; }
    o.from.copy(o.pos);
    // 소식이 뜸하게 오는 먼 사람은 그만큼 천천히 이어 준다
    o.span = Math.min(0.7, Math.max(0.11, (this.time - o.at) * 1.05));
    if (o.span > 0.65) o.span = 0.15;
    o.at = this.time;
    o.t = 0;
    o.yawTo = yaw;
    o.flags = flags;
    o.ready = true;
    if (!(flags & FLAG.exploding)) o.gone = false;
  }

  bubble(o, text) {
    this.dispose(o.bubble);
    o.bubble = textSprite(text, { bg: '#fffdf6', fg: '#1b231d', size: 38, h: 0.62 });
    o.bubbleT = 3.2;
    this.scene.add(o.bubble);
  }
  say(id, text) {
    const o = this.people.get(id);
    if (o && text) this.bubble(o, text);
  }

  // 창을 덮어둔 사이에 온 소식은 터뜨리지 않는다. 돌아왔을 때 한꺼번에 터진다
  near(o, game, r) { return performance.now() - this.frameAt < 500 && o?.ready && o.pos.distanceTo(game.player.pos) < r; }

  // 포기한 사람은 터지고, 다시 출발할 때까지 안 보인다
  boom(id, game) {
    const o = this.people.get(id);
    if (this.near(o, game, 90)) {
      game.fx.explode(o.pos.x, o.pos.y + 0.8, o.pos.z);
      if (this.near(o, game, 40) && this.time - this.boomAt > 1.5) {
        this.boomAt = this.time;
        game.sfx.boom();
        game.shake(0.35);
      }
    }
    if (o) o.gone = true;
  }
  cheer(id, game) {
    const o = this.people.get(id);
    if (this.near(o, game, 60)) game.fx.confetti(o.pos.x, o.pos.y + 1, o.pos.z);
  }

  // me: 내 말풍선을 붙일 자리
  update(dt, game) {
    this.time += dt;
    this.frameAt = performance.now();
    const cam = game.camera.position;
    let n = 0;
    const moods = [0, 0, 0, 0];
    let cigs = 0;
    let snacks = 0;
    const close = [];
    for (const o of this.people.values()) {
      const shown = o.ready && !o.gone;
      if (shown) {
        o.t = Math.min(1, o.t + dt / o.span);
        o.pos.lerpVectors(o.from, o.to, o.t);
        const diff = ((o.yawTo - o.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        o.yaw += diff * Math.min(1, dt * 12);
      }
      const d = o.pos.distanceTo(cam);
      if (o.bubble) {
        o.bubbleT -= dt;
        o.bubble.visible = shown && d < 40;
        o.bubble.position.set(o.pos.x, o.pos.y + 2.65, o.pos.z);
        if (o.bubbleT <= 0) { this.dispose(o.bubble); o.bubble = null; }
      }
      if (shown && d < LABEL_NEAR) close.push([d, o]);
      else if (o.label) o.label.visible = false;
      if (!shown || d > SHOW) continue;

      const f = o.flags;
      const walking = (f & FLAG.moving) && (f & FLAG.ground);
      const ease = Math.min(1, dt * 12);
      o.amp += ((walking ? 0.6 : 0) - o.amp) * ease;
      o.air += ((f & FLAG.ground ? 0 : 1) - o.air) * ease;
      if (walking) o.walk += dt * 11;
      const sw = Math.sin(o.walk) * o.amp;
      const mood = f & 3;
      base.makeRotationY(o.yaw).setPosition(o.pos.x, o.pos.y, o.pos.z);
      if (f & FLAG.drunk) base.multiply(part.makeRotationZ(Math.sin(this.time * 3 + o.walk) * 0.14));
      for (const m of [this.torso, this.head, this.hair]) m.setMatrixAt(n, base);
      this.torso.setColorAt(n, o.shirt);
      this.head.setColorAt(n, SKINS[mood]);
      const limb = ([x, y, mesh], rot) => {
        part.makeRotationX(rot).setPosition(x, y, 0);
        mesh.setMatrixAt(n, out.multiplyMatrices(base, part));
      };
      limb(this.legs[0], sw - o.air * 0.5);
      limb(this.legs[1], -sw + o.air * 0.6);
      limb(this.arms[0], -sw - o.air * 2.4);
      limb(this.arms[1], sw - o.air * 2.4);
      this.arms[0][2].setColorAt(n, o.shirt);
      this.arms[1][2].setColorAt(n, o.shirt);
      this.faces[mood].setMatrixAt(moods[mood], base);
      this.faces[mood].setColorAt(moods[mood]++, SKINS[mood]);
      if (f & FLAG.cig) {
        this.cig.setMatrixAt(cigs++, base);
        if (Math.random() < dt * 5) game.fx.smoke(o.pos.x, o.pos.y + 1.5, o.pos.z, 0.24);
      }
      if (f & FLAG.snack) this.snack.setMatrixAt(snacks++, base);
      if ((f & FLAG.exploding) && Math.random() < dt * 20) game.fx.smoke(o.pos.x, o.pos.y, o.pos.z, 0.45);
      n++;
    }
    // 가까운 사람만 이름표를 단다
    close.sort((a, b) => a[0] - b[0]);
    close.forEach(([, o], i) => {
      if (i < LABEL_MAX && !o.label) {
        o.label = textSprite(o.name, { bg: 'rgba(27,35,29,0.72)', fg: '#ffffff' });
        this.scene.add(o.label);
      }
      if (o.label) {
        o.label.visible = i < LABEL_MAX;
        o.label.position.set(o.pos.x, o.pos.y + 2.1, o.pos.z);
      }
    });
    for (const m of this.all) m.count = n;
    this.faces.forEach((m, i) => { m.count = moods[i]; });
    this.cig.count = cigs;
    this.snack.count = snacks;
    for (const m of this.all) {
      if (!m.count) continue;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }

    const me = this.me;
    if (me?.bubble) {
      me.bubbleT -= dt;
      const p = game.player.pos;
      me.bubble.position.set(p.x, p.y + 2.5, p.z);
      if (me.bubbleT <= 0) { this.dispose(me.bubble); me.bubble = null; }
    }
  }

  sayMine(text) {
    this.me ??= { bubble: null, bubbleT: 0 };
    this.bubble(this.me, text);
  }
}
