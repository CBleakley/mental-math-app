const KEY = 'mental-maths.voice-id';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Remembers the chosen voice in this browser's localStorage. If storage is blocked
 * (e.g. some private modes), the choice just lasts until the page closes.
 */
export class WebVoiceStore {
  /** `storage` is a function because merely reading `window.localStorage` can throw. */
  constructor(private readonly storage: () => StorageLike = () => window.localStorage) {}

  load(): string | null {
    try {
      return this.storage().getItem(KEY);
    } catch {
      return null;
    }
  }

  save(voiceId: string): void {
    try {
      this.storage().setItem(KEY, voiceId);
    } catch {
      // Not remembered.
    }
  }
}
