interface SentinelLike {
  release(): Promise<void>;
}

/** The parts of the browser this adapter uses, so tests can pass a fake. */
export interface WakeLockEnvironment {
  /** Asks the browser to keep the screen on; undefined where it cannot. */
  request?: () => Promise<SentinelLike>;
  isVisible(): boolean;
  onVisibilityChange(listener: () => void): void;
}

function browserEnvironment(): WakeLockEnvironment {
  const wakeLock = typeof navigator === 'undefined' ? undefined : navigator.wakeLock;
  return {
    request: wakeLock ? () => wakeLock.request('screen') : undefined,
    isVisible: () => document.visibilityState === 'visible',
    onVisibilityChange: (listener) => document.addEventListener('visibilitychange', listener),
  };
}

/**
 * Keeps the screen on, with the Screen Wake Lock API. Browsers drop the lock whenever the page
 * is hidden, so it is taken again when the page comes back. Failures (unsupported browser,
 * low-power mode) are ignored: the session carries on and the screen may dim.
 */
export class WebWakeLock {
  private wanted = false;
  private watching = false;
  private sentinel: SentinelLike | null = null;

  constructor(private readonly env: WakeLockEnvironment = browserEnvironment()) {}

  acquire(): void {
    this.wanted = true;
    if (!this.env.request) return;
    if (!this.watching) {
      this.watching = true;
      this.env.onVisibilityChange(() => {
        if (this.wanted && this.env.isVisible()) void this.request();
      });
    }
    void this.request();
  }

  release(): void {
    this.wanted = false;
    const sentinel = this.sentinel;
    this.sentinel = null;
    sentinel?.release().catch(() => undefined);
  }

  private async request(): Promise<void> {
    try {
      const sentinel = await this.env.request?.();
      if (!sentinel) return;
      // Replaces any earlier lock; one that arrives after `release` is dropped straight away.
      const unused = this.wanted ? this.sentinel : sentinel;
      if (this.wanted) this.sentinel = sentinel;
      await unused?.release();
    } catch {
      // Not allowed right now.
    }
  }
}
