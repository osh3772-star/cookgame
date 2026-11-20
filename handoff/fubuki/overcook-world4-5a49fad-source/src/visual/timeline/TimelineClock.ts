export type PlaybackSpeed = 0.25 | 0.5 | 1.0;

/**
 * Common simulation clock owned by SceneHost (Card T09).
 * Clamps live frame delta to MAX_LIVE_DT_SEC (0.10s) so tab background/return (V11)
 * never causes wall-tunneling or event storms.
 */
export class TimelineClock {
  public static readonly MAX_LIVE_DT_SEC = 0.10;

  private playbackRate: PlaybackSpeed = 1.0;
  private paused = false;
  private totalScaledSec = 0;

  public setPlaybackRate(rate: PlaybackSpeed): void {
    this.playbackRate = rate;
  }

  public getPlaybackRate(): PlaybackSpeed {
    return this.playbackRate;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getElapsedSec(): number {
    return this.totalScaledSec;
  }

  /**
   * Advances clock for normal live frames with MAX_LIVE_DT_SEC clamping.
   */
  public tickLive(rawDtSec: number): number {
    if (this.paused || rawDtSec <= 0 || !Number.isFinite(rawDtSec)) {
      return 0;
    }
    const clamped = Math.min(rawDtSec, TimelineClock.MAX_LIVE_DT_SEC);
    const scaled = clamped * this.playbackRate;
    this.totalScaledSec += scaled;
    return scaled;
  }

  /**
   * Advances clock without the 0.10s live cap for deterministic low-FPS spike tests (V09).
   */
  public tickUnclampedForTest(rawDtSec: number): number {
    if (this.paused || rawDtSec <= 0 || !Number.isFinite(rawDtSec)) {
      return 0;
    }
    const scaled = rawDtSec * this.playbackRate;
    this.totalScaledSec += scaled;
    return scaled;
  }

  public reset(timeSec = 0): void {
    this.totalScaledSec = Math.max(0, timeSec);
  }
}
