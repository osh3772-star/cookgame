# 구현: 본편 1-2 진입점과 라운드

1-1 진입/라운드 완료 보고 수신. 동일 패턴으로 다음 실제 맵을 연결한다. 소유: `src/visual/campaign/CampaignLevelCatalog.ts`, `KitchenCampaignRound.ts`, 필요 시 `src/visual/story16/Story16PlayableApp.ts`, `public/prototype.html`, 결과서 `ops/dispatch/2026-11-17-stage18/copilot-story12-entry-round-result.md` 5줄 이하. Gemini controller/scene/맵, OMH Story11Visual/환경 로더 수정 금지. commit/push Astra.

새 course `course_story_1_2_sushi`, level `story-1-2`, title `스토리 1-2 · 물가의 초밥 주방`, URL `/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_1_2_sushi&quality=low`. 캠페인 candidate/제작 중 · 미리 플레이, 기존 available과 구분. 카드 설명 `생선을 썰고 쌀을 삶아 김과 함께 초밥을 완성하세요.` 정도로 기존 스타일 사용. 기존1-1/1-5/1-6/DLC 링크 보존.

createKitchenCampaignRound에 150초 DEV 라운드 연결. 원본 READY의02:30 관찰값이지만 타이머 시작 규칙 미검증이므로 timingSource development 유지. 이미 1-1에서 일반화한 시작/종료/결과/재시작/점수 저장 흐름 재사용, 반드시 story-1-2 기록, stars null/completed false/후보 구분 유지. 불필요한 앱 중복 분기나 맵 좌표 하드코딩 금지. 정적 custom layout API는 Gemini가 1-2로 확장 중이므로 기존 일반화 API 사용.

새 패키지/타이머/오디오 없음. 코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 + 이번 Task worker_done.
