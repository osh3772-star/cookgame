[Story23SkyVisual] 구현 완료
- 신규 src:visual:levels:Story23SkyVisual.ts 작성 (root, leftKitchenGroup, rightKitchenGroup, shuttleGroup, setShuttleX, setSkyTravel, dispose)
- 좌우 주방은 shared fixed center로 하늘에 부유, 셔틀 바구니는 (x,0,3.5) 이동, 바닥Y0
- 밝은 하늘, 먼 풍선/구름, 황금 목재 바닥, 위커 바구니, 크림 난간으로 구성, 위쪽 전달대 접근면은 두 주방 모두와 상호작용하므로 난간/식탁으로 가리지 않음
- 아래 손님 바구니: 옆/뒤 작은 체크 식탁, 의자, 배경 손님은 간단한 장식 실루엣만
- 자체 RAF/timer/physics 없음, setSkyTravel은 sim 거리만 사용, 자원/반복 dispose 안전성
- 코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지
