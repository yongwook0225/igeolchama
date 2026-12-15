# 이걸참아? (IgeolChama)

퇴근하고 집에 가는 게임. 동네 하나를 자유롭게 돌아다니는 동안 거슬리는 것들이 인내심을 시험한다.
Vite + Vanilla JS + Three.js. 모델, 텍스처, 소리는 전부 코드로 만들고 외부 에셋은 쓰지 않는다.

플레이: https://zhfpdlwmej-creator.github.io/igeolchama/

```
npm install
npm run dev      # http://localhost:5191
npm run build    # dist/
```

조작(키보드): WASD/방향키 이동, Space 점프, 화면 끌기로 둘러보기, E 손대기(보통 손해), M 소리, R 결과 화면에서 재시작

조작(터치): 왼쪽 아래를 끌어서 이동, 나머지 화면을 끌어서 둘러보기, 점프 버튼, 손댈 것이 있을 때만 나타나는 E 버튼. 휴대폰에서 열려면 `npm run dev -- --host`로 켜고 같은 와이파이에서 표시된 주소로 접속한다

말하기: 같은 서버 사람들에게 숫자 1~8 또는 "말하기" 버튼으로 정해진 말을 한다. 자유 채팅은 없다

길: 정류장 → 횡단보도 → 큰길에서 넷 중 하나 → 집 앞 → 엘리베이터 → 옥상 집
- 먹자골목(공사장 지름길 또는 좁은 골목), 서쪽 지하철역 광장(비둘기, 도인), 동쪽 공원(잔디, 자판기), 더 동쪽 시장(붕어빵 줄)

## 같이 하기

서버 10개, 하나에 최대 100명. 다른 사람이 걷고 빨개지고 터지는 게 보이고, 신호등과 간판은 같은 서버 사람들이 같이 쓴다. 한 명이 버튼을 누르면 모두가 더 기다린다. 서버가 꺼져 있거나 주소가 없으면 혼자 하기로 돌아간다.

```
cd server
npm install
npm start        # ws://localhost:5192, 개발 서버(5191)가 알아서 붙는다
MAX_PER_IP=2000 ORIGINS=* npm start   # 부하 시험용으로 켜고
npm run load                          # 다른 창에서 가짜 1000명 접속
```

GitHub Pages는 실시간 서버를 못 돌리므로 `server/`는 따로 올린다(Node 20 이상, 시작 명령 `npm start`, 포트는 `PORT`). 올린 뒤 `src/config.js`의 `SERVER_URL`에 `wss://주소`를 적고 push한다. 게임 주소가 바뀌면 서버의 `ORIGINS`(쉼표로 구분)도 바꾼다. 방 상태는 메모리에만 있으니 서버는 한 대(복제본 1개)로 둔다.

## 파일

| 파일 | 내용 |
| --- | --- |
| `src/config.js` | 밸런스 수치와 문구. 난이도는 여기서만 고치면 된다 |
| `src/game.js` | 상태 전환, 루프, 카메라, 인내심/혈압, 물건들이 쓰는 공용 동작 |
| `src/world.js` | 상자를 모아 한 덩어리로 그리기, 충돌, 카메라 벽 처리 |
| `src/town/map.js` | 동네 지형과 건물, 간판 |
| `src/town/street.js` | 안 바뀌는 신호등, 자동차, 무단횡단 |
| `src/town/crooked.js` | 비뚤어진 간판, 튀어나온 블록, 맨홀 |
| `src/town/tempt.js` | 흡연구역, 포장마차 |
| `src/town/locals.js` | 느린 사람들, 고양이, 인형뽑기 |
| `src/town/site.js` / `elevator.js` | 사라지는 발판 지름길 / 99% 엘리베이터 |
| `src/town/outskirts.js` / `outskirts-life.js` | 공원, 시장, 광장의 지형 / 그곳의 기믹 |
| `src/net.js` | 서버 연결과 재접속. 바이트 구성은 `server/index.js`와 짝 |
| `src/others.js` | 다른 사람들 그리기, 이름표, 말풍선 |
| `src/lobby.js` | 첫 화면의 이름과 서버 선택 |
| `server/index.js` | 실시간 서버(방, 신호등, 간판, 도배 막기) |
| `src/annoyance.js` | 가짜 알림, 도망가는 팝업, 연타 감지 |
| `src/neighbors.css` | 이제 좀 끊자, 루트토리, 링잇, 갈사람 배너(화면 맨 아래 얇은 바. 접속할 때마다 무작위로 PC는 두 곳, 휴대폰은 한 곳. 플레이 중에는 숨김)와 게임 화면(`#stage`) 크기. 문구와 링크는 `index.html`의 `#nb` |
| `src/stats.js` | 몰래 재는 행동 기록과 누적 기록(localStorage) |
| `src/result.js` | 진단서, 인증서, 복사와 이미지 저장 |

개발 서버에서는 콘솔의 `__game`으로 상태를 볼 수 있다. 예: `__game.player.place([-28, 0, -66])` (집 앞)

배포: `main`에 push하면 GitHub Actions(`.github/workflows/deploy.yml`)가 빌드해서 GitHub Pages에 올린다
