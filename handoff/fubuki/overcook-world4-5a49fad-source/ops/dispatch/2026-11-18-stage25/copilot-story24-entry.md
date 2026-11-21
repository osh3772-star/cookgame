# Copilot: Story 2-4 캠페인 진입과 라운드

이전 1~4인/장치선택/포커스 변경은 main54ee386에 반영 완료. 이번 소유 파일은 src/visual/campaign/CampaignLevelCatalog.ts, src/visual/campaign/KitchenCampaignRound.ts, public/prototype.html, 결과서 ops/dispatch/2026-11-18-stage25/copilot-story24-entry-result.md(5줄)만. 중앙 controller/scene/app/coop helper 수정 금지. commit/push Astra.

스토리 2-4를 기존2-3 패턴과 동일한 구현 후보 진입으로 연결한다. levelId story-2-4, courseId course_story_2_4_mine_burrito, 표시명 스토리 2-4 · 광산 부리토 주방. 실제 두 ledge+하단다리 맵, 소고기/버섯 부리토, 씻기. 원본영상 12초 표시는4:00이나 시작조건은미확정: STORY24_DURATION_SECONDS_DEV=240, timingSource=development. 별점 임계값/null와 원작 해금 미측정 정책을 유지. 점수·저장·결과 수락 상태를 임의로 PASS로 만들지 않는다.

기존 Story24Layout은 읽기만, 중앙연결 Opus/코스데이터 Gemini/배경 OMH와 병행한다. players=2/3/4, coop=pads, quality, retry/return 포커스 전달 보존. prototype의 카드 순서2-3뒤에 추가하고 기존 안내 형식 유지. 주방 코드와 연결 완료 전에는 실제 검수통과라고 보고하지 않는다. 테스트/타입검사/린트/빌드/브라우저QA 금지. 구현 완료 / 검증 대기와 변경파일만 보고.
