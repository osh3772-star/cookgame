# 구현: 캠페인으로 돌아왔을 때 최근 스테이지 위치 복원

Story2-3/1~4인 메뉴 완료 보고 수신. 다음 소유 CampaignSelectApp.ts와 필요 새 CampaignReturnSelection.ts, 결과서 ops/dispatch/2026-11-18-stage24/copilot-campaign-return-focus-result.md(5줄). catalog/round/prototype/CoopLaunchOptions/게임앱/입력/controller/scene 수정 금지. commit/push Astra.

현재 캠페인 월드 그룹은 모두 접힌 상태로 시작한다. 초기 mount에서 URL query level이 유효한 실행 가능/후보 항목이면 그 그룹을 펼치고 해당 launch 링크에 포커스를 둔다. level이 없거나 유효하지 않으면 store.getAll()의 유효 lastPlayedAt 기준으로 가장 최근 플레이한 실행 가능/후보 항목을 사용한다. 완료/점수/별점과 무관하게 마지막 위치만 복원하며 진행 기록을 수정하지 않는다. 유효 기록이 없으면 기존 기본 화면을 유지. 외부 URL/HTML 삽입 없이 기존 getLevel과 안전한 내부 launchPath만 사용.

초기 DOM 연결 이후 동기적으로 처리하며 새 RAF/timer 불필요. 이후 품질/인원 변경 rerender에서는 현재 사용자가 고른 focus/open state를 우선해 초기 복원을 반복하지 않는다. query가 planned/없는 ID이면 링크를 새로 만들지 않는다. 키보드/native Tab·마우스·수정키 링크 기존 동작과 listener/dispose를 보존. 새 UI나 스타일 시스템은 만들지 않고 existing details/entry/anchor에만 상태를 연결한다. 상단1-6 주 실행 카드/현재진척/저장 schema는 유지.

코드 검증/타입체크/테스트/린트/빌드/브라우저QA 금지. 구현 완료 / 검증 대기 및 worker_done.
