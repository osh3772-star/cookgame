[Story14KitchenVisual] 구현 완료
- 신규 src/visual/levels/Story14KitchenVisual.ts 작성 (root, constructor, getEnvironmentLoadStatus, setBeltTravel, dispose)
- RestaurantEnvironmentAsset 비동기 반입: fallback floor/drain/planters → 성공 시 교체, 실패 시 fallback 유지
- floorPatch 3x3 (9.6x8.4, scale X=(9.6/3)/2.64, Z=(8.4/3)/2.64, Y=0), 2개 ring center(-1.7,1.7,0) 바위+불 장식, 벨트 위아래 슬랫(height .015), setBeltTravel signed cumulative
- 야간 청록/붉은 간판, 외부 도로/화분/테이블 자체 형상, 소화기 prop
- dispose: idempotent, 인스턴스 제거 후 library.dispose, fallback/CanvasTexture/geometry/material/ownTexture 한 번만 해제
