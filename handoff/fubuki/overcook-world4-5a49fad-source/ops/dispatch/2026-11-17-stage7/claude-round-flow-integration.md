# 구현: 원작 전체를 위한 라운드 종료·재시작·점수 저장 흐름

Claude Opus 기존 세션 유지. 최종 목표는 원작 전체 게임이며 1-6은 공통 기능을 처음 연결하는 맵이다. 방금 두 셰프 구현 다음으로 실제 라운드 게임 흐름을 완성한다. 후부키 검수 대기 금지.

독점 수정: `src/visual/story16/Story16PlayableApp.ts`, `Story16StateEngine.ts`, `story-1-6-types.ts`, `Story16HudOverlay.ts`, 필요한 신규 story16 내부 도우미. 결과 `ops/dispatch/2026-11-17-stage7/claude-round-flow-result.md` 10줄 이내. 외부 worker의 신규 모듈은 수정하지 않는다.

- 현재 Story16PlayPhase READY|PLAYING에 명시적인 종료 상태를 추가한다. 시간이 0이 되는 시점에 한 번 종료하며 이후 주문/조리/점수와 상호작용이 진행되지 않게 엔진에서 처리한다. 기존 READY 시계 정지와 첫 배식 전 감소 유지. 실제 남은 시간 계산/원작 임계값을 임의 변경하지 않는다.
- 종료 후 이동/작업 입력을 비우고 게임 결과 화면을 띄운다. Gemini 소유 `Story16RoundEndOverlay.ts` API는 작업서 `gemini-round-end-overlay.md` 참고. 제공될 show({score,deliveredCount,expiredOrderCount,isTestScore,stars:null})/hide/dispose와 onRetry/onMenu를 연결한다. 점수 임계값을 모르는 별/성공 등급은 부여하지 않는다.
- 다시 하기는 현재 사용한 ruleModule의 초기 설정으로 시계/점수/주문/작업대·조리/두 손·셰프 선택·배식 기록을 초기화하고 balloon READY로 돌아간다. 중복 리스너/셰프 복제/남은 손 물건을 만들지 않는다. 원래 프리셋 기능과 모드전환 유지. 코스 선택은 /prototype.html로 돌아간다.
- OpenCode 소유 `src/visual/campaign/CampaignProgressStore.ts` + campaign-progress-types.ts API는 `opencode-campaign-progress.md` 참고. storage를 앱에서 안전하게 확보해 생성, Story 1-6 종료 때 `levelId:'story-1-6'`로 점수/playedAt ISO/별null/완료false를 한 번 저장한다. 완료false는 원작 승리/별 해금 조건이 미확정이기 때문이며 라운드 플레이 횟수·최고점 저장과 분리한다. storage 실패로 플레이가 중단되면 안 된다. QA 코드나 외부 스크립트로 저장을 건드리지 않는다.
- kitchen34 자체 흐름과 분리: Story 결과 화면을 kitchen34 위에 표시하지 않는다. Story로 돌아올 때 현재 Story 종료 상태를 일관되게 반영한다. 라이프사이클 해제 시 모듈 dispose. 새 타이머/RAF 금지.
- 신규 모듈을 기다리며 핵심 엔진/앱 구현을 먼저 진행한다. 실제 파일 도착 후 연결한다. 기존 맵 GLB/후부키 에셋, 수락 잠금, 고정3파일, index.html/src/main.ts/AssetStore.ts/contracts-bridge.ts/KitchenFxSystem.ts/SceneHost.ts 및 ops/project-state.json·ops/runs/** 변경 금지.

테스트/타입검사/빌드/린트/브라우저 QA/코드 검증 루프 금지. 구현 완료 / 검증 대기로 변경 파일과 한계만 짧게 보고. commit/push는 Astra.
