/**
 * Direct-drive Overworld World Map logic combining:
 * - Overcooked2_Story_World_Connected_v05_2 (`START_HERE.py:advance_directional`, 3D terrain elevation,
 *   water cruise pontoon state, 3/4 tilted follow camera `MAP_00m28s` / `follow_camera.py`)
 * - Preserved `WORLD_MAP_V026_DATA` & `stepDriveControls` exports for unit compatibility.
 *
 * Coordinate conversion note:
 * Blender Z-up (x, y, z, yaw_ccw_about_+Z) maps to glTF / Three.js Y-up (x, z, -y):
 *   - Truck glTF rotation.y = yaw points its -Z windshield toward (-sin(yaw), -cos(yaw)) in XZ!
 *   - Therefore facing direction (dirX, dirZ) corresponds to yaw = atan2(-dirX, -dirZ).
 */
import worldMapV026Json from './worldmap-v026-data.json';
import worldMapConnectedV052Json from './worldmap-connected-v052-data.json';
import { getAllCampaignLevels, type CampaignLevelEntry } from '../campaign/CampaignLevelCatalog';

export type WorldMapAtlasId = 'base' | 'pilot' | 'dlc' | 'extras';
export type VisibleWorldMapAtlasId = 'base' | 'dlc' | 'extras';

export interface WorldMapStagePoint {
  readonly id: string;
  readonly label: string;
  readonly world: string;
  readonly kind: string;
  readonly courseId: string;
  readonly pos: readonly [number, number, number];
}

export interface WorldMapAtlasSpec {
  readonly id: WorldMapAtlasId;
  readonly title: string;
  readonly glbUrl: string;
  readonly boundsXZ: readonly [number, number, number, number];
  readonly groundY: number;
  readonly spawn: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly yaw: number;
  };
  readonly truckScale: number;
  readonly enterRadius: number;
  readonly exitRadius: number;
  readonly topSpeed: number;
  readonly wheelRadius: number;
  readonly camera: {
    readonly position: readonly [number, number, number];
    readonly lookAt: readonly [number, number, number];
    readonly rotationX: number;
    readonly orthoScale: number;
  };
  readonly stages: readonly WorldMapStagePoint[];
}

export interface WorldMapDataBundle {
  readonly version: string;
  readonly truckGlbUrl: string;
  readonly atlases: Readonly<Record<WorldMapAtlasId, WorldMapAtlasSpec>>;
}

export interface WorldMapTerrainGrid {
  readonly blMinX: number;
  readonly blMaxX: number;
  readonly blMinY: number;
  readonly blMaxY: number;
  readonly step: number;
  readonly nx: number;
  readonly ny: number;
  readonly kindCodes: readonly number[];
  readonly heights: readonly number[];
}

export interface WorldMapConnectedV052Bundle {
  readonly version: string;
  readonly glbUrl: string;
  readonly pontoonsGlbUrl: string;
  readonly boundsXZ: readonly [number, number, number, number];
  readonly groundY: number;
  readonly spawn: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly yaw: number;
  };
  readonly truckScale: number;
  readonly enterRadius: number;
  readonly exitRadius: number;
  readonly topSpeed: number;
  readonly wheelRadius: number;
  readonly camera: {
    readonly offset: readonly [number, number, number];
    readonly overviewPosition: readonly [number, number, number];
    readonly overviewLookAt: readonly [number, number, number];
    readonly rotationX: number;
    readonly followSpanX: number;
    readonly overviewSpanX: number;
  };
  readonly stages: readonly WorldMapStagePoint[];
  readonly terrainGrid: WorldMapTerrainGrid;
}

export interface WorldMapRuntimeAtlasSpec {
  readonly id: VisibleWorldMapAtlasId;
  readonly title: string;
  readonly glbUrl: string;
  readonly pontoonsGlbUrl: string | null;
  readonly boundsXZ: readonly [number, number, number, number];
  readonly groundY: number;
  readonly spawn: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly yaw: number;
  };
  readonly truckScale: number;
  readonly enterRadius: number;
  readonly exitRadius: number;
  readonly topSpeed: number;
  readonly wheelRadius: number;
  readonly camera: {
    readonly offset: readonly [number, number, number];
    readonly overviewLookAt: readonly [number, number, number];
    readonly rotationX: number;
    readonly followSpanX: number;
    readonly overviewSpanX: number;
  };
  readonly stages: readonly WorldMapStagePoint[];
  readonly terrainGrid: WorldMapTerrainGrid | null;
}

export const WORLD_MAP_V026_DATA = worldMapV026Json as unknown as WorldMapDataBundle;
export const WORLD_MAP_CONNECTED_V052_DATA = worldMapConnectedV052Json as unknown as WorldMapConnectedV052Bundle;

/** Preserved 4-entry enum list for existing schema tests. */
export const WORLD_MAP_ATLAS_ORDER: readonly WorldMapAtlasId[] = ['base', 'pilot', 'dlc', 'extras'];

/** Visible tabs in UI: pilot 1-1 diagram is replaced seamlessly by the connected 3D v05.2 Base World! */
export const VISIBLE_WORLD_MAP_ATLAS_ORDER: readonly VisibleWorldMapAtlasId[] = ['base', 'dlc', 'extras'];

export function parseWorldMapAtlasId(raw: string | null | undefined): WorldMapAtlasId {
  if (raw === 'pilot' || raw === 'dlc' || raw === 'extras' || raw === 'base') return raw;
  return 'base';
}

export function normalizeVisibleWorldMapAtlasId(raw: string | null | undefined): VisibleWorldMapAtlasId {
  if (raw === 'dlc' || raw === 'extras') return raw;
  return 'base';
}

export function getWorldMapRuntimeAtlasSpec(id: VisibleWorldMapAtlasId | WorldMapAtlasId): WorldMapRuntimeAtlasSpec {
  const safeId = normalizeVisibleWorldMapAtlasId(id);
  if (safeId === 'base') {
    const v52 = WORLD_MAP_CONNECTED_V052_DATA;
    return {
      id: 'base',
      title: '본편 월드 (45스테이지)',
      glbUrl: v52.glbUrl,
      pontoonsGlbUrl: v52.pontoonsGlbUrl,
      boundsXZ: v52.boundsXZ,
      groundY: v52.groundY,
      spawn: v52.spawn,
      truckScale: v52.truckScale,
      enterRadius: v52.enterRadius,
      exitRadius: v52.exitRadius,
      topSpeed: v52.topSpeed,
      wheelRadius: v52.wheelRadius,
      camera: {
        offset: v52.camera.offset,
        overviewLookAt: v52.camera.overviewLookAt,
        rotationX: v52.camera.rotationX,
        followSpanX: v52.camera.followSpanX,
        overviewSpanX: v52.camera.overviewSpanX,
      },
      stages: v52.stages,
      terrainGrid: v52.terrainGrid,
    };
  }
  if (safeId === 'dlc') {
    const src = WORLD_MAP_V026_DATA.atlases.dlc;
    return {
      id: 'dlc',
      title: 'DLC (서프·호드 33스테이지)',
      glbUrl: '/assets/frontend/worldmap/worldmap-dlc-3d-v052.glb',
      pontoonsGlbUrl: null,
      boundsXZ: src.boundsXZ,
      groundY: 0.30,
      spawn: { x: src.spawn.x, y: 0.30, z: src.spawn.z, yaw: src.spawn.yaw },
      truckScale: 1.15,
      enterRadius: 1.45,
      exitRadius: 2.05,
      topSpeed: 9.8,
      wheelRadius: src.wheelRadius,
      camera: {
        offset: [0, 18.0, 14.0],
        overviewLookAt: [0, 0.30, 0],
        rotationX: 0.66,
        followSpanX: 18.5,
        overviewSpanX: 78.0,
      },
      stages: src.stages,
      terrainGrid: null,
    };
  }
  const src = WORLD_MAP_V026_DATA.atlases.extras;
  return {
    id: 'extras',
    title: '엑스트라 · 시즌 (62스테이지)',
    glbUrl: '/assets/frontend/worldmap/worldmap-extras-3d-v052.glb',
    pontoonsGlbUrl: null,
    boundsXZ: src.boundsXZ,
    groundY: 0.38,
    spawn: { x: src.spawn.x, y: 0.38, z: src.spawn.z, yaw: src.spawn.yaw },
    truckScale: 0.92,
    enterRadius: 1.32,
    exitRadius: 1.85,
    topSpeed: 9.2,
    wheelRadius: src.wheelRadius * (0.92 / Math.max(0.1, src.truckScale)),
    camera: {
      offset: [0, 16.5, 12.8],
      overviewLookAt: [0, 0.38, 0],
      rotationX: 0.66,
      followSpanX: 16.5,
      overviewSpanX: 72.0,
    },
    stages: src.stages,
    terrainGrid: null,
  };
}

export interface DriveControlsOutput {
  readonly speed: number;
  readonly yaw: number;
  readonly dx: number;
  readonly dz: number;
}

function toward(value: number, target: number, maxDelta: number): number {
  return target > value
    ? Math.min(value + maxDelta, target)
    : Math.max(value - maxDelta, target);
}

/** Deterministic steering/acceleration step matching `drive_core.step_controls` mapped to glTF XZ. */
export function stepDriveControls(
  speed: number,
  yaw: number,
  throttle: number,
  steer: number,
  brake: boolean,
  dt: number,
  topSpeed: number
): DriveControlsOutput {
  const clampedDt = Math.max(0, Math.min(0.075, Number.isFinite(dt) ? dt : 0));
  const rev = 0.58 * topSpeed;
  const tgt = brake ? 0 : throttle * (throttle >= 0 ? topSpeed : rev);
  const rate = topSpeed * (brake ? 5.8 : Math.abs(tgt) < Math.abs(speed) ? 3.9 : 2.4);
  const nextSpeed = toward(speed, tgt, rate * clampedDt);
  const spin = (nextSpeed < -0.035 ? -1 : 1) * (1.08 + 1.42 * Math.min(1, Math.abs(nextSpeed) / Math.max(0.01, topSpeed)));
  const nextYaw = yaw + steer * spin * clampedDt;
  const dx = -Math.sin(nextYaw) * nextSpeed * clampedDt;
  const dz = -Math.cos(nextYaw) * nextSpeed * clampedDt;
  return { speed: nextSpeed, yaw: nextYaw, dx, dz };
}

export interface DirectionalDriveOutput {
  readonly speed: number;
  readonly yaw: number;
  readonly headingX: number;
  readonly headingZ: number;
  readonly dx: number;
  readonly dz: number;
}

/**
 * Direct 8-way screen-space directional worldmap driving ported from v05.2 `START_HERE.py:advance_directional`.
 * Pressing W/Up drives -Z (screen Up), S/Down drives +Z (screen Down), A/Left drives -X, D/Right drives +X,
 * while smoothly turning the truck yaw toward the direction of travel.
 */
export function stepDirectionalDrive(
  speed: number,
  yaw: number,
  headingX: number,
  headingZ: number,
  inputX: number,
  inputZ: number,
  brake: boolean,
  boost: boolean,
  dt: number,
  topSpeed: number
): DirectionalDriveOutput {
  const clampedDt = Math.max(0, Math.min(0.06, Number.isFinite(dt) ? dt : 0));
  const effectiveTop = boost ? topSpeed * 1.45 : topSpeed;

  let nextHeadingX = headingX;
  let nextHeadingZ = headingZ;
  const hLen = Math.hypot(nextHeadingX, nextHeadingZ);
  if (hLen < 1e-4) {
    nextHeadingX = -Math.sin(yaw);
    nextHeadingZ = -Math.cos(yaw);
  } else {
    nextHeadingX /= hLen;
    nextHeadingZ /= hLen;
  }

  let nextSpeed = Number.isFinite(speed) ? speed : 0;
  let nextYaw = Number.isFinite(yaw) ? yaw : 0;

  const mag = Math.hypot(inputX, inputZ);
  if (mag > 0.01 && !brake) {
    const reqX = inputX / mag;
    const reqZ = inputZ / mag;
    const dot = nextHeadingX * reqX + nextHeadingZ * reqZ;
    if (dot < 0.5) {
      nextSpeed = Math.min(nextSpeed, effectiveTop * 0.62);
    }
    nextHeadingX = reqX;
    nextHeadingZ = reqZ;
    const accel = (boost ? 19.0 : 14.0) * clampedDt;
    nextSpeed = Math.min(effectiveTop, Math.max(0, nextSpeed) + accel);
    const targetYaw = Math.atan2(-reqX, -reqZ);
    const rawDiff = (targetYaw - nextYaw + Math.PI) % (2 * Math.PI);
    const wrappedDiff = (rawDiff < 0 ? rawDiff + 2 * Math.PI : rawDiff) - Math.PI;
    const maxTurn = 12.5 * clampedDt;
    nextYaw += Math.max(-maxTurn, Math.min(maxTurn, wrappedDiff));
  } else {
    const decel = (brake ? 26.0 : 17.5) * clampedDt;
    nextSpeed = Math.max(0, nextSpeed - decel);
  }

  const dx = nextHeadingX * nextSpeed * clampedDt;
  const dz = nextHeadingZ * nextSpeed * clampedDt;
  return {
    speed: nextSpeed,
    yaw: nextYaw,
    headingX: nextHeadingX,
    headingZ: nextHeadingZ,
    dx,
    dz,
  };
}

export function clampToAtlasBounds(
  x: number,
  z: number,
  boundsXZ: readonly [number, number, number, number]
): readonly [number, number] {
  const [minX, maxX, minZ, maxZ] = boundsXZ;
  return [
    Math.max(minX, Math.min(maxX, x)),
    Math.max(minZ, Math.min(maxZ, z))
  ];
}

export interface TerrainSample {
  readonly kind: number;
  readonly y: number;
}

/** Sample bilinear surface height and nearest surface kind from the Blender terrain grid (blX = x, blY = -z). */
export function sampleTerrainGrid(
  grid: WorldMapTerrainGrid | null | undefined,
  x: number,
  z: number
): TerrainSample {
  if (!grid || grid.nx < 2 || grid.ny < 2) return { kind: 1, y: 0 };
  const fx = (x - grid.blMinX) / grid.step;
  const fy = (-z - grid.blMinY) / grid.step;
  const ix0 = Math.max(0, Math.min(grid.nx - 2, Math.floor(fx)));
  const iy0 = Math.max(0, Math.min(grid.ny - 2, Math.floor(fy)));
  const tx = Math.max(0, Math.min(1, fx - ix0));
  const ty = Math.max(0, Math.min(1, fy - iy0));

  const nIx = Math.max(0, Math.min(grid.nx - 1, Math.round(fx)));
  const nIy = Math.max(0, Math.min(grid.ny - 1, Math.round(fy)));
  const centerKind = grid.kindCodes[nIy * grid.nx + nIx] ?? 0;

  const corners = [
    grid.nx * iy0 + ix0,
    grid.nx * iy0 + ix0 + 1,
    grid.nx * (iy0 + 1) + ix0,
    grid.nx * (iy0 + 1) + ix0 + 1,
  ] as const;
  const weights = [
    (1 - tx) * (1 - ty),
    tx * (1 - ty),
    (1 - tx) * ty,
    tx * ty,
  ] as const;

  let wSum = 0;
  let hSum = 0;
  let maxNeighborKind = centerKind;
  for (let i = 0; i < 4; i += 1) {
    const idx = corners[i];
    const k = grid.kindCodes[idx] ?? 0;
    if (k > 0) {
      wSum += weights[i];
      hSum += grid.heights[idx] * weights[i];
      if (maxNeighborKind === 0) maxNeighborKind = k;
    }
  }
  const y = wSum > 1e-4 ? hSum / wSum : (grid.heights[nIy * grid.nx + nIx] ?? 0);
  return {
    kind: centerKind > 0 ? centerKind : (wSum > 0.25 ? maxNeighborKind : 0),
    y,
  };
}

export interface TerrainMoveResult {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly blocked: boolean;
  readonly onWaterLane: boolean;
}

const TERRAIN_SLIDE_ANGLES = [0.26, -0.26, 0.55, -0.55, 0.9, -0.9, 1.25, -1.25] as const;

/**
 * Advances truck XZ across the 3D terrain grid with tangential boundary sliding and water-lane pontoon detection.
 */
export function moveTruckOnWorldMapTerrain(
  grid: WorldMapTerrainGrid | null | undefined,
  prevX: number,
  prevY: number,
  prevZ: number,
  dx: number,
  dz: number,
  boundsXZ: readonly [number, number, number, number],
  fallbackGroundY: number
): TerrainMoveResult {
  const [targetX, targetZ] = clampToAtlasBounds(prevX + dx, prevZ + dz, boundsXZ);
  if (!grid) {
    return { x: targetX, y: fallbackGroundY, z: targetZ, blocked: false, onWaterLane: false };
  }

  const probeDirect = sampleTerrainGrid(grid, targetX, targetZ);
  if (probeDirect.kind > 0) {
    return {
      x: targetX,
      y: probeDirect.y,
      z: targetZ,
      blocked: false,
      onWaterLane: probeDirect.kind === 3,
    };
  }

  // Try tangential deflection slides so glancing into water/cliff shores glides smoothly
  const stepLen = Math.hypot(dx, dz);
  if (stepLen > 1e-5) {
    for (const ang of TERRAIN_SLIDE_ANGLES) {
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const scale = Math.max(0.2, cos);
      const sdx = (dx * cos - dz * sin) * scale;
      const sdz = (dx * sin + dz * cos) * scale;
      const [sx, sz] = clampToAtlasBounds(prevX + sdx, prevZ + sdz, boundsXZ);
      const probeSlide = sampleTerrainGrid(grid, sx, sz);
      if (probeSlide.kind > 0) {
        return {
          x: sx,
          y: probeSlide.y,
          z: sz,
          blocked: true,
          onWaterLane: probeSlide.kind === 3,
        };
      }
    }
  }

  const stay = sampleTerrainGrid(grid, prevX, prevZ);
  if (stay.kind === 0) {
    // Escaping edge/corner back toward drivable ground
    return { x: targetX, y: prevY, z: targetZ, blocked: false, onWaterLane: false };
  }
  return { x: prevX, y: stay.y, z: prevZ, blocked: true, onWaterLane: stay.kind === 3 };
}

/**
 * Proximity selection with enter/exit hysteresis band matching `drive_core.update_selection`.
 */
export function updateStageSelection(
  activeId: string | null,
  stages: readonly WorldMapStagePoint[],
  x: number,
  z: number,
  enterRadius: number,
  exitRadius: number
): WorldMapStagePoint | null {
  if (stages.length === 0) return null;
  let nearest = stages[0];
  let nearestDist = Math.hypot(x - nearest.pos[0], z - nearest.pos[2]);
  for (let i = 1; i < stages.length; i += 1) {
    const candidate = stages[i];
    const d = Math.hypot(x - candidate.pos[0], z - candidate.pos[2]);
    if (d < nearestDist || (Math.abs(d - nearestDist) < 1e-6 && candidate.id < nearest.id)) {
      nearest = candidate;
      nearestDist = d;
    }
  }
  if (activeId) {
    const active = stages.find((s) => s.id === activeId);
    if (active) {
      const activeDist = Math.hypot(x - active.pos[0], z - active.pos[2]);
      if (activeDist <= exitRadius) {
        if (
          nearest.id !== active.id &&
          nearestDist <= enterRadius &&
          nearestDist + 0.18 * enterRadius < activeDist
        ) {
          return nearest;
        }
        return active;
      }
    }
  }
  return nearestDist <= enterRadius ? nearest : null;
}

const DLC_STAGE_ID_ALIASES: Readonly<Record<string, string>> = {
  'horde-story-1-1': 'horde-1-1',
  'horde-story-1-2': 'horde-1-2',
  'horde-story-1-3': 'horde-1-3',
  'horde-story-2-1': 'horde-2-1',
  'horde-story-2-2': 'horde-2-2',
  'horde-story-2-3': 'horde-2-3',
  'horde-story-3-1': 'horde-3-1',
  'horde-story-3-2': 'horde-3-2',
  'horde-story-3-3': 'horde-3-3',
};

export function resolveCampaignEntryForWorldMapStage(
  stage: WorldMapStagePoint
): CampaignLevelEntry | null {
  const all = getAllCampaignLevels();
  const normalizedId = DLC_STAGE_ID_ALIASES[stage.id] ?? stage.id;
  return (
    all.find((entry) => entry.id === normalizedId) ??
    all.find((entry) => entry.id === stage.id) ??
    null
  );
}
