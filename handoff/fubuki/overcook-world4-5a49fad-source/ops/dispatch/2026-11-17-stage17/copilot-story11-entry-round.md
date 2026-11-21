# 구현: 본편 1-1 진입점과 라운드

투척 앱 결과는 main 8ea39f6에 반영했다. TouchPad 보완은 OMH가 진행 중. 이번 독점 파일: `src/visual/campaign/CampaignLevelCatalog.ts`, 필요한 경우 `CampaignSelectApp.ts`, `KitchenCampaignRound.ts`, `src/visual/story16/Story16PlayableApp.ts`, `public/prototype.html`, 결과서 `ops/dispatch/2026-11-17-stage17/copilot-story11-entry-round-result.md` 6줄 이하. Gemini의 controller/scene/Story11 맵/시뮬레이션 파일 수정 금지. commit/push Astra.

Gemini가 `course_story_1_1_sashimi`를 구현 중. URL `/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_1_1_sashimi&quality=low`, title `스토리 1-1 · 사시미 주방`, 캠페인 level ID `story-1-1`.
- story-1-1을 기존 story-1-5와 같은 candidate/제작 중 · 미리 플레이로 노출, available/완성 집계와 분리. 기존1-6/1-5/DLC 링크 유지. prototype에는 기존 카드 스타일의 진입 링크 추가. 문구 `생선과 새우를 썰어 접시에 담고 배식하세요.` 정도.
- `createKitchenCampaignRound`가 새 코스에 READY/PLAYING/ENDED 라운드를 반환하도록 확장. 영상 READY에 02:30이 보였으므로 duration150을 사용하되 **카운트다운 시작 규칙은 미검증이므로 timingSource='development'**, 상수에도 DEV 표시. 현재1-5 동작 유지.
- 앱의 라운드 시작/정지/종료/결과/재시작/일시정지/셰프입력/점수 저장 경로를 1-1에도 연결한다. 기존 code에 story-1-5 하드코딩이 있으면 round snapshot.levelId로 일반화. 별점 null, completed false 유지, 기록 1회만. 후보 실행을 campaign 완성으로 표시하지 않는다. query course/quality 유지, round reset과 simulation reset/spawn/input reset 함께 처리.
- 이 맵은 정적 custom layout. Gemini가 새 `isCustomLayoutCourseActive():boolean` API를 추가할 수 있으므로 기존 moving-platform 조건으로 bounds/obstacles/spawn 분기하는 위치에서 선택적 구조 포트로 이 API를 우선 사용하고 없으면 기존 moving API로 fallback한다. 실제 rider transport는 기존 consumePlatformRiderPoses 흐름만 유지, 정적 맵을 강제로 이동시키지 않는다. 필요한 API 요구사항을 보고하되 대기로 멈추지 않는다.

기존 스타일 재사용, 새 패키지/타이머/오디오 없음. 코드 검증/테스트/타입체크/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기 및 이번 새 Task worker_done.
