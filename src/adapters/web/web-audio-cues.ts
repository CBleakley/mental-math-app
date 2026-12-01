import type { AudioCues, Chime } from '../../core/contracts';

/** One synthesised tone: when it starts (s after the chime starts), its pitch and length. */
interface Note {
  offset: number;
  frequency: number;
  duration: number;
}

/**
 * The "correct" chime: two soft sine bell tones a perfect fourth apart (E6 then A6),
 * overlapping slightly, about half a second in all.
 */
const CORRECT_CHIME: readonly Note[] = [
  { offset: 0, frequency: 1318.51, duration: 0.35 },
  { offset: 0.09, frequency: 1760, duration: 0.45 },
];

const PEAK_GAIN = 0.25;
const ATTACK_S = 0.008;
/** Exponential ramps cannot reach zero; this is inaudible. */
const SILENT_GAIN = 0.0001;
/** Extra wait before `play` gives up on `onended` (e.g. the context was suspended mid-chime). */
const END_FALLBACK_MS = 250;

type AudioContextFactory = () => AudioContext;

export interface WebAudioCuesOptions {
  /** Creates the context. Defaults to `AudioContext` (or `webkitAudioContext` on older Safari). */
  createContext?: AudioContextFactory;
}

function defaultFactory(): AudioContextFactory | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  return Ctor ? () => new Ctor() : undefined;
}

function chimeLength(notes: readonly Note[]): number {
  return Math.max(...notes.map((n) => n.offset + n.duration));
}

/**
 * AudioCues on the Web Audio API. Chimes are synthesised, so no audio files are needed.
 *
 * Safari keeps audio locked until a user gesture, so `unlock` must be called from the
 * Start tap: it creates and resumes the context and plays one silent sample, synchronously
 * within the gesture. If Web Audio is missing or fails, chimes are silently skipped:
 * a missing chime must never break a session.
 */
export class WebAudioCues implements AudioCues {
  private readonly createContext: AudioContextFactory | undefined;
  private context: AudioContext | undefined;

  constructor(options: WebAudioCuesOptions = {}) {
    this.createContext = options.createContext ?? defaultFactory();
  }

  unlock(): Promise<void> {
    // Everything up to the first await must run synchronously inside the tap handler.
    try {
      const ctx = this.ensureContext();
      if (!ctx) return Promise.resolve();
      const resumed = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
      this.playSilentSample(ctx);
      return resumed.catch(() => undefined);
    } catch {
      return Promise.resolve();
    }
  }

  async play(chime: Chime): Promise<void> {
    try {
      const ctx = this.context;
      if (!ctx) return;
      // iOS can suspend or "interrupt" the context (e.g. a phone call); try to wake it.
      if (ctx.state !== 'running') await ctx.resume().catch(() => undefined);
      await this.playNotes(ctx, notesFor(chime));
    } catch {
      // Never reject: a session carries on without the chime.
    }
  }

  private ensureContext(): AudioContext | undefined {
    if (!this.context && this.createContext) this.context = this.createContext();
    return this.context;
  }

  /** The long-standing iOS unlock: start a one-sample silent buffer during the gesture. */
  private playSilentSample(ctx: AudioContext): void {
    const source = ctx.createBufferSource();
    source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    source.connect(ctx.destination);
    source.start(0);
  }

  private playNotes(ctx: AudioContext, notes: readonly Note[]): Promise<void> {
    const start = ctx.currentTime + 0.01;
    const length = chimeLength(notes);
    const master = ctx.createGain();
    master.gain.value = PEAK_GAIN;
    master.connect(ctx.destination);

    let last: OscillatorNode | undefined;
    let lastEnd = -1;
    for (const note of notes) {
      const t0 = start + note.offset;
      const t1 = t0 + note.duration;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.frequency, t0);
      const env = ctx.createGain();
      env.gain.setValueAtTime(SILENT_GAIN, t0);
      env.gain.exponentialRampToValueAtTime(1, t0 + ATTACK_S);
      env.gain.exponentialRampToValueAtTime(SILENT_GAIN, t1);
      osc.connect(env);
      env.connect(master);
      osc.start(t0);
      osc.stop(t1 + 0.02);
      if (t1 > lastEnd) {
        lastEnd = t1;
        last = osc;
      }
    }

    return new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(fallback);
        master.disconnect();
        resolve();
      };
      const fallback = setTimeout(finish, length * 1000 + END_FALLBACK_MS);
      if (last) last.onended = finish;
    });
  }
}

function notesFor(chime: Chime): readonly Note[] {
  switch (chime) {
    case 'correct':
      return CORRECT_CHIME;
  }
}
