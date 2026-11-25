/**
 * Runs the commands of a measurement one after another, each writing its output to a log file of its own,
 * and the full-run lock that lets only one full run of the benchmark go at a time across all checkouts.
 */
import { type ChildProcess, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

/** What became of one step: its exit code, or why it did not run, and how long it took. */
export type StepResult = Readonly<{
  name: string;
  exit: number | "skipped";
  seconds: number;
  log: string;
  note?: string;
}>;

/** How long to wait for the lock between tries, and how many tries to make, an hour in all. */
const LOCK_WAIT_MS = 30_000;
const LOCK_TRIES = 120;

let running: ChildProcess | undefined;
let heldLock: string | undefined;

/** Stops the running command and gives the lock back when the measurement ends or is stopped. */
export function releaseOnExit() {
  process.on("exit", releaseLock);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
    process.on(signal, () => {
      running?.kill("SIGTERM");
      releaseLock();
      process.exit(1);
    });
}

/** Runs the command in `root`, with its output in `<logs>/<name>.log`. */
export async function runStep(
  name: string,
  [command, ...args]: readonly string[],
  where: Readonly<{ root: string; logs: string }>,
): Promise<StepResult> {
  const log = path.join(where.logs, `${name}.log`);
  const output = fs.openSync(log, "w");
  const started = performance.now();
  console.log(`${name}: started ${new Date().toLocaleTimeString()}`);
  const exit = await new Promise<number>((resolve) => {
    running = spawn(command ?? "", args, {
      cwd: where.root,
      stdio: ["ignore", output, output],
    });
    running.on("error", () => resolve(127));
    running.on("close", (code) => resolve(code ?? 1));
  });
  running = undefined;
  fs.closeSync(output);
  const seconds = Math.round((performance.now() - started) / 1000);
  console.log(`${name}: exit ${exit} after ${seconds} s`);
  return { name, exit, seconds, log };
}

export const skippedStep = (name: string, note: string): StepResult => ({
  name,
  exit: "skipped",
  seconds: 0,
  log: "",
  note,
});

/** Takes the lock, trying again every 30 seconds for at most an hour; says whether it was taken. */
export async function takeLock(lock: string): Promise<boolean> {
  for (let tries = 0; tries < LOCK_TRIES; tries++) {
    try {
      fs.mkdirSync(lock);
      heldLock = lock;
      return true;
    } catch {
      if (tries === 0) console.log(`Waiting for ${lock}, held by another run.`);
      await sleep(LOCK_WAIT_MS);
    }
  }
  return false;
}

export function releaseLock() {
  if (heldLock === undefined) return;
  try {
    fs.rmdirSync(heldLock);
  } finally {
    heldLock = undefined;
  }
}
