import type { Story16PresentationEventDto } from './protocol';

export interface Story16PresentationEventBufferOptions {
  readonly maxRememberedEventIds?: number;
}

const DEFAULT_MAX_REMEMBERED_EVENT_IDS = 4096;

function isNonNegativeSafeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function assertMatchEpoch(value: number): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`[Story16PresentationEventBuffer] invalid matchEpoch: ${String(value)}`);
  }
}

function assertServerTick(value: number): void {
  if (!isNonNegativeSafeInteger(value)) {
    throw new RangeError(`[Story16PresentationEventBuffer] invalid serverTick: ${String(value)}`);
  }
}

export class Story16PresentationEventBuffer {
  private readonly maxRememberedEventIds: number;
  private readonly pending = new Map<number, Story16PresentationEventDto>();
  private readonly rememberedEventIds = new Set<number>();
  private readonly rememberedEventIdOrder: number[] = [];
  private matchEpochValue: number | null = null;
  private appliedServerTickValue = -1;

  public constructor(options: Story16PresentationEventBufferOptions = {}) {
    const requested = options.maxRememberedEventIds;
    this.maxRememberedEventIds =
      typeof requested === 'number' && Number.isSafeInteger(requested) && requested > 0
        ? requested
        : DEFAULT_MAX_REMEMBERED_EVENT_IDS;
  }

  public get matchEpoch(): number | null {
    return this.matchEpochValue;
  }

  public get appliedServerTick(): number {
    return this.appliedServerTickValue;
  }

  public get pendingCount(): number {
    return this.pending.size;
  }

  public get rememberedEventIdCount(): number {
    return this.rememberedEventIds.size;
  }

  public resetForSnapshot(matchEpoch: number, serverTick: number): void {
    assertMatchEpoch(matchEpoch);
    assertServerTick(serverTick);

    if (this.matchEpochValue !== matchEpoch) {
      this.resetAll();
    } else {
      this.pending.clear();
    }

    this.matchEpochValue = matchEpoch;
    this.appliedServerTickValue = Math.max(this.appliedServerTickValue, serverTick);
  }

  public markServerStateApplied(matchEpoch: number, serverTick: number): void {
    assertMatchEpoch(matchEpoch);
    assertServerTick(serverTick);

    if (this.matchEpochValue !== matchEpoch) {
      this.resetAll();
      this.matchEpochValue = matchEpoch;
      this.appliedServerTickValue = serverTick;
      return;
    }

    this.appliedServerTickValue = Math.max(this.appliedServerTickValue, serverTick);
  }

  public enqueue(
    matchEpoch: number,
    events: readonly Story16PresentationEventDto[]
  ): number {
    assertMatchEpoch(matchEpoch);

    if (this.matchEpochValue !== matchEpoch) {
      this.resetAll();
      this.matchEpochValue = matchEpoch;
    }

    let accepted = 0;
    for (const event of events) {
      if (!event || !isNonNegativeSafeInteger(event.eventId) || !isNonNegativeSafeInteger(event.confirmedAtTick)) {
        continue;
      }
      if (this.rememberedEventIds.has(event.eventId)) {
        continue;
      }

      this.rememberEventId(event.eventId);
      this.pending.set(event.eventId, event);
      accepted += 1;
    }

    return accepted;
  }

  public drainReady(): readonly Story16PresentationEventDto[] {
    if (this.matchEpochValue === null || this.appliedServerTickValue < 0) {
      return [];
    }

    const ready: Story16PresentationEventDto[] = [];
    for (const event of this.pending.values()) {
      if (event.confirmedAtTick <= this.appliedServerTickValue) {
        ready.push(event);
      }
    }

    if (ready.length === 0) {
      return [];
    }

    for (const event of ready) {
      this.pending.delete(event.eventId);
    }
    ready.sort(
      (a, b) => a.confirmedAtTick - b.confirmedAtTick || a.eventId - b.eventId
    );
    return ready;
  }

  public clear(): void {
    this.resetAll();
  }

  private rememberEventId(eventId: number): void {
    this.rememberedEventIds.add(eventId);
    this.rememberedEventIdOrder.push(eventId);

    if (this.rememberedEventIdOrder.length <= this.maxRememberedEventIds) {
      return;
    }

    const evicted = this.rememberedEventIdOrder.shift();
    if (evicted !== undefined) {
      this.rememberedEventIds.delete(evicted);
    }
  }

  private resetAll(): void {
    this.pending.clear();
    this.rememberedEventIds.clear();
    this.rememberedEventIdOrder.length = 0;
    this.matchEpochValue = null;
    this.appliedServerTickValue = -1;
  }
}
