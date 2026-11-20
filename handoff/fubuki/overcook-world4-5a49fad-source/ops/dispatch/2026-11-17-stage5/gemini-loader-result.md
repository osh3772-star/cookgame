# Gemini 작업 결과 보고: DLC 로더 상태 API (`getAvailability`, `hasIngredient`) 구현

- **작업자**: Gemini (Orca 보조 구현 워커)
- **태스크 ID**: `task_fd0bc2947c34`
- **상태**: `구현 완료 / 검증 대기`
  - *참고: 운영 지침에 따라 타입체크·테스트·빌드·린트·GLB 검증·브라우저 실행은 수행하지 않았으며, 코드 구현 완료 후 후부키(Fubuki) 팀에 검증을 인계합니다.*

## 1. 수정 및 생성 파일

1. `src/visual/fx/KitchenDlcIngredientLibrary.ts`
2. `src/visual/fx/KitchenDlcAssetLibrary.ts`
3. `ops/dispatch/2026-11-17-stage5/gemini-loader-result.md`

## 2. 공개 타입 및 메서드 명세

### 2.1 `src/visual/fx/KitchenDlcIngredientLibrary.ts`

- **Export 타입**:
  ```ts
  export interface KitchenDlcIngredientAvailability {
    disposed: boolean;
    expectedIngredientCount: number;
    expectedRootCount: number;
    matchedRootCount: number;
    completeIngredientCount: number;
    missingRootNames: string[];
  }
  export type DlcIngredientAvailability = KitchenDlcIngredientAvailability;
  ```
- **추가 메서드**:
  - `hasIngredient(id: string, state: IngredientLook): boolean`
    - 라이브러리가 `dispose()` 되었거나(`this.scene === null`), `this.manifest`에 존재하지 않는 재료 ID/상태이거나, 해당 루트 노드가 로드된 `this.roots` 맵에 없으면 예외를 던지지 않고 `false`를 반환합니다.
  - `getAvailability(): KitchenDlcIngredientAvailability`
    - geometry/material을 새로 생성·복제·해제하지 않고 현재 `this.manifest`와 `this.roots`를 비교하여 런타임 관측값만 반환합니다.
- **보존된 기존 시그니처**:
  - `static async load(glbUrl = defaultUrl): Promise<KitchenDlcIngredientLibrary>`
  - `createIngredient(id: DlcIngredientId, state: IngredientLook): Object3D`
  - `dispose(): void`

### 2.2 `src/visual/fx/KitchenDlcAssetLibrary.ts`

- **Export 타입**:
  ```ts
  export interface KitchenDlcAssetAvailability {
    disposed: boolean;
    expectedEquipmentCount: number;
    matchedEquipmentCount: number;
    missingEquipmentIds: string[];
    missingRootNames: string[];
  }
  export type DlcAssetAvailability = KitchenDlcAssetAvailability;
  ```
- **추가 메서드**:
  - `getAvailability(): KitchenDlcAssetAvailability`
    - geometry/material을 새로 생성·복제·해제하지 않고 `this.manifest.equipment`의 각 장비 ID별 `root`가 `this.scene.getObjectByName(root)`으로 조회되는지 관측하여 반환합니다.
- **보존된 기존 시그니처**:
  - `static async load(glbUrl = defaultUrl): Promise<KitchenDlcAssetLibrary>`
  - `createEquipment(id: DlcAssetId): Object3D`
  - `grip(id: DlcPropId, instance: Object3D, socket: Object3D, socketName?: KitchenSocket): void`
  - `rest(id: DlcPropId, instance: Object3D, surface: Object3D): void`
  - `point(id: DlcAssetId, instance: Object3D, name: string): Object3D`
  - `dispose(): void`

## 3. 계산 기준

1. **하드코딩 상수 배제**: `31`, `155`, `11`, `0` 등의 성공 상수를 하드코딩하지 않고 `this.manifest` 및 실제 로드된 `scene` 루트 상태에서 동적으로 계산합니다.
2. **`KitchenDlcIngredientLibrary.getAvailability()`**:
   - `disposed`: `this.scene === null` 여부.
   - `expectedIngredientCount`: `Object.entries(this.manifest)`의 재료 ID 수.
   - `expectedRootCount`: `this.manifest`의 재료 × 5상태(`whole`, `prepared`, `cooking`, `warning`, `ruined`)가 참조하는 **고유(unique) 루트 이름 수** (`Set<string>` 기준, 코드 주석에 명시).
   - `matchedRootCount`: `!disposed` 상태에서 고유 기대 루트 중 `this.roots.has(rootName)`이 참인 루트 수 (`disposed` 시 `0`).
   - `completeIngredientCount`: `!disposed` 상태에서 5개 상태(`whole`, `prepared`, `cooking`, `warning`, `ruined`)의 루트가 모두 로드된 재료 ID 수 (`disposed` 시 `0`).
   - `missingRootNames`: 고유 기대 루트 중 현재 `this.roots`에 없는 루트 이름 배열 (`disposed` 시 manifest의 전체 고유 기대 루트 이름 목록 반환).
3. **`KitchenDlcAssetLibrary.getAvailability()`**:
   - `disposed`: `this.scene === null` 여부.
   - `expectedEquipmentCount`: `Object.entries(this.manifest.equipment)`의 장비 ID 수.
   - `matchedEquipmentCount`: `!disposed` 상태에서 `this.scene.getObjectByName(spec.root)`가 존재하는 장비 ID 수 (`disposed` 시 `0`).
   - `missingEquipmentIds`: `this.scene`에서 `spec.root`를 찾지 못한 장비 ID 목록 (`disposed` 시 전체 장비 ID 목록).
   - `missingRootNames`: 누락된 장비들의 예상 루트 이름 목록 (`disposed` 시 전체 기대 루트 이름 목록).

## 4. 후부키(Fubuki) 팀 검수 요청 항목

1. **타입체크 및 빌드 검수**
   - `src/visual/fx/KitchenDlcIngredientLibrary.ts`, `src/visual/fx/KitchenDlcAssetLibrary.ts` 및 Claude Opus가 연결하는 `kitchen`/`story16` 호출부와의 TypeScript 타입 호환성 검증.
2. **`KitchenDlcIngredientLibrary` 동작 검수**
   - 정상 GLB 로드 시 `getAvailability()`가 `disposed: false`, 실제 매니페스트 기반 `expectedIngredientCount`/`expectedRootCount`, 실제 로드된 `matchedRootCount`/`completeIngredientCount` 및 `missingRootNames`를 정확히 반환하는지 확인.
   - 일부 루트 누락 scene 또는 `dispose()` 호출 이후 `matchedRootCount === 0`, `completeIngredientCount === 0`, `missingRootNames.length === expectedRootCount` 동작 확인.
   - `hasIngredient(id, state)`가 유효한 DLC 재료/상태에서 `true`, 알 수 없는 ID/상태 또는 `dispose()` 후 예외 없이 `false`를 반환하는지 확인.
3. **`KitchenDlcAssetLibrary` 동작 검수**
   - 정상 GLB 로드 시 `getAvailability()`의 `expectedEquipmentCount`, `matchedEquipmentCount`, `missingEquipmentIds`, `missingRootNames` 값 확인 및 `dispose()` 이후 상태 전이 확인.
   - `getAvailability()` 호출 전후로 추가적인 `Object3D`/geometry/material 복제나 해제가 발생하지 않는지 확인.
