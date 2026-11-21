# 구현: 캠페인 주문·시작·타이머 피드백과 감점 기록

1-2 진입/라운드 완료 보고 수신. 다음 소유 파일: `src/visual/campaign/KitchenCampaignHud.ts`, `CampaignProgressStore.ts`, 필요 시 `campaign-progress-types.ts` 주석, 결과서 `ops/dispatch/2026-11-17-stage18/copilot-campaign-play-feedback-result.md` 6줄 이하. 앱/controller/scene/맵/GLB/input 등 다른 워커 소유 파일 금지. commit/push Astra.

현재 HUD 소스에 기반한 실제 플레이 UI 연결 작업이다. 기존 스타일을 재사용하며 새 패키지/대규모 디자인 개편 없이 아래를 구현한다.
- READY 카드에 readyTitleEl을 round.title 또는 `준비!`로 채우고 시작 버튼을 카드 안에 배치한다. READY 때만 start 표시, PLAYING에서는 숨김. 지금 startBtn은 root에 붙어 있고 render PLAYING에서 계속 block으로 남는 상태이므로 정확한 phase 표시로 바꾼다. READY early return 전에 새 라운드 시간/점수/주문 상태도 동기화해 이전 라운드 표시가 남지 않게 한다.
- timerEl.textContent 대입으로 progressBarEl이 DOM에서 제거되지 않게 시간 전용 span을 둔다. 시간·남은비율막대를 유지하고 변경된 값만 갱신한다. 일시정지 버튼은 플레이 화면의 명확한 고정 위치, 시작 카드와 독립적으로 둔다.
- 주문 카드마다 실제 remainingTicks/lifetimeTicks 비율을 사용한 수평 남은시간 막대와 초록→노랑→빨강 긴급도를 표시한다. 내부 tick 수치를 사용자 화면에 그대로 표시하지 않는다. 주문 번호·레시피 한국어 이름으로 충분하며 내부 recipeId를 표시하지 않는다. 최대4+N 정책 유지. 매tick innerHTML 전체 삭제/DOM 재생성 대신 order ID(정확한 Order 타입을 읽고 선택)로 카드 요소를 재사용하고 바뀐 값만 갱신해 H255 부하를 줄인다. 주문 사라짐/초기화/코스전환 때 카드 정리. order aria-label 등은 초마다 불필요한 전체 화면 낭독을 유발하지 않게 한다.
- CampaignProgressStore는 현재 음수 점수를 거부하지만 kitchen-core.scoreTotal은 감점 ledger 합계를 반환한다. 유한한 음수 score/bestScore도 저장·로드할 수 있게 두 검증 조건/오류 문구를 고친다. NaN/Infinity/잘못된 레벨/날짜/별/횟수는 기존대로 거부한다. 기존 schema1 호환, 최고점 Math.max 유지, 기존 저장 초기화/삭제 금지. 모든 후보 기록은 계속 completed=false/stars=null.

소스 편집만 하고 코드 검증/테스트/타입체크/린트/빌드/브라우저 QA/리뷰 루프 금지. 새 타이머/RAF/오디오 없음. 구현 완료 / 검증 대기, 후부키 검수 포인트 짧게 보고 및 이번 Task worker_done.
