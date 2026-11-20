`Story16PlayableApp.ts`에서 회전섬/셔틀을 공통 이동 플랫폼으로 연결했습니다.
동적 코스는 기본 바닥 collider를 제외하고, 코스 collider·비활성 셰프 충돌과 walkable 판정을 사용합니다.
tick 후 플랫폼 rider 포즈를 한 번 반영하고 두 셰프 transform/root/roster/controller 포즈를 동기화합니다.
초기 코스 진입, 패널 선택, 재시작, 모드 진입 시 controller 제공 스폰 포즈를 적용합니다.
`public/prototype.html`에 개발 코스 `이동 발판 만두` 메뉴 링크를 추가했습니다.
pause 및 기존 코스/셰프 전환 흐름은 유지했습니다.
구현 완료 / 검증 대기; 요청에 따라 테스트·타입체크·빌드·린트·QA 미실행.
