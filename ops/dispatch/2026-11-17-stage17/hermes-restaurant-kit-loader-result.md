# 결과 요약

-new src/visual/levels/RestaurantEnvironmentAsset.ts: RestaurantEnvironmentPart union, loadRestaurantEnvironmentAsset, create/dispose API. GLBLoader로 6 root 추출, world transform 분해 후 전시용 translation만 0 정규화. mesh/geometry/material 공유 shallow clone, dispose idempotent, library 자원만 Set 중복 제거.