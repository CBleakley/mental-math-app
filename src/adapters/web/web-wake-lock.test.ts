import { flushMicrotasks } from '../../core/testing';
import { WebWakeLock } from './web-wake-lock';

function setup() {
  let onChange = () => {};
  const sentinels: { released: boolean; release(): Promise<void> }[] = [];
  const env = {
    visible: true,
    request: async () => {
      const sentinel = {
        released: false,
        release: async () => {
          sentinel.released = true;
        },
      };
      sentinels.push(sentinel);
      return sentinel;
    },
    isVisible: () => env.visible,
    onVisibilityChange: (listener: () => void) => void (onChange = listener),
  };
  const setVisible = (visible: boolean) => {
    env.visible = visible;
    onChange();
  };
  return { lock: new WebWakeLock(env), sentinels, setVisible };
}

describe('WebWakeLock', () => {
  it('holds the lock until released', async () => {
    const { lock, sentinels } = setup();
    lock.acquire();
    await flushMicrotasks();
    expect(sentinels.map((s) => s.released)).toEqual([false]);
    lock.release();
    expect(sentinels[0].released).toBe(true);
  });

  it('takes the lock again when the page comes back, but only while wanted', async () => {
    const { lock, sentinels, setVisible } = setup();
    lock.acquire();
    await flushMicrotasks();
    setVisible(false);
    setVisible(true);
    await flushMicrotasks();
    expect(sentinels.map((s) => s.released)).toEqual([true, false]);
    lock.release();
    setVisible(false);
    setVisible(true);
    await flushMicrotasks();
    expect(sentinels).toHaveLength(2);
  });

  it('drops a lock that arrives after release', async () => {
    const { lock, sentinels } = setup();
    lock.acquire();
    lock.release();
    await flushMicrotasks();
    expect(sentinels.map((s) => s.released)).toEqual([true]);
  });

  it('carries on when unsupported or refused', async () => {
    const env = { isVisible: () => true, onVisibilityChange: () => {} };
    new WebWakeLock(env).acquire();
    new WebWakeLock({ ...env, request: () => Promise.reject(new Error('NotAllowedError')) }).acquire();
    await flushMicrotasks();
  });
});
