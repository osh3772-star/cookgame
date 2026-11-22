/**
 * Kitchen34 structured audio intents. Modeled after Story16 audio events.
 * The engine only reports what the confirmed game state did; the app
 * decides which cue, loop or pattern the audio runtime plays.
 */

export type Kitchen34AudioMaterial = 'crisp' | 'wet' | 'soft' | 'dry' | 'metal' | 'ceramic' | 'cloth';

export interface Kitchen34AudioCueEvent {
  readonly kind: 'cue';
  readonly cueId: string;
  /** Unique per engine session; used by the runtime to ignore a re-delivered event. */
  readonly eventId: string;
  readonly entityId?: string;
  readonly actorId?: string;
  readonly seed?: number;
  readonly material?: Kitchen34AudioMaterial;
}

export interface Kitchen34AudioLoopStartEvent {
  readonly kind: 'loop_start';
  readonly loopCueId: string;
  readonly loopKey: string;
  readonly eventId: string;
  readonly entityId?: string;
}

export interface Kitchen34AudioLoopStopEvent {
  readonly kind: 'loop_stop';
  readonly loopKey: string;
  readonly eventId: string;
  readonly entityId?: string;
}

export type Kitchen34AudioEvent =
  | Kitchen34AudioCueEvent
  | Kitchen34AudioLoopStartEvent
  | Kitchen34AudioLoopStopEvent;

export type Kitchen34AudioEventListener = (event: Kitchen34AudioEvent) => void;
