# Hermes — Night of the Hangry Horde Story 1-1 prep station

## Files created
- `src/visual/levels/HangryHorde11PrepStation.ts`
- `ops/dispatch/2026-11-18-stage35/hermes-horde11-prep-result.md`

## Public API (exact)
- `new HangryHorde11PrepStation()`
- `public readonly root: THREE.Group`
- `public loadRawVegetable(vegetableId: string): boolean`
- `public pressButton(): void`
- `public takePrepared(): FoodNode | null`
- `public get vegetableId(): string | null`
- `public get preparedVegetableId(): string | null`
- `public get prepStatus(): 'idle' | 'loading' | 'preparing' | 'ready' | 'taken'`
- `public get action(): 'none' | 'load' | 'prepare' | 'take'`
- `dispose(): void`

## Exported constants (DEV)
- `STORY11_SUPPORTED_VEGETABLES`: `['potato', 'onion', 'leek', 'carrot']`
- `STORY11_PREP_STATION_BOX_SIZE_DEV`: 0.9
- `STORY11_PREP_STATION_BUTTON_RADIUS_DEV`: 0.18
- `STORY11_PREP_STATION_BOX_HEIGHT_DEV`: 0.5
- `STORY11_PREP_STATION_TOP_Y_DEV`: 0.25
- `STORY11_PREP_STATION_BUTTON_Y_DEV`: 0.25

## Dependencies
- `../kitchen/kitchen-catalog-data` — `INGREDIENT_CATALOG_BY_ID`, `IngredientCatalogEntry`, `Operation`
- `../kitchen/kitchen-core` — `FoodNode`, `Operation`

## Read existing kitchen item types
- Uses `INGREDIENT_CATALOG_BY_ID` (map from catalog data) to validate vegetable IDs
- Uses `prepOperations` / `allowedProcessOps` from catalog to determine valid prep ops
- Uses `FoodNode` type from kitchen-core for prepared node representation
- Uses `Operation` type from kitchen-core for operation naming

## Assumed gameplay values (explicit DEV)
- Prep duration not modeled as a tick; pressButton() is a synchronous state transition.
- Preparation algorithm: left-most allowed operation from `prepOperations ∩ allowedProcessOps`.
- Take succeeds exactly once; after `takePrepared()` the station returns to `idle`, and the caller retrieves the prepared FoodNode and reloads with loadRawVegetable() for the next order.
- No collision, physics, or game-scene integration; purely visual/data state.

## Status
- Implemented / pending verification (no tests, build, lint, or QA executed as instructed)
