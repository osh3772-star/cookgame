# Hermes — Night of the Hangry Horde Story 1-1 prep station

## Files created
- `src/visual/levels/HangryHorde11PrepStation.ts`
- `ops/dispatch/2026-11-18-stage35/hermes-horde11-prep-result.md`

## Public API (exact)
- `new HangryHorde11PrepStation()`
- `public readonly root: THREE.Group`
- `public loadRawVegetable(vegetableId: string): boolean`
- `public pressButton(): void`
- `public takePrepared(): { vegetableId: string; prep: 'prepared' } | null`
- `public syncFromSimulation(vegetableId: string | null, preparedVegetableId: string | null, status: Story11PrepStatus): void`
- `public get vegetableId(): string | null`
- `public get preparedVegetableId(): string | null`
- `public get prepStatus(): Story11PrepStatus`
- `dispose(): void`

## Contract
- Prep device is visual mirror only. Ops owns simulation ingredient identity.
- Flow: loadRawVegetable on place → pressButton on work → takePrepared on pickup.
- Never spawns a second item from its FoodNode; takes the identity only.
- syncFromSimulation(): central scene owner keeps visual in sync with simulation.
- Course registers it as `chopping_board` (simKind).

## Exported constants (DEV)
- `STORY11_SUPPORTED_VEGETABLES`: `['potato', 'onion', 'leek', 'carrot']`
- `STORY11_PREP_STATION_BOX_SIZE_DEV`: 0.9
- `STORY11_PREP_STATION_BUTTON_RADIUS_DEV`: 0.18
- `STORY11_PREP_STATION_BOX_HEIGHT_DEV`: 0.5
- `STORY11_PREP_STATION_TOP_Y_DEV`: 0.25
- `STORY11_PREP_STATION_BUTTON_Y_DEV`: 0.25

## Dependencies
- `../kitchen/kitchen-catalog-data` — `INGREDIENT_CATALOG_BY_ID`, `IngredientCatalogEntry`
- `../kitchen/kitchen-core` — `FoodNode` (for prepared node reference)

## Read existing kitchen item types
- Uses `INGREDIENT_CATALOG_BY_ID` (map from catalog data) to validate vegetable IDs
- Uses `prepOperations` / `allowedProcessOps` from catalog to determine valid prep ops
- Uses `FoodNode` type from kitchen-core for prepared node reference
- Uses `Operation` type from kitchen-catalog-data for operation naming

## Assumed gameplay values (explicit DEV)
- Prep duration not modeled as a tick; pressButton() is a synchronous state transition.
- Preparation algorithm: left-most allowed operation from `prepOperations ∩ allowedProcessOps`.
- Take succeeds exactly once; after `takePrepared()` the station returns to `idle`, and the caller retrieves the prepared FoodNode and reloads with loadRawVegetable() for the next order.
- No collision, physics, or game-scene integration; purely visual/data state.

## Status
- Implemented / pending verification (no tests, build, lint, or QA executed as instructed)
