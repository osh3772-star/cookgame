import { KitchenAudioBus } from '../audio/KitchenAudioBus';
import type { AudioPlayOptions } from '../audio/audio-types';

export type FrontendBgmId = 'bgm.menu' | 'bgm.worldmap';

const MUTE_STORAGE_KEY = 'overcook.s16.audioMuted';
const WORLDMAP_DRIVE_LOOP_KEY = 'worldmap:van';

const bus = new KitchenAudioBus();

let unlockArmed = false;
let pendingBgm: FrontendBgmId | null = null;
let drivingLoopActive = false;

function readMutedFromStorage(): boolean {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) return false;
    const raw = window.localStorage.getItem(MUTE_STORAGE_KEY);
    return raw === '1' || raw === 'true';
  } catch {
    return false;
  }
}

export function syncFrontendAudioMute(): void {
  bus.setMuted(readMutedFromStorage());
}

function handleFirstGesture(): void {
  if (typeof window !== 'undefined') {
    window.removeEventListener('pointerdown', handleFirstGesture, true);
    window.removeEventListener('keydown', handleFirstGesture, true);
  }
  syncFrontendAudioMute();
  void bus.unlock().then(() => {
    if (pendingBgm !== null) {
      bus.setMusic(pendingBgm, { fadeSec: 0.35 });
    }
  });
}

function armUnlock(): void {
  if (unlockArmed || typeof window === 'undefined') return;
  unlockArmed = true;
  window.addEventListener('pointerdown', handleFirstGesture, { capture: true, passive: true });
  window.addEventListener('keydown', handleFirstGesture, { capture: true, passive: true });
}

export function setScreenBgm(trackId: FrontendBgmId | null): void {
  pendingBgm = trackId;
  armUnlock();
  syncFrontendAudioMute();
  // Decode the track before the first gesture so the unlocking gesture starts the BGM
  // immediately (the title screen's start click used to transition in silence).
  if (trackId !== null) bus.prewarmMusic(trackId);
  bus.setMusic(trackId, { fadeSec: 0.35 });
}

export function playUi(cueId: string, options: AudioPlayOptions = {}): boolean {
  armUnlock();
  syncFrontendAudioMute();
  return bus.playEvent(cueId, options);
}

export function setWorldMapDriving(moving: boolean): void {
  if (moving) {
    if (drivingLoopActive) return;
    armUnlock();
    syncFrontendAudioMute();
    drivingLoopActive = true;
    bus.startLoop('worldmap.move', WORLDMAP_DRIVE_LOOP_KEY);
    return;
  }
  if (!drivingLoopActive) return;
  drivingLoopActive = false;
  bus.stopLoop(WORLDMAP_DRIVE_LOOP_KEY, 0.08);
}

export function stopAllForStageLaunch(): void {
  pendingBgm = null;
  setWorldMapDriving(false);
  bus.stopAllLoops(0.05);
  bus.setMusic(null, { fadeSec: 0.15 });
}
