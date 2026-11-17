# 테스트 주방 A 실행과 검수

검수 후보는 `E-M-pilot-b3015da978af`, 공통 계약은 `T03-v0.1`이다. E의 주방·소품과 M의 효과를 Gemini의 웹 호스트에서 실행한다. 셰프와 8개 클립은 기존 `proxy-v0.1`을 사용한다. 현재 단계는 **PROVISIONAL**이다.

## 실행

프로젝트 루트의 PowerShell에서 다음 명령을 실행한 뒤 [테스트 주방 A](http://127.0.0.1:5188/)를 연다.

```powershell
node node_modules/vite/bin/vite.js --config fixtures/scenarios/pilot.config.mjs
```

WASD 또는 방향키로 이동한다. 재료 가까이에서 Space로 집거나 내려놓고, C로 썰고, T로 던진다. G는 던질 곳을 바닥과 조리대 사이에서 바꾼다. Tab을 누르면 개발 패널을 열거나 닫을 수 있다. 패널의 **셰프 4명 (V08)** 버튼으로 네 명을 함께 표시한다.

정적 파일로 실행할 때는 아래 두 명령을 차례로 사용한다. 출력 폴더는 `build/submissions/E-M-pilot/web/`이다. 폴더를 정적 웹 서버의 루트로 제공하면 같은 장면이 열린다.

```powershell
node node_modules/vite/bin/vite.js build --config fixtures/scenarios/pilot.config.mjs
node node_modules/vite/bin/vite.js preview --config fixtures/scenarios/pilot.config.mjs --host 127.0.0.1 --port 5189
```

## 작업대와 소품

Blender 원본은 [주방](../art/kitchen.blend)과 [소품](../art/props.blend)이다. 주방에는 10×8 바닥, 조리대 두 줄, 가열대, 싱크대, 재료 상자와 도마가 있다. [D03 도면](../design/map/layout-proposal.json)이 작업대 위치와 표면 높이의 기준이다. 웹용 주방은 같은 재질의 정적 메시를 합치고, 13개 작업대의 기준점은 개별 노드로 보존했다. 소품은 칼, 냄비, 접시와 토마토·양상추·버섯의 통째·썬 상태로 구성된다.

Blender 5.3에서 생성기를 다시 실행하면 `build/submissions/E-layout-pilot/1/`의 모델과 `data/`의 환경·소품 명세를 갱신한다. 편집 중인 `art/` 원본은 별도로 관리한다.

```powershell
& 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe' --factory-startup -b --python-exit-code 1 --python ops/domains/E/build_pilot.py
```

## 같은 동작 재현

개발 패널에서 **시나리오 Seek 모드**를 켜면 1인 고정 장면으로 바뀐다. 슬라이더로 아래 시점을 확인한다. 표의 초 단위는 프록시 시계 값이다.

| 시점 | 확인한 결과 |
|---|---|
| 0.80초 | 셰프가 통토마토를 들고 걷는다. |
| 2.00초 | 토마토가 도마 작업점 `[-1.5, 0.84, -0.42]`에 놓인다. |
| 3.00초 | 같은 작업점에서 썬 토마토로 바뀐다. |
| 3.56초 | 셰프가 썬 토마토를 다시 든다. |
| 4.80초 | 썬 토마토가 던지기 궤도에 있다. |
| 5.40초 | 오른쪽 조리대 `[1.5, 0.80, -0.5]`에 착지한다. |

**0.8→0.2→0.8s 결정론 검증 (V09)** 버튼은 두 번 방문한 0.80초의 상태를 비교한다. 브라우저에서 토마토를 든 상태와 효과 입자 4개가 일치했다. 행렬과 투명도까지 비교하는 테스트는 아래 명령으로 실행한다. [시점별 좌표](../evidence/E-M-pilot-b3015da978af/contact.json) · [4인 화면](../evidence/E-M-pilot-b3015da978af/kitchen.png)

```powershell
node node_modules/vitest/vitest.mjs run fixtures/scenarios/pilot.test.ts
```

## 4인 60초 경로

[4인 경로](http://127.0.0.1:5188/?scenario=patrol60)를 열고 탭을 앞에 둔다. 파란 셰프가 토마토에 접근해 집고 옮겨 던진다. 빨간 셰프는 썰기, 다른 두 셰프는 순찰을 수행한다. 증기는 가열대 좌표에서 발생한다. 고정 입력은 [검수 스크립트](../fixtures/scenarios/pilot-route.ts)에 있다.

시뮬레이션 60초가 지나면 화면 위의 **60초 측정 JSON 저장**으로 상태와 측정값을 받을 수 있다. 시뮬레이션 시간, 실제 경과 시간, 셰프·토마토 상태, 드로 콜, 삼각형·지오메트리·텍스처·입자 수를 기록한다. FPS와 p95 프레임 시간은 각 시점에서 호스트가 유지한 최근 최대 240프레임의 값이다. 호스트는 1초를 넘은 프레임을 이 통계에서 제외하며, 시뮬레이션은 프레임마다 최대 0.10초씩 전진한다. 저속 환경에서는 표본 통계와 실제 경과 시간을 함께 읽어야 한다. 탭이 숨겨지면 측정을 중단한다.

이번 기록은 1920×956, High, Radeon 780M을 표시한 ego-browser에서 얻었다. 18개 표본에서 토마토의 집기와 오른쪽 조리대 착지를 확인했다. 1초 표본부터 끝까지 지오메트리 38개와 텍스처 9개가 유지됐다. 시뮬레이션 60.07초에 실제 600.15초가 걸렸다. 마지막 HUD는 3.0 FPS·p95 534 ms·54 드로 콜이었다. 이 실행에서 PC 목표 60 FPS를 확인하지 못했으며, 일반 전경 브라우저와 태블릿 측정은 남아 있다. [60초 측정 원본](../evidence/E-M-pilot-b3015da978af/patrol60.json)

## 정식 인계에 필요한 입력

| 항목 | 다음 확인 |
|---|---|
| 셰프·손 접촉 | T04와 T05의 최소 왕복은 G1을 통과했다. 후부키의 T08 고정 리그로 M의 동작을 제작하고 E의 그립 높이를 재검사한다. |
| 환경·효과 | D03·T07 확정본으로 주방 배치와 카메라를 확인한다. W의 T09·T20 인계본으로 M의 이벤트 지점과 착지 효과를 다시 맞춘다. |
| 웹 기본 배포 | Gemini가 W 기본 진입점에 M 효과 팩터리와 주방 에셋을 연결했다. W/T05의 수락 후보에서 이전 소유권 검사 실패가 해소됐으며, 전체 테스트 19개가 통과했다. |
| 레퍼런스·성능 | T02 v0.2의 walk·carry_walk만 부분 시각 관찰 후보다. 나머지 6개는 미측정이며, 8개 모두 원작 길이와 정확한 접촉·이벤트 시점은 UNMEASURED다. 정식 후보의 PC·태블릿 검수는 후속 단계다. |

11월 17일 Q는 C/T04·W/T05의 컴포넌트 수락을 확인하고, W 후보 `06603f83…`에 대한 T06 최소 왕복 통합 검수를 수락했다. O는 G1 통과를 기록했다. 프로젝트 기본 Vite 서버의 `/fixtures/scenarios/t04/`에서 정면과 측면을 재생할 수 있다. [Q 정식 판정](../ops/runs/Q/T06/1/result.json) · [원래 비교 화면과 실측값](../evidence/T06-06603f8351fa/G1/README.md) · [O 원장](../ops/project-state.json)

플레이용 셰프의 외형은 같은 주방·카메라에서 별도로 비교했다. 기본 Vite 서버의 `/fixtures/scenarios/chef-scale/`에서 원본 크기와 화면 높이 맞춤을 전환한다. [비교 화면과 채택 판단](../evidence/chef-scale/README.md)
