/**
 * Story 1-6 audio intents. The engine only reports what the confirmed game state did; the app
 * decides which cue, loop or pattern the audio runtime plays (design doc 17.1).
 */

export type Story16AudioMaterial = 'crisp' | 'wet' | 'soft' | 'dry' | 'metal' | 'ceramic' | 'cloth';

export interface Story16AudioCueEvent {
  readonly kind: 'cue';
  readonly cueId: string;
  /** Unique per engine session; used by the runtime to ignore a re-delivered event. */
  readonly eventId: string;
  readonly entityId?: string;
  readonly actorId?: string;
  readonly seed?: number;
  readonly material?: Story16AudioMaterial;
}

export interface Story16AudioLoopStartEvent {
  readonly kind: 'loop_start';
  readonly loopCueId: string;
  readonly loopKey: string;
  readonly eventId: string;
  readonly entityId?: string;
}

export interface Story16AudioLoopStopEvent {
  readonly kind: 'loop_stop';
  readonly loopKey: string;
  readonly eventId: string;
  readonly entityId?: string;
}

export type Story16AudioEvent =
  | Story16AudioCueEvent
  | Story16AudioLoopStartEvent
  | Story16AudioLoopStopEvent;

export type Story16AudioEventListener = (event: Story16AudioEvent) => void;
