# 구현: 프로토타입 시작 화면

기존 Gemini CLI와 사용자가 선택한 모델을 유지한다. `public/prototype.html`과 10줄 이내 `ops/dispatch/2026-11-17-stage6/gemini-prototype-menu-result.md`만 소유한다. 다른 워커 파일·패키지·설정·잠금 파일을 수정하지 않는다.

사용자가 바로 플레이할 수 있는 한국어 정적 시작 화면을 구현한다. 기존 Three.js/Vite 구조의 보조 진입점이며 별도 프레임워크 도입은 작업 범위가 아니다. Astryx shell-top-nav 템플릿의 중앙 정렬 프레임과 KbdShowcase 구성을 참고하고 기존 게임의 색조를 따른다. 메뉴 3개를 명확한 링크로 제공한다.

- 스토리 1-6: `fixtures/web/story-1-6/?quality=low`
- 기본 34종 주방: `fixtures/web/story-1-6/?mode=kitchen34&course=course_all_34_freeplay&quality=low`
- 모닥불 스모어: `fixtures/web/story-1-6/?mode=kitchen34&course=course_dlc_campfire_smores&quality=low`

프로토타입 서버는 repo root Vite(5173)다. 페이지는 `/prototype.html`이다. URL은 위 상대 경로를 사용해 서버 루트가 서브디렉터리여도 작동하도록 한다. 주 메뉴는 모닥불 코스. 기본 품질 low는 H255에서 시작하기 위한 선택이며 성능 측정 결과라고 쓰지 않는다. 사용자가 high를 선택하면 메뉴 href의 quality만 바꾸는 선택 기능을 넣어도 된다.

조작: WASD/방향키 이동, Space/E 집기·내려놓기·배식, C/F 손질·설거지(풀무는 누르기 유지), V 셰프 전환(주방 모드), Enter 스토리 시작, X/Escape 작업 취소. 모닥불 간단 흐름: 장작 공급대 Space → 손질대 C 3회 → 모닥불 Space → 마시멜로 굽기 → 크래커/초콜릿 또는 바나나와 접시에 담아 배식. 두 셰프는 한 명씩 V로 교대 조작한다. 배낭 소지 셰프를 마주 보고 다른 셰프의 빈손 Space로 마시멜로를 얻는다.

제품 화면에 내부 해시·테스트 수·검수 체크리스트·AGENTS 설명을 넣지 않는다. 작은 '개발 중 프로토타입' 표시는 가능. 외부 CDN/네트워크/생성이미지/새 라이브러리 없이 완결한다. 모바일에서 내용이 넘치지 않도록 하되 PC 키보드 권장임을 명시한다. semantic HTML, 링크 focus 표시, 읽기 쉬운 한글.

코드 검토/테스트/타입체크/린트/빌드/브라우저 QA를 하지 않는다. 구현 완료 / 검증 대기로 짧게 보고하고 worker_done. commit/push는 Astra.
