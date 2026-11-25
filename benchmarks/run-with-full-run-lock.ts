/**
 * Runs a command while holding the full-run lock, after waiting its turn in the queue.
 * Usage: node benchmarks/run-with-full-run-lock.ts <command> [arguments...]
 * Exits with the command's exit code, or 1 if the lock was not free within an hour.
 */
import { execFileSync, spawn } from "node:child_process";
import path from "node:path";
import {
  LOCK_HELD_VARIABLE,
  releaseLock,
  takeLock,
} from "./runs/measurement-steps.ts";

const [command, ...args] = process.argv.slice(2);
/** The lock lives in the main checkout's `.cache`, which every worktree shares. */
const commonGitFolder = execFileSync(
  "git",
  ["rev-parse", "--path-format=absolute", "--git-common-dir"],
  { cwd: import.meta.dirname, encoding: "utf8" },
).trim();
const lock = path.join(
  path.dirname(commonGitFolder),
  ".cache",
  "full-run.lock",
);

if (!command) {
  console.error(
    "Usage: node benchmarks/run-with-full-run-lock.ts <command> [arguments...]",
  );
  process.exit(2);
}

if (!(await takeLock(lock))) {
  console.error(`${lock} was never free in an hour.`);
  process.exit(1);
}

const child = spawn(command, args, {
  stdio: "inherit",
  env: { ...process.env, [LOCK_HELD_VARIABLE]: "1" },
});
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
  process.on(signal, () => child.kill(signal));
process.on("exit", releaseLock);
child.on("error", () => {
  releaseLock();
  process.exit(127);
});
child.on("close", (code, signal) => {
  releaseLock();
  process.exit(code ?? (signal ? 1 : 0));
});
