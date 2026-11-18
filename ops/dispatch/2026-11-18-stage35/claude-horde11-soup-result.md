# Claude Opus — Hangry Horde 1-1 soup pot cooking and serving (implemented / awaiting verification)
- Existing engine reused end to end:
  - A pot on a hob (`insertHeldIngredientIntoContainer(actor, hob, 'boil')`) keeps every added item and restarts one boil over all of them, producing `boil(assembly(prepared veg…))`.
  - `transferContainerContentsToPlate` moves the cooked soup onto the plate and empties the pot for reuse, without duplication.
  - `serveHeldDish` matches the plate against active recipes and handles the dirty return as usual.
  - Missing before this change: soup recipes, plus a way for a level to register recipes outside the catalogs (the DLC catalog size is pinned at 31 by `kitchen-spec.test.ts`, so I did not add to it).
- Changed `src/visual/kitchen/kitchen-simulation.ts` (one additive option): `KitchenSimulationPolicyConfig.extraRecipes?: Recipe[]`. It is validated with `validateCatalog`, registered after the base/DLC recipes, and rejects id collisions (`DUPLICATE_EXTRA_RECIPE`). Courses that don't pass it are unchanged.
- New `src/visual/levels/HangryHorde11SoupKitchen.ts`:
  - recipes: `horde11SoupFood(vegs)`, `createHorde11SoupRecipe(id, label, vegs)`, `HORDE11_SOUP_RECIPES_DEV` (`horde.soup.potato|onion|carrot|leek`, three of one vegetable on a plate);
  - policy: `horde11SoupPolicyPatch(recipes?, potCapacity=3, boilTicks=6)` → `{extraRecipes, activeRecipeIds, containerCapacity:{pot}, processDurationsTicks:{boil}}`;
  - runtime: `new HangryHorde11SoupRuntime(simulation, {recipes?, potCapacity?, vegetables?})` with:
    - `addHeldToPot(actor, potStationId)`: prepared soup vegetables only; rejects raw, foreign, full or ruined;
    - `ladleIntoHeldPlate(actor, potStationId)` and `pourHeldPotOntoPlate(actor, plateStationId)`: only an empty clean plate and a cooked soup; the pot stays and is reusable;
    - `getPotState(stationId)` / `getHeldPotState(actor)` → `{potId, phase: empty|filling|cooking|cooked|burning|ruined, contents, capacity, progress, matchedRecipeId}`;
    - `matchSoupRecipe(food)`.
- Integrator interface (central controller, OpenCode course, OMH prep station):
  1. Merge `horde11SoupPolicyPatch()` into the 1-1 course policy, keeping its other fields.
  2. Course data:
     - prep device = simKind `chopping_board` (its own id);
     - pots = `hob` stations with `initialContainer {kind:'pot'}`;
     - potato/onion/carrot/leek crates, plate counters, serving and return.
  3. `interactAt`, in order:
     - held soup vegetable + pot target → `addHeldToPot`;
     - held empty plate + pot target → `ladleIntoHeldPlate`;
     - held pot + plate target → `pourHeldPotOntoPlate`;
     - otherwise the generic path. Return the result as the action message.
  4. Prep device: the existing `placeHeldOnStation` + `workOnBoard(actor, prepStationId, ticks)` (button press = work) + `pickupEntity`. The same entity becomes `prepared`; nothing is created.
  5. OMH `HangryHorde11PrepStation` mirrors that state: `loadRawVegetable` on place, `pressButton` on work, `takePrepared` on pickup. Its returned `FoodNode` is display-only and must not spawn an item.
  6. HUD/progress ring: `getPotState`. Pause and retry need nothing extra (engine ticks and course reset).
  - Contract sent to the coordinator for OMH and OpenCode.
- DEV, unmeasured: the recipe set (three of one vegetable), plate as the soup vessel (the engine has no bowl kind), pot capacity 3, boil 6 ticks, base score 60, burn and ruin timing (engine defaults).
- Fubuki checks after wiring:
  - raw or foreign vegetables rejected;
  - three prepared vegetables cook into a soup that matches its order;
  - items added mid-cook are kept;
  - plating works both ways and the pot is reusable;
  - no duplicate items;
  - burnt soup can't be plated;
  - other courses are unaffected by `extraRecipes`.

  Not run: tests, typecheck, lint, build, browser.
