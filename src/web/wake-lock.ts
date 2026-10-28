type WakeLockApi = Pick<WakeLock, "request">;

/**
 * Keeps the screen on while some activity continues that the browser does not count as the user
 * interacting, such as playing a MIDI instrument. Each call to `touch` keeps the screen awake
 * until `idleMs` milliseconds have passed without another call.
 * Does nothing where the Screen Wake Lock API is unavailable or refused.
 */
export function createScreenKeeper(
  idleMs: number,
  wakeLock: WakeLockApi | undefined = globalThis.navigator?.wakeLock,
) {
  let sentinel: WakeLockSentinel | null = null;
  let requesting = false;
  let active = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const release = () => {
    active = false;
    void sentinel?.release();
    sentinel = null;
  };

  const acquire = async () => {
    if (!wakeLock || sentinel || requesting) return;
    requesting = true;
    try {
      const acquired = await wakeLock.request("screen");
      acquired.addEventListener("release", () => {
        if (sentinel === acquired) sentinel = null;
      });
      sentinel = acquired;
      if (!active) release();
    } catch {
      // Refused, for example because the page is hidden; the next touch tries again.
    } finally {
      requesting = false;
    }
  };

  return {
    touch() {
      active = true;
      clearTimeout(timer);
      timer = setTimeout(release, idleMs);
      void acquire();
    },
  };
}
