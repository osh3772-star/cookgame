import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KitchenAudioBus } from '../KitchenAudioBus';
import { MIN_GAIN } from '../audio-logic';
import type { AudioManifest } from '../audio-types';

interface MockAudioParam {
  value: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  setTargetAtTime: ReturnType<typeof vi.fn>;
  cancelScheduledValues: ReturnType<typeof vi.fn>;
}

interface MockGainNode {
  gain: MockAudioParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

interface MockStereoPannerNode {
  pan: MockAudioParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

interface MockBufferSourceNode {
  buffer: AudioBuffer | null;
  loop: boolean;
  loopStart: number;
  loopEnd: number;
  playbackRate: MockAudioParam;
  onended: (() => void) | null;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

interface MockOscillatorNode {
  type: OscillatorType;
  frequency: MockAudioParam;
  onended: (() => void) | null;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

function createMockAudioParam(initialValue = 1): MockAudioParam {
  return {
    value: initialValue,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn()
  };
}

class MockAudioContext {
  public static instances: MockAudioContext[] = [];

  public state: AudioContextState = 'suspended';
  public currentTime = 1.0;
  public readonly destination = {} as AudioDestinationNode;

  public readonly gains: MockGainNode[] = [];
  public readonly panners: MockStereoPannerNode[] = [];
  public readonly bufferSources: MockBufferSourceNode[] = [];
  public readonly oscillators: MockOscillatorNode[] = [];

  public readonly resume = vi.fn(async () => {
    this.state = 'running';
  });

  public readonly suspend = vi.fn(async () => {
    this.state = 'suspended';
  });

  public readonly close = vi.fn(async () => {
    this.state = 'closed';
  });

  public readonly decodeAudioData = vi.fn(async (_bytes: ArrayBuffer) => {
    return {
      duration: 1.5,
      length: 72000,
      numberOfChannels: 1,
      sampleRate: 48000
    } as unknown as AudioBuffer;
  });

  constructor() {
    MockAudioContext.instances.push(this);
  }

  public createGain(): MockGainNode {
    const node: MockGainNode = {
      gain: createMockAudioParam(1),
      connect: vi.fn(),
      disconnect: vi.fn()
    };
    this.gains.push(node);
    return node;
  }

  public createStereoPanner(): MockStereoPannerNode {
    const node: MockStereoPannerNode = {
      pan: createMockAudioParam(0),
      connect: vi.fn(),
      disconnect: vi.fn()
    };
    this.panners.push(node);
    return node;
  }

  public createBufferSource(): MockBufferSourceNode {
    const node: MockBufferSourceNode = {
      buffer: null,
      loop: false,
      loopStart: 0,
      loopEnd: 0,
      playbackRate: createMockAudioParam(1),
      onended: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn()
    };
    this.bufferSources.push(node);
    return node;
  }

  public createOscillator(): MockOscillatorNode {
    const node: MockOscillatorNode = {
      type: 'sine',
      frequency: createMockAudioParam(440),
      onended: null,
      connect: vi.fn(),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn()
    };
    this.oscillators.push(node);
    return node;
  }
}

const TEST_MANIFEST: AudioManifest = {
  schemaVersion: '1.0.0',
  sampleRate: 48000,
  bitDepth: 16,
  channels: 1,
  cues: {
    'ingredient.place': {
      cueId: 'ingredient.place',
      bus: 'WORLD',
      mode: 'ONE_SHOT',
      gainDb: 0,
      variants: [
        {
          variantId: 'ingredient_place_01',
          uri: '/assets/audio/sfx/ingredient_place_01.wav',
          durationSec: 0.25,
          channels: 1,
          sampleRate: 48000,
          loop: null
        }
      ]
    },
    'ingredient.pickup': {
      cueId: 'ingredient.pickup',
      bus: 'WORLD',
      mode: 'ONE_SHOT',
      gainDb: 0,
      variants: [
        {
          variantId: 'ingredient_pickup_01',
          uri: '/assets/audio/sfx/ingredient_pickup_01.wav',
          durationSec: 0.2,
          channels: 1,
          sampleRate: 48000,
          loop: null
        }
      ]
    },
    'station.chop_crisp': {
      cueId: 'station.chop_crisp',
      bus: 'WORLD',
      mode: 'ONE_SHOT',
      gainDb: 0,
      variants: [
        {
          variantId: 'station_chop_crisp_01',
          uri: '/assets/audio/sfx/station_chop_crisp_01.wav',
          durationSec: 0.2,
          channels: 1,
          sampleRate: 48000,
          loop: null
        }
      ]
    },
    'player.step': {
      cueId: 'player.step',
      bus: 'WORLD',
      mode: 'ONE_SHOT',
      gainDb: -4,
      variants: [
        {
          variantId: 'player_step_01',
          uri: '/assets/audio/sfx/player_step_01.wav',
          durationSec: 0.3,
          channels: 1,
          sampleRate: 48000,
          loop: null
        }
      ]
    },
    'cook.warning': {
      cueId: 'cook.warning',
      bus: 'ALERT',
      mode: 'ONE_SHOT',
      gainDb: 0,
      variants: [
        {
          variantId: 'cook_warning_01',
          uri: '/assets/audio/sfx/cook_warning_01.wav',
          durationSec: 0.25,
          channels: 1,
          sampleRate: 48000,
          loop: null
        }
      ]
    },
    'cook.boil': {
      cueId: 'cook.boil',
      bus: 'MACHINES',
      mode: 'LOOP',
      gainDb: -3,
      variants: [
        {
          variantId: 'cook_boil_01',
          uri: '/assets/audio/sfx/cook_boil_01.wav',
          durationSec: 1.5,
          channels: 1,
          sampleRate: 48000,
          loop: { startSec: 0.1, endSec: 1.4 }
        }
      ]
    },
    'music.kitchen_main': {
      cueId: 'music.kitchen_main',
      bus: 'MUSIC',
      mode: 'LOOP',
      gainDb: -6,
      variants: [
        {
          variantId: 'music_kitchen_main_01',
          uri: '/assets/audio/music/kitchen_main.wav',
          durationSec: 4.0,
          channels: 1,
          sampleRate: 48000,
          loop: { startSec: 0, endSec: 4.0 }
        }
      ]
    }
  }
};

function stubFetchWithManifest(manifest: AudioManifest = TEST_MANIFEST): void {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.endsWith('audio_manifest.json')) {
      return {
        ok: true,
        status: 200,
        json: async () => manifest
      } as unknown as Response;
    }
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => new ArrayBuffer(16)
    } as unknown as Response;
  });
  vi.stubGlobal('fetch', fetchMock);
}

async function flushAsyncWork(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe('KitchenAudioBus integration', () => {
  let bus: KitchenAudioBus;

  beforeEach(() => {
    MockAudioContext.instances = [];
    vi.stubGlobal('AudioContext', MockAudioContext);
    bus = new KitchenAudioBus();
  });

  afterEach(() => {
    bus.dispose();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. falls back to oscillator synthesis when manifest fetch fails without throwing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 }) as unknown as Response)
    );

    await bus.unlock();
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];
    expect(bus.getDiagnostics().manifest, '매니페스트 404 시 missing 상태 전환').toBe('missing');

    expect(() => bus.playEvent('ui.click'), 'ui.click 폴백 재생 예외 없음').not.toThrow();
    ctx.currentTime += 0.1;
    const pickupResult = bus.playEvent('ingredient.pickup');

    expect(pickupResult, 'ingredient.pickup 폴백 재생 성공').toBe(true);
    expect(bus.getDiagnostics().played, '폴백 재생 횟수 증가').toBe(2);
    expect(ctx.oscillators.length, '내장 오실레이터 노드 생성됨').toBeGreaterThan(0);
    expect(ctx.oscillators[0].start, '오실레이터 start 호출됨').toHaveBeenCalled();
  });

  it('2. plays a duplicate eventId only once within the dedup window', async () => {
    stubFetchWithManifest();
    await bus.unlock();
    await flushAsyncWork();
    bus.preload(['ingredient.place']);
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];
    const first = bus.playEvent('ingredient.place', { eventId: 'evt_sync_01' });
    ctx.currentTime += 0.01;
    const second = bus.playEvent('ingredient.place', { eventId: 'evt_sync_01' });

    const diag = bus.getDiagnostics();
    expect(first, '최초 eventId 재생 허용').toBe(true);
    expect(second, '10ms 후 동일 eventId 중복 차단').toBe(false);
    expect(diag.played, '실제 재생 횟수는 1회').toBe(1);
    expect(diag.deduped, '중복 차단 카운트 1 증가').toBe(1);
    expect(ctx.bufferSources.length, '오디오 소스는 1개만 생성').toBe(1);
  });

  it('3. ignores rapid repeated triggers inside the cooldown window', async () => {
    stubFetchWithManifest();
    await bus.unlock();
    await flushAsyncWork();
    bus.preload(['station.chop_crisp']);
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];
    // station.chop_crisp cooldown is 55ms (0.055s)
    expect(bus.playEvent('station.chop_crisp'), '첫 번째 도마 타격 재생').toBe(true);

    ctx.currentTime += 0.01;
    expect(bus.playEvent('station.chop_crisp'), '10ms 경과 호출은 55ms 쿨다운 내 무시').toBe(false);

    ctx.currentTime += 0.02;
    expect(bus.playEvent('station.chop_crisp'), '30ms 경과 호출은 55ms 쿨다운 내 무시').toBe(false);

    ctx.currentTime += 0.03;
    expect(bus.playEvent('station.chop_crisp'), '60ms 경과 후 쿨다운 해제로 재허용').toBe(true);

    const diag = bus.getDiagnostics();
    expect(diag.played, '쿨다운 통과 재생 2회').toBe(2);
    expect(diag.skipped, '쿨다운 무시 카운트 2회').toBe(2);
  });

  it('4. ignores duplicate startLoop on the same key and allows restart after stopLoop', async () => {
    stubFetchWithManifest();
    await bus.unlock();
    await flushAsyncWork();
    bus.preload(['cook.boil']);
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];

    expect(bus.startLoop('cook.boil', 'pot:stove_1'), '최초 루프 시작 성공').toBe(true);
    expect(bus.getDiagnostics().activeLoops, '활성 루프 1개').toBe(1);
    expect(ctx.bufferSources.length, '루프 소스 1개 생성').toBe(1);

    const firstSource = ctx.bufferSources[0];
    expect(
      bus.startLoop('cook.boil', 'pot:stove_1', { intensity01: 0.7 }),
      '동일 loopKey 재호출 시 기존 핸들 유지'
    ).toBe(true);
    expect(bus.getDiagnostics().activeLoops, '활성 루프 수 유지').toBe(1);
    expect(ctx.bufferSources.length, '중복 루프 소스 미생성').toBe(1);

    bus.stopLoop('pot:stove_1', 0.08);
    expect(bus.getDiagnostics().activeLoops, 'stopLoop 후 루프 맵에서 제거').toBe(0);
    expect(firstSource.stop, '정지된 루프 소스 stop 예약').toHaveBeenCalledTimes(1);

    expect(bus.startLoop('cook.boil', 'pot:stove_1'), '정지 후 동일 키 재시작 허용').toBe(true);
    expect(bus.getDiagnostics().activeLoops, '재시작 후 활성 루프 1개').toBe(1);
    expect(ctx.bufferSources.length, '재시작 시 신규 루프 소스 생성').toBe(2);
  });

  it('5. steals the oldest lowest-priority voice at the 32-voice limit', async () => {
    stubFetchWithManifest();
    await bus.unlock();
    await flushAsyncWork();
    bus.preload(['player.step', 'cook.warning']);
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];
    for (let i = 0; i < 32; i += 1) {
      ctx.currentTime = 1.0 + i * 0.01;
      expect(
        bus.playEvent('player.step', { bypassCooldown: true }),
        `P25 보이스 ${i + 1}/32 재생`
      ).toBe(true);
    }

    expect(bus.getDiagnostics().activeVoices, '활성 보이스 상한 32개 도달').toBe(32);
    const oldestSource = ctx.bufferSources[0];
    expect(oldestSource.stop, '스틸 전 초기 stop 예약 1회').toHaveBeenCalledTimes(1);

    ctx.currentTime = 2.0;
    const alertPlayed = bus.playEvent('cook.warning');
    expect(alertPlayed, '우선순위 90 cook.warning이 P25 보이스를 스틸하고 재생').toBe(true);
    expect(bus.getDiagnostics().activeVoices, '스틸 후에도 활성 보이스 32개 상한 유지').toBe(32);
    expect(oldestSource.stop, '가장 오래된 P25 보이스 조기 정지 호출').toHaveBeenCalledTimes(2);
    expect(oldestSource.stop).toHaveBeenLastCalledWith(ctx.currentTime + 0.025);
  });

  it('6. fades out and cleans up the music track on setMusic(null)', async () => {
    stubFetchWithManifest();
    await bus.unlock();
    await flushAsyncWork();
    bus.preload(['music.kitchen_main']);
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];
    expect(bus.setMusic('music.kitchen_main', { fadeSec: 0.2 }), 'BGM 재생 시작').toBe(true);
    expect(ctx.bufferSources.length, 'BGM 소스 1개 생성').toBe(1);

    const musicSource = ctx.bufferSources[0];
    const musicGain = ctx.gains[ctx.gains.length - 1];

    ctx.currentTime = 5.0;
    expect(bus.setMusic(null, { fadeSec: 0.1 }), 'setMusic(null) 성공 반환').toBe(true);

    expect(musicGain.gain.cancelScheduledValues, 'BGM 게인 기존 예약 취소').toHaveBeenCalledWith(5.0);
    expect(
      musicGain.gain.exponentialRampToValueAtTime,
      'BGM 게인 MIN_GAIN으로 페이드아웃'
    ).toHaveBeenCalledWith(MIN_GAIN, 5.1);
    expect(musicSource.stop, 'BGM 소스 페이드 후 정지 예약 1회').toHaveBeenCalledTimes(1);
    expect(musicSource.stop.mock.calls[0][0], 'BGM 소스 페이드 후 정지 시각').toBeCloseTo(5.12, 6);

    // Simulate natural onended callback after fade-out completes
    musicSource.onended?.();
    expect(musicSource.disconnect, 'BGM 소스 disconnect 정리').toHaveBeenCalled();
    expect(musicGain.disconnect, 'BGM 게인 disconnect 정리').toHaveBeenCalled();

    // Music handle should be cleared so the same track can be started again
    expect(bus.setMusic('music.kitchen_main'), '정리 후 동일 트랙 재시작 가능').toBe(true);
    expect(ctx.bufferSources.length, '새 BGM 소스 생성됨').toBe(2);
  });

  it('7. blocks playback when muted and preserves muted state', async () => {
    stubFetchWithManifest();
    await bus.unlock();
    await flushAsyncWork();
    bus.preload(['ingredient.pickup']);
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];
    expect(bus.isMuted(), '초기 음소거 해제 상태').toBe(false);

    bus.setMuted(true);
    expect(bus.isMuted(), 'setMuted(true) 후 음소거 상태 보존').toBe(true);
    expect(bus.getDiagnostics().muted, '진단 스냅샷 muted === true').toBe(true);

    const blocked = bus.playEvent('ingredient.pickup');
    expect(blocked, '음소거 상태에서 playEvent 차단').toBe(false);
    expect(ctx.bufferSources.length, '음소거 상태에서 오디오 소스 미생성').toBe(0);
    expect(ctx.oscillators.length, '음소거 상태에서 오실레이터 미생성').toBe(0);
    expect(bus.getDiagnostics().played, '음소거 상태에서 played 0 유지').toBe(0);

    bus.setMuted(false);
    expect(bus.isMuted(), '음소거 해제 상태 반영').toBe(false);
    expect(bus.playEvent('ingredient.pickup'), '음소거 해제 후 정상 재생').toBe(true);
  });

  it('8. makes all public methods no-throw after dispose()', async () => {
    stubFetchWithManifest();
    await bus.unlock();
    await flushAsyncWork();
    bus.preload(['ingredient.pickup', 'cook.boil', 'music.kitchen_main']);
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];
    bus.playEvent('ingredient.pickup');
    bus.startLoop('cook.boil', 'pot:stove_1');
    bus.startPattern('cook.warning', 'warn:1', { intervalSec: 0.5, initialDelaySec: 1.0 });
    bus.setMusic('music.kitchen_main');

    bus.dispose();

    expect(ctx.close, 'dispose 시 AudioContext.close 호출').toHaveBeenCalledTimes(1);
    const diag = bus.getDiagnostics();
    expect(diag.contextState, 'dispose 후 contextState none').toBe('none');
    expect(diag.unlocked, 'dispose 후 unlocked false').toBe(false);
    expect(diag.activeVoices, 'dispose 후 활성 보이스 0').toBe(0);
    expect(diag.activeLoops, 'dispose 후 활성 루프 0').toBe(0);
    expect(diag.activePatterns, 'dispose 후 활성 패턴 0').toBe(0);

    await expect(bus.unlock(), 'dispose 후 unlock 안전').resolves.toBeUndefined();
    expect(bus.playEvent('ui.click'), 'dispose 후 playEvent false 반환').toBe(false);
    expect(bus.play('pickup'), 'dispose 후 legacy play false 반환').toBe(false);
    expect(bus.startLoop('cook.boil', 'pot:stove_1'), 'dispose 후 startLoop false 반환').toBe(false);
    expect(() => bus.updateLoop('pot:stove_1', { intensity01: 0.5 })).not.toThrow();
    expect(() => bus.stopLoop('pot:stove_1')).not.toThrow();
    expect(() => bus.stopAllLoops()).not.toThrow();
    expect(
      bus.startPattern('cook.warning', 'warn:1', { intervalSec: 0.5 }),
      'dispose 후 startPattern false 반환'
    ).toBe(false);
    expect(() => bus.stopPattern('warn:1')).not.toThrow();
    expect(() => bus.stopAllPatterns()).not.toThrow();
    expect(bus.setMusic(null), 'dispose 후 setMusic(null) false 반환').toBe(false);
    expect(() => bus.setMuted(true)).not.toThrow();
    expect(() => bus.setPaused(true)).not.toThrow();
    expect(() => bus.setVolume(0.4)).not.toThrow();
    expect(() => bus.setBusVolume('WORLD', 0.5)).not.toThrow();
    expect(() => bus.preload(['ingredient.pickup'])).not.toThrow();
    expect(() => bus.getDiagnostics()).not.toThrow();
    expect(() => bus.dispose(), '중복 dispose 호출 안전').not.toThrow();
  });

  it('9. queues an event fired before unlock and flushes it when unlock lands', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 }) as unknown as Response)
    );

    expect(bus.playEvent('ui.confirm'), '잠금 상태에서는 즉시 재생되지 않음').toBe(false);
    expect(bus.getDiagnostics().played, '잠금 상태에서는 재생 카운트 0').toBe(0);

    await bus.unlock();
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];
    expect(bus.getDiagnostics().played, 'unlock 직후 큐의 ui.confirm이 폴백으로 재생됨').toBe(1);
    expect(ctx.oscillators.length, '폴백 오실레이터 생성됨').toBeGreaterThan(0);
  });

  it('10. merges the urgent BGM manifest and crossfades to the urgent variant', async () => {
    const baseManifest: AudioManifest = {
      schemaVersion: '1.0.0',
      sampleRate: 48000,
      bitDepth: 16,
      channels: 1,
      cues: {
        'bgm.beach': {
          cueId: 'bgm.beach',
          bus: 'MUSIC',
          mode: 'LOOP',
          gainDb: -10,
          variants: [
            {
              variantId: 'bgm_beach_01',
              uri: '/assets/audio/runtime/music_themes/bgm_beach_01.wav',
              durationSec: 14,
              channels: 1,
              sampleRate: 48000,
              loop: { startSec: 0, endSec: 14 }
            }
          ]
        }
      }
    };
    const urgentManifest = {
      cues: [
        {
          cueId: 'bgm.beach.urgent',
          gainDb: -10,
          variants: [
            {
              variantId: 'bgm_beach_urgent_01',
              uri: '/assets/audio/runtime/music_themes/bgm_beach_urgent_01.wav',
              sha256: 'deadbeef',
              durationSec: 14,
              channels: 1,
              sampleRate: 48000,
              peakDbfs: -4.5,
              loop: true
            }
          ]
        }
      ]
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.endsWith('bgm_urgent_manifest.json')) {
          return { ok: true, status: 200, json: async () => urgentManifest } as unknown as Response;
        }
        if (url.endsWith('audio_manifest.json')) {
          return { ok: true, status: 200, json: async () => baseManifest } as unknown as Response;
        }
        return {
          ok: true,
          status: 200,
          arrayBuffer: async () => new ArrayBuffer(16)
        } as unknown as Response;
      })
    );

    await bus.unlock();
    await flushAsyncWork();
    bus.preload(['bgm.beach', 'bgm.beach.urgent']);
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];
    expect(bus.setMusic('bgm.beach'), '기본 테마 재생 시작').toBe(true);
    expect(bus.getMusicTrackId(), '현재 트랙은 기본 테마').toBe('bgm.beach');
    const sourcesAfterBase = ctx.bufferSources.length;

    expect(bus.setMusicUrgent(true), 'urgent 전환 성공').toBe(true);
    expect(bus.getMusicTrackId(), 'urgent 변형으로 전환됨').toBe('bgm.beach.urgent');
    expect(ctx.bufferSources.length, '크로스페이드용 새 소스 생성').toBeGreaterThan(sourcesAfterBase);

    const sourcesAfterUrgent = ctx.bufferSources.length;
    expect(bus.setMusicUrgent(true), 'urgent 재호출은 멱등').toBe(true);
    expect(ctx.bufferSources.length, '멱등 호출에서는 새 소스 없음').toBe(sourcesAfterUrgent);

    expect(bus.setMusicUrgent(false), 'urgent 해제 성공').toBe(true);
    expect(bus.getMusicTrackId(), '기본 테마로 복귀').toBe('bgm.beach');
  });

  it('11. plays the pre-loop intro once from the buffer head, while a seed starts inside the loop region', async () => {
    stubFetchWithManifest();
    await bus.unlock();
    await flushAsyncWork();
    bus.preload(['cook.boil']);
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];

    // TEST_MANIFEST cook.boil: buffer 1.5s, loop region 0.1-1.4s (0.1s of head material).
    expect(bus.startLoop('cook.boil', 'pot:intro'), '인트로 루프 시작 성공').toBe(true);
    const introSource = ctx.bufferSources[ctx.bufferSources.length - 1];
    expect(introSource.loop, '루프 소스 loop 활성').toBe(true);
    expect(introSource.loopStart, 'loopStart는 변형 메타데이터 그대로').toBe(0.1);
    expect(introSource.loopEnd, 'loopEnd는 변형 메타데이터 그대로').toBe(1.4);
    expect(
      introSource.start.mock.calls[0][1],
      '시드 없으면 버퍼 처음(인트로)부터 재생'
    ).toBe(0);

    bus.stopLoop('pot:intro', 0.01);

    expect(bus.startLoop('cook.boil', 'pot:seeded', { seed: 500 }), '시드 루프 시작 성공').toBe(true);
    const seededSource = ctx.bufferSources[ctx.bufferSources.length - 1];
    const seededOffset = seededSource.start.mock.calls[0][1] as number;
    expect(seededOffset, '시드 오프셋은 루프 구간 안').toBeGreaterThan(0.1);
    expect(seededOffset, '시드 오프셋은 루프 구간 안').toBeLessThan(1.4);
    expect(seededOffset, '시드 500이면 구간 중간').toBeCloseTo(0.1 + 1.3 * 0.5, 5);
  });
});
