import * as THREE from 'three';
import { CAMERA, COST, EMOTES, PHONE_DELAY, VITALS } from './config.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { Fx } from './fx.js';
import { World } from './world.js';
import { Player } from './player.js';
import { UI } from './ui.js';
import { Annoyance } from './annoyance.js';
import { Stats } from './stats.js';
import { hideResult, showResult } from './result.js';
import { device } from './touch.js';
import { canvasTex } from './textures.js';
import { Net } from './net.js';
import { Others } from './others.js';
import { buildTown, HOME, PIT, START } from './town/map.js';
import { MARKET, PARK, PLAZA } from './town/outskirts.js';
import { BreadQueue, ParkLife, Pigeons, Preacher } from './town/outskirts-life.js';
import { Street } from './town/street.js';
import { Crooked } from './town/crooked.js';
import { Temptations } from './town/tempt.js';
import { Cat, ClawMachine, SlowWalkers } from './town/locals.js';
import { Site } from './town/site.js';
import { Elevator } from './town/elevator.js';

const STEP = 1 / 60;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');
const { clamp, degToRad, radToDeg } = THREE.MathUtils;
const HAZE = 0xd79a86;

const $stage = document.getElementById('stage');

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(HAZE, 42, 165);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 320);
    this.cam = { yaw: 0, pitch: CAMERA.pitch, dist: CAMERA.dist, focus: new THREE.Vector3(), dragT: 0 };
    this.buildSky();

    this.input = new Input();
    this.sfx = new Sfx();
    this.ui = new UI();
    this.fx = new Fx(this.scene);
    const w = (this.world = new World(this.scene));
    const signs = buildTown(w);
    this.street = new Street(w);
    this.crooked = new Crooked(w, signs);
    this.things = [
      new Temptations(w), this.street, this.crooked, new SlowWalkers(w), new Cat(w), new ClawMachine(w),
      new Pigeons(w), new Preacher(w), new ParkLife(w), new BreadQueue(w), new Site(w), new Elevator(w),
    ];
    this.others = new Others(this.scene);
    this.net = new Net(this);
    w.flush();
    this.player = new Player(this.scene);

    this.state = 'title'; // title | playing | exploding | won | result
    this.pressed = new Set();
    this.mods = { speed: 1 };
    this.stats = new Stats();
    this.annoy = new Annoyance(this);
    this.place = 0;
    this.vitals = { patience: 100, bp: VITALS.bpBase };
    this.shakeAmt = 0;
    this.clock = 0;
    this.player.reset(START);
    this.input.onPress((code) => this.onPress(code));
    this.bindLook();
    new ResizeObserver(() => this.resize()).observe($stage); // 창 크기뿐 아니라 배너가 접힐 때도 맞춘다
    this.resize();
  }

  // 해 질 녘 하늘과 빛
  buildSky() {
    const map = canvasTex(8, 256, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 256);
      [[0, '#24405f'], [0.3, '#4d6d8a'], [0.42, '#c98f8a'], [0.49, '#f3b27c'], [0.53, '#d79a86'], [1, '#d79a86']].forEach(([a, c]) => gr.addColorStop(a, c));
      g.fillStyle = gr;
      g.fillRect(0, 0, 8, 256);
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(250, 24, 16), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }));
    this.sun = new THREE.DirectionalLight(0xffc08a, 1.9);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
    this.sun.shadow.bias = -0.0015;
    this.scene.add(this.sky, new THREE.HemisphereLight(0xffe3d2, 0x56607a, 2.1), this.sun, this.sun.target);
  }

  resize() {
    const w = $stage.clientWidth || 1;
    const h = $stage.clientHeight || 1;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, device.touch ? 1.5 : 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // 세로 화면에서는 좌우가 잘리지 않도록 시야각을 넓힌다
    this.camera.fov = clamp(radToDeg(2 * Math.atan(Math.tan(degToRad(24)) / this.camera.aspect)), 60, 82);
    this.camera.updateProjectionMatrix();
  }

  // 화면을 끌면 둘러본다
  bindLook() {
    let id = null;
    let x = 0;
    let y = 0;
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing' || id !== null) return;
      id = e.pointerId;
      x = e.clientX;
      y = e.clientY;
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const k = e.pointerType === 'touch' ? 0.0068 : 0.0052;
      this.cam.yaw -= (e.clientX - x) * k;
      this.cam.pitch = clamp(this.cam.pitch + (e.clientY - y) * k * 0.7, CAMERA.pitchMin, CAMERA.pitchMax);
      this.cam.dragT = 1.2;
      x = e.clientX;
      y = e.clientY;
    });
    const end = (e) => { if (e.pointerId === id) id = null; };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  }

  start() {
    hideResult();
    this.sfx.unlock();
    this.stats = new Stats();
    this.vitals = { patience: 100, bp: VITALS.bpBase };
    this.place = 0;
    this.beatT = 1;
    this.steamT = 0;
    this.shakeAmt = 0;
    this.phone = { n: 1, t: PHONE_DELAY };
    this.pressed.clear();
    this.input.clear();
    this.pads?.reset();
    this.input.captureKeys = true;
    this.things.forEach((t) => t.reset());
    if (this.net.on) this.crooked.sync(this.net.level);
    this.sayT = 0;
    this.annoy.reset();
    this.ui.clear();
    this.fx.clear();
    // 여럿이 한 점에 겹쳐 서지 않게 정류장 앞에 흩어 놓는다
    this.player.reset([START[0] + 0.5 + Math.random() * 7, 0, START[2] + (Math.random() - 0.5) * 3]);
    Object.assign(this.cam, { yaw: 0, pitch: CAMERA.pitch, dragT: 0 });
    this.snapCamera();
    this.state = 'playing';
    document.getElementById('title').hidden = true;
    document.getElementById('hud').hidden = false;
    document.activeElement?.blur();
    this.ui.toast('퇴근했다. 집에 가자.');
  }

  // ---- 동네의 물건들이 쓰는 공용 동작 ----
  // 손댈 수 있는 것 중 가장 가까운 하나만 E에 걸린다
  offer(dist, text, fn, hold = false) {
    if (!this.best || dist < this.best.dist) this.best = { dist, text, fn, hold };
  }
  see(key) { this.stats.seen.add(key); }
  endure(key, text) {
    if (this.stats.endured.has(key)) return;
    this.stats.endured.add(key);
    this.heal(COST.endured);
    this.sfx.zone();
    this.ui.toast(`${text}. 인내심 +${COST.endured}`, 'good');
  }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, calmMotion.matches ? a * 0.2 : a); }
  heal(n) { this.vitals.patience = Math.min(100, this.vitals.patience + n); }
  addBp(n) {
    this.vitals.bp = Math.min(VITALS.bpMax, this.vitals.bp + n);
    this.stats.rage(this.place, n);
    this.stats.maxBp = Math.max(this.stats.maxBp, this.vitals.bp);
  }
  hurt({ patience, bp }) {
    this.vitals.patience -= patience;
    this.addBp(bp);
  }
  teleport(p) {
    this.player.place(p);
    this.player.locked = false;
    this.snapCamera();
  }

  // 휴대폰 알림. 확인할수록 늘어난다.
  tapPhone() {
    if (this.state !== 'playing') return;
    this.stats.did.phone++;
    this.phone.n++;
    this.hurt(COST.phone);
    this.sfx.ding();
    this.ui.toast(this.phone.n === 2 ? '새 알림 없음. 나왔더니 2가 됐다' : `또 없음. 이제 ${this.phone.n}이다`, 'bad');
  }

  // 채팅 대신 정해진 말을 머리 위에 띄운다
  say(n) {
    if (!EMOTES[n] || this.state !== 'playing' || this.clock < this.sayT) return;
    this.sayT = this.clock + 1;
    this.others.sayMine(EMOTES[n]);
    this.net.action('emote', n);
    this.sfx.pop();
  }

  // 서버를 고르는 첫 화면으로
  toTitle() {
    hideResult();
    this.net.leave();
    this.state = 'title';
    this.player.group.visible = false;
    this.player.blob.visible = false;
    document.getElementById('title').hidden = false;
    dispatchEvent(new Event('title'));
  }

  onPress(code) {
    if (code === 'KeyM') this.toggleMute();
    if (this.state === 'result' && code === 'KeyR' && performance.now() > this.resultAt + 400) { this.start(); return; }
    if (this.state !== 'playing') return;
    this.pressed.add(code);
    if (code === 'Space') this.player.pressJump();
    const say = /^(?:Digit|Numpad)([1-8])$/.exec(code);
    if (say) { this.say(say[1] - 1); return; }
    if (code === 'Escape') this.ui.toast('퇴근길에 일시정지는 없습니다');
    this.annoy.press();
  }

  toggleMute() {
    this.sfx.setMuted(!this.sfx.muted);
    document.getElementById('mute').textContent = this.sfx.muted ? '소리 끔' : '소리 켬';
  }

  // ---- 끝내기 ----
  giveUp(reason) {
    if (this.state !== 'playing') return;
    this.state = 'exploding';
    this.reason = reason;
    this.endT = 0;
    this.boomed = false;
    this.ui.clear();
    this.annoy.reset();
    const p = this.player;
    p.ghost = true;
    p.locked = true;
    p.cig.visible = p.snack.visible = false;
    this.sfx.whistle();
  }
  win() {
    this.state = 'won';
    this.endT = 0;
    this.net.action('won', this.place);
    this.player.locked = true;
    this.player.idle = 5;
    this.ui.clear();
    this.annoy.reset();
    this.sfx.fanfare();
    const p = this.player.pos;
    this.fx.confetti(p.x + 2, p.y + 1, p.z);
    this.ui.flash('집이다', '', 'good');
  }
  finish(cleared) {
    this.state = 'result';
    this.resultAt = performance.now();
    this.input.captureKeys = false;
    this.pads?.reset();
    this.ui.clear();
    document.getElementById('hud').hidden = true;
    showResult({ cleared, place: this.place, reason: this.reason, stats: this.stats, life: this.stats.commit(cleared), onRestart: () => this.start(), onLeave: this.net.enabled ? () => this.toTitle() : null });
  }

  // ---- 루프 ----
  frame(dt) {
    // 자투리 스텝이 생기지 않게 똑같은 길이로 나눈다
    const n = Math.max(1, Math.ceil(Math.min(dt, 0.1) / STEP - 0.05));
    for (let i = 0; i < n; i++) this.step(Math.min(dt, 0.1) / n);
    this.net.update(dt);
    this.others.update(Math.min(dt, 0.5), this);
    this.render(Math.min(dt, 0.1));
  }

  step(dt) {
    this.clock += dt;
    this.fx.update(dt);
    if (this.state === 'playing') this.stepPlay(dt);
    else if (this.state === 'exploding') this.stepExplode(dt);
    else if (this.state === 'title') this.street.updateCars(dt, this);
    else if (this.state === 'won') {
      this.player.update(dt, { x: 0, z: 0 }, this.mods, this.world.colliders);
      this.endT += dt;
      if (this.endT > 4) this.finish(true);
    }
  }

  // 입력을 카메라 기준 방향으로 바꾼다
  moveVector(dt) {
    const { input, player, cam } = this;
    if (player.invertT > 0) player.invertT -= dt;
    if (player.locked) return { x: 0, z: 0 };
    const ix = player.invertT > 0 ? -input.axisX() : input.axisX();
    const iz = input.axisZ();
    const m = Math.max(1, Math.hypot(ix, iz));
    cam.dragT -= dt;
    if (cam.dragT <= 0) cam.yaw -= (ix / m) * CAMERA.turn * dt; // 옆으로 걸으면 시선이 천천히 따라 돈다
    const c = Math.cos(cam.yaw);
    const s = Math.sin(cam.yaw);
    return { x: (c * ix + s * iz) / m, z: (-s * ix + c * iz) / m };
  }

  stepPlay(dt) {
    const { player, stats, vitals } = this;
    this.place = this.placeOf(player.pos);
    stats.time += dt;
    stats.places[this.place].time += dt;
    this.mods.speed = 1;
    this.best = null;
    for (const t of this.things) t.update(dt, this);
    const b = player.locked ? null : this.best;
    if (b && (b.hold ? this.input.down('KeyE') : this.pressed.has('KeyE'))) b.fn(dt);
    const ev = player.update(dt, this.moveVector(dt), this.mods, this.world.colliders);
    if (ev.jumped) this.sfx.jump();
    if (ev.landed) this.sfx.land();
    this.pressed.clear();
    this.annoy.update(dt);
    if (this.phone.t > 0) {
      this.phone.t -= dt;
      if (this.phone.t <= 0) { this.see('phone'); this.sfx.ding(); }
    }
    this.stepVitals(dt);

    if (vitals.patience <= 0) { vitals.patience = 0; this.giveUp('zero'); return; }
    const [hx, hz] = HOME.door;
    if (player.pos.y > 11.5 && Math.hypot(player.pos.x - hx, player.pos.z - hz) < 1.5) { this.win(); return; }

    this.ui.prompt(b?.text);
    const dx = HOME.x - player.pos.x;
    const dz = HOME.z - player.pos.z;
    const far = Math.hypot(dx, dz);
    this.ui.hud({
      patience: vitals.patience, bp: vitals.bp, time: stats.time, falls: stats.falls, fails: stats.fails, invertT: player.invertT,
      home: player.pos.y > 11.5 ? '우리 집 앞' : far < 2.5 ? '위로 4층' : `집까지 ${Math.round(far * 4)}m`,
      bearing: far < 2.5 || player.pos.y > 11.5 ? 0 : Math.atan2(dx, -dz) + this.cam.yaw,
      phone: this.phone.t <= 0 ? this.phone.n : 0,
      crowd: this.net.on ? `${this.net.room}번 서버 ${this.net.count}명` : '',
    });
  }

  stepVitals(dt) {
    const { vitals, player } = this;
    vitals.patience -= VITALS.passiveDrain * dt;
    const calm = VITALS.bpBase + (100 - Math.max(0, vitals.patience)) * 0.25;
    if (vitals.bp > calm) vitals.bp = Math.max(calm, vitals.bp - VITALS.bpCalmPerSec * dt);
    else vitals.bp = Math.min(calm, vitals.bp + 2 * dt);
    if (vitals.bp > VITALS.bpDangerFrom) vitals.patience -= (vitals.bp - VITALS.bpDangerFrom) * VITALS.bpDangerDrain * dt;
    this.beatT -= dt;
    if (this.beatT <= 0) {
      this.beatT = 60 / (62 + (vitals.bp - VITALS.bpBase) * 0.8);
      this.ui.beat();
      if (vitals.bp > 150) this.sfx.heartbeat();
    }
    this.steamT -= dt;
    if (vitals.bp > 175 && this.steamT <= 0) {
      this.steamT = 0.11;
      this.fx.steam(player.pos.x, player.pos.y + 1.75, player.pos.z);
    }
  }

  // config.PLACES 의 번호
  placeOf(p) {
    if (Math.abs(p.x - HOME.x) < 1.8 && Math.abs(p.z - HOME.z) < 1.8) return 7;
    if (p.y > 11) return 8;
    if (Math.abs(p.z) < 11 && Math.abs(p.x) < 7) return 1;
    if (p.z > 6) return 0;
    if (p.z > -12) return 2;
    if (p.z < PIT.z0 - 1.5) return 6;
    if (p.x > MARKET.x0 - 1) return 10;
    if (p.x > PARK.x0 - 2) return 9;
    if (p.x < PLAZA.x1) return 11;
    if (p.x > 30.5) return 5;
    if (p.x < -5) return 4;
    return 3;
  }

  stepExplode(dt) {
    const p = this.player;
    this.endT += dt;
    if (!this.boomed) {
      p.vel.y = 4 + this.endT * 22;
      p.pos.y += p.vel.y * dt;
      p.spin += dt * (4 + this.endT * 16);
      this.fx.smoke(p.pos.x, p.pos.y, p.pos.z, 0.5);
      this.shake(0.12);
      if (this.endT > 1.5) {
        this.boomed = true;
        this.net.action('gaveUp', this.place);
        p.group.visible = false;
        this.fx.explode(p.pos.x, p.pos.y + 0.8, p.pos.z);
        this.sfx.boom();
        this.shake(1);
      }
    } else if (this.endT > 2.7) this.finish(false);
  }

  // ---- 카메라와 그리기 ----
  snapCamera() {
    const p = this.player.pos;
    this.cam.focus.set(p.x, p.y + CAMERA.height, p.z);
    this.cam.dist = CAMERA.dist;
  }

  followCamera(dt) {
    const { cam, camera, player } = this;
    const p = player.pos;
    const k = 1 - Math.exp(-dt * 12);
    cam.focus.x += (p.x - cam.focus.x) * k;
    cam.focus.z += (p.z - cam.focus.z) * k;
    cam.focus.y += (Math.max(-3, p.y) + CAMERA.height - cam.focus.y) * (1 - Math.exp(-dt * 7));
    const cp = Math.cos(cam.pitch);
    const dir = new THREE.Vector3(Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp);
    const to = cam.focus.clone().addScaledVector(dir, CAMERA.dist);
    const want = Math.max(1.6, CAMERA.dist * this.world.clip(cam.focus, to) - 0.2);
    // 벽에 막히면 바로 당기고, 풀릴 때는 천천히 물러난다
    cam.dist = want < cam.dist ? want : cam.dist + (want - cam.dist) * Math.min(1, dt * 4);
    camera.position.copy(cam.focus).addScaledVector(dir, cam.dist);
    camera.lookAt(cam.focus.x, cam.focus.y + 0.5, cam.focus.z);
  }

  render(dt) {
    const { camera, player, cam } = this;
    if (this.state === 'title') {
      const a = this.clock * 0.05;
      camera.position.set(13 + Math.sin(a) * 4, 7.5, 13.5);
      camera.lookAt(-6, 3.4, -24);
    } else {
      if (this.state === 'exploding') {
        cam.focus.lerp(new THREE.Vector3(player.pos.x, player.pos.y + 0.8, player.pos.z), 1 - Math.exp(-dt * 14));
        camera.lookAt(cam.focus);
      } else {
        if (this.state === 'won') {
          // 옥상에서 지나온 동네를 내려다본다
          const k = 1 - Math.exp(-dt * 1.3);
          cam.yaw = Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw));
          cam.yaw += (2.7 - cam.yaw) * k;
          cam.pitch += (0.42 - cam.pitch) * k;
        }
        this.followCamera(dt);
      }
      this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.4);
      const s = this.shakeAmt;
      if (s > 0) {
        camera.rotation.z += (Math.random() - 0.5) * s * 0.08;
        camera.rotation.x += (Math.random() - 0.5) * s * 0.06;
        camera.rotation.y += (Math.random() - 0.5) * s * 0.06;
      }
      if (player.invertT > 0) camera.rotation.z += Math.sin(this.clock * 1.7) * 0.05;
    }
    this.sky.position.copy(camera.position);
    if (this.state !== 'exploding') {
      const [fx, fz] = this.state === 'title' ? [0, -8] : [player.pos.x, player.pos.z];
      this.sun.position.set(fx - 20, 30, fz + 14);
      this.sun.target.position.set(fx, 0, fz - 3);
    }
    player.animate(dt, this.vitals.bp, this.world.colliders, cam.yaw);
    this.renderer.render(this.scene, camera);
  }
}
