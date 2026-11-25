import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  isTicketNext,
  joinQueue,
  liveTickets,
  type QueueOptions,
  takeQueuedLock,
} from "./full-run-queue";

function optionsAt(clock: { time: number }, alive = (_pid: number) => true) {
  return {
    pollMs: 1,
    maxWaitMs: 50,
    staleMs: 1_000,
    now: () => clock.time,
    isProcessAlive: alive,
  } satisfies QueueOptions;
}

const newQueue = () =>
  path.join(fs.mkdtempSync(path.join(os.tmpdir(), "queue-")), "q");

describe("isTicketNext", () => {
  it("is true for the ticket that arrived first", () => {
    const clock = { time: 100 };
    const queue = newQueue();
    const first = joinQueue(queue, optionsAt(clock));
    clock.time = 200;
    joinQueue(queue, optionsAt(clock));
    expect(isTicketNext(queue, first, optionsAt(clock))).toBe(true);
  });

  it("is false for a ticket that arrived later", () => {
    const clock = { time: 100 };
    const queue = newQueue();
    joinQueue(queue, optionsAt(clock));
    clock.time = 200;
    const second = joinQueue(queue, optionsAt(clock));
    expect(isTicketNext(queue, second, optionsAt(clock))).toBe(false);
  });

  it("becomes true for the next ticket when the first is removed", () => {
    const clock = { time: 100 };
    const queue = newQueue();
    const first = joinQueue(queue, optionsAt(clock));
    clock.time = 200;
    const second = joinQueue(queue, optionsAt(clock));
    fs.rmSync(first);
    expect(isTicketNext(queue, second, optionsAt(clock))).toBe(true);
  });
});

describe("liveTickets", () => {
  it("drops the ticket of a process that is gone", () => {
    const clock = { time: 100 };
    const queue = newQueue();
    joinQueue(queue, optionsAt(clock));
    expect(
      liveTickets(
        queue,
        optionsAt(clock, () => false),
      ),
    ).toEqual([]);
  });

  it("deletes the file of a ticket whose process is gone", () => {
    const clock = { time: 100 };
    const queue = newQueue();
    joinQueue(queue, optionsAt(clock));
    liveTickets(
      queue,
      optionsAt(clock, () => false),
    );
    expect(fs.readdirSync(queue)).toEqual([]);
  });

  it("drops a ticket older than the limit although its process lives", () => {
    const clock = { time: 100 };
    const queue = newQueue();
    joinQueue(queue, optionsAt(clock));
    clock.time = 100 + 1_000;
    expect(liveTickets(queue, optionsAt(clock))).toEqual([]);
  });

  it("keeps a ticket younger than the limit", () => {
    const clock = { time: 100 };
    const queue = newQueue();
    joinQueue(queue, optionsAt(clock));
    clock.time = 100 + 999;
    expect(liveTickets(queue, optionsAt(clock))).toHaveLength(1);
  });
});

describe("takeQueuedLock", () => {
  it("takes a free lock when it is the only waiter", async () => {
    const lock = `${newQueue()}.lock`;
    expect(await takeQueuedLock(lock, optionsAt({ time: 0 }))).toBe(true);
  });

  it("leaves no ticket behind after taking the lock", async () => {
    const lock = `${newQueue()}.lock`;
    await takeQueuedLock(lock, optionsAt({ time: 0 }));
    expect(fs.readdirSync(`${lock}.queue`)).toEqual([]);
  });

  it("does not take the lock while an older live ticket is waiting", async () => {
    const clock = { time: 0 };
    const lock = `${newQueue()}.lock`;
    joinQueue(`${lock}.queue`, optionsAt(clock));
    clock.time = 10;
    const real = { ...optionsAt(clock), now: () => clock.time++ };
    expect(await takeQueuedLock(lock, real)).toBe(false);
  });

  it("takes the lock over an older ticket past the age limit", async () => {
    const lock = `${newQueue()}.lock`;
    joinQueue(`${lock}.queue`, optionsAt({ time: 0 }));
    expect(await takeQueuedLock(lock, optionsAt({ time: 5_000 }))).toBe(true);
  });

  it("gives up after the wait limit when the lock stays held", async () => {
    const clock = { time: 0 };
    const lock = `${newQueue()}.lock`;
    fs.mkdirSync(lock);
    const ticking = { ...optionsAt(clock), now: () => clock.time++ };
    expect(await takeQueuedLock(lock, ticking)).toBe(false);
  });

  it("takes the lock once a bare waiter has released it", async () => {
    const lock = `${newQueue()}.lock`;
    fs.mkdirSync(lock);
    setTimeout(() => fs.rmdirSync(lock), 20);
    const real = {
      ...optionsAt({ time: 0 }),
      now: () => Date.now(),
      maxWaitMs: 2_000,
    };
    expect(await takeQueuedLock(lock, real)).toBe(true);
  });
});
