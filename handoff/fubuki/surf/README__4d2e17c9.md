# Surf ’n’ Turf Kevin 1 모델 재사용 검수

- [원작 플레이어 PS4 글](https://coublood.hatenablog.com/entry/2020/12/25/180000)의 145613 컷은 월드 지도/카드이고 145616 컷은 HUD 03:57의 실제 플레이다. 145616은 두 주방, 청록색 물, 중앙 2열 벨트와 좌측 싱크·우측 도마가 보이지만 이 한 장에 양쪽 정박·이동 전체가 담기지 않는다.
- 현재 별도 테스트 fixture는 코드에 등록되어 있으나 캠페인 진입 메뉴에는 없음. [기존 실기 인계](https://drive.google.com/file/d/1-NggOVexW84qckiWtpJ_DyhEwy0-pUXp/view)는 테스트 순서 요청이며 실행 결과가 아니다.
- H255의 기존 플랫폼 SHA-256 `bbe79344ca59a41d41850b561bb4fd2a756bb84623045cfd13165f0a90f41c5f` 재사용. Blender에서 장비/벨트 부품 94개 확인, 임의 개발 이동 3값에서 모든 기하가 루트를 따라감. 정박·통로·게임 장착/조작 승인이나 대체 GLB 아님. 본편 Kevin 1과 혼용 금지.
