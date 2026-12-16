import type { SessionEvent, SessionState, Voice } from '../core/contracts';
import { createAdditionRung1Generator } from '../core/generators/addition';
import { EnGbUtteranceParser } from '../core/parser';
import { plainPhraseBuilder } from '../core/phrases/plain-phrase-builder';
import { MIC_ERROR_TEXT, SessionController } from '../core/session';
import type { Platform } from './platform';

/** What the screens show. Replaced, never mutated, on every change. */
export interface TrainerView {
  state: SessionState;
  voices: readonly Voice[];
  /** The remembered voice; null when none was chosen or it is not on this device. */
  selectedVoiceId: string | null;
}

/** One session's event log. Kept in memory only, until the page closes. */
export interface SessionLog {
  /** Wall-clock start, ISO 8601. */
  startedAt: string;
  voiceId: string | null;
  events: readonly SessionEvent[];
}

/**
 * The composition root: plugs a platform's adapters, the parser and the generator into a
 * SessionController per session, and turns the screens' taps into calls on them.
 */
export class Trainer {
  /** Every session since the page opened, oldest first. */
  readonly logs: SessionLog[] = [];
  private current: TrainerView;
  private controller: SessionController;
  private starting = false;
  private voiceId: string | null;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly platform: Platform) {
    this.controller = this.createController();
    this.voiceId = platform.voiceStore.load();
    platform.speechOutput.setVoice(this.voiceId);
    this.current = { state: this.controller.state, voices: [], selectedVoiceId: null };
    const loadVoices = () => void platform.speechOutput.listVoices().then((voices) => this.update({ voices }));
    platform.speechOutput.onVoicesChanged(loadVoices);
    loadVoices();
  }

  // Arrow functions, so they can be handed straight to React.
  readonly getView = (): TrainerView => this.current;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /**
   * The Start tap. Browsers only unlock sound and show the mic prompt from inside the tap,
   * so everything up to the first await must stay synchronous.
   */
  readonly start = async (): Promise<void> => {
    if (this.starting || this.current.state.phase !== 'idle') return;
    this.starting = true;
    const { audioCues, speechOutput, speechInput, wakeLock } = this.platform;
    wakeLock.acquire();
    // Not awaited: neither may hold up the session.
    void audioCues.unlock();
    speechOutput.unlock();
    const refused = await speechInput.requestPermission();
    this.starting = false;
    if (refused) {
      wakeLock.release();
      this.update({ state: { ...this.controller.state, error: MIC_ERROR_TEXT[refused] } });
      return;
    }

    const { controller } = this;
    this.logs.push({ startedAt: new Date().toISOString(), voiceId: this.voiceId, events: controller.events });
    controller.subscribe((state) => {
      // Done may already have moved on to a fresh controller.
      if (this.controller === controller) this.update({ state });
    });
    try {
      await controller.start();
    } finally {
      // A new session may have started while this one's last sentence was being cut off.
      if (!this.isRunning()) wakeLock.release();
    }
  };

  /** The End button. */
  readonly end = (): void => this.controller.end();

  /** Done on the summary: back to home, which shows why if the mic ended the session. */
  readonly done = (): void => {
    const { error } = this.current.state;
    this.platform.speechOutput.stop();
    this.controller = this.createController();
    this.update({ state: { ...this.controller.state, error } });
  };

  readonly selectVoice = (voiceId: string): void => {
    this.voiceId = voiceId;
    this.platform.speechOutput.setVoice(voiceId);
    this.platform.voiceStore.save(voiceId);
    this.update({});
  };

  readonly playSample = (text: string): void => {
    void this.platform.speechOutput.speak(text);
  };

  private isRunning(): boolean {
    const { phase } = this.controller.state;
    return this.starting || (phase !== 'idle' && phase !== 'summary');
  }

  private createController(): SessionController {
    const { clock, speechOutput, speechInput, audioCues } = this.platform;
    return new SessionController({
      clock,
      speechOutput,
      speechInput,
      audioCues,
      parser: new EnGbUtteranceParser(),
      generator: createAdditionRung1Generator(),
      phrases: plainPhraseBuilder,
    });
  }

  private update(patch: Partial<Pick<TrainerView, 'state' | 'voices'>>): void {
    const next = { ...this.current, ...patch };
    next.selectedVoiceId = next.voices.some((v) => v.id === this.voiceId) ? this.voiceId : null;
    this.current = next;
    for (const listener of this.listeners) listener();
  }
}
