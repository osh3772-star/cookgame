# 구현: 본편 1-3 진입점과 라운드

주문 조리법 표시 완료 보고 수신. 다음 소유 파일은 `src/visual/campaign/CampaignLevelCatalog.ts`, `KitchenCampaignRound.ts`, `public/prototype.html`, 결과서 `ops/dispatch/2026-11-17-stage20/copilot-story13-entry-round-result.md`(5줄 이하)이다. 앱/controller/scene/Story13 배치·배경/주문 모듈은 다른 담당이므로 수정하지 않는다. commit/push는 Astra.

- course `course_story_1_3_sushi_wash`, level `story-1-3`, 이름 `스토리 1-3 · 두 구역의 초밥 주방`.
- URL `/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_1_3_sushi_wash&quality=low`, candidate/제작 중 · 미리 플레이. 기존1-1/1-2/1-5/1-6 및 개발코스 링크는 유지한다.
- 카드 설명은 `두 구역을 오가며 새우 사시미와 오이 초밥을 만들고 접시를 씻으세요.` 정도로 기존 스타일을 쓴다.
- createKitchenCampaignRound에 duration180, timingSource development로 연결한다. READY의03:00은 영상 관찰값이지만 시작 조건이 미확인이므로 DEV 상수로 둔다. snapshot levelId는 story-1-3, 기존 공통 시작/종료/재시작/점수 저장 경로를 사용한다. 별점 null/completed false 후보 정책 유지.
- 맵 데이터는 Story13KitchenCourse.ts에 이미 있으며 OMH가 배경을 만들고 있다. controller 연결은 Gemini의 소화기 작업 다음 차례다. **Astra가 실제 맵 연결과 함께 진입점 커밋을 통합할 것이므로 작업 완료 후 파일을 그대로 두고 보고한다.** 후보 링크의 실행을 직접 확인하지 않는다.

새 패키지/타이머/오디오 없음. 코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 이번 Task worker_done.
