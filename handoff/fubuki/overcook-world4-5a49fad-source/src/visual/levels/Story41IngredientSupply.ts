import {
  STORY41_BELT_REGIONS_DEV,
  STORY41_FLOOR_TOP_Y_DEV,
  type Story41BeltRegionWorldDev
} from './Story41KitchenCourse';

export interface Story41SupplyItem {
  readonly id: string;
  readonly ingredientId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type Story41SupplyPickupAcceptor = (item: Story41SupplyItem) => boolean;

export interface Story41IngredientSupplyConfig {
  readonly spawnIntervalSeconds?: number;
  readonly travelSeconds?: number;
  readonly maxVisibleItems?: number;
}

interface SupplyBeltRuntime {
  readonly id: string;
  readonly order: number;
  readonly ingredientIds: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly directionX: number;
  readonly directionZ: number;
  readonly length: number;
  readonly spawnIntervalSeconds: number;
  readonly travelSeconds: number;
  readonly maxVisibleItems: number;
}

interface ActiveSupplyItem {
  readonly id: string;
  readonly belt: SupplyBeltRuntime;
  readonly ingredientId: string;
  readonly cycleIndex: number;
  readonly bornAtSeconds: number;
}

const BELT_ORDER = ['leftSupply', 'rightSupply'] as const;

function finitePositive(value: number, label: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be a finite positive number`);
  }
  return value;
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function buildBelt(
  id: string,
  order: number,
  region: Story41BeltRegionWorldDev,
  config: Story41IngredientSupplyConfig
): SupplyBeltRuntime {
  if (!region.ingredientIds.length || region.ingredientIds.some((ingredientId) => !ingredientId)) {
    throw new RangeError(`${id} needs at least one non-empty ingredient id`);
  }
  if (
    !Number.isFinite(region.worldX) ||
    !Number.isFinite(region.worldZ) ||
    !Number.isFinite(region.width) ||
    !Number.isFinite(region.depth) ||
    region.width <= 0 ||
    region.depth <= 0 ||
    !Number.isFinite(region.raisedSurfaceYDev) ||
    !Number.isFinite(region.direction.x) ||
    !Number.isFinite(region.direction.z)
  ) {
    throw new RangeError(`${id} needs finite world geometry and direction`);
  }

  const directionLength = Math.hypot(region.direction.x, region.direction.z);
  if (!(directionLength > 0)) {
    throw new RangeError(`${id} needs a non-zero travel direction`);
  }
  const directionX = region.direction.x / directionLength;
  const directionZ = region.direction.z / directionLength;
  const halfTravelLength =
    (Math.abs(directionX) * region.width + Math.abs(directionZ) * region.depth) / 2;
  const spawnIntervalSeconds = finitePositive(
    config.spawnIntervalSeconds ?? region.spawnIntervalSecondsDev,
    `${id} spawn interval`
  );
  const travelSeconds = finitePositive(
    config.travelSeconds ?? region.travelSecondsDev,
    `${id} travel time`
  );
  const requestedMaxVisible = config.maxVisibleItems ?? region.maxVisibleItemsDev;
  if (!Number.isFinite(requestedMaxVisible) || requestedMaxVisible < 1) {
    throw new RangeError(`${id} max visible items must be at least one`);
  }

  return {
    id,
    order,
    ingredientIds: [...region.ingredientIds],
    x: region.worldX - directionX * halfTravelLength,
    y: STORY41_FLOOR_TOP_Y_DEV + region.raisedSurfaceYDev,
    z: region.worldZ - directionZ * halfTravelLength,
    directionX,
    directionZ,
    length: halfTravelLength * 2,
    spawnIntervalSeconds,
    travelSeconds,
    maxVisibleItems: Math.floor(requestedMaxVisible)
  };
}

export class Story41IngredientSupply {
  private readonly belts: readonly SupplyBeltRuntime[];
  private readonly items = new Map<string, ActiveSupplyItem>();
  private readonly pickupGuard = new Set<string>();
  private simSeconds = 0;

  public constructor(config: Story41IngredientSupplyConfig = {}) {
    this.belts = BELT_ORDER.map((id, order) =>
      buildBelt(id, order, STORY41_BELT_REGIONS_DEV[id], config)
    );
    this.reset();
  }

  public update(dtSeconds: number): readonly Story41SupplyItem[] {
    if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
      return this.getSnapshot();
    }
    const previousSeconds = this.simSeconds;
    const nextSeconds = previousSeconds + dtSeconds;
    if (!Number.isFinite(nextSeconds) || nextSeconds < previousSeconds) {
      return this.getSnapshot();
    }
    this.simSeconds = nextSeconds;
    this.removeExpired();

    for (const belt of this.belts) {
      const lowerBound = Math.max(previousSeconds, nextSeconds - belt.travelSeconds);
      const firstCycle = Math.floor(lowerBound / belt.spawnIntervalSeconds) + 1;
      const lastCycle = Math.floor(nextSeconds / belt.spawnIntervalSeconds);
      if (
        !Number.isSafeInteger(firstCycle) ||
        !Number.isSafeInteger(lastCycle) ||
        lastCycle < firstCycle
      ) {
        continue;
      }
      for (let cycleIndex = firstCycle; cycleIndex <= lastCycle; cycleIndex += 1) {
        this.spawnItem(belt, cycleIndex);
      }
      this.trimBelt(belt);
    }

    return this.getSnapshot();
  }

  public reset(): readonly Story41SupplyItem[] {
    this.simSeconds = 0;
    this.items.clear();
    this.pickupGuard.clear();
    for (const belt of this.belts) {
      this.spawnItem(belt, 0);
    }
    return this.getSnapshot();
  }

  public getSnapshot(): readonly Story41SupplyItem[] {
    return [...this.items.values()]
      .sort(
        (left, right) =>
          left.belt.order - right.belt.order ||
          left.cycleIndex - right.cycleIndex ||
          left.id.localeCompare(right.id)
      )
      .map((item) => this.toSnapshotItem(item));
  }

  public tryPickup(id: string, accept: Story41SupplyPickupAcceptor): boolean {
    if (
      typeof id !== 'string' ||
      id.length === 0 ||
      typeof accept !== 'function' ||
      this.pickupGuard.has(id)
    ) {
      return false;
    }
    const item = this.items.get(id);
    if (!item) {
      return false;
    }

    this.pickupGuard.add(id);
    let accepted = false;
    try {
      accepted = accept(this.toSnapshotItem(item)) === true;
    } finally {
      this.pickupGuard.delete(id);
    }
    if (!accepted || !this.items.has(id)) {
      return false;
    }
    this.items.delete(id);
    return true;
  }

  private spawnItem(belt: SupplyBeltRuntime, cycleIndex: number): void {
    if (!Number.isSafeInteger(cycleIndex) || cycleIndex < 0) {
      return;
    }
    const bornAtSeconds = cycleIndex * belt.spawnIntervalSeconds;
    const ageSeconds = this.simSeconds - bornAtSeconds;
    if (!Number.isFinite(bornAtSeconds) || ageSeconds < 0 || ageSeconds >= belt.travelSeconds) {
      return;
    }
    const id = `${belt.id}:${cycleIndex}`;
    if (this.items.has(id)) {
      return;
    }
    const ingredientId =
      belt.ingredientIds[cycleIndex % belt.ingredientIds.length] ?? belt.ingredientIds[0];
    if (!ingredientId) {
      return;
    }
    this.items.set(id, {
      id,
      belt,
      ingredientId,
      cycleIndex,
      bornAtSeconds
    });
  }

  private trimBelt(belt: SupplyBeltRuntime): void {
    const beltItems = [...this.items.values()]
      .filter((item) => item.belt === belt)
      .sort(
        (left, right) =>
          left.cycleIndex - right.cycleIndex || left.id.localeCompare(right.id)
      );
    while (beltItems.length > belt.maxVisibleItems) {
      const oldest = beltItems.shift();
      if (!oldest) {
        break;
      }
      this.items.delete(oldest.id);
    }
  }

  private removeExpired(): void {
    for (const [id, item] of this.items) {
      const ageSeconds = this.simSeconds - item.bornAtSeconds;
      if (!Number.isFinite(ageSeconds) || ageSeconds >= item.belt.travelSeconds) {
        this.items.delete(id);
      }
    }
  }

  private toSnapshotItem(item: ActiveSupplyItem): Story41SupplyItem {
    const ageSeconds = Math.max(0, this.simSeconds - item.bornAtSeconds);
    const progress = Math.min(1, ageSeconds / item.belt.travelSeconds);
    return {
      id: item.id,
      ingredientId: item.ingredientId,
      x: round4(item.belt.x + item.belt.directionX * item.belt.length * progress),
      y: item.belt.y,
      z: round4(item.belt.z + item.belt.directionZ * item.belt.length * progress)
    };
  }
}
