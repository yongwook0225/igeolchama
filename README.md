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

길: 정류장 → 횡단보도 → 먹자골목 → (공사장 지름길 또는 좁은 골목으로 돌아가기) → 집 앞 → 엘리베이터 → 옥상 집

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
| `src/annoyance.js` | 가짜 알림, 도망가는 팝업, 연타 감지 |
| `src/stats.js` | 몰래 재는 행동 기록과 누적 기록(localStorage) |
| `src/result.js` | 진단서, 인증서, 복사와 이미지 저장 |

개발 서버에서는 콘솔의 `__game`으로 상태를 볼 수 있다. 예: `__game.player.place([-28, 0, -66])` (집 앞)

배포: `main`에 push하면 GitHub Actions(`.github/workflows/deploy.yml`)가 빌드해서 GitHub Pages에 올린다
