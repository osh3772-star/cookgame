# 구현: 협동 모드 진입 경로 전달

캠페인 키보드 작업 a6890c7 반영 완료. 다음 소유 CampaignSelectApp.ts, public/prototype.html, 필요한 새 campaign/CoopLaunchOptions.ts, 결과서 ops/dispatch/2026-11-18-stage23/copilot-coop-routing-result.md(6줄 이하). catalog/round/게임앱/입력/engine/controller/scene 금지. commit/push Astra.

Claude ctx_d70467f6a648가 players=2 query로 2인 동시 로컬 협동을 구현한다. 이 경로의 런처→캠페인→코스 이동/quality 변경에서 players=2가 사라지지 않게 한다. players는 2일 때만 coop, 그 외는 solo(기존 경로). URL을 URL/URLSearchParams 또는 현재 안전한 helper로 조합하고 query/hash 중복이나 외부 URL 확대를 피한다. 캠페인 지원 가능한 링크 전부에 현재 모드 전달, 돌아가기 링크에서도 유지. 미구현 카드에 플레이 링크를 새로 만들지 않는다.

기존 메뉴의 품질 버튼 패턴을 재사용해 1인/2인 협동 선택 버튼을 최소로 추가한다. 상태 aria-pressed, 키보드 포커스와 현재 품질 보존. 2인 안내는 키보드+게임패드 또는 게임패드2개, 지원범위 2명까지만 명확하게 표시한다. 필요 없는 3~4인/온라인 표시 금지. 페이지/스타일 시스템 재설계나 dependency 설치 금지. 새 RAF/timer 불필요. localStorage에는 플레이 모드를 저장하지 않아 기존 진행 스키마/QA 결과를 건드리지 않는다.

Claude 최종 완료 전 기능 통합은 대기 후보이며 Astra가 협동 코드와 함께 commit할 것이다. 이 작업만으로 협동이 작동한다고 보고하지 않는다. 코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 worker_done.
