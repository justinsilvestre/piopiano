import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createScreenKeeper } from "#web/wake-lock.ts";

/** A stand-in for `navigator.wakeLock` that records which locks are held. */
function fakeWakeLock() {
  const held: { released: boolean }[] = [];
  return {
    held,
    request: vi.fn(async () => {
      const sentinel = {
        released: false,
        release: async () => {
          sentinel.released = true;
        },
        addEventListener: () => {},
      };
      held.push(sentinel);
      return sentinel as unknown as WakeLockSentinel;
    }),
  };
}

const IDLE_MS = 1000;

describe("createScreenKeeper", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("requests a screen wake lock on activity", async () => {
    const wakeLock = fakeWakeLock();
    createScreenKeeper(IDLE_MS, wakeLock).touch();
    await vi.advanceTimersByTimeAsync(0);
    expect(wakeLock.request).toHaveBeenCalledWith("screen");
  });

  it("asks only once while the lock is held", async () => {
    const wakeLock = fakeWakeLock();
    const keeper = createScreenKeeper(IDLE_MS, wakeLock);
    keeper.touch();
    await vi.advanceTimersByTimeAsync(0);
    keeper.touch();
    await vi.advanceTimersByTimeAsync(0);
    expect(wakeLock.request).toHaveBeenCalledTimes(1);
  });

  it("releases the lock once activity stops", async () => {
    const wakeLock = fakeWakeLock();
    createScreenKeeper(IDLE_MS, wakeLock).touch();
    await vi.advanceTimersByTimeAsync(IDLE_MS + 1);
    expect(wakeLock.held[0]?.released).toBe(true);
  });

  it("keeps the lock while activity continues", async () => {
    const wakeLock = fakeWakeLock();
    const keeper = createScreenKeeper(IDLE_MS, wakeLock);
    keeper.touch();
    await vi.advanceTimersByTimeAsync(IDLE_MS - 100);
    keeper.touch();
    await vi.advanceTimersByTimeAsync(IDLE_MS - 100);
    expect(wakeLock.held[0]?.released).toBe(false);
  });

  it("does nothing where wake locks are not supported", () => {
    expect(() => createScreenKeeper(IDLE_MS, undefined).touch()).not.toThrow();
  });
});
