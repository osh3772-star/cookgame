스토리 1-1을 candidate로 노출하고 지정 URL로 연결했습니다. 기존 1-6/1-5 및 추가 코스 링크는 유지했습니다.
`course_story_1_1_sashimi` 라운드는 `story-1-1` READY/PLAYING/ENDED, 150초 `development` 설정으로 생성됩니다.
기존 앱 공통 라운드 종료·재시작·pause 경로와 snapshot `levelId` 기록을 사용하며 별점 null/completed false를 유지합니다.
정적 custom layout은 선택적 `isCustomLayoutCourseActive()`와 기존 moving fallback으로 bounds/obstacles/spawn/walkability 분기를 공유합니다.
Gemini 맵에는 해당 API와 유효한 `getCourseSpawnPose`, `getCourseObstacles`, `isCoursePositionWalkable` 값이 필요합니다. Rider transport는 moving course에만 유지했습니다.
구현 완료 / 검증 대기; 요청에 따라 코드 검증·테스트·타입체크·빌드·린트·브라우저 QA 미실행.
