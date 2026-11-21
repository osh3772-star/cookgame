/**
 * Phase-2 reproduction for bug (b) "prepped food disappears from the plate" (2026-11-21).
 *
 * Drives KitchenSimulation through the canonical flows and, at every step, compares
 *  (1) DATA: container.rawItems / completedFood in the simulation, against
 *  (2) DISPLAY: the exact token pipeline the render layer consumes —
 *      Kitchen34PlayController.buildVesselContentsTokens() (cup/grill_rack only)
 *      feeding Kitchen34InteractiveScene.syncVesselContents().
 * The two helpers below are verbatim copies of the controller's private logic
 * (Kitchen34PlayController.ts vesselContentTokens + buildVesselContentsTokens).
 *
 * Diagnosis result (2026-11-21): the simulation DATA was intact at every step; the
 * DISPLAY pipeline dropped plates entirely (the filter covered only cup/grill_rack).
 * The fix adds 'plate' to the controller filter and draws plated items onto the
 * plate object in the scene. The copies below mirror the FIXED controller logic.
 */
import { describe, expect, it } from 'vitest';
import type { FoodNode } from '../kitchen-core';
import { KitchenSimulation } from '../kitchen-simulation';

function firstIngredientLeaf(node: FoodNode): string | null {
  if (node.kind === 'ingredient') return node.ingredientId;
  if (node.kind === 'process') return firstIngredientLeaf(node.input);
  for (const child of node.children) {
    const leaf = firstIngredientLeaf(child);
    if (leaf) return leaf;
  }
  return null;
}

/** Verbatim copy of Kitchen34PlayController.vesselContentTokens (L2067). */
function vesselContentTokens(items: readonly FoodNode[]): string[] {
  const out: string[] = [];
  const walk = (node: FoodNode): void => {
    if (node.kind === 'ingredient') out.push(node.ingredientId);
    else if (node.kind === 'process') {
      if (node.operation === 'blend') out.push(`blend:${firstIngredientLeaf(node.input) ?? 'mixture'}`);
      else walk(node.input);
    } else node.children.forEach(walk);
  };
  items.forEach(walk);
  return out;
}

/** Verbatim copy of Kitchen34PlayController.buildVesselContentsTokens (post-fix). */
function buildVesselContentsTokens(sim: KitchenSimulation): Map<string, readonly string[]> {
  const out = new Map<string, readonly string[]>();
  for (const c of sim.getRuntimeEntitiesSnapshot().containers) {
    if (c.kind !== 'cup' && c.kind !== 'grill_rack' && c.kind !== 'plate') continue;
    out.set(c.containerId, vesselContentTokens(c.rawItems));
  }
  return out;
}

const cfg = (activeRecipeIds: string[]) => ({
  profile: 'development-playable' as const,
  activeRecipeIds,
  prepDurationTicks: 3,
  processDurationsTicks: { boil: 4, grill: 4, mix: 3, blend: 3 },
  washDurationTicks: 2,
  returnDelayTicks: 5,
  orderLifetimeTicks: 60,
  requiresWashOnReturn: true
});

function container(sim: KitchenSimulation, id: string) {
  return sim.getRuntimeEntitiesSnapshot().containers.find((c) => c.containerId === id)!;
}

describe('phase2 repro (b): prepped food on a plate — data vs display', () => {
  it('sashimi flow: chopped fish onto a plate (J1 path)', () => {
    const sim = new KitchenSimulation(cfg(['base.sashimi.fish']));
    sim.addActor('chef1');
    sim.addStation('crate_fish', 'ingredient_crate', 'fish');
    sim.addStation('board_1', 'chopping_board');
    sim.addStation('plate_spot', 'counter');
    sim.spawnContainer('plate_1', 'plate', 'plate_spot');

    sim.pickupFromCrate('chef1', 'crate_fish');
    sim.placeHeldOnStation('chef1', 'board_1');
    sim.workOnBoard('chef1', 'board_1', 3);
    sim.pickupEntity('chef1', 'board_1');
    sim.insertHeldIngredientIntoContainer('chef1', 'plate_spot');

    const plate = container(sim, 'plate_1');
    // DATA layer
    console.log('[plate after plating] rawItems=', JSON.stringify(plate.rawItems), 'completedFood=', JSON.stringify(plate.completedFood));
    expect(plate.rawItems.length).toBe(1);
    expect(plate.completedFood).not.toBeNull();
    // DISPLAY layer: what the scene is told to draw for this plate
    const tokens = buildVesselContentsTokens(sim);
    console.log('[display tokens] map keys=', [...tokens.keys()], 'plate tokens=', tokens.get('plate_1'));
    expect(tokens.get('plate_1')).toEqual(['fish']); // post-fix: the plate is tokenized
  });

  it('sushi flow: boiled rice transferred to plate, then chopped fish + nori (J2 path)', () => {
    const sim = new KitchenSimulation(cfg(['base.sushi.fish']));
    sim.addActor('chef1');
    sim.addStation('crate_rice', 'ingredient_crate', 'rice');
    sim.addStation('crate_fish', 'ingredient_crate', 'fish');
    sim.addStation('crate_nori', 'ingredient_crate', 'nori');
    sim.addStation('hob_1', 'hob');
    sim.addStation('board_1', 'chopping_board');
    sim.addStation('plate_spot', 'counter');
    sim.spawnContainer('pot_1', 'pot', 'hob_1');
    sim.spawnContainer('plate_1', 'plate', 'plate_spot');

    sim.pickupFromCrate('chef1', 'crate_rice');
    sim.insertHeldIngredientIntoContainer('chef1', 'hob_1', 'boil');
    sim.pickupFromCrate('chef1', 'crate_fish');
    sim.placeHeldOnStation('chef1', 'board_1');
    sim.workOnBoard('chef1', 'board_1', 3);
    sim.tick(4); // boil completes
    sim.transferContainerContentsToPlate('chef1', 'pot_1', 'plate_1');

    let plate = container(sim, 'plate_1');
    console.log('[plate after rice transfer] rawItems=', JSON.stringify(plate.rawItems));
    expect(plate.rawItems.length).toBe(1); // the boil process node
    expect(plate.completedFood).not.toBeNull();

    sim.pickupEntity('chef1', 'board_1');
    sim.insertHeldIngredientIntoContainer('chef1', 'plate_spot');
    sim.pickupFromCrate('chef1', 'crate_nori');
    sim.insertHeldIngredientIntoContainer('chef1', 'plate_spot');

    plate = container(sim, 'plate_1');
    console.log('[plate after fish+nori] rawItems=', JSON.stringify(plate.rawItems));
    expect(plate.rawItems.length).toBe(3);
    expect(plate.completedFood?.kind).toBe('group');

    const tokens = buildVesselContentsTokens(sim);
    // Post-fix the plate's display tokens are exactly its food leaves.
    expect(tokens.get('plate_1')).toEqual(['rice', 'fish', 'nori']);
    expect(vesselContentTokens(plate.rawItems)).toEqual(['rice', 'fish', 'nori']);
  });

  it('grill rack flow: two items, process completion keeps tokens (display OK here)', () => {
    const sim = new KitchenSimulation(cfg(['base.burger.basic']));
    sim.addActor('chef1');
    sim.addStation('crate_beef', 'ingredient_crate', 'beef');
    sim.addStation('grill_1', 'grill');
    sim.spawnContainer('rack_1', 'grill_rack', 'grill_1');

    sim.pickupFromCrate('chef1', 'crate_beef');
    sim.insertHeldIngredientIntoContainer('chef1', 'grill_1', 'grill');
    sim.pickupFromCrate('chef1', 'crate_beef');
    sim.insertHeldIngredientIntoContainer('chef1', 'grill_1', 'grill');

    let rack = container(sim, 'rack_1');
    console.log('[rack before cook] rawItems=', rack.rawItems.length, 'tokens=', buildVesselContentsTokens(sim).get('rack_1'));
    expect(buildVesselContentsTokens(sim).get('rack_1')).toEqual(['beef', 'beef']);

    sim.tick(4); // grill completes
    rack = container(sim, 'rack_1');
    console.log('[rack after cook] completedFood=', JSON.stringify(rack.completedFood), 'tokens=', buildVesselContentsTokens(sim).get('rack_1'));
    expect(rack.completedFood).not.toBeNull();
    expect(buildVesselContentsTokens(sim).get('rack_1')).toEqual(['beef', 'beef']);
  });

  it('cup flow: two ingredients in a cup produce two tokens at one anchor (bug (a) evidence)', () => {
    const sim = new KitchenSimulation(cfg(['base.sushi.fish']));
    sim.addActor('chef1');
    sim.addStation('crate_rice', 'ingredient_crate', 'rice');
    sim.addStation('crate_nori', 'ingredient_crate', 'nori');
    sim.addStation('cup_spot', 'counter');
    sim.spawnContainer('cup_1', 'cup', 'cup_spot');

    sim.pickupFromCrate('chef1', 'crate_rice');
    sim.insertHeldIngredientIntoContainer('chef1', 'cup_spot');
    sim.pickupFromCrate('chef1', 'crate_nori');
    sim.insertHeldIngredientIntoContainer('chef1', 'cup_spot');

    const cup = container(sim, 'cup_1');
    expect(cup.rawItems.length).toBe(2);
    expect(buildVesselContentsTokens(sim).get('cup_1')).toEqual(['rice', 'nori']);
  });
});
