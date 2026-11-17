import * as THREE from 'three';
import clipContract from '../../../contracts/clip-contract.json';
import type { DispatchedActionEvent, Vec3Tuple } from '../contracts-bridge';
import {
  KitchenPresentationFx,
  type KitchenCue,
  type SurfaceLook
} from '../fx/KitchenPresentationFx';
import { ActionEventDispatcher } from '../timeline/ActionEventDispatcher';
import {
  assembly,
  buildBaseCatalog,
  foodKey,
  ingredient,
  mixture,
  prepared,
  processFood,
  validateCatalog
} from './kitchen-core';
import {
  KitchenSimulation,
  type KitchenSimulationPolicyConfig
} from './kitchen-simulation';
import { KitchenVisualBridge } from './KitchenVisualBridge';

export type Base34MilestoneId = 'J1' | 'J2' | 'J3' | 'J4' | 'J5';

/** Ch. 7 / D-Next 1: 12 station anchor names expected in Astra E expansion GLBs. */
export const BASE34_REQUIRED_STATION_ANCHORS: readonly string[] = [
  'anchor_station_crate',
  'anchor_station_counter',
  'anchor_station_chopping_board',
  'anchor_station_hob',
  'anchor_station_pan_hob',
  'anchor_station_deep_fryer',
  'anchor_station_oven',
  'anchor_station_stand_mixer',
  'anchor_station_steamer',
  'anchor_station_serving',
  'anchor_station_return',
  'anchor_station_sink'
] as const;

/** Ch. 7 / D-Next 1: 9 container & vessel archetype root names expected in Astra E expansion GLBs. */
export const BASE34_REQUIRED_CONTAINER_ROOT_IDS: readonly string[] = [
  'plate',
  'bowl',
  'mug',
  'platter',
  'pot',
  'pan',
  'mixing_bowl',
  'bamboo_steamer',
  'fry_basket'
] as const;

export interface Base34ExternalMountReport {
  readonly matchedStationAnchors: readonly string[];
  readonly fallbackStationAnchors: readonly string[];
  readonly matchedContainerRoots: readonly string[];
  readonly fallbackContainerRoots: readonly string[];
  readonly proceduralFallbackCount: number;
}

export interface MilestoneVisualRunReport {
  readonly milestone: Base34MilestoneId;
  readonly passed: boolean;
  readonly eventsDispatchedCount: number;
  readonly entityCount: number;
  readonly proceduralFallbackCount: number;
  readonly cuesTriggered: readonly KitchenCue[];
}

export interface Base34SandboxSuiteReport {
  readonly passed: boolean;
  readonly proceduralFallbackCount: number;
  readonly cuesTriggered: readonly KitchenCue[];
  readonly looksApplied: readonly string[];
  readonly milestones: Readonly<Record<Base34MilestoneId, MilestoneVisualRunReport>>;
}

const DEFAULT_STATION_COORDS: Readonly<Record<string, Vec3Tuple>> = {
  crate_main: [-3.0, 0.8, -2.0],
  crate_fish: [-3.0, 0.8, -2.0],
  crate_rice: [-3.0, 0.8, -0.8],
  crate_nori: [-3.0, 0.8, 0.4],
  crate_flour: [-3.0, 0.8, 1.6],
  crate_beef: [-1.8, 0.8, 1.6],
  crate_egg: [-1.8, 0.8, 2.4],
  crate_potato: [-3.0, 0.8, 2.4],
  board_1: [-1.2, 0.8, -1.5],
  hob_1: [1.2, 0.8, -2.0],
  pan_hob_1: [2.4, 0.8, -2.0],
  fryer_1: [3.6, 0.8, -2.0],
  oven_1: [3.6, 0.8, -0.6],
  mixer_1: [3.6, 0.8, 0.8],
  steamer_1: [3.6, 0.8, 2.2],
  plate_spot: [0.0, 0.8, 0.0],
  serve_pass: [0.0, 0.8, -2.8],
  ret_1: [1.2, 0.8, -2.8],
  sink_1: [-1.2, 0.8, -2.8],
  c1: [0.0, 0.8, 0.0]
};

function createSandboxPolicy(activeRecipeIds: readonly string[]): KitchenSimulationPolicyConfig {
  return {
    profile: 'development-playable',
    activeRecipeIds,
    prepDurationTicks: 3,
    processDurationsTicks: {
      boil: 4,
      pan: 4,
      deep_fry: 4,
      mix: 3,
      bake: 5,
      steam: 4,
      grill: 4,
      blend: 3
    },
    washDurationTicks: 2,
    returnDelayTicks: 5,
    orderLifetimeTicks: 20,
    requiresWashOnReturn: true
  };
}

/**
 * W-Next 2: Hybrid 3D sandbox for all 34 base recipes, 12 station types, and 9 container vessels.
 * Renders procedural fallback placeholders until matching Astra E expansion GLB nodes are mounted.
 */
export class KitchenFullCatalogSandbox {
  public readonly rootGroup = new THREE.Group();
  private readonly fallbackStationMeshes = new Map<string, THREE.Mesh>();
  private readonly fallbackContainerMeshes = new Map<string, THREE.Mesh>();
  private readonly anchorNodes = new Map<string, THREE.Group>();
  private readonly externalMountGroup = new THREE.Group();
  private readonly entityVisualGroup = new THREE.Group();
  private readonly matchedStations = new Set<string>();
  private readonly matchedContainers = new Set<string>();
  private readonly recentCues = new Set<KitchenCue>();
  private readonly recentLooks: string[] = [];

  constructor() {
    this.rootGroup.name = 'KitchenFullCatalogSandboxRoot';
    this.externalMountGroup.name = 'Base34ExternalMounted';
    this.entityVisualGroup.name = 'Base34EntityOverlays';
    this.rootGroup.add(this.externalMountGroup, this.entityVisualGroup);
    this.buildProceduralFallbacks();
  }

  private getOrCreateAnchorNode(entityId: string, stationId?: string): THREE.Group {
    const key = stationId ?? entityId;
    let node = this.anchorNodes.get(key);
    if (!node) {
      node = new THREE.Group();
      node.name = `fx_anchor_${key}`;
      const pos = DEFAULT_STATION_COORDS[key] ?? [0, 0.84, 0];
      node.position.set(pos[0], pos[1], pos[2]);
      this.entityVisualGroup.add(node);
      this.anchorNodes.set(key, node);
    }
    return node;
  }

  private createMilestoneFxHost(milestoneLooks: string[]): KitchenPresentationFx {
    return new KitchenPresentationFx({
      anchor: (entityId, stationId) => this.getOrCreateAnchorNode(entityId, stationId),
      setLook: (entityId, look: SurfaceLook) => {
        const entry = `${entityId}/${look}`;
        milestoneLooks.push(entry);
        this.recentLooks.push(entry);
      },
      warn: (_entityId) => {
        // Recorded cleanly by ProcessWarning cue dispatch
      }
    });
  }

  private recordPlayedCuesFromAnchorGroup(target: Set<KitchenCue>): void {
    const known: readonly KitchenCue[] = [
      'PreparationImpact',
      'ProcessWarning',
      'FoodRuined',
      'DishReturned',
      'WashCompleted'
    ];
    for (const node of this.anchorNodes.values()) {
      for (const cueName of known) {
        if (node.getObjectByName(cueName)) {
          target.add(cueName);
          this.recentCues.add(cueName);
        }
      }
    }
  }

  private buildProceduralFallbacks(): void {
    const stationGeo = new THREE.BoxGeometry(0.92, 0.8, 0.92);
    const stationMat = new THREE.MeshStandardMaterial({
      color: '#8f6543',
      roughness: 0.65,
      metalness: 0.0
    });

    BASE34_REQUIRED_STATION_ANCHORS.forEach((anchorId, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const mesh = new THREE.Mesh(stationGeo, stationMat.clone());
      mesh.name = `fallback_${anchorId}`;
      mesh.position.set(-2.4 + col * 1.6, 0.4, -2.0 + row * 1.6);
      this.fallbackStationMeshes.set(anchorId, mesh);
      this.rootGroup.add(mesh);
    });

    const containerGeo = new THREE.CylinderGeometry(0.24, 0.2, 0.14, 14);
    const containerMat = new THREE.MeshStandardMaterial({
      color: '#c4cbd0',
      roughness: 0.35,
      metalness: 0.6
    });

    BASE34_REQUIRED_CONTAINER_ROOT_IDS.forEach((rootId, idx) => {
      const mesh = new THREE.Mesh(containerGeo, containerMat.clone());
      mesh.name = `fallback_container_${rootId}`;
      mesh.position.set(-2.4 + (idx % 5) * 1.1, 0.88, 2.2 + Math.floor(idx / 5) * 0.9);
      this.fallbackContainerMeshes.set(rootId, mesh);
      this.rootGroup.add(mesh);
    });
  }

  public getProceduralFallbackCount(): number {
    const stationFallbacks = BASE34_REQUIRED_STATION_ANCHORS.length - this.matchedStations.size;
    const containerFallbacks = BASE34_REQUIRED_CONTAINER_ROOT_IDS.length - this.matchedContainers.size;
    return stationFallbacks + containerFallbacks;
  }

  /**
   * Inspects an external Astra E expansion GLB scene graph for matching 12 station anchors and
   * 9 container root IDs. Matched nodes replace procedural fallbacks seamlessly (`proceduralFallbackCount -> 0`).
   */
  public mountExternalExpansionGlb(externalRoot: THREE.Object3D): Base34ExternalMountReport {
    this.clearExternalMounts();

    for (const anchorId of BASE34_REQUIRED_STATION_ANCHORS) {
      const found = externalRoot.getObjectByName(anchorId);
      const fallback = this.fallbackStationMeshes.get(anchorId);
      if (found) {
        this.matchedStations.add(anchorId);
        if (fallback) fallback.visible = false;
        const clone = found.clone(true);
        this.externalMountGroup.add(clone);
      } else if (fallback) {
        fallback.visible = true;
      }
    }

    for (const containerId of BASE34_REQUIRED_CONTAINER_ROOT_IDS) {
      const found = externalRoot.getObjectByName(containerId);
      const fallback = this.fallbackContainerMeshes.get(containerId);
      if (found) {
        this.matchedContainers.add(containerId);
        if (fallback) fallback.visible = false;
        const clone = found.clone(true);
        this.externalMountGroup.add(clone);
      } else if (fallback) {
        fallback.visible = true;
      }
    }

    return {
      matchedStationAnchors: [...this.matchedStations],
      fallbackStationAnchors: BASE34_REQUIRED_STATION_ANCHORS.filter((id) => !this.matchedStations.has(id)),
      matchedContainerRoots: [...this.matchedContainers],
      fallbackContainerRoots: BASE34_REQUIRED_CONTAINER_ROOT_IDS.filter(
        (id) => !this.matchedContainers.has(id)
      ),
      proceduralFallbackCount: this.getProceduralFallbackCount()
    };
  }

  private clearExternalMounts(): void {
    this.matchedStations.clear();
    this.matchedContainers.clear();
    while (this.externalMountGroup.children.length > 0) {
      this.externalMountGroup.remove(this.externalMountGroup.children[0]);
    }
    for (const mesh of this.fallbackStationMeshes.values()) {
      mesh.visible = true;
    }
    for (const mesh of this.fallbackContainerMeshes.values()) {
      mesh.visible = true;
    }
  }

  private syncEntityVisuals(bridge: KitchenVisualBridge): number {
    this.anchorNodes.clear();
    while (this.entityVisualGroup.children.length > 0) {
      const child = this.entityVisualGroup.children[0] as THREE.Mesh;
      child.geometry?.dispose?.();
      if (child.material && !Array.isArray(child.material)) {
        child.material.dispose();
      }
      this.entityVisualGroup.remove(child);
    }

    const snap = bridge.buildEntityVisualSnapshot();
    for (const ent of snap.entities) {
      const geo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
      const mat = new THREE.MeshStandardMaterial({
        color: ent.colorHex,
        roughness: ent.roughness,
        metalness: ent.metalness
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `entity_${ent.entityId}`;
      mesh.position.set(ent.worldPosition[0], ent.worldPosition[1] + 0.14, ent.worldPosition[2]);
      mesh.scale.set(ent.scale[0], ent.scale[1], ent.scale[2]);
      this.entityVisualGroup.add(mesh);
    }
    return snap.entities.length;
  }

  public runMilestonePreset(milestone: Base34MilestoneId): MilestoneVisualRunReport {
    let passed = false;
    let eventsDispatchedCount = 0;
    let entityCount = 0;
    const milestoneCues = new Set<KitchenCue>();
    const milestoneLooks: string[] = [];

    if (milestone === 'J1') {
      const sim = new KitchenSimulation(createSandboxPolicy(['base.sashimi.fish']));
      const bridge = new KitchenVisualBridge({ simulation: sim, stationWorldPositions: DEFAULT_STATION_COORDS });
      const presentationFx = this.createMilestoneFxHost(milestoneLooks);
      sim.addActor('chef1');
      sim.addStation('crate_fish', 'ingredient_crate', 'fish');
      sim.addStation('board_1', 'chopping_board');
      sim.addStation('plate_spot', 'counter');
      sim.addStation('serve_pass', 'serving_station');
      sim.addStation('ret_1', 'return_station');
      sim.addStation('sink_1', 'sink');
      sim.spawnContainer('plate_1', 'plate', 'plate_spot');
      sim.addOrder('ord_j1', 'base.sashimi.fish');
      const fish = sim.pickupFromCrate('chef1', 'crate_fish');
      sim.placeHeldOnStation('chef1', 'board_1');

      // Drive PreparationImpact via official T03 chop timeline impact marker (`chop_impact`)
      const chopMeta = clipContract.clips.chop;
      const impactEvt = chopMeta.events.find((e) => e.kind === 'impact');
      if (impactEvt) {
        const crossed = new ActionEventDispatcher().collectCrossedEvents(
          {
            actorId: 'chef1',
            runId: 1,
            clipName: 'chop',
            loop: true,
            durationSec: chopMeta.durationSec,
            events: [
              {
                ...impactEvt,
                kind: 'impact',
                fxKind: 'chop_chips'
              }
            ],
            runElapsedSec: 0
          },
          chopMeta.durationSec
        );
        if (crossed[0]) {
          const marker: DispatchedActionEvent = {
            ...crossed[0],
            worldPosition: [-1.2, 0.84, -1.5],
            worldQuaternion: [0, 0, 0, 1]
          };
          const impactRes = presentationFx.knifeContact(marker, {
            actorId: 'chef1',
            runId: 1,
            ingredientId: fish.entityId,
            stationId: 'board_1',
            simulationTick: 0
          });
          if (impactRes === 'played') {
            milestoneCues.add('PreparationImpact');
            this.recentCues.add('PreparationImpact');
          }
        }
      }

      sim.workOnBoard('chef1', 'board_1', 3);
      sim.pickupEntity('chef1', 'board_1');
      sim.insertHeldIngredientIntoContainer('chef1', 'plate_spot');
      sim.pickupEntity('chef1', 'plate_spot');
      const out = sim.serveHeldDish('chef1', 'cmd_sandbox_j1', 2);
      sim.tick(6);
      sim.pickupEntity('chef1', 'ret_1');
      sim.placeHeldOnStation('chef1', 'sink_1');
      const washed = sim.washAtSink('chef1', 'sink_1', 2);
      presentationFx.consume(sim);
      this.recordPlayedCuesFromAnchorGroup(milestoneCues);
      presentationFx.update(0.1);
      presentationFx.dispose();
      eventsDispatchedCount = bridge.consumeAndDispatchEvents().length;
      entityCount = this.syncEntityVisuals(bridge);
      passed = out.kind === 'served' && washed && sim.getSnapshot().dishConservation.conserved;
    } else if (milestone === 'J2') {
      const sim = new KitchenSimulation(createSandboxPolicy(['base.sushi.fish']));
      const bridge = new KitchenVisualBridge({ simulation: sim, stationWorldPositions: DEFAULT_STATION_COORDS });
      const presentationFx = this.createMilestoneFxHost(milestoneLooks);
      sim.addActor('chef1');
      sim.addStation('crate_rice', 'ingredient_crate', 'rice');
      sim.addStation('crate_fish', 'ingredient_crate', 'fish');
      sim.addStation('crate_nori', 'ingredient_crate', 'nori');
      sim.addStation('hob_1', 'hob');
      sim.addStation('board_1', 'chopping_board');
      sim.addStation('plate_spot', 'counter');
      sim.spawnContainer('pot_1', 'pot', 'hob_1');
      sim.spawnContainer('plate_1', 'plate', 'plate_spot');
      sim.addOrder('ord_j2', 'base.sushi.fish');
      sim.pickupFromCrate('chef1', 'crate_rice');
      sim.insertHeldIngredientIntoContainer('chef1', 'hob_1', 'boil');
      sim.pickupFromCrate('chef1', 'crate_fish');
      sim.placeHeldOnStation('chef1', 'board_1');
      sim.workOnBoard('chef1', 'board_1', 3);
      sim.tick(4);
      sim.transferContainerContentsToPlate('chef1', 'pot_1', 'plate_1');
      sim.pickupEntity('chef1', 'board_1');
      sim.insertHeldIngredientIntoContainer('chef1', 'plate_spot');
      sim.pickupFromCrate('chef1', 'crate_nori');
      sim.insertHeldIngredientIntoContainer('chef1', 'plate_spot');
      sim.pickupEntity('chef1', 'plate_spot');
      const out = sim.serveHeldDish('chef1', 'cmd_sandbox_j2', 0);

      // Drive ProcessWarning & FoodRuined cues in pot_1 after verified sushi serve
      sim.pickupFromCrate('chef1', 'crate_rice');
      sim.insertHeldIngredientIntoContainer('chef1', 'hob_1', 'boil');
      sim.tick(6);
      sim.tick(1);
      presentationFx.consume(sim);
      this.recordPlayedCuesFromAnchorGroup(milestoneCues);
      presentationFx.update(0.1);
      presentationFx.dispose();

      eventsDispatchedCount = bridge.consumeAndDispatchEvents().length;
      entityCount = this.syncEntityVisuals(bridge);
      passed = out.kind === 'served';
    } else if (milestone === 'J3') {
      const sim = new KitchenSimulation(createSandboxPolicy(['base.dumpling.beef', 'base.cake.chocolate']));
      const bridge = new KitchenVisualBridge({ simulation: sim, stationWorldPositions: DEFAULT_STATION_COORDS });
      sim.addActor('chef1');
      sim.addStation('mixer_1', 'stand_mixer');
      sim.addStation('steamer_1', 'steamer');
      sim.addStation('oven_1', 'oven');
      sim.addStation('plate_spot', 'counter');
      sim.addStation('crate_flour', 'ingredient_crate', 'flour');
      sim.addStation('crate_beef', 'ingredient_crate', 'beef');
      sim.addStation('board_1', 'chopping_board');
      sim.spawnContainer('bowl_1', 'mixing_bowl', 'mixer_1');
      sim.spawnContainer('plate_1', 'plate', 'plate_spot');
      sim.addOrder('ord_j3', 'base.dumpling.beef');
      sim.pickupFromCrate('chef1', 'crate_flour');
      sim.insertHeldIngredientIntoContainer('chef1', 'mixer_1', 'mix');
      sim.pickupFromCrate('chef1', 'crate_beef');
      sim.placeHeldOnStation('chef1', 'board_1');
      sim.workOnBoard('chef1', 'board_1', 3);
      sim.pickupEntity('chef1', 'board_1');
      sim.insertHeldIngredientIntoContainer('chef1', 'mixer_1', 'mix');
      sim.tick(3);
      const missingHoneyKey = foodKey(
        processFood('bake', processFood('mix', mixture(ingredient('flour'), ingredient('egg'), prepared('chocolate'))))
      );
      const realCakeKey = foodKey(buildBaseCatalog().find((r) => r.id === 'base.cake.chocolate')!.food);
      eventsDispatchedCount = bridge.consumeAndDispatchEvents().length;
      entityCount = this.syncEntityVisuals(bridge);
      passed = missingHoneyKey !== realCakeKey;
    } else if (milestone === 'J4') {
      const catalog = buildBaseCatalog();
      validateCatalog(catalog);
      const uniqueKeys = new Set(catalog.map((r) => foodKey(r.food)));
      const rawRiceSushiKey = foodKey(assembly(ingredient('rice'), ingredient('nori'), prepared('fish')));
      const sim = new KitchenSimulation(createSandboxPolicy(catalog.map((r) => r.id)));
      const bridge = new KitchenVisualBridge({ simulation: sim, stationWorldPositions: DEFAULT_STATION_COORDS });
      sim.addActor('chef1');
      sim.addStation('crate_potato', 'ingredient_crate', 'potato');
      sim.addStation('board_1', 'chopping_board');
      sim.addStation('fryer_1', 'deep_fryer');
      sim.addStation('plate_spot', 'counter');
      sim.spawnContainer('fry_basket_1', 'fry_basket', 'fryer_1');
      sim.spawnContainer('plate_1', 'plate', 'plate_spot');
      sim.addOrder('ord_j4_fries', 'base.fried.potato');
      sim.pickupFromCrate('chef1', 'crate_potato');
      sim.placeHeldOnStation('chef1', 'board_1');
      sim.workOnBoard('chef1', 'board_1', 3);
      sim.pickupEntity('chef1', 'board_1');
      sim.insertHeldIngredientIntoContainer('chef1', 'fryer_1', 'deep_fry');
      sim.tick(4);
      sim.transferContainerContentsToPlate('chef1', 'fry_basket_1', 'plate_1');
      sim.pickupEntity('chef1', 'plate_spot');
      const friesOut = sim.serveHeldDish('chef1', 'cmd_sandbox_j4', 0);
      eventsDispatchedCount = bridge.consumeAndDispatchEvents().length;
      entityCount = this.syncEntityVisuals(bridge);
      passed = catalog.length === 34 && uniqueKeys.size === 34 && !uniqueKeys.has(rawRiceSushiKey) && friesOut.kind === 'served';
    } else {
      const sim = new KitchenSimulation(createSandboxPolicy(['base.salad.lettuce']));
      const bridge = new KitchenVisualBridge({ simulation: sim, stationWorldPositions: DEFAULT_STATION_COORDS });
      sim.addActor('chef1');
      sim.addStation('c1', 'counter');
      sim.spawnContainer('p1', 'plate', 'c1');
      sim.addOrder('ord_j5_timeout', 'base.salad.lettuce');
      sim.tick(25);
      eventsDispatchedCount = bridge.consumeAndDispatchEvents().length;
      entityCount = this.syncEntityVisuals(bridge);
      const snap = sim.getSnapshot();
      passed = snap.orders.length === 1 && snap.orders[0].timeoutCount === 1 && snap.dishConservation.conserved;
    }

    return {
      milestone,
      passed,
      eventsDispatchedCount,
      entityCount,
      proceduralFallbackCount: this.getProceduralFallbackCount(),
      cuesTriggered: [...milestoneCues]
    };
  }

  public runAllBase34SandboxChecks(): Base34SandboxSuiteReport {
    this.recentCues.clear();
    this.recentLooks.length = 0;
    const j1 = this.runMilestonePreset('J1');
    const j2 = this.runMilestonePreset('J2');
    const j3 = this.runMilestonePreset('J3');
    const j4 = this.runMilestonePreset('J4');
    const j5 = this.runMilestonePreset('J5');
    return {
      passed: j1.passed && j2.passed && j3.passed && j4.passed && j5.passed,
      proceduralFallbackCount: this.getProceduralFallbackCount(),
      cuesTriggered: [...this.recentCues],
      looksApplied: [...this.recentLooks],
      milestones: { J1: j1, J2: j2, J3: j3, J4: j4, J5: j5 }
    };
  }

  public dispose(): void {
    const disposeObject = (obj: THREE.Object3D): void => {
      obj.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose?.();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose?.();
          }
        }
      });
    };
    disposeObject(this.rootGroup);
    this.fallbackStationMeshes.clear();
    this.fallbackContainerMeshes.clear();
    this.matchedStations.clear();
    this.matchedContainers.clear();
  }
}
