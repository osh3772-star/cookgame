# 결과 요약

- RestaurantEnvironmentAsset.ts: prepareExtractedRoot에 node.position.set(0,0,0)을 updateMatrix 앞에 추가(root translation만 정규화). rootNames.map을 nullable 후보 수집→missing 확인→정리→throw→확정 순서로 변경.
- Story11KitchenVisual.ts: getEnvironmentLoadStatus() 추가, async loadRestaurantEnvironmentAsync()로 floorPatch 3×3 배치(7.8×7.0, scale .984848/1/.883838), drain 2개(Y=.004), diningSet 4개(0.72배), 화분 2개 추가, disposed/idempotent dispose.
- 대체: wallPanel 미사용, 기존 procedural floor/drain/table/seat fallback만 숨김. 결과서 5줄 이하.