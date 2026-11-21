export interface ShuttlePlatformConfig {
  readonly from: {readonly x:number;readonly z:number};
  readonly to: {readonly x:number;readonly z:number};
  readonly speed:number;
  readonly initialProgress?:number;
}

export interface ShuttlePlatformSnapshot {
  readonly x:number;
  readonly z:number;
  readonly progress:number;
  readonly targetProgress:number;
  readonly moving:boolean;
  readonly dock:'from'|'to'|null;
}

export class ShuttlePlatformState {
  private fromX: number;
  private fromZ: number;
  private toX: number;
  private toZ: number;
  private speed: number;
  private initialProgress: number;
  private targetProgress: number;
  private progress: number;
  private x: number;
  private z: number;
  private moving: boolean;
  private direction: number;
  private distance: number;

  constructor(config: ShuttlePlatformConfig) {
    if (!config || !config.from || !config.to || !config.speed) {
      throw new Error('Invalid config: missing required fields');
    }
    if (!Number.isFinite(config.from.x) || !Number.isFinite(config.from.z)) {
      throw new Error('from coordinates must be finite');
    }
    if (!Number.isFinite(config.to.x) || !Number.isFinite(config.to.z)) {
      throw new Error('to coordinates must be finite');
    }
    if (!Number.isFinite(config.speed) || config.speed <= 0) {
      throw new Error('speed must be a finite positive number');
    }
    if (config.from.x === config.to.x && config.from.z === config.to.z) {
      throw new Error('from and to endpoints must be different');
    }

    this.fromX = config.from.x;
    this.fromZ = config.from.z;
    this.toX = config.to.x;
    this.toZ = config.to.z;
    this.speed = config.speed;
    this.distance = Math.sqrt((this.toX - this.fromX) ** 2 + (this.toZ - this.fromZ) ** 2);

    const initial = config.initialProgress ?? 0;
    this.initialProgress = Number.isFinite(initial)
      ? Math.max(0, Math.min(1, initial))
      : 0;
    this.targetProgress = this.initialProgress;
    this.progress = this.initialProgress;
    this.x = this.fromX + (this.toX - this.fromX) * this.progress;
    this.z = this.fromZ + (this.toZ - this.fromZ) * this.progress;
    this.moving = false;
    this.direction = 0;
  }

  setTarget(progress: number): void {
    if (!Number.isFinite(progress)) return;
    this.targetProgress = Math.max(0, Math.min(1, progress));
    if (this.moving) {
      if (this.targetProgress > this.progress) {
        this.direction = 1;
      } else if (this.targetProgress < this.progress) {
        this.direction = -1;
      } else {
        this.moving = false;
        this.direction = 0;
      }
    }
  }

  toggleDestination(): void {
    this.targetProgress = this.targetProgress >= 0.5 ? 0 : 1;
    if (this.moving) {
      this.moving = true;
      this.direction = this.targetProgress > this.progress ? 1 : -1;
    }
  }

  stop(): void {
    this.moving = false;
    this.direction = 0;
    this.targetProgress = this.progress;
  }

  update(deltaSeconds: number): void {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return;

    if (!this.moving) {
      if (this.targetProgress > this.progress) {
        this.moving = true;
        this.direction = 1;
      } else if (this.targetProgress < this.progress) {
        this.moving = true;
        this.direction = -1;
      }
      return;
    }

    const stepProgress = this.speed * deltaSeconds / this.distance;

    if (this.targetProgress > this.progress) {
      if (this.progress + stepProgress >= this.targetProgress) {
        this.progress = this.targetProgress;
        this.moving = false;
        this.direction = 0;
        this.x = this.toX;
        this.z = this.toZ;
      } else {
        this.progress += stepProgress;
        this.x = this.fromX + (this.toX - this.fromX) * this.progress;
        this.z = this.fromZ + (this.toZ - this.fromZ) * this.progress;
      }
    } else if (this.targetProgress < this.progress) {
      if (this.progress - stepProgress <= this.targetProgress) {
        this.progress = this.targetProgress;
        this.moving = false;
        this.direction = 0;
        this.x = this.fromX;
        this.z = this.fromZ;
      } else {
        this.progress -= stepProgress;
        this.x = this.fromX + (this.toX - this.fromX) * this.progress;
        this.z = this.fromZ + (this.toZ - this.fromZ) * this.progress;
      }
    }
  }

  getSnapshot(): ShuttlePlatformSnapshot {
    return {
      x: this.x,
      z: this.z,
      progress: this.progress,
      targetProgress: this.targetProgress,
      moving: this.moving,
      dock: this.progress === 0 ? 'from' : (this.progress === 1 ? 'to' : null),
    };
  }

  reset(): void {
    this.progress = this.initialProgress;
    this.targetProgress = this.initialProgress;
    this.x = this.fromX + (this.toX - this.fromX) * this.progress;
    this.z = this.fromZ + (this.toZ - this.fromZ) * this.progress;
    this.moving = false;
    this.direction = 0;
  }
}
