import type { AudioCues, Clock, SpeechInput, SpeechInputErrorCode, SpeechOutput } from '../core/contracts';

/** Everything the app needs from the device. One implementation per platform (web now, iOS later). */
export interface Platform {
  clock: Clock;
  speechOutput: SpeechOutput & {
    /** Called synchronously in the Start tap, for browsers that only allow speech after a tap. */
    unlock(): void;
    /** Some browsers add voices after `listVoices` has resolved. */
    onVoicesChanged(listener: () => void): void;
  };
  speechInput: SpeechInput & {
    /** Called synchronously in the Start tap. Null when listening can go ahead. */
    requestPermission(): Promise<SpeechInputErrorCode | null>;
  };
  audioCues: AudioCues;
  /** Keeps the screen on during a session. */
  wakeLock: { acquire(): void; release(): void };
  /** Remembers the chosen voice on this device. */
  voiceStore: { load(): string | null; save(voiceId: string): void };
}
