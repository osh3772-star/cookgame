# 간단 구현: 회전섬 코스 시작 메뉴

기존 Copilot CLI. 독점 수정 `public/prototype.html`, 결과서 `ops/dispatch/2026-11-17-stage10/copilot-island-launcher-result.md`(5줄 이내)만. 이 HTML은 원작1-6을 주 진입점으로 유지한다. 새 회전섬 컨트롤러/앱은 Gemini/OpenCode가 구현 중이며 Astra가 도착 후 함께 반영한다. 다른 소스 파일 수정 금지.

- 기존 추가 코스 카드들과 같은 구조로 `회전섬 팬케이크` 카드를 추가한다. 개발 코스 표시, 짧은 설명: 고정 버튼으로 섬을 돌리며 반죽·팬 조리·배식을 진행합니다.
- 링크 `/fixtures/web/story-1-6/?mode=kitchen34&course=course_dlc_rotating_pancakes&quality=low`. 현재 HTML의 quality 선택 로직과 data 속성 규칙을 그대로 따라 low/high 변경이 링크에도 반영되도록 한다.
- 기존 1-6 기본 진입/캠페인/스모어/기본 조리 코스 링크 유지. 새 카드에 원작 Surf 3-3 완성·검수 통과를 표시하지 않는다.
- 기존 스타일 재사용만, 새 프레임워크·패키지·아이콘·이미지 생성 없음. 조작 도움말에는 이미 구현된 `V 셰프 전환`, `P 일시정지`가 빠져 있으면 같은 형태로 추가한다. 정확한 이동·조리 키는 현재 도움말 유지.

테스트/타입체크/빌드/린트/브라우저 QA/검수 금지. 구현 완료 / 검증 대기. commit/push Astra. worker_done으로 파일 목록 보고.
