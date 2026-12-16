import { WebVoiceStore } from './web-voice-store';

describe('WebVoiceStore', () => {
  it('remembers the voice in storage', () => {
    const items = new Map<string, string>();
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    };
    expect(new WebVoiceStore(() => storage).load()).toBeNull();
    new WebVoiceStore(() => storage).save('kate');
    expect(new WebVoiceStore(() => storage).load()).toBe('kate');
  });

  it('carries on when storage is blocked', () => {
    const store = new WebVoiceStore(() => {
      throw new Error('SecurityError');
    });
    store.save('kate');
    expect(store.load()).toBeNull();
  });
});
