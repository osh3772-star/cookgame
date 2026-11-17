# Astra 배정: Gemini — DLC 로더 상태 API 구현

프로젝트 C:/Users/eric5/OneDrive/Desktop/오버쿡. 에셋 복사 완료 후 이어지는 코드 구현 작업이다. 총괄은 Astra이고 검증은 후부키가 한다. Claude는 kitchen/story16 호출부를 구현 중이며 아래 두 로더는 이번 작업에서 Gemini가 독점 수정한다.

## 수정 범위

- `src/visual/fx/KitchenDlcIngredientLibrary.ts`
- `src/visual/fx/KitchenDlcAssetLibrary.ts`
- `ops/dispatch/2026-11-17-stage5/gemini-loader-result.md`

## 구현

1. KitchenDlcIngredientLibrary에 `getAvailability()`를 추가한다. 반환 타입도 export한다. 필드: `disposed: boolean`, `expectedIngredientCount: number`, `expectedRootCount: number`, `matchedRootCount: number`, `completeIngredientCount: number`, `missingRootNames: string[]`. 현재 manifest의 재료×상태 목록과 로드된 실제 scene 루트로 계산한다. 31/155/0 성공 상수를 쓰지 않는다. disposed 시 로드된 수는 0이며 missing은 manifest의 실제 예상 이름을 보고한다. manifest가 동일 루트를 참조하면 expectedRootCount는 고유 루트 수로 정의하고 주석에 명시한다.
2. `hasIngredient(id: string, state: IngredientLook): boolean`을 추가한다. 알려지지 않은 ID/상태나 dispose된 상태에서는 false를 반환하고 예외를 던지지 않는다. 기존 createIngredient/load/dispose 동작과 시그니처를 보존한다.
3. KitchenDlcAssetLibrary에도 `getAvailability()`를 추가한다. 반환 타입 export. 필드: `disposed: boolean`, `expectedEquipmentCount: number`, `matchedEquipmentCount: number`, `missingEquipmentIds: string[]`, `missingRootNames: string[]`. manifest.equipment의 root와 실제 scene 이름을 이용한다. ID별 기대 장비 수로 계산한다.
4. 이 API는 후부키 패널이 실제 런타임 정보를 보여주기 위한 구현이다. 독립 검수나 PASS 판정 함수로 만들지 않는다. geometry/material을 새로 만들거나 dispose하지 않고 관측용 값을 반환한다. 기존 장비 생성·소켓 부착 API를 바꾸지 않는다.

## 경계

소스·명세 읽기와 코드 편집만 수행한다. 타입체크·테스트·빌드·린트·GLB 검증·브라우저 실행을 하지 않는다. 테스트 작성도 제외. kitchen/story16 코드, contracts, 원본 GLB/manifest, 잠금 파일을 수정하지 않는다. Astra가 완료 파일을 main에 반영하므로 워커는 commit/push하지 않는다.

완료 시 변경 파일, 정확한 공개 타입/메서드, 계산 기준, 후부키 검수 요청을 결과서에 적고 worker_done으로 Astra에 보고한다. 상태는 구현 완료 / 검증 대기다.
