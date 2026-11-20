export type KitchenAudioCue = 'pickup' | 'chop' | 'serve' | 'reject' | 'round_end';

const DEFAULT_VOLUME = 0.25;
const MAX_VOICES = 8;
const MIN_GAIN = 0.0001;

interface NoteSpec {
  readonly frequency: number;
  readonly startOffset: number;
  readonly duration: number;
  readonly gain: number;
  readonly type: OscillatorType;
  readonly endFrequency?: number;
  readonly attack?: number;
}

interface CueSpec {
  readonly notes: readonly NoteSpec[];
}

const CUE_SPECS: Readonly<Record<KitchenAudioCue, CueSpec>> = {
  pickup: {
    notes: [
      { frequency: 520, startOffset: 0, duration: 0.055, gain: 0.14, type: 'triangle', attack: 0.006 },
      {
        frequency: 760,
        startOffset: 0.055,
        duration: 0.08,
        gain: 0.12,
        type: 'triangle',
        endFrequency: 840,
        attack: 0.008
      }
    ]
  },
  chop: {
    notes: [
      {
        frequency: 150,
        startOffset: 0,
        duration: 0.045,
        gain: 0.16,
        type: 'triangle',
        endFrequency: 105,
        attack: 0.004
      }
    ]
  },
  serve: {
    notes: [
      { frequency: 523.25, startOffset: 0, duration: 0.09, gain: 0.09, type: 'sine', attack: 0.01 },
      { frequency: 659.25, startOffset: 0.075, duration: 0.1, gain: 0.085, type: 'sine', attack: 0.01 },
      { frequency: 783.99, startOffset: 0.15, duration: 0.14, gain: 0.08, type: 'sine', attack: 0.012 }
    ]
  },
  reject: {
    notes: [
      {
        frequency: 220,
        startOffset: 0,
        duration: 0.11,
        gain: 0.11,
        type: 'triangle',
        endFrequency: 165,
        attack: 0.008
      },
      {
        frequency: 165,
        startOffset: 0.09,
        duration: 0.13,
        gain: 0.09,
        type: 'triangle',
        endFrequency: 110,
        attack: 0.01
      }
    ]
  },
  round_end: {
    notes: [
      { frequency: 392, startOffset: 0, duration: 0.3, gain: 0.06, type: 'sine', attack: 0.03 },
      { frequency: 493.88, startOffset: 0.02, duration: 0.3, gain: 0.055, type: 'sine', attack: 0.03 },
      { frequency: 587.33, startOffset: 0.04, duration: 0.3, gain: 0.05, type: 'sine', attack: 0.03 }
    ]
  }
};

interface AudioContextConstructor {
  new (): AudioContext;
}

interface AudioContextGlobal {
  readonly AudioContext?: AudioContextConstructor;
  readonly webkitAudioContext?: AudioContextConstructor;
}

interface Voice {
  readonly source: OscillatorNode;
  readonly gain: GainNode;
  stopped: boolean;
  disconnected: boolean;
}

function getAudioContextConstructor(): AudioContextConstructor | null {
  const audioGlobal = globalThis as unknown as AudioContextGlobal;
  const Ctor = audioGlobal.AudioContext ?? audioGlobal.webkitAudioContext;
  return typeof Ctor === 'function' ? Ctor : null;
}

export class KitchenAudioBus {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private unlockPromise: Promise<void> | null = null;
  private readonly activeVoices: Voice[] = [];
  private volume = DEFAULT_VOLUME;
  private muted = false;
  private disposed = false;
  private unlocked = false;

  public unlock(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.unlockPromise) return this.unlockPromise;

    const AudioContextClass = getAudioContextConstructor();
    if (!AudioContextClass) return Promise.resolve();

    this.unlockPromise = this.prepareContext(AudioContextClass);
    return this.unlockPromise;
  }

  public setMuted(value: boolean): void {
    if (this.disposed) return;
    this.muted = value === true;
    if (this.muted) this.stopAllVoices();
    this.applyMasterGain();
  }

  public setVolume(value: number): void {
    if (this.disposed) return;
    const numericValue = typeof value === 'number' ? value : Number.NaN;
    this.volume = Number.isNaN(numericValue)
      ? 0
      : Math.max(0, Math.min(1, numericValue));
    this.applyMasterGain();
  }

  public play(cue: KitchenAudioCue): boolean {
    if (this.disposed || !this.unlocked || this.muted || this.volume <= 0) return false;

    const context = this.context;
    const masterGain = this.masterGain;
    if (!context || !masterGain || context.state !== 'running') return false;

    const spec: CueSpec | undefined = CUE_SPECS[cue];
    if (!spec || !Array.isArray(spec.notes)) return false;

    const baseTime = context.currentTime;
    const scheduled: Voice[] = [];

    try {
      for (const note of spec.notes) {
        scheduled.push(
          this.scheduleNote(context, masterGain, note, baseTime + note.startOffset)
        );
      }
      return true;
    } catch {
      for (const voice of scheduled) this.retireVoice(voice, true);
      return false;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.unlocked = false;
    this.stopAllVoices();
    this.releaseMasterGain();

    const context = this.context;
    this.context = null;
    this.unlockPromise = null;

    if (context) {
      try {
        const closing = context.close();
        if (closing && typeof closing.catch === 'function') {
          void closing.catch(() => undefined);
        }
      } catch {
        return;
      }
    }
  }

  private async prepareContext(AudioContextClass: AudioContextConstructor): Promise<void> {
    try {
      let context = this.context;

      if (context && context.state === 'closed') {
        this.releaseMasterGain();
        this.context = null;
        context = null;
      }

      if (!context) {
        context = new AudioContextClass();
        this.context = context;
      }

      if (this.disposed || this.context !== context) return;

      this.ensureMasterGain(context);

      if (context.state !== 'running') {
        await context.resume();
      }

      if (!this.disposed && this.context === context && context.state === 'running') {
        this.unlocked = true;
      }
    } catch {
      this.unlocked = false;
    } finally {
      this.unlockPromise = null;
    }
  }

  private ensureMasterGain(context: AudioContext): void {
    if (this.masterGain) return;

    const masterGain = context.createGain();
    masterGain.gain.value = this.effectiveVolume();

    try {
      masterGain.connect(context.destination);
    } catch (error) {
      try {
        masterGain.disconnect();
      } catch {
      }
      throw error;
    }

    this.masterGain = masterGain;
  }

  private applyMasterGain(): void {
    const context = this.context;
    const masterGain = this.masterGain;
    if (!context || !masterGain) return;

    const level = this.effectiveVolume();

    try {
      const now = context.currentTime;
      const gain = masterGain.gain;
      gain.cancelScheduledValues(now);
      if (level <= 0) {
        gain.setValueAtTime(0, now);
      } else {
        gain.setTargetAtTime(level, now, 0.01);
      }
    } catch {
      try {
        masterGain.gain.value = level;
      } catch {
      }
    }
  }

  private effectiveVolume(): number {
    return this.muted ? 0 : this.volume;
  }

  private scheduleNote(
    context: AudioContext,
    masterGain: GainNode,
    note: NoteSpec,
    startTime: number
  ): Voice {
    const source = context.createOscillator();
    const gain = context.createGain();
    const voice: Voice = {
      source,
      gain,
      stopped: false,
      disconnected: false
    };

    try {
      source.type = note.type;
      source.frequency.setValueAtTime(note.frequency, startTime);
      if (note.endFrequency !== undefined) {
        source.frequency.exponentialRampToValueAtTime(
          note.endFrequency,
          startTime + note.duration
        );
      }

      const attack = Math.min(note.attack ?? 0.012, note.duration * 0.25);
      gain.gain.setValueAtTime(MIN_GAIN, startTime);
      gain.gain.linearRampToValueAtTime(note.gain, startTime + attack);
      gain.gain.exponentialRampToValueAtTime(MIN_GAIN, startTime + note.duration);

      source.connect(gain);
      gain.connect(masterGain);
      source.onended = () => {
        this.retireVoice(voice, false);
      };

      source.start(startTime);
      source.stop(startTime + note.duration + 0.02);

      this.activeVoices.push(voice);
      this.trimVoices();
      return voice;
    } catch (error) {
      this.retireVoice(voice, true);
      throw error;
    }
  }

  private trimVoices(): void {
    while (this.activeVoices.length > MAX_VOICES) {
      const oldest = this.activeVoices[0];
      if (!oldest) return;
      this.retireVoice(oldest, true);
    }
  }

  private retireVoice(voice: Voice, stopSource: boolean): void {
    const index = this.activeVoices.indexOf(voice);
    if (index >= 0) this.activeVoices.splice(index, 1);

    if (voice.disconnected) return;
    voice.disconnected = true;

    try {
      voice.source.onended = null;
    } catch {
    }

    if (stopSource && !voice.stopped) {
      voice.stopped = true;
      try {
        voice.source.stop();
      } catch {
      }
    }

    try {
      voice.source.disconnect();
    } catch {
    }

    try {
      voice.gain.disconnect();
    } catch {
    }
  }

  private stopAllVoices(): void {
    for (const voice of [...this.activeVoices]) {
      this.retireVoice(voice, true);
    }
  }

  private releaseMasterGain(): void {
    const masterGain = this.masterGain;
    this.masterGain = null;
    if (!masterGain) return;

    try {
      masterGain.disconnect();
    } catch {
    }
  }
}
