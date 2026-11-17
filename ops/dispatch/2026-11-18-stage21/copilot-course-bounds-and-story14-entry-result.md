스토리 1-4를 candidate 미리 플레이 카드와 `course_story_1_4_sushi_conveyors` URL에 연결했습니다.
라운드 snapshot은 `story-1-4`, 210초 `development`이며 기존 후보 기록 정책을 사용합니다.
MovementController는 유효 범위 override를 복사 적용하고 null/무효 시 config 기본 경계를 사용합니다.
CameraRig는 코스 view bounds로 기존 resize 계산을 재사용하고, Story 복귀 시 기본 범위로 돌아갑니다.
앱은 controller의 bounds API를 선택적으로 사용하며 custom layout rider pose를 기존 동기화 경로로 소비합니다.
구현 완료 / 검증 대기; 요청에 따라 코드 검증·테스트·타입체크·린트·빌드·브라우저 QA 미실행.
