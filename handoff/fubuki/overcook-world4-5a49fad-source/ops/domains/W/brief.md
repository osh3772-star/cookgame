# W 분야 브리프 — 웹 실행 리드 (Web Runtime Lead)

- **담당 에이전트:** Gemini (Antigravity)
- **규격 버전:** `v0.3-provisional-1`
- **기술 스택:** `Three.js` (WebGL 2) + `TypeScript` + `Vite` (단일 렌더 루프, 무서버 정적 번들)
- **현재 단계:** 런타임 모듈 아키텍처 및 TypeScript 계약 제안 완료 (`PROVISIONAL` — `T03` 정식 계약 확정 후 `T05` 코드 구현 즉시 착수 가능)

## 1. 완성할 결과 (사용자에게 보일 모습)

브라우저에서 테스트 주방 A가 단일 렌더 루프로 구동된다. 사용자가 키보드(PC) 또는 가상 패드·동작 버튼(태블릿)으로 셰프를 움직여 재료를 **집기(`pickup`) → 운반(`carry_walk`/`carry_idle`) → 놓기(`putdown`) → 썰기(`chop`) → 던지기(`throw`)**까지 끊김 없이 수행한다.
낮은 FPS·동작 취소·탭 전환 후 복귀·4명 복제(`V08`)·검수용 시간 이동 `seek(t)`(`V09`)·장면 3회 재생성(`V12`) 조건에서도 T-포즈 고착, 소품 중복/증발, 이벤트 누락, GPU 메모리 누수가 발생하지 않는다.

## 2. 책임 카드 및 소유 경로 매핑

| 카드 ID | 핵심 결과 | 소유 경로 | 선행 조건 |
|---|---|---|---|
| `T05` | 최소 웹 로더, 단일 루프 `SceneHost`, 오류 표시 | `src/visual/host/`, `src/visual/assets/`, `fixtures/web/` | `T03` |
| `T07`(구현) | 회색 주방 fixture 및 반응형 카메라 제어 | `fixtures/kitchen-grey.json`, `src/visual/camera/`, `config/camera.json` | `T06`, `T02`, `D03` |
| `T09` | 공통 시계, `actorId+runId+cycle+eventId` 이벤트 골격 | `src/visual/timeline/`, `fixtures/events/` | `T06`, `T03` |
| `T10` | `ActorRoot` 이동·회전, AABB 슬라이딩 충돌, `idle`/`walk` 블렌딩 | `src/visual/movement/`, `src/visual/chef/` | `T07`, `T09` |
| `T11` | `SkeletonUtils.clone` 4명 셰프 복제 및 참조 카운트 해제 | `src/visual/assets/chef-instancing.ts`, `fixtures/four-chefs/` | `T08`, `T10` |
| `T17` | `AttachmentSystem` (`world`/`held`/`trajectory`) 및 중단 정책 | `src/visual/attachments/`, `fixtures/attachments/` | `T08`, `T09`, `T14` |
| `T20` | 결정론적 포물선 투척 `TrajectorySystem` | `src/visual/trajectories/`, `fixtures/trajectories/` | `T17`, `T09`, `T18` |
| `T21`(구현) | 주 광원 1개 + 접촉 그림자 + WebGL 색공간 정합 | `src/visual/lighting/` | `T12~T14`, `T07`, `D04` |
| `T24-W` | 해시 검증 기반 불변 에셋 세트(`asset-set.json`) 발행 | `build/assets/`, `public/assets/sets/`, `public/assets/active-set.json` | `T12~T16`, `T19`, `T21`, `T22` |
| `T25`(구현) | G3 최종 에셋·8동작·5효과·4셰프 통합 후보 구성 | `src/visual/integration/`, `fixtures/integration-G3/` | `T18~T20`, `T23`, `T24`, `T11` |
| `T26` | PC 키보드·태블릿 터치 UI, 개발 검수 패널, 뷰포트 대응 | `src/visual/input/`, `src/visual/dev-panel/`, `src/visual/viewport/` | `T07`, `T10`, `T09` |
| `T31` | `T30` 실측 병목 기반 기본/저사양 품질 프리셋 조정 | `config/quality.json` 및 확정 병목 모듈 | `T30` |

> **경계 주의:** `src/visual/fx/`는 `M — 움직임·효과 리드`(`T23`)의 단독 수정 경로다. `W`는 `ops/proposals/runtime-contract.proposal.ts`에 정의된 `IFxSystem` 인터페이스로만 `SceneHost`에서 호출한다.
