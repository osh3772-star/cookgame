# 간단 구현: 본편 1-5 후보 진입점

기존 Copilot. 패드 통합은 main 18022f1 반영 완료. 이제 독점 수정 `src/visual/campaign/CampaignLevelCatalog.ts`, `CampaignSelectApp.ts`, `public/prototype.html`, 필요 시 `src/visual/story16/Story16PlayableApp.ts`의 코스 선택/진입 처리만, 결과서 `ops/dispatch/2026-11-17-stage13/copilot-story15-entry-result.md`(6줄 이하). Gemini는 Kitchen34 controller/scene와 Story15 level 파일 구현 중이므로 수정 금지. 검증 대기 상태에서 다른 워커를 기다리지 말고 아래 고정 ID 기준으로 진입점 구현. commit/push Astra.

- 코스 ID `course_story_1_5_pasta`, URL `/fixtures/web/story-1-6/?mode=kitchen34&course=course_story_1_5_pasta&quality=low`. 기존 1-6 메인 링크는 보존.
- 캠페인 catalog implementation에 `candidate` 값을 추가하고 story-1-5만 candidate 및 위 launchPath로 설정. campaign UI는 candidate를 `제작 중 · 미리 플레이`로 구분해 링크 허용, available과 합쳐 완성 수치로 집계하지 않는다. planned의 링크/잠금은 기존대로. 1-6 available은 변경하지 않는다. `candidate`는 원작 구현 후보임을 간결히 표시하되 내부 도구/기술 설명은 UI에 넣지 않는다.
- prototype에 기존 카드/스타일을 재사용하여 `스토리 1-5 · 곤돌라 파스타` 진입 버튼을 추가한다. 설명은 `움직이는 도마 작업대와 배식 곤돌라에서 토마토 파스타를 조리하세요.` 정도. low/high 선택 시 course 유지. 기존 DLC/1-6/캠페인 링크 유지.
- 앱 query parser가 KITCHEN34_COURSE_PRESETS를 이미 동적으로 허용하면 그대로 사용한다. story-1-5를 다른 스테이지(1-6) 클리어/기록으로 잘못 저장하지 않는다. 이번 kitchen 후보는 아직 라운드/별점/해금 미구현이므로 새 완료 기록을 만들지 않는다. main dynamic course API는 Gemini가 확장하므로 app에서 특별한 임의 좌표를 추가하지 않는다.
- 소규모 기존 UI 변경. 새 프레임워크/패키지/타이머/오디오 없음. 코드 검증/테스트/타입체크/린트/빌드/브라우저 QA 금지. 구현 완료 / 검증 대기와 worker_done.
