import { PLACES } from './config.js';

const KEY = 'igeolchama.v2';
const EMPTY = { runs: 0, clears: 0, falls: 0, fails: 0, time: 0, best: null };

export function loadLifetime() {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...EMPTY };
  }
}

// 한 판의 기록. 플레이어에게는 끝날 때까지 알려주지 않는다.
export class Stats {
  constructor() {
    this.time = 0;
    this.falls = 0; // 공사장 추락
    this.fails = 0; // 차에 치임, 엘리베이터 초기화, 맨홀
    this.maxBp = 0;
    this.baited = 0; // 가짜 알림과 팝업에 낚인 횟수
    this.mashes = 0;
    this.chased = 0; // 도망가는 팝업을 쫓은 횟수
    this.catPetted = false;
    this.bread = false;
    this.seen = new Set(); // 마주친 것
    this.endured = new Set(); // 참고 지나간 것
    this.did = {
      button: 0, jaywalk: 0, hit: 0, smoke: 0, eat: 0, sign: 0, stare: 0, tile: 0, trip: 0, manhole: 0,
      push: 0, behind: 0, shortcut: 0, claw: 0, cat: 0, phone: 0, reset99: 0, hover: 0,
      pigeon: 0, preacher: 0, lawn: 0, vending: 0, queue: 0, queued: 0, queueLeft: 0,
    };
    this.places = PLACES.map(() => ({ time: 0, fails: 0, rage: 0 }));
  }
  fall(place) { this.falls++; this.places[place].fails++; }
  fail(place) { this.fails++; this.places[place].fails++; }
  // 빡침 = 그곳에서 오른 혈압의 합
  rage(place, bp) { this.places[place].rage += bp; }

  // 가장 많이 빡친 곳의 번호. 빡친 적이 없으면 -1
  worst() {
    let w = -1;
    this.places.forEach((z, i) => { if (z.rage >= 1 && (w < 0 || z.rage > this.places[w].rage)) w = i; });
    return w;
  }

  // 몰래 잰 것들을 문장으로. 마주친 적 없는 것은 적지 않는다.
  report() {
    const { did: d, seen } = this;
    const held = [];
    const broke = [];
    const s = (t) => `${t < 10 ? t.toFixed(1) : Math.round(t)}초`;

    if (d.sign) broke.push(`간판을 ${d.sign}번 바로잡아 동네를 더 기울게 함`);
    else if (seen.has('sign')) held.push(d.stare >= 1 ? `비뚤어진 간판 앞에서 ${s(d.stare)} 멈췄지만 손대지 않음` : '비뚤어진 간판을 보고도 그냥 지나감');
    if (d.button) broke.push(`신호등 버튼을 ${d.button}번 누름`);
    if (d.jaywalk) broke.push(`무단횡단 ${d.jaywalk}번${d.hit ? `, 차에 ${d.hit}번 치임` : ''}`);
    else if (this.endured.has('signal')) held.push(d.button ? '그래도 초록불까지 기다림' : '1초에서 안 바뀌는 신호를 기다림');
    if (d.smoke >= 0.1) broke.push(`담배를 ${s(d.smoke)} 피움`);
    else if (this.endured.has('smoke')) held.push('담배 냄새를 맡으며 그냥 걸음');
    if (d.eat >= 0.1) broke.push(`포장마차에서 ${s(d.eat)} 먹고 마심`);
    else if (this.endured.has('eat')) held.push('닭꼬치 냄새를 지나침');
    if (d.tile) broke.push(`보도블록을 ${d.tile}번 밀어 넣음`);
    else if (seen.has('tile')) held.push(d.trip ? `튀어나온 블록에 ${d.trip}번 걸리고도 그냥 둠` : '튀어나온 블록을 못 본 척함');
    if (d.manhole) broke.push('맨홀 뚜껑을 맞추다 물벼락 맞음');
    else if (seen.has('manhole')) held.push('맨홀 뚜껑을 열린 채로 둠');
    if (d.push) broke.push(`느린 사람들에게 ${d.push}번 말을 걺`);
    else if (this.endured.has('crowd')) held.push(`느린 사람들 뒤를 ${s(d.behind)} 따라감`);
    if (d.claw) broke.push(`인형뽑기 ${d.claw}판, 뽑은 인형 0개`);
    else if (seen.has('claw')) held.push('인형뽑기를 지나침');
    if (d.phone) broke.push(`"알림 1"을 ${d.phone}번 눌러 봄`);
    else if (seen.has('phone')) held.push('"알림 1"을 끝까지 안 누름');
    if (this.catPetted) held.push('고양이를 끝까지 따라가서 만짐');
    else if (d.cat) broke.push(`고양이에게 ${d.cat}번 거절당함`);
    if (d.pigeon) broke.push(`비둘기 떼를 ${d.pigeon}번 날림`);
    else if (this.endured.has('pigeon')) held.push('비둘기에게 길을 양보함');
    if (d.preacher) broke.push('"인상 좋으세요"에 대답함');
    else if (this.endured.has('preacher')) held.push('"인상 좋으세요"를 끝까지 못 들은 척함');
    if (d.lawn) broke.push(`잔디를 ${d.lawn}번 질러감`);
    else if (this.endured.has('lawn')) held.push('아무도 안 보는데 잔디를 안 밟음');
    if (this.bread) held.push(`새치기를 당하며 ${s(d.queued)} 줄 서서 붕어빵을 삼`);
    else if (d.queueLeft) broke.push('붕어빵 줄에서 이탈함');
    if (d.vending) broke.push(`자판기에 ${d.vending}천 원을 먹임`);
    else if (seen.has('vending')) held.push('자판기를 믿지 않음');
    if (d.reset99) broke.push(`99%에서 ${d.reset99}번 움직임`);
    else if (this.endured.has('elevator')) held.push('99%에서 가만히 있음');
    if (d.shortcut) broke.push(`"돌아가세요"를 무시하고 지름길로 감${this.falls ? `, ${this.falls}번 떨어짐` : ''}`);
    else if (this.places[5].time > 8) held.push('"돌아가세요"라고 해서 진짜로 돌아감');
    if (this.chased) broke.push(`도망가는 팝업을 ${this.chased}번 쫓음`);
    if (this.mashes) broke.push(`버튼 연타로 ${this.mashes}번 들킴`);
    if (d.hover) broke.push(`포기 버튼 위에서 ${d.hover}번 망설임`);
    return { held, broke };
  }

  commit(cleared) {
    const l = loadLifetime();
    l.runs++;
    l.falls += this.falls;
    l.fails += this.fails;
    l.time += this.time;
    if (cleared) {
      l.clears++;
      if (l.best === null || this.time < l.best) l.best = this.time;
    }
    try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* 저장이 막힌 브라우저에서도 게임은 된다 */ }
    return l;
  }
}
