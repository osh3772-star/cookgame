# O 결정 기록 · T01 환경과 T03 공통 계약

**2026-11-17 · O 담당 PC Codex · 정식 G0 계약 `T03-v0.1`**

후부키 R이 T02 v0.2를 초기 레퍼런스 배포본으로 수락했다(`ACCEPTED`, `component`). O는 수락 기록의 ZIP 해시·내부 파일·프레임·동작 분류를 기존 접수본과 대조하고 T01 수락을 확인했다. 검토본 5개를 같은 바이트로 발행해 기존 T01 도구 장부와 함께 계약 6종을 확정했다. G0 통과에 따라 후부키 C가 T04에 착수할 수 있다. [R 수락 기록](runs/R/T02/1/result.json) · [발행 파일·해시](runs/O/T03/2/result.json) · [O 원장](project-state.json)

## 누가 어떤 원본을 담당하는가

| 담당 | 단일 작성 범위 |
|---|---|
| 후부키(닷츠AI) | R 레퍼런스와 T02 분야 수락, C 캐릭터 원본·Blender A·T04 fixture·고정 리그·셰프 조립 |
| Gemini | D 비주얼 설계와 W 웹 구현, 웹 로더·에셋 묶음 발행 |
| PC Codex | 이번 작업은 O의 T01 실측·T03 계약 발행과 상태 기록. 이후 E는 로컬 Blender B, M은 고정 리그 사본과 효과 모듈, Q는 제작자와 독립된 후보 검수 담당 |

A와 B의 소유자, 공유 자원 및 분야별 쓰기 경로는 [자원·경로 담당표](resource-locks.json)에서 확인할 수 있다. 후부키 파일럿의 셰프 정면 마스터 한 장과 제자리 이동 한 클립은 후부키가 만든다.

## T01 · 확인한 환경

로컬 Blender B **5.3.0**의 glTF I/O **5.3.43**에서 임시 1 m 표식과 자식 노드를 GLB로 내보냈다. Blender 위치 (2, −3, 1)은 GLB에서 (2, 1, 3)이었고, 다시 가져온 표식은 세 축 모두 1 m였다. Blender 원본 재열기와 GLB 재가져오기가 성공했다. 이번 검사는 환경과 축 변환에 대한 근거다. 셰프 스킨·걷기·소켓의 웹 왕복은 후속 T04~T06에서 확인한다. [실측값](runs/O/T01/1/blender-measurement.json) · [정식 도구 장부](../contracts/toolchain-manifest.json)

Node 26.13.1, npm 11.20.0, Python 3.13.17, FFmpeg·FFprobe 9.0.2를 이 PC에서 확인했다. Gemini가 이전 세션에서 찾지 못한 Blender와 FFmpeg는 로컬 실행 경로를 따로 기록했다. 후부키의 외부 Blender A 연결 대상과 A/B 간 간섭은 실측 전이다. 현재 병렬성이 필요한 작업은 소유자별 출력 경로로 구분하고, 두 Blender를 동시에 사용했다는 판정은 양방향 확인 뒤 기록한다. [실행 환경 원장](execution-manifest.json) · [Gemini 환경 제안](proposals/T01-gemini-env-report.json)

## T02 · O가 받은 입력

제공된 세 파일은 같은 내 드라이브 최상위에 있다. O 인계에 사용한 파일은 아래 두 개다. 셰프 마스터 프롬프트는 후부키 C의 제작 입력이다.

| 자료 | 확인한 내용 |
|---|---|
| [후부키 R+C 역할 설계](https://drive.google.com/file/d/1RCFP3xnBXenUjHBkn5I_bC2r4tbb9mKu/view) | 9,719바이트. 인증된 Drive 파일과 로컬 역할 선언의 SHA-256이 일치한다. |
| [T02 관찰표·대표 프레임 v0.2](https://drive.google.com/file/d/15_yeoIfAyBaumrCmblbZm1QSYR6eJLkW/view) | 926,762바이트. ZIP 11개 항목의 CRC, 동작표의 서로 다른 8개 행, 감사표에 기재된 대표 JPEG 3장의 SHA-256을 확인했다. |

`walk`·`carry_walk`는 **부분 시각 후보**다. f096·f104·f112(43.650000~43.916667초, 60 fps)는 화면상 이동과 먼지 관찰에 쓸 수 있다. 나머지 6개 동작은 미측정이다. 8개 모두 원작의 클립 길이, 발 접지와 손의 부착·해제 시점은 미측정이므로 계약의 초·이벤트 비율에는 제작 제안값 표시를 유지한다. [O 접수 기록과 파일 해시](runs/O/T03/1/input-review.json)

## T03 · 발행 계약과 선택 근거

| 파일 | T04·T05에 전달할 기준 |
|---|---|
| [좌표·치수](../contracts/visual-contract.json) | Blender +Z 위·−Y 정면, glTF +Y 위·+Z 정면, 1 m = 1 u, 셰프 원점은 두 발 사이 바닥이다. 셰프 높이 1.30 u, 상판 0.80 u, 작업점 0.84 u는 초기 제작 기준이다. |
| [리그](../contracts/rig-contract.json) | 배포 본에는 `_L`·`_R`를 사용한다. ActorRoot의 월드 이동은 W, 제자리 동작은 리그가 담당한다. 실제 리그·스킨 식별값은 후부키가 내보낸 T08/T12 배포본에서 산출한다. |
| [소켓·기준점](../contracts/socket-contract.json) | 머리 높이 0.66 u와 피벗 목표 1.06 u에 맞춰 모자 로컬 +0.40 u를 제안한다. 운반 소켓의 프록시 실측값은 (0, 0.10, 0.32), G0 제작 시작값은 (0, 0.02, 0.34)다. 소켓 서명은 내보낸 파일의 실제 부모·로컬 변환으로 다시 계산한다. |
| [클립·이벤트](../contracts/clip-contract.json) | 표준 8개 이름, 반복 여부, 정규화 이벤트와 중복 방지 키를 정의한다. T04 최소 fixture는 `walk` 한 개로 검사한다. 후부키의 내부 Action 이름 후보 `Walk_InPlace`는 배포 시 `walk`에 대응한다. |
| [런타임 타입](../contracts/runtime-contract.ts) | Gemini의 타입 인터페이스와 호환된다. 실제 웹 재수출 경로 변경과 T04 전용 로더 검사는 W가 소유한다. |

여기에 T01의 도구 장부를 더하면 부록 E3의 계약 6종이 된다. D·W 제안서의 정상화 이벤트와 소켓 항목을 반영했다. 프록시에 적용한 수치와 설계가 갈리는 지점은 T06 왕복, T08 리그, T14 소품 접촉에서 확인한다. [D·W 계약 제안](proposals/D-W-contracts-proposal.md) · [런타임 원안](proposals/runtime-contract.proposal.ts)

**웹 인계.** 발행 시점의 W 호스트에는 외부 효과 팩터리와 제자리 걷기 한 클립을 읽는 검수 경로가 있다. 웹의 계약 참조를 발행본으로 전환하는 작업은 Gemini W가 담당한다. 실제 셰프로 수행할 G1 왕복 검수는 T06에 남는다. [W의 장면 초기화](../src/visual/integration/KitchenDemoApp.ts)

### G0 통과 후 인계

- 후부키 C는 T04 최소 GLB fixture에 1 u 표식, 정면 화살표, 제자리 `walk`, 오른손 소켓과 임시 소품을 담아 제출한다.
- Gemini W는 T05 로더를 담당한다. Q는 같은 GLB와 로더로 T06에서 G1을 판정한다.

### G1 최소 왕복 통과와 제작 기준 고정

11월 17일 O는 Q/T06의 통합 수락에 따라 G1을 통과 처리하고 `T03-v0.1`을 제작 기준으로 고정했다. C/T04와 W/T05의 컴포넌트 수락, W 후보 38개 파일, 보충 5개 파일, T04 원본·GLB·걷기 명세의 해시를 다시 대조했다. Q의 exporter 제안을 정식 발행했다. [Q 판정](runs/Q/T06/1/result.json) · [exporter 기준](../contracts/export-settings.json) · [O 원장](project-state.json)

검증 범위는 1 u 표식, 정면, 정지 시 발 높이, 제자리 걷기와 스킨, 반복 경계, 오른손 소켓의 Blender·웹 일치다. 걷는 동안 최저점이 바닥 아래 0.01086 u인 점과 원본 뷰포트 색 6개가 GLB의 같은 PBR 기본색으로 나온 점은 후속 접지·재질 검수에 남겼다.


## 2026-11-17 사용자 운영 지시 정정

Astra를 유일한 총괄로 지정한다. H255 미니 PC 단독 운영. Orca는 Claude·Gemini·Hermes + OMH를 관리하고, 현재 열린 OpenCode는 보조 작업을 맡는다. 고난도 구현은 Claude Opus, 코드·이미지 검증은 Orca 외부 후부키 팀(Muse·Meta·Pickle)이 맡는다. Astra와 구현 워커는 치명적인 문제가 예상되는 경우 외에는 코드 검증을 실행하지 않는다. 과거 수락 결과와 잠금은 유지한다. [운영 구조](AI_OPERATING_MODEL.md) · [이번 배정](dispatch/2026-11-17-stage5/) · [후부키 검수 요청](../handoff/FUBUKI_QA_REQUEST_2026-11-17.md).
