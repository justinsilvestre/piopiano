/**
 * A first-come, first-served queue for the full-run lock, kept as ticket files in a folder beside the lock.
 * Only the oldest live ticket may take the lock.
 * Runs that still take the lock without a ticket may win between turns, but the run at the head keeps trying and gets it on a later release.
 */
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

/** How the wait behaves; tests replace the clock and the check for a living process. */
export type QueueOptions = Readonly<{
  pollMs: number;
  maxWaitMs: number;
  staleMs: number;
  now: () => number;
  isProcessAlive: (pid: number) => boolean;
}>;

export const defaultQueueOptions = {
  pollMs: 2_000,
  maxWaitMs: 60 * 60_000,
  staleMs: 2 * 60 * 60_000,
  now: () => Date.now(),
  isProcessAlive,
} satisfies QueueOptions;

let waitingTicket: string | undefined;

export const queueFolderOf = (lock: string) => `${lock}.queue`;

/** Takes the lock when it is this run's turn, waiting up to `maxWaitMs`; says whether it was taken. */
export async function takeQueuedLock(
  lock: string,
  options: QueueOptions = defaultQueueOptions,
): Promise<boolean> {
  const queue = queueFolderOf(lock);
  const ticket = joinQueue(queue, options);
  waitingTicket = ticket;
  const giveUpAt = options.now() + options.maxWaitMs;
  try {
    while (options.now() < giveUpAt) {
      if (isTicketNext(queue, ticket, options) && tryMakeLock(lock))
        return true;
      await sleep(options.pollMs);
    }
    return false;
  } finally {
    leaveQueue();
  }
}

/** Removes this run's ticket, if it has one. */
export function leaveQueue() {
  if (waitingTicket) fs.rmSync(waitingTicket, { force: true });
  waitingTicket = undefined;
}

/** Writes a ticket named by arrival time, so that tickets sort in the order their runs asked. */
export function joinQueue(queue: string, options: QueueOptions): string {
  fs.mkdirSync(queue, { recursive: true });
  const arrivedAt = options.now();
  const name = `${String(arrivedAt).padStart(15, "0")}-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  const ticket = path.join(queue, name);
  const draft = path.join(queue, `.${name}`);
  fs.writeFileSync(draft, JSON.stringify({ pid: process.pid, arrivedAt }));
  fs.renameSync(draft, ticket);
  return ticket;
}

/** Whether this ticket is the oldest live one; clears stale tickets first. */
export function isTicketNext(
  queue: string,
  ticket: string,
  options: QueueOptions,
): boolean {
  return liveTickets(queue, options)[0] === path.basename(ticket);
}

/** The live ticket names, oldest first; tickets of gone or overdue runs are deleted. */
export function liveTickets(queue: string, options: QueueOptions): string[] {
  const names = fs
    .readdirSync(queue)
    .filter((name) => !name.startsWith("."))
    .sort();
  return names.filter((name) => {
    const isLive = isTicketLive(path.join(queue, name), options);
    if (!isLive) fs.rmSync(path.join(queue, name), { force: true });
    return isLive;
  });
}

function tryMakeLock(lock: string): boolean {
  try {
    fs.mkdirSync(lock);
    return true;
  } catch {
    return false;
  }
}

function isTicketLive(ticket: string, options: QueueOptions): boolean {
  try {
    const { pid, arrivedAt } = JSON.parse(fs.readFileSync(ticket, "utf8"));
    return (
      options.now() - arrivedAt < options.staleMs && options.isProcessAlive(pid)
    );
  } catch {
    return false;
  }
}

function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}
