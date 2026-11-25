import { WebAudioCues } from './web-audio-cues';

class FakeParam {
  value = 0;
  setValueAtTime = jest.fn();
  exponentialRampToValueAtTime = jest.fn();
}

class FakeNode {
  connect = jest.fn();
  disconnect = jest.fn();
}

class FakeOscillator extends FakeNode {
  type = '';
  frequency = new FakeParam();
  onended: (() => void) | null = null;
  start = jest.fn();
  stop = jest.fn();
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeBufferSource extends FakeNode {
  buffer: unknown = null;
  start = jest.fn();
}

class FakeAudioContext {
  state: string = 'suspended';
  currentTime = 0;
  sampleRate = 44100;
  destination = {};
  oscillators: FakeOscillator[] = [];
  bufferSources: FakeBufferSource[] = [];
  resume = jest.fn(async () => {
    this.state = 'running';
  });
  createOscillator = () => {
    const o = new FakeOscillator();
    this.oscillators.push(o);
    return o;
  };
  createGain = () => new FakeGain();
  createBufferSource = () => {
    const s = new FakeBufferSource();
    this.bufferSources.push(s);
    return s;
  };
  createBuffer = jest.fn(() => ({}));
}

function setup() {
  const ctx = new FakeAudioContext();
  const factory = jest.fn(() => ctx as unknown as AudioContext);
  const cues = new WebAudioCues({ createContext: factory });
  return { ctx, factory, cues };
}

/** Ends the chime the way the browser would: the last-scheduled oscillator fires onended. */
function endChime(ctx: FakeAudioContext) {
  const last = ctx.oscillators.find((o) => o.onended);
  last?.onended?.();
}

describe('WebAudioCues', () => {
  afterEach(() => jest.useRealTimers());

  it('unlock creates and resumes the context and starts a silent sample synchronously', async () => {
    const { ctx, factory, cues } = setup();
    const pending = cues.unlock();
    // Before awaiting: all gesture-bound work has already happened.
    expect(factory).toHaveBeenCalledTimes(1);
    expect(ctx.resume).toHaveBeenCalledTimes(1);
    expect(ctx.bufferSources).toHaveLength(1);
    expect(ctx.bufferSources[0].start).toHaveBeenCalled();
    await pending;
  });

  it('reuses one context across unlocks', async () => {
    const { factory, cues } = setup();
    await cues.unlock();
    await cues.unlock();
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('play before unlock is a silent no-op', async () => {
    const { factory, cues } = setup();
    await expect(cues.play('correct')).resolves.toBeUndefined();
    expect(factory).not.toHaveBeenCalled();
  });

  it('plays two sine tones and resolves when the last one ends', async () => {
    const { ctx, cues } = setup();
    await cues.unlock();
    let resolved = false;
    const playing = cues.play('correct').then(() => {
      resolved = true;
    });
    await Promise.resolve();
    expect(ctx.oscillators).toHaveLength(2);
    expect(ctx.oscillators.every((o) => o.type === 'sine')).toBe(true);
    expect(ctx.oscillators.every((o) => o.start.mock.calls.length === 1)).toBe(true);
    expect(resolved).toBe(false);
    endChime(ctx);
    await playing;
    expect(resolved).toBe(true);
  });

  it('resolves via the fallback timer if onended never fires', async () => {
    jest.useFakeTimers();
    const { ctx, cues } = setup();
    await cues.unlock();
    const playing = cues.play('correct');
    await Promise.resolve();
    expect(ctx.oscillators).toHaveLength(2);
    jest.advanceTimersByTime(1000);
    await expect(playing).resolves.toBeUndefined();
  });

  it('resumes a suspended or interrupted context before playing', async () => {
    const { ctx, cues } = setup();
    await cues.unlock();
    ctx.state = 'interrupted';
    const playing = cues.play('correct');
    await Promise.resolve();
    await Promise.resolve();
    expect(ctx.resume).toHaveBeenCalledTimes(2);
    endChime(ctx);
    await playing;
  });

  it('never rejects when Web Audio fails', async () => {
    const ctx = new FakeAudioContext();
    ctx.resume.mockRejectedValue(new Error('not allowed'));
    ctx.createOscillator = () => {
      throw new Error('boom');
    };
    const cues = new WebAudioCues({ createContext: () => ctx as unknown as AudioContext });
    await expect(cues.unlock()).resolves.toBeUndefined();
    await expect(cues.play('correct')).resolves.toBeUndefined();
  });

  it('is a no-op where Web Audio is unavailable', async () => {
    const cues = new WebAudioCues({
      createContext: () => {
        throw new Error('no Web Audio');
      },
    });
    await expect(cues.unlock()).resolves.toBeUndefined();
    await expect(cues.play('correct')).resolves.toBeUndefined();
  });
});
