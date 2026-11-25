# 오버쿡 Web3D UI · 주문 티켓 냄비 표식 v01

- 원작: [Wok cooking · Interface In Game](https://interfaceingame.com/screenshots/overcooked-2-wok-cooking/)의 실제 Nintendo 1280×720 캡처. 상단 주문 티켓별 재료줄 아래에 두 짧은 손잡이가 있는 작은 검은 냄비 실루엣이 보인다. [Cooking 실제 캡처](https://interfaceingame.com/screenshots/overcooked-2-cooking/)에서도 같은 외형을 교차 확인했다. 이 두 화면만으로 조리법별 표시/숨김 조건은 확정하지 않는다.
- 기존 UI11 주문 종이 실 ZIP과 실제 UI 21plus 재료줄 PNG가 바탕만 제공하는 것을 확인했다. UI12 금화·점수판 또는 3D 조리도구와는 다른 주문 내부 표시다. 내장 이미지 생성으로 검은 냄비 단일 실루엣만 만들었다. 버튼·문자·배경·티켓 종이·조리 상태 로직 없음.
- production/oc2-hud-order-pot-step-icon-v01.png · 1561×1008 RGBA · 302,172 B · CRC32 3b927c31. A≥128 유효 bbox [388,266,1166,752), 778×486, 중심 (777,509). 원작 티켓의 약 22×14px 그림에 맞출 때 전체 캔버스를 약 44px 너비로 중앙 표시한다. 티켓 재료 임시 배치나 요리 규칙은 그대로 별도다.
- 16·24·30·36·44·48px 캔버스 합성 경계 확인. 유효 본체 한 연결 성분, 윤곽 2px 바깥 RGB 차이 0 및 A0. 원 PNG 3px 바깥 A≤4, 12px 바깥 A≤1의 검은 잔류로 1:1 대형 확대는 검증 범위 아님. 생성 PNG 자체 편집 없음.
- 실제 게임 반입/조리 사용 처리는 미검증. 원작·크기 프리뷰·SHA256SUMS 동봉.
