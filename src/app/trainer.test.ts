import type { SpeechInputErrorCode, Voice } from '../core/contracts';
import { FakeClock, flushMicrotasks, RecordingAudioCues, ScriptedSpeechInput, SilentSpeechOutput } from '../core/testing';
import { Trainer } from './trainer';

const VOICES: Voice[] = [
  { id: 'kate', name: 'Kate', lang: 'en-GB', quality: 'standard', isDefault: false },
  { id: 'daniel', name: 'Daniel', lang: 'en-GB', quality: 'standard', isDefault: true },
];

function setup(options: { savedVoice?: string; refused?: SpeechInputErrorCode } = {}) {
  const clock = new FakeClock();
  const calls: string[] = [];
  const voices = [...VOICES];
  let voicesChanged = () => {};
  const addVoice = (voice: Voice) => {
    voices.push(voice);
    voicesChanged();
  };
  const speechOutput = Object.assign(new SilentSpeechOutput({ clock, msPerUtterance: 1000, voices }), {
    onVoicesChanged: (listener: () => void) => void (voicesChanged = listener),
    unlock: () => void calls.push('unlock-speech'),
  });
  const speechInput = Object.assign(new ScriptedSpeechInput(clock), {
    requestPermission: async () => {
      calls.push('ask-mic');
      return options.refused ?? null;
    },
  });
  const audioCues = new RecordingAudioCues();
  const wakeLock = { held: false, acquire: () => void (wakeLock.held = true), release: () => void (wakeLock.held = false) };
  const voiceStore = {
    saved: options.savedVoice ?? null,
    load: () => voiceStore.saved,
    save: (id: string) => void (voiceStore.saved = id),
  };
  const trainer = new Trainer({ clock, speechOutput, speechInput, audioCues, wakeLock, voiceStore });
  return { trainer, clock, calls, speechOutput, speechInput, audioCues, wakeLock, voiceStore, addVoice };
}

describe('Trainer', () => {
  it('unlocks sound and asks for the mic synchronously in the Start tap', () => {
    const { trainer, calls, audioCues, wakeLock } = setup();
    void trainer.start();
    expect(audioCues.unlocked).toBe(true);
    expect(calls).toEqual(['unlock-speech', 'ask-mic']);
    expect(wakeLock.held).toBe(true);
  });

  it('runs a whole 5-minute session from one Start, answering by voice', async () => {
    const { trainer, clock, speechOutput, speechInput, audioCues, wakeLock } = setup();
    // Answers each question as it is asked, with the real parser and generator.
    const speak = speechOutput.speak.bind(speechOutput);
    speechOutput.speak = (text) => {
      const question = /^(\d+) plus (\d+)$/.exec(text);
      if (question) speechInput.queue({ say: String(Number(question[1]) + Number(question[2])) });
      return speak(text);
    };
    void trainer.start();
    await clock.advanceAsync(4 * 60_000);
    expect(trainer.getView().state.phase).not.toBe('summary');
    expect(wakeLock.held).toBe(true);

    await clock.advanceAsync(70_000);
    const { state } = trainer.getView();
    expect(state.phase).toBe('summary');
    expect(state.summary).toMatchObject({ endedBy: 'time-up', accuracy: 1, averageResponseMs: 1000 });
    expect(state.summary!.correct).toBeGreaterThan(50);
    expect(audioCues.played).toHaveLength(state.summary!.correct);
    expect(speechOutput.spoken[speechOutput.spoken.length - 1]).toBe(state.summary!.sentence);
    expect(wakeLock.held).toBe(false);

    expect(trainer.logs).toHaveLength(1);
    const { events } = trainer.logs[0];
    expect(events[0].type).toBe('session-start');
    expect(events[events.length - 1].type).toBe('session-end');
  });

  it('stays on home with an error when the mic is refused, and lets the user try again', async () => {
    const { trainer, calls, speechOutput, wakeLock } = setup({ refused: 'not-allowed' });
    await trainer.start();
    expect(trainer.getView().state).toMatchObject({ phase: 'idle', error: 'Microphone access was refused.' });
    expect(wakeLock.held).toBe(false);
    expect(speechOutput.spoken).toEqual([]);
    expect(trainer.logs).toEqual([]);

    await trainer.start();
    expect(calls.filter((c) => c === 'ask-mic')).toHaveLength(2);
  });

  it('ignores a second tap on Start', async () => {
    const { trainer, calls } = setup();
    void trainer.start();
    void trainer.start();
    await flushMicrotasks();
    void trainer.start();
    await flushMicrotasks();
    expect(calls.filter((c) => c === 'ask-mic')).toHaveLength(1);
    expect(trainer.logs).toHaveLength(1);
  });

  it('runs a second session after End and Done, with its own log', async () => {
    const { trainer, clock, wakeLock } = setup();
    void trainer.start();
    await clock.advanceAsync(3000);
    trainer.end();
    await flushMicrotasks();
    expect(trainer.getView().state.summary?.endedBy).toBe('user');

    // Done cuts the closing sentence short, and Start follows at once.
    trainer.done();
    expect(trainer.getView().state).toMatchObject({ phase: 'idle', summary: null });
    void trainer.start();
    await clock.advanceAsync(500);
    expect(trainer.getView().state.phase).toBe('speaking');
    expect(wakeLock.held).toBe(true);
    expect(trainer.logs).toHaveLength(2);
  });

  it('shows on home why the mic ended a session', async () => {
    const { trainer, clock, speechInput } = setup();
    speechInput.queue({ error: 'audio-capture', fatal: true });
    void trainer.start();
    await clock.advanceAsync(5000);
    expect(trainer.getView().state.phase).toBe('summary');
    trainer.done();
    expect(trainer.getView().state).toMatchObject({ phase: 'idle', error: 'The microphone could not be used.' });
  });

  it('remembers the chosen voice', async () => {
    const { trainer, speechOutput, voiceStore } = setup();
    await flushMicrotasks();
    expect(trainer.getView()).toMatchObject({ voices: VOICES, selectedVoiceId: null });
    trainer.selectVoice('kate');
    expect(trainer.getView().selectedVoiceId).toBe('kate');
    expect(speechOutput.voiceId).toBe('kate');
    expect(voiceStore.saved).toBe('kate');

    const reopened = setup({ savedVoice: 'kate' });
    await flushMicrotasks();
    expect(reopened.trainer.getView().selectedVoiceId).toBe('kate');
    expect(reopened.speechOutput.voiceId).toBe('kate');
  });

  it('picks up voices the browser adds late', async () => {
    const { trainer, addVoice } = setup({ savedVoice: 'late' });
    await flushMicrotasks();
    expect(trainer.getView().selectedVoiceId).toBeNull();
    addVoice({ ...VOICES[0], id: 'late', name: 'Late' });
    await flushMicrotasks();
    expect(trainer.getView().voices).toHaveLength(3);
    expect(trainer.getView().selectedVoiceId).toBe('late');
  });

  it('shows no choice when the remembered voice is not on this device', async () => {
    const { trainer } = setup({ savedVoice: 'gone' });
    await flushMicrotasks();
    expect(trainer.getView().selectedVoiceId).toBeNull();
  });
});
