# Story 5-2 채소 손질·서빙 규칙 모듈 인계 (OpenCode → Claude Opus)

- 작업 트리: `C:/Users/eric5/orca/workspaces/오버쿡/fubuki-story-integration-1119`
- 기준 HEAD: `6f5125c` (5-2 진입·서빙·접시 반환 연결)
- 새 파일: `src/visual/levels/Story52KitchenRules.ts` (OpenCode 소유)
- 수정한 내 소유 파일: `src/visual/levels/Story52KitchenCourse.ts` (준비 상태·설명만 갱신)
- 공유 파일은 수정하지 않았습니다: `Kitchen34PlayController.ts`, `Kitchen34InteractiveScene.ts`, `KitchenCampaignRound.ts`, `CampaignLevelCatalog.ts`, `kitchen-core.ts`, `kitchen-simulation.ts`.
- 타입 검사·빌드·브라우저 QA는 하지 않았습니다. **구현 완료 / 검증 대기**.

## 0. 한 줄 요약

5-2에서만 호출하는 판정 함수 4개와 준비 상수 2개를 제공합니다. 엔진 호출을 대체하지 않고, 기존 상호작용 지점에서 **사전 거부·메시지·팁 값**만 결정합니다. 다른 맵은 이 모듈을 호출하지 않으므로 레시피 동작이 바뀌지 않습니다.

## 1. 실제 엔진 공백 (왜 이 모듈이 필요한가)

1. `KitchenSimulation.insertHeldIngredientIntoContainer`는 `prepOperations: ['chop']` 재료를 **서빙 용기(접시)에만** `WRONG_PREP`로 거부합니다. 팬에는 손질 안 된 토마토·소고기가 들어가고, `pan(ready beef)`처럼 어떤 주문과도 매칭되지 않는 음식이 만들어집니다.
2. 접시는 손질된 base 카탈로그 재료를 종류 제한 없이 받습니다. 5-2 접시에 생선·밥을 올려 버거가 아닌 접시를 만들 수 있습니다.
3. 현재 5-2 배식은 공용 `serveHeldDish(..., 8)` 경로를 그대로 씁니다. 서쪽 해치·접시·주문 일치 여부를 5-2 규칙으로 먼저 설명해 주는 층이 없습니다.

주문 시드는 이미 Opus가 `STORY52_ORDER_CYCLE_RECIPE_IDS`로 맞췄으므로(03:58 `[cheese, lettuce_tomato]` → 다음 `basic`) 이 모듈은 주문 시드를 건드리지 않습니다.

## 2. 내보내는 API

| 이름 | 형 | 용도 |
|---|---|---|
| `STORY52_PREP_DURATION_TICKS_DEV` | `3` | 5-2 시뮬레이션 `prepDurationTicks` (현재 공용 값과 동일) |
| `STORY52_SERVE_TIP_DEV` | `8` | 5-2 배식 팁 (현재 공용 값과 동일) |
| `STORY52_PREP_RULES` | 표 | 번/소고기/치즈/양상추/토마토의 손질·가열·근거 |
| `evaluateStory52BoardWork(input)` | 판정 | 도마 손질 진행 상태·메시지·FX용 재료 ID |
| `evaluateStory52PlateInsert(input)` | 판정 | 접시에 재료를 올리기 전 5-2 재료/손질 검사 |
| `evaluateStory52PanInsert(input)` | 판정 | 팬에 넣기 전 `pan` + 소고기 + 손질 검사 |
| `evaluateStory52Serve(input)` | 판정 | 서쪽 해치·접시·주문 일치 검사, 팁 값 반환 |
| `getStory52TicketLabel(recipeId)` | `string` | HUD용 한글 티켓 이름 |

`STORY52_PREP_RULES`의 근거 구분:

| 재료 | 도마 필요 | 가열 | 영상에서 직접 확인 |
|---|---|---|---|
| `burger_bun` | 아니오 | 없음 | 상자에서 바로 사용 |
| `beef` | 예 | `pan` | 티켓의 팬+김 sub-icon |
| `cheese` | 예 | 없음 | base 레시피의 `prepared(cheese)` |
| `lettuce` | 예 | 없음 | 도마에서 썸 (2P 영상) |
| `tomato` | 예 | 없음 | 도마에서 썸 (2P 영상) |

## 3. 컨트롤러 연결점

현재 줄 번호는 이 작업 트리 기준입니다. 워킹 트리 변경으로 밀릴 수 있으므로 메서드/주석 이름을 우선 기준으로 삼으세요.

### A. 시뮬레이션 정책 — `selectCoursePreset` (`prepDurationTicks: 3`, 현재 2456행)

5-2 분기에서 상수를 쓰고 싶을 때만:

```ts
prepDurationTicks: courseId === STORY52_COURSE_ID
  ? STORY52_PREP_DURATION_TICKS_DEV
  : 3,
```

- 이 위치에서는 `this.world4`가 아직 **이전 코스 값**입니다(대입은 2690행). 반드시 지역 변수 `courseId`나 `preset.world4Course === 'story52'`로 판별하세요.
- 값이 같으므로 동작 변화는 없습니다. 5-2 연결을 코드에 드러내는 용도입니다.

### B. 배식 — "3. Serving pass" (현재 4069~4080행)

기존:

```ts
if (target.simKind === 'serving_station' && heldCont?.servingVessel) {
  this.cmdCounter += 1;
  const out = this.simulation.serveHeldDish(this.actorId, `cmd_k34_${this.cmdCounter}`, 8);
  ...
}
```

5-2 분기 제안:

```ts
if (target.simKind === 'serving_station' && heldCont?.servingVessel) {
  if (this.world4?.key === 'story52') {
    const decision = evaluateStory52Serve({
      stationId: target.stationId,
      held: heldCont,
      orders: this.simulation.getSnapshot().orders
    });
    if (!decision.allowed) {
      this.lastActionMessage = decision.messageKo;
      return { ok: false, action: 'serve_rejected', message: this.lastActionMessage };
    }
    this.cmdCounter += 1;
    const out = this.simulation.serveHeldDish(
      this.actorId,
      `cmd_k34_${this.cmdCounter}`,
      decision.tipValue
    );
    // 이후 성공/거부 처리는 기존 코드 그대로
  } else {
    // 기존 경로 그대로 (팁 8)
  }
}
```

- `heldCont`는 `ContainerRuntimeEntity`라서 `Story52HeldDishSnapshot`과 구조적으로 호환됩니다(추가 필드 무시).
- **엔진 호출을 대체하지 마세요.** `allowed: true`일 때만 기존 `serveHeldDish`를 호출하고, 엔진의 최종 판정을 그대로 받습니다.
- `decision.orderId`는 HUD/로그용입니다. 엔진이 자체적으로 주문을 선택하므로 `serveHeldDish`에 넘기지 않습니다.

### C. 접시에 재료 올리기 — "5. Insert held ingredient" (현재 4148~4154행)

기존:

```ts
if (heldIng && stationCont) {
  const op = resolveOperationForStationAndContainer(target, stationCont.kind);
  this.simulation.insertHeldIngredientIntoContainer(this.actorId, target.stationId, op);
  ...
}
```

5-2 분기 제안:

```ts
if (heldIng && stationCont) {
  if (this.world4?.key === 'story52' && stationCont.servingVessel) {
    const decision = evaluateStory52PlateInsert({
      ingredientId: heldIng.ingredientId,
      prep: heldIng.prep,
      vesselKind: stationCont.kind
    });
    if (!decision.allowed) {
      this.lastActionMessage = decision.messageKo;
      return { ok: false, action: 'plate_rejected', message: this.lastActionMessage };
    }
  }
  const op = resolveOperationForStationAndContainer(target, stationCont.kind);
  this.simulation.insertHeldIngredientIntoContainer(this.actorId, target.stationId, op);
  ...
}
```

### D. 팬에 재료 넣기 — 같은 "5. Insert held ingredient" 분기

```ts
if (this.world4?.key === 'story52' && stationCont.kind === 'pan') {
  const decision = evaluateStory52PanInsert({
    ingredientId: heldIng.ingredientId,
    prep: heldIng.prep,
    operation: resolveOperationForStationAndContainer(target, stationCont.kind)
  });
  if (!decision.allowed) {
    this.lastActionMessage = decision.messageKo;
    return { ok: false, action: 'pan_rejected', message: this.lastActionMessage };
  }
}
```

- `resolveOperationForStationAndContainer`가 `null`을 반환하면 `WRONG_OPERATION`으로 거부됩니다.
- 이 검사가 없으면 손질 안 된 소고기가 팬에 들어가 `pan(ready beef)`가 만들어집니다. 현재 엔진은 이 경우를 막지 않습니다.

### E. 도마 — `target.simKind === 'chopping_board'` (현재 4352행)

기존은 `workOnBoard` 후 `st.occupiedEntityId`를 FX의 `ingredientId`로 넘깁니다. 이 값은 `ing_tomato_12` 같은 **엔티티 ID**이지 `tomato`가 아닙니다. 5-2에서는 스냅샷에서 재료를 찾아 실제 재료 ID를 넘기세요.

```ts
const done = this.simulation.workOnBoard(this.actorId, target.stationId, 1);
const snap = this.simulation.getRuntimeEntitiesSnapshot();
const st = snap.stations.find((s) => s.stationId === target.stationId);
const ing = st?.occupiedEntityId
  ? snap.ingredients.find((i) => i.entityId === st.occupiedEntityId)
  : null;

if (this.world4?.key === 'story52' && ing) {
  const decision = evaluateStory52BoardWork({
    ingredientId: ing.ingredientId,
    prep: ing.prep,
    prepProgressTicks: ing.prepProgressTicks,
    prepRequiredTicks: ing.prepRequiredTicks,
    completedNow: done
  });
  this.lastActionMessage = decision.messageKo;
}

// FX: ingredientId에는 st.occupiedEntityId가 아니라 ing?.ingredientId를 넘깁니다.
```

- `done`은 `workOnBoard`가 이번 호출에서 완료했는지입니다. `completedNow`에 넘기면 "손질 완료!"와 "이미 손질됨"을 구분합니다.
- 진행 메시지는 `토마토 손질 1/3` 형식입니다.

### F. HUD (선택)

티켓 이름이 필요하면 `getStory52TicketLabel(recipeId)`를 쓰세요. base 카탈로그의 `labelKo`를 그대로 돌려줍니다.

## 4. 다른 맵 무영향 보장

- 공유 파일 6개를 수정하지 않았습니다.
- 모듈은 `import`해도 4개 레시피 카탈로그를 **처음 호출될 때만** 만듭니다(모듈 스코프 변이 없음).
- 모든 판정 함수는 `this.world4?.key === 'story52'` 분기 안에서만 호출해야 합니다.
- base 레시피를 새로 만들거나 바꾸지 않고, `foodKey`로 읽기만 합니다.
- 5-2 주문 시드는 Opus의 기존 `STORY52_ORDER_CYCLE_RECIPE_IDS`를 그대로 둡니다.
- `Story52KitchenCourse.ts`의 `STORY52_COURSE_READINESS`는 2026-11-19 Opus 연결 완료 보고에 맞춰 `cookingRules`/`servingRuntime`/`fireHazardRuntime`을 연결 완료 상태로 갱신했습니다. `verification`은 `pending_fubuki` 그대로입니다. `fireHazardRuntime`이 `data_only_not_wired`를 벗어나 `CampaignLevelCatalog`의 5-2 공개 조건이 열립니다.

## 5. 후부키 확인 항목

1. 5-2 진입: 시작 티켓 2장 `[치즈, 양상추·토마토]`, 왼쪽 첫 티켓이 치즈인지.
2. 도마: 손질 전 토마토를 접시에 올리면 거부, 3회 손질 후 허용. 메시지가 `토마토 손질 1/3` → `완료`로 바뀌는지.
3. 팬: 손질 안 된 소고기를 넣으면 거부, 손질 후 허용. 토마토·치즈를 팬에 넣으면 거부.
4. 접시: 5-2 버거 5재료 외 재료(예: 생선)를 올리면 거부.
5. 배식: 서쪽 해치만 허용, 더러운 접시·빈 접시·주문에 없는 버거 거부, 정상 버거는 기존 점수/콤보/반환 흐름 유지.
6. 다른 맵(4-6 등)에서 접시·팬·도마 동작이 이전과 같은지.

## 6. 남은 결정 (Opus)

> 2026-11-19: 아래 항목은 Opus의 `claude-story52-fire-rules-wiring-result.md` / `claude-story52-fire-adapter-wiring-result.md`로 모두 연결되었습니다. 세부는 7절.

- 5-2 분기 플래그: `this.world4?.key === 'story52'`(기존 소화기 분기와 동일) vs `this.activeCourseId === STORY52_COURSE_ID`.
- 접시/팬 사전 거부를 `insertHeldIngredientIntoContainer` 직전에 둘지, 별도 헬퍼로 묶을지.
- 도마 FX의 `ingredientId`를 5-2에서만 고칠지, 공용 코드의 기존 값을 그대로 둘지. 공용 값을 바꾸면 다른 맵 FX에 영향이 갈 수 있으므로 5-2 분기 안에서만 바꾸는 쪽을 권장합니다.
- 화염 런타임 연결은 별도 계약(`claude-story52-fire-api-contract.md`)을 따릅니다. 이 모듈은 화염을 다루지 않습니다.

## 7. 2026-11-19 연결 완료 상태 갱신

- 근거: `claude-story52-fire-rules-wiring-result.md`, `claude-story52-fire-adapter-wiring-result.md`.
- `Story52KitchenCourse.ts`의 `STORY52_COURSE_READINESS`:
  - `cookingRules`: `connected_pending_verification`
  - `servingRuntime`: `serving_connected_pending_verification`
  - `fireHazardRuntime`: `runtime_and_scene_connected_pending_verification`
  - `verification`: `pending_fubuki` 유지
- `STORY52_COOKING_RULES.hostWiring`, `STORY52_SERVING_POLICY.hostWiring`, `STORY52_HAZARD_POLICY.hostWiring`을 `connected`로 갱신했습니다.
- `STORY52_HAZARD_POLICY`에 `runtimeModule: 'Story52FireRuntime.ts'`, `sceneAdapter: 'Story52FireSceneAdapter.ts'`를 추가하고, "no fire runtime is wired here" 문구를 제거했습니다.
- `CampaignLevelCatalog`의 `STORY52_FIRE_VISIBLE_IN_SCENE_DEV`가 `true`이고 `fireHazardRuntime`이 `data_only_not_wired`를 벗어났으므로, 5-2는 이제 메뉴에서 `candidate`로 열립니다.
- 검증은 후부키 대기입니다. 특히 어댑터의 절차 메시(버너 케이싱·그릴·코일·환기구 판·체력 바)는 "새 Three.js 절차 외형 금지" 규칙과 충돌할 수 있어 후부키 검수 항목입니다.
