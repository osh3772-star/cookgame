// @vitest-environment node

import { Group } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Kitchen34PlayController } from '../../kitchen/Kitchen34PlayController';
import { loadRestaurantEnvironmentAsset } from '../RestaurantEnvironmentAsset';
import { RiverEnvironmentVisual } from '../RiverEnvironmentVisual';
import { Story14KitchenVisual } from '../Story14KitchenVisual';
import { STORY14_FLOOR_BELTS_DEV } from '../Story14KitchenLayout';
import { STORY51_RAFT_STATIONS_LOCAL_DEV } from '../Story51KitchenCourse';
import { STORY51_BANK_BOUNDS_DEV } from '../Story51KitchenLayout';
import { STORY51_RAFT_RUNTIME_DEV, Story51RaftRuntime } from '../Story51RaftRuntime';
import { STORY52_STATION_IDS } from '../Story52KitchenLayout';
import { STORY52_STATIONS_DEV } from '../Story52KitchenCourse';
import {
  STORY52_CENTRAL_BURNER_COLLIDER_DEV,
  STORY52_FIRE_RUNTIME_DEV,
  Story52FireRuntime
} from '../Story52FireRuntime';

vi.mock('../RestaurantEnvironmentAsset', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../RestaurantEnvironmentAsset')>()),
  loadRestaurantEnvironmentAsset: vi.fn()
}));

describe('Level visuals in a Node environment', () => {
  it('creates, updates, and disposes Story 1-4 without a document', async () => {
    expect(typeof document).toBe('undefined');
    const asset = { create: vi.fn(() => null), dispose: vi.fn() };
    vi.mocked(loadRestaurantEnvironmentAsset).mockResolvedValueOnce(asset);

    const parent = new Group();
    const visual = new Story14KitchenVisual();
    parent.add(visual.root);
    try {
      expect(visual.root.getObjectByName('Belts')?.children).toHaveLength(STORY14_FLOOR_BELTS_DEV.length);
      visual.setBeltTravel(Object.fromEntries(STORY14_FLOOR_BELTS_DEV.map(({ id }) => [id, 0.25])));
      // Let the mocked loader and the visual's async attachment finish.
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(visual.getEnvironmentLoadStatus()).toBe('loaded');
    } finally {
      visual.dispose();
    }
    expect(visual.root.parent).toBeNull();
    expect(asset.dispose).toHaveBeenCalledTimes(1);
  });

  it('creates, updates, and disposes the river without a document', () => {
    expect(typeof document).toBe('undefined');
    const parent = new Group();
    const visual = new RiverEnvironmentVisual();
    parent.add(visual.root);
    try {
      expect(visual.root.children.length).toBeGreaterThan(0);
      visual.setFlowDistance(2);
    } finally {
      visual.dispose();
    }
    expect(visual.root.parent).toBeNull();
  });
});

it('requires deck support for raft control and carries riders and stations after the dock clears', () => {
  const raft = new Story51RaftRuntime({ raftStationsLocal: STORY51_RAFT_STATIONS_LOCAL_DEV });
  const initial = raft.getSnapshot();
  const initialStations = raft.activeStations();
  const initialColliders = raft.colliders();
  expect(initial.dockState).toBe('docked_right');

  const [[westX], [eastX, joystickZ]] = raft.joystickWorkPoints();
  const bankEdgeX = STORY51_BANK_BOUNDS_DEV.rightBank.minX;
  const bankPilot = { x: bankEdgeX + 0.03, z: joystickZ, yaw: -Math.PI / 2 };
  expect(raft.isWithinControlReach(bankPilot.x, bankPilot.z)).toBe(true);
  expect(raft.isOnDeck(bankPilot.x, bankPilot.z)).toBe(false);
  expect(raft.toggleControl('pilot', bankPilot)).toBe(false);
  expect(raft.getSnapshot().engagedActorId).toBeNull();

  const pilot = { actorId: 'pilot', x: eastX, z: joystickZ, yaw: -Math.PI / 2 };
  const crossingChef = {
    actorId: 'passenger',
    x: bankEdgeX - STORY51_RAFT_RUNTIME_DEV.footprintRadius / 2,
    z: joystickZ - 0.35,
    yaw: 0
  };
  expect(raft.isMovementAllowed(crossingChef.x, crossingChef.z)).toBe(true);
  expect(raft.toggleControl(pilot.actorId, pilot)).toBe(true);
  raft.setSteerInput(pilot.actorId, -1);
  const heldAtDock = raft.step(0.25, [pilot, crossingChef]);
  expect(heldAtDock.snapshot.offsetX).toBe(initial.offsetX);
  expect(heldAtDock.snapshot.engagedActorId).toBe(pilot.actorId);
  expect(heldAtDock.moved).toBe(false);
  expect(heldAtDock.riderPoses).toEqual([]);
  expect(heldAtDock.stationUpserts).toEqual([]);

  const passenger = { ...crossingChef, x: westX };
  const bankChef = { actorId: 'on-bank', x: bankEdgeX + 0.35, z: joystickZ, yaw: 0 };
  raft.setSteerInput(pilot.actorId, -1);
  const crossing = raft.step(0.25, [pilot, passenger, bankChef]);
  expect(crossing.moved).toBe(true);
  expect(crossing.snapshot.dockState).toBe('between');
  const deltaX = crossing.snapshot.offsetX - initial.offsetX;
  expect(deltaX).toBeCloseTo(-STORY51_RAFT_RUNTIME_DEV.speedUnitsPerSec * 0.25);

  expect(crossing.riderPoses).toHaveLength(2);
  for (const chef of [pilot, passenger]) {
    const pose = crossing.riderPoses.find(({ actorId }) => actorId === chef.actorId);
    expect(pose?.x).toBeCloseTo(chef.x + deltaX);
    expect(pose?.z).toBeCloseTo(chef.z);
    expect(pose?.yaw).toBeCloseTo(chef.yaw);
  }
  expect(crossing.stationUpserts).toHaveLength(initialStations.length);
  for (const station of initialStations) {
    const moved = crossing.stationUpserts.find(({ stationId }) => stationId === station.stationId);
    expect(moved?.position[0]).toBeCloseTo(station.position[0] + deltaX);
    expect(moved?.workPoint[0]).toBeCloseTo(station.workPoint[0] + deltaX);
  }
  expect(raft.colliders()[0].minX).toBeCloseTo(initialColliders[0].minX + deltaX);

  raft.reset();
  expect(raft.getSnapshot()).toEqual(initial);
  expect(raft.elapsedSeconds).toBe(0);
  expect(raft.activeStations()).toEqual(initialStations);
  expect(raft.colliders()).toEqual(initialColliders);
});

it('keeps the central burner solid and clears temporary fire collisions on suppression and reset', () => {
  const fire = new Story52FireRuntime({ schedulePaused: true });
  const cellId = 's52_fire_east_aisle_col8_row5';
  const cell = fire.getSnapshot().cells.find((candidate) => candidate.cellId === cellId);
  if (!cell) throw new Error('Missing east aisle fire cell');

  expect(fire.isPointWalkable(cell.x, cell.z)).toBe(true);
  expect(fire.igniteCell(cellId)).toBe(true);
  expect(fire.isPointWalkable(cell.x, cell.z)).toBe(false);
  expect(fire.colliders().map(({ id }) => id)).toContain(cellId);
  expect(fire.colliders(false)).toEqual([STORY52_CENTRAL_BURNER_COLLIDER_DEV]);
  expect(fire.getSnapshot().burningFloorCellIds).toContain(cellId);

  const spray = fire.applySpray(
    { actorId: 'chef_1', x: cell.x, z: cell.z - 0.7, yaw: 0, rangeDev: 1.65, minFacingDotDev: 0.7 },
    STORY52_FIRE_RUNTIME_DEV.extinguishSprayDurationSecondsDev
  );
  expect(spray.suppressedCellIds).toEqual([cellId]);
  expect(fire.colliders()).toEqual([STORY52_CENTRAL_BURNER_COLLIDER_DEV]);
  expect(fire.isPointWalkable(cell.x, cell.z)).toBe(true);

  expect(fire.igniteCell(cellId)).toBe(true);
  expect(fire.igniteCell('s52_fire_ne_pan_ignited')).toBe(true);
  fire.step(0.25);
  expect(fire.isStationBurning(STORY52_STATION_IDS.northBar.panHobNorth)).toBe(true);

  fire.reset();
  expect(fire.getSnapshot()).toMatchObject({
    elapsedSeconds: 0,
    centralPitActive: true,
    centralBurner: { active: true, extinguishable: false },
    burningCellIds: [],
    warningCellIds: [],
    burningFloorCellIds: [],
    burningStationIds: [],
    extinguishingStationIds: []
  });
  expect(fire.colliders()).toEqual([STORY52_CENTRAL_BURNER_COLLIDER_DEV]);
  expect(fire.isPointWalkable(cell.x, cell.z)).toBe(true);
});

describe('Story 5-2 southwest plate and trash targeting', () => {
  const { plateCounterSw, trashBin } = STORY52_STATION_IDS.westPerimeter;
  const { crateBurgerBun } = STORY52_STATION_IDS.centerIsland;
  const plate = STORY52_STATIONS_DEV.find(({ stationId }) => stationId === plateCounterSw)!;
  const bin = STORY52_STATIONS_DEV.find(({ stationId }) => stationId === trashBin)!;

  it('plates an ingredient when facing the plate from closer to the bin', () => {
    const controller = new Kitchen34PlayController({ initialCourseId: 'course_story_5_2_kitchen' });
    try {
      const sim = controller.getSimulation();
      const bun = sim.pickupFromCrate(controller.getActiveActorId(), crateBurgerBun);
      const x = plate.position[0];
      const z = bin.position[2] - 0.25;
      const facePlate = 0;

      expect(controller.findNearestStation(x, z, facePlate)?.stationId).toBe(plateCounterSw);
      expect(controller.interactAt(x, z, facePlate).action).toBe('insert_ingredient');
      expect(sim.getRuntimeEntitiesSnapshot().ingredients).toContainEqual(
        expect.objectContaining({ entityId: bun.entityId, ownerId: plate.initialContainer?.containerId })
      );
    } finally {
      controller.dispose();
    }
  });

  it('requires close and direct bin aim before immediately discarding a held ingredient', () => {
    const controller = new Kitchen34PlayController({ initialCourseId: 'course_story_5_2_kitchen' });
    try {
      const sim = controller.getSimulation();
      const bun = sim.pickupFromCrate(controller.getActiveActorId(), crateBurgerBun);
      const faceBin = -Math.PI / 2;
      const z = bin.position[2];
      expect(controller.findNearestStation(plate.position[0], z, faceBin + Math.PI / 6)?.stationId).not.toBe(trashBin);
      expect(controller.findNearestStation(bin.position[0] + 1.15, z, faceBin)?.stationId).not.toBe(trashBin);

      const closeX = bin.position[0] + 1.05;
      const directYaw = faceBin + Math.PI / 12;
      expect(controller.findNearestStation(closeX, z, directYaw)?.stationId).toBe(trashBin);
      expect(controller.interactAt(closeX, z, directYaw).action).toBe('trash');
      expect(sim.getRuntimeEntitiesSnapshot().ingredients).toContainEqual(
        expect.objectContaining({ entityId: bun.entityId, ownerType: 'CONSUMED', ownerId: 'trash' })
      );
    } finally {
      controller.dispose();
    }
  });
});
