# Story 1-4 폴백 색상 대비 조정 (상수 값만 변경)

## 배경
Story 1-2와 1-3에서 바닥·벽 대비를 올려 화면 가독성을 개선했다. 같은 기준을 Story 1-4에 적용한다.

## 작업 범위 (수정 허용 파일)
- `src/visual/levels/Story14KitchenVisual.ts` — 유일한 수정 대상

## 절대 규칙 (이번 작업에서 가장 중요)
- **기존 `_makeMaterial(...)` 호출의 인자 값만 바꾼다.**
- 새 함수, 새 변수, 새 반복문, 새 그룹, 새 메시를 추가하지 않는다.
- 기존 코드 블록을 다른 위치로 옮기지 않는다. 함수 본문 구조를 바꾸지 않는다.
- `Math.random()`을 쓰지 않는다.
- 파일을 저장한 뒤 반드시 `npx tsc --noEmit`을 실행해 구문 오류가 0인지 확인한다.
  구문 오류가 나오면 저장을 되돌리고 다시 시도한다.
- `.bak-*` 백업 파일을 만들지 않는다.
- `git add`/`git commit`/`git push`/`git checkout`/`git reset`/`git stash`를 실행하지 않는다.

## 변경할 값
아래 항목의 색·거칠기만 조정한다. 값은 제안이며, 더 나은 판단이 있으면 이유와 함께 바꿔도 된다.
1. `_createFallbackFloor`: 바닥 `0x7a7a7a` → `0x8a8d96`, 타일 `0x6a6a6a` → `0xb2aea2`.
   타일과 바닥의 밝기 차이를 벌려 체커 패턴이 보이게 한다.
2. `_createFallbackDrains`: 프레임 `0x525d6b` → `0x424954`, 슬롯 `0x1e293b` → `0x161c26`.
3. `_createNorthBackground`: 벽 `0x2a2a3a` → `0x181824`, 차양 `0x111111` → `0x0b0d12`.
4. `_createLowerCurb`: `0x3a3a3a` → `0x22242a`.
5. `_createLeftRightCorridors`: `0x2a2a3a` → `0x1c1e28`.
6. `_createExternalTablesAndPlants`: 테이블 `0x5a4a3a` → `0x42362a`.
7. 빨간 발광 재질이 있으면 emissive 강도를 1.2 이하로 유지한다. 1.2를 넘는 값이 있으면 낮춘다.
8. 순수 검정(`0x000000`)과 순수 흰색(`0xffffff`)을 새 색으로 쓰지 않는다.

## 완료 조건
- `npx tsc --noEmit` 통과 (구문 오류 0)
- `npx vitest run src/visual` 통과
- 보고: 변경 전 → 후 값을 표로 정리. 7번 항목의 현재 emissive 값과 조치 결과를 함께 적는다.

## 보고 형식
`구현 완료 / 검증 대기` 로 시작한다. PASS 표기는 쓰지 않는다.
