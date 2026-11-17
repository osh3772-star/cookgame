// 식당 1-1 주문 도착 상태. 우선순위: 신규 독립 상태 모듈 (기존 controller 초기 주문/성공 배식 후 addOrder 호출 방식과 재귀).
// 벽시계/타이머/브라우저 의존 없이 dt만으로 진행. dev 스냅샷이며 원작 측정값 아님.
//
// 공개 계약:
//   export interface KitchenOrderArrivalConfig { readonly initialCount:number; readonly maxPending:number; readonly intervalSeconds:number }
//   export const KITCHEN_ORDER_ARRIVAL_CONFIG_DEV: KitchenOrderArrivalConfig // initialCount2, maxPending4, intervalSeconds8; 원작 측정값 아님
//   export class KitchenOrderArrivalState {
//     constructor(recipeIds:readonly string[], config?:KitchenOrderArrivalConfig)
//     seed(): readonly string[]
//     advance(dtSeconds:number,pendingCount:number): readonly string[]
//     reset():void
//   }

export interface KitchenOrderArrivalConfig {
  readonly initialCount: number;
  readonly maxPending: number;
  readonly intervalSeconds: number;
}

/** 개발용 기본 설정. 원작 측정값이 아닌 개발 스냅샷. */
export const KITCHEN_ORDER_ARRIVAL_CONFIG_DEV: KitchenOrderArrivalConfig = {
  initialCount: 2,
  maxPending: 4,
  intervalSeconds: 8,
};

export class KitchenOrderArrivalState {
  private readonly recipeIds: readonly string[];
  private readonly config: KitchenOrderArrivalConfig;

  private recipeIndex: number = 0;
  private elapsedSeconds: number = 0;
  private seeded = false;

  constructor(recipeIds: readonly string[], config?: KitchenOrderArrivalConfig) {
    if (!recipeIds || recipeIds.length === 0) {
      throw new Error('KitchenOrderArrivalState: recipeIds must be a non-empty array');
    }
    for (const id of recipeIds) {
      if (typeof id !== 'string' || id.length === 0 || !Number.isFinite(id.length)) {
        throw new Error(`KitchenOrderArrivalState: invalid recipeId: ${String(id)}`);
      }
    }
    this.recipeIds = [...recipeIds];

    const cfg: KitchenOrderArrivalConfig = {
      initialCount: 2,
      maxPending: 4,
      intervalSeconds: 8,
      ...config,
    };

    if (!Number.isInteger(cfg.initialCount) || cfg.initialCount < 0 || cfg.initialCount > cfg.maxPending) {
      throw new Error(`KitchenOrderArrivalState: invalid initialCount: ${cfg.initialCount}`);
    }
    if (!Number.isInteger(cfg.maxPending) || cfg.maxPending <= 0) {
      throw new Error(`KitchenOrderArrivalState: invalid maxPending: ${cfg.maxPending}`);
    }
    if (!Number.isFinite(cfg.intervalSeconds) || cfg.intervalSeconds <= 0) {
      throw new Error(`KitchenOrderArrivalState: invalid intervalSeconds: ${cfg.intervalSeconds}`);
    }
    this.config = cfg;
  }

  public seed(): readonly string[] {
    if (this.seeded) {
      return [];
    }
    this.seeded = true;
    this.recipeIndex = 0;
    this.elapsedSeconds = 0;

    const count = Math.min(2, this.recipeIds.length);
    const orderIds: string[] = [];
    for (let i = 0; i < count; i += 1) {
      orderIds.push(`order_${this.recipeIds[i]}_${i}`);
    }
    return orderIds;
  }

  public advance(dtSeconds: number, pendingCount: number): readonly string[] {
    // Invalid dt: no state change
    if (dtSeconds <= 0 || !Number.isFinite(dtSeconds)) {
      return [];
    }
    // Invalid pendingCount: no state change (safely reject)
    if (!Number.isInteger(pendingCount) || pendingCount < 0 || !Number.isFinite(pendingCount)) {
      return [];
    }
    // Only after seed
    if (!this.seeded) {
      return [];
    }

    if (pendingCount >= this.config.maxPending) {
      // Cap: accumulate only up to interval, do not publish
      this.elapsedSeconds += dtSeconds;
      if (this.elapsedSeconds > this.config.intervalSeconds) {
        this.elapsedSeconds = this.config.intervalSeconds;
      }
      return [];
    }

    // Below cap: accumulate, publish 1 order when interval reached
    this.elapsedSeconds += dtSeconds;
    if (this.elapsedSeconds >= this.config.intervalSeconds) {
      const orderId = `order_${this.recipeIds[this.recipeIndex % this.recipeIds.length]}_${Date.now()}`;
      this.recipeIndex = (this.recipeIndex + 1) % this.recipeIds.length;
      this.elapsedSeconds -= this.config.intervalSeconds;
      if (this.elapsedSeconds < 0) {
        this.elapsedSeconds = 0;
      }
      // Prevent burst when large dt: ensure remainder is below interval
      if (this.elapsedSeconds >= this.config.intervalSeconds) {
        this.elapsedSeconds = 0;
      }
      return [orderId];
    }
    return [];
  }

  public reset(): void {
    this.recipeIndex = 0;
    this.elapsedSeconds = 0;
    this.seeded = false;
  }
}
