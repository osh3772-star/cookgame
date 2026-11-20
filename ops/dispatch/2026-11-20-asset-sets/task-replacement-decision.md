# 교체 후보 3종 판정서 작성

## 배경
`ops/dispatch/2026-11-20-asset-sets/replacement-comparison.md`에 map-tools-v0.1 현재본과
story-replacements-v0.1 교체본 3쌍의 실측 비교가 정리되어 있다. 다음 단계는 "그래서 어느 것을
장착하는가"를 근거와 함께 확정하는 것이다. 코드는 건드리지 않고 판정서만 쓴다.

## 작업 범위 (수정 허용 파일)
- 새 파일 1개: `ops/dispatch/2026-11-20-asset-sets/replacement-decision.md`

다른 파일은 수정하지 않는다. `public/assets/**`의 GLB를 교체하거나 이름을 바꾸지 않는다.
`git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.
`.bak-*` 백업 파일을 만들지 않는다. 문서는 한국어로만 쓴다.

## 요구 사항
1. 3쌍(A: story33-floor-seam → story33-floor-swatch, B: story44-rope-bridge → story44-rope-bridge,
   C: story45-sushi-neon → story45-sushi-neon-v01) 각각에 대해 판정을 하나씩 쓴다.
   - 판정 값은 `교체` / `유지` / `보류` 중 하나만 쓴다.
   - 근거는 `replacement-comparison.md`의 실측 수치를 인용한다(파일 크기, 노드 수, 바운딩 박스,
     루트 노드 이름, 재질·텍스처 수, 애니메이션 수).
   - `보류`면 무엇이 확인되면 결정할 수 있는지 한 줄로 적는다.
2. 판정마다 "교체 시 코드에서 바뀌어야 하는 것"을 적는다.
   - 로더 상수 이름과 현재 URL 상수 위치를 `파일:줄`로 적는다.
   - 루트 노드 이름이 바뀌는 경우(예: `S33_StoneFloor_Swatch_8x4` → `S33_StoneFloorSwatch`)
     어떤 코드가 그 이름에 의존하는지 확인해 `파일:줄`로 적는다. 의존이 없으면 "없음"이라고 쓴다.
3. 마지막에 "다음 작업" 절을 두고, 판정 결과 실행 순서를 3줄 이내로 적는다.
4. 확인하지 못한 것은 추정해서 쓰지 않는다. 확인 불가면 `확인 필요`로 표시하고 이유를 적는다.

## 완료 조건
- 위 4개 항목이 모두 채워진 문서 1개
- 인용한 `파일:줄`이 실제로 존재하는지 직접 열어 확인했는지 보고에 적는다
- 보고: 판정 3줄 요약 + 확인한 파일:줄 목록 + 확인 못한 항목
