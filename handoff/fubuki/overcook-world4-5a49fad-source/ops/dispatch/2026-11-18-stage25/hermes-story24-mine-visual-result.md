[Story24MineVisual] 구현 완료
- 신규 src:visual:levels:Story24MineVisual.ts 작성 (root, leftLedgeGroup, rightLedgeGroup, bridgeGroup, setAtmosphereTime, dispose)
- 좌우 황토빛 돌바닥(3.5x6.3), 중앙 어두운 깊은 틈, 아래 나무다리(폭2.1·깊이0.7) 구현, 바위벽/흩어진 돌은 walkable footprint 밖·아래, 배경 철로/터널 실루엣, 목재 기둥·로프, 좌측 배식밖 손님식당 장식
- 따뜻한 광산 등: emissive 재료 위주 + 작은 pointlight (shadow off, fast flicker 없음), setAtmosphereTime은 sim시간의 아주 작은 따뜻빛 변화만
- 자체 RAF/timer/camera/renderer 없음, 주방이나 바닥을 움직이지 않음, H255 대상 장식 geometry/material 묶음과 dispose 안전성 구현
- 코드 검증/타입체크/테스트/린트/빌드/브라우저 QA 금지
