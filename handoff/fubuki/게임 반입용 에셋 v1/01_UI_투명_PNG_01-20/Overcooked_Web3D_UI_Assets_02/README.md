# Overcooked! 2 Web3D 개별 UI 에셋 02

게임 적용 전용으로 분리한 무문자 PNG. 게임 코드나 장면에는 아직 적용하지 않았습니다.
레퍼런스: [실제 UI 캡처 01](https://drive.google.com/file/d/1Z7vb2GH8sb3nF59CFZX-fQ-QxV2D2LTe/view).
[기본·포커스 세트 01](https://drive.google.com/file/d/16YhI-ZYejH1B-3qB2EcEastFc1XtMG6w/view)와 함께 사용합니다.
재제작된 PNG이며 원작 스크린샷 픽셀은 배포하지 않습니다. 상태 색과 형상은 원작 스타일을 참고한 제작값입니다.

- `manifest.json`의 각 sourceRectPx는 투명 여백을 제외할 때 사용하는 [x, y, 너비, 높이]입니다.
- 탭은 공통 목적지 사각형(예: 240×50px)과 같은 중앙 앵커를 유지하고 상태별 sourceRect를 적용하세요. 텍스트는 별도 레이어입니다.
- 카드가 포함된 경우 배경 이미지는 이 카드 뒤가 아니라 카드 안쪽 안전 영역 위에 올립니다. 원래 비율을 유지하세요.
- PNG·알파·크기와 ZIP 해시를 확인했습니다. 실제 게임 장면 반영·브라우저 플레이는 별도입니다.

포함: ui-tab-pressed, ui-tab-disabled
