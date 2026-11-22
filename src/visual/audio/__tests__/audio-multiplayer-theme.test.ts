import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KitchenAudioBus } from '../KitchenAudioBus';
import { multiplayerEventId, resolveThemeBgmForCourse } from '../audio-logic';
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
  public readonly bufferSources: MockBufferSourceNode[] = [];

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
      duration: 2.0,
      length: 96000,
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
}

const LOOP_TEST_MANIFEST: AudioManifest = {
  schemaVersion: '1.0.0',
  sampleRate: 48000,
  bitDepth: 16,
  channels: 1,
  cues: {
    'cook.boil': {
      cueId: 'cook.boil',
      bus: 'MACHINES',
      mode: 'LOOP',
      gainDb: -3,
      variants: [
        {
          variantId: 'cook_boil_01',
          uri: '/assets/audio/sfx/cook_boil_01.wav',
          durationSec: 2.0,
          channels: 1,
          sampleRate: 48000,
          loop: { startSec: 0, endSec: 2.0 }
        }
      ]
    },
    'wash.water': {
      cueId: 'wash.water',
      bus: 'MACHINES',
      mode: 'LOOP',
      gainDb: -4,
      variants: [
        {
          variantId: 'wash_water_01',
          uri: '/assets/audio/sfx/wash_water_01.wav',
          durationSec: 2.0,
          channels: 1,
          sampleRate: 48000,
          loop: { startSec: 0, endSec: 2.0 }
        }
      ]
    }
  }
};

function stubFetchWithManifest(manifest: AudioManifest = LOOP_TEST_MANIFEST): void {
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.endsWith('audio_manifest.json')) {
      return {
        ok: true,
        status: 200,
        json: async () => manifest
      } as unknown as Response;
    }
    if (url.endsWith('.json')) {
      return { ok: false, status: 404 } as unknown as Response;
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

describe('audio-logic: resolveThemeBgmForCourse', () => {
  it('maps all 8 theme buckets accurately (case-insensitive)', () => {
    // 1. bgm.beach
    expect(resolveThemeBgmForCourse('surf_turf_1'), 'surf -> bgm.beach').toBe('bgm.beach');
    expect(resolveThemeBgmForCourse('BEACH_PARTY'), 'beach -> bgm.beach').toBe('bgm.beach');
    expect(resolveThemeBgmForCourse('summer_kitchen'), 'summer -> bgm.beach').toBe('bgm.beach');
    expect(resolveThemeBgmForCourse('blender_beach'), 'blender -> bgm.beach').toBe('bgm.beach');

    // 2. bgm.camp
    expect(resolveThemeBgmForCourse('camp_fire_01'), 'camp -> bgm.camp').toBe('bgm.camp');
    expect(resolveThemeBgmForCourse('grill_station'), 'grill -> bgm.camp').toBe('bgm.camp');

    // 3. bgm.horde
    expect(resolveThemeBgmForCourse('horde_wave_1'), 'horde -> bgm.horde').toBe('bgm.horde');
    expect(resolveThemeBgmForCourse('hangry_unbread'), 'hangry -> bgm.horde').toBe('bgm.horde');

    // 4. bgm.carnival
    expect(resolveThemeBgmForCourse('carnival_chaos'), 'carnival -> bgm.carnival').toBe('bgm.carnival');
    expect(resolveThemeBgmForCourse('hotdog_stand'), 'hotdog -> bgm.carnival').toBe('bgm.carnival');

    // 5. bgm.winter
    expect(resolveThemeBgmForCourse('winter_wonderland'), 'winter -> bgm.winter').toBe('bgm.winter');
    expect(resolveThemeBgmForCourse('festive_feast'), 'festive -> bgm.winter').toBe('bgm.winter');
    expect(resolveThemeBgmForCourse('snow_cabin'), 'snow -> bgm.winter').toBe('bgm.winter');

    // 6. bgm.magic
    expect(resolveThemeBgmForCourse('castle_banquet'), 'castle -> bgm.magic').toBe('bgm.magic');
    expect(resolveThemeBgmForCourse('portal_kitchen'), 'portal -> bgm.magic').toBe('bgm.magic');
    expect(resolveThemeBgmForCourse('magic_potions'), 'magic -> bgm.magic').toBe('bgm.magic');
    expect(resolveThemeBgmForCourse('kevin_01'), 'kevin -> bgm.magic').toBe('bgm.magic');
    expect(resolveThemeBgmForCourse('temple_ruins'), 'temple -> bgm.magic').toBe('bgm.magic');

    // 7. bgm.water
    expect(resolveThemeBgmForCourse('raft_rapids'), 'raft -> bgm.water').toBe('bgm.water');
    expect(resolveThemeBgmForCourse('river_crossing'), 'river -> bgm.water').toBe('bgm.water');
    expect(resolveThemeBgmForCourse('conveyor_sushi'), 'conveyor -> bgm.water').toBe('bgm.water');
    expect(resolveThemeBgmForCourse('shuttle_bay'), 'shuttle -> bgm.water').toBe('bgm.water');
    expect(resolveThemeBgmForCourse('rotating_deck'), 'rotating -> bgm.water').toBe('bgm.water');

    // 8. bgm.kitchen_base (default)
    expect(resolveThemeBgmForCourse('story_1_6'), 'story_1_6 -> bgm.kitchen_base').toBe('bgm.kitchen_base');
    expect(resolveThemeBgmForCourse(''), '빈 문자열 -> bgm.kitchen_base').toBe('bgm.kitchen_base');
    expect(resolveThemeBgmForCourse(null), 'null -> bgm.kitchen_base').toBe('bgm.kitchen_base');
    expect(resolveThemeBgmForCourse(undefined), 'undefined -> bgm.kitchen_base').toBe('bgm.kitchen_base');
  });
});

describe('audio-logic: multiplayerEventId', () => {
  it('is deterministic for identical inputs and distinct across epochs, seqs, and cues', () => {
    const base = multiplayerEventId(1, 42, 'station.chop_crisp');
    expect(base, '결정론적 포맷 확인').toBe('mp:1:42:station.chop_crisp');
    expect(multiplayerEventId(1, 42, 'station.chop_crisp'), '동일 입력 재호출 일치').toBe(base);

    const diffEpoch = multiplayerEventId(2, 42, 'station.chop_crisp');
    const diffSeq = multiplayerEventId(1, 43, 'station.chop_crisp');
    const diffCue = multiplayerEventId(1, 42, 'ingredient.place');

    expect(new Set([base, diffEpoch, diffSeq, diffCue]).size, 'epoch/seq/cue 변경 시 모두 고유 ID 생성').toBe(4);
  });
});

describe('KitchenAudioBus: reconcileLoops', () => {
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

  it('starts missing loops, keeps active loops without duplication, and stops removed loops', async () => {
    stubFetchWithManifest();
    await bus.unlock();
    await flushAsyncWork();
    bus.preload(['cook.boil', 'wash.water']);
    await flushAsyncWork();

    const ctx = MockAudioContext.instances[0];

    // 1. Start two missing loops
    bus.reconcileLoops(
      new Map([
        ['pot:stove_1', { cueId: 'cook.boil', entityId: 'stove_1' }],
        ['sink:1', { cueId: 'wash.water', entityId: 'sink_1' }]
      ])
    );

    expect(bus.getDiagnostics().activeLoops, '2개 루프 시작').toBe(2);
    expect(ctx.bufferSources.length, '버퍼 소스 2개 생성').toBe(2);

    const potSource = ctx.bufferSources[0];
    const sinkSource = ctx.bufferSources[1];

    // 2. Reconcile with pot:stove_1 still present and sink:1 removed
    bus.reconcileLoops(
      new Map([['pot:stove_1', { cueId: 'cook.boil', entityId: 'stove_1' }]])
    );

    expect(bus.getDiagnostics().activeLoops, '제거된 루프 정지 후 1개 유지').toBe(1);
    expect(ctx.bufferSources.length, '유지된 루프는 중복 생성되지 않음').toBe(2);
    expect(potSource.stop, '유지된 루프는 stop 호출 안 됨').not.toHaveBeenCalled();
    expect(sinkSource.stop, '제거된 루프는 stop 호출됨').toHaveBeenCalledTimes(1);

    // 3. Reconcile with empty map stops remaining loops
    bus.reconcileLoops(new Map());
    expect(bus.getDiagnostics().activeLoops, '빈 맵 동기화 후 모든 루프 정지').toBe(0);
    expect(potSource.stop, '남은 루프도 stop 호출됨').toHaveBeenCalledTimes(1);
  });

  it('does not throw when reconcileLoops is called after dispose()', async () => {
    stubFetchWithManifest();
    await bus.unlock();
    await flushAsyncWork();

    bus.dispose();

    expect(
      () =>
        bus.reconcileLoops(
          new Map([['pot:stove_1', { cueId: 'cook.boil', entityId: 'stove_1' }]])
        ),
      'dispose() 이후 reconcileLoops 호출 시 예외 없음'
    ).not.toThrow();
    expect(bus.getDiagnostics().activeLoops, 'dispose() 이후 활성 루프 0 유지').toBe(0);
  });
});
