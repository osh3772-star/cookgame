[Story13KitchenVisual] 구현 완료
- 신규 src/visual/levels/Story13KitchenVisual.ts 작성 (공개 API: root, constructor(includeFallbackExtinguisher?), getEnvironmentLoadStatus(), dispose())
- RestaurantEnvironmentAsset 비동기 반입: fallback floor/drain/planter/sign/extinguisher → 성공 시 replaced, 실패 시 fallback 유지
- floorPatch 3x3 (2.6/7/3 축척, Y=0), drain은 STORY13_FLOOR_DRAINS_DEV, planters는 STORY13_PLANTERS_DEV + 0.55x bambooPot
- 북쪽/좌우 배경, 연석, 외부 테이블/식물 추가, SUSHI CanvasTexture 간판, 빨간 소화기 prop
- dispose: idempotent, 인스턴스 제거 후 library.dispose, fallback/CanvasTexture 한 번만 해제
