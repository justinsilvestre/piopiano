/**
 * Names the engine a run of the benchmark used, so that saved output is never scored with output from another engine.
 * The engine is everything under `src/`: its contents are named by the hash Git gives their tree,
 * which stays the same across commits that leave `src/` alone and tells apart any uncommitted change to it.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type EngineVersion = Readonly<{
  /** The commit checked out, or asked for. */
  commit: string;
  /** Whether `src/` had changes not in that commit. */
  hasUncommittedChanges: boolean;
  /** Git's hash of the contents of `src/`, uncommitted changes included. */
  sourceTree: string;
}>;

/** The engine at the commit given, such as `HEAD` or a hash, as committed. */
export function committedEngine(root: string, revision: string): EngineVersion {
  return {
    commit: git(root, ["rev-parse", `${revision}^{commit}`]),
    hasUncommittedChanges: false,
    sourceTree: git(root, ["rev-parse", `${revision}:src`]),
  };
}

/** The engine as the checkout holds it, with any uncommitted changes to `src/`. */
export function checkedOutEngine(root: string): EngineVersion {
  const committed = committedEngine(root, "HEAD");
  const hasUncommittedChanges =
    git(root, ["status", "--porcelain", "--", "src"]) !== "";
  return hasUncommittedChanges
    ? { ...committed, hasUncommittedChanges, sourceTree: workingTreeOf(root) }
    : committed;
}

/** How the engine is named in messages. */
export const engineName = (engine: EngineVersion) =>
  `${engine.commit.slice(0, 9)}${engine.hasUncommittedChanges ? ` with uncommitted changes to src/ (${engine.sourceTree.slice(0, 9)})` : ""}`;

export const isSameEngine = (one: EngineVersion, other: EngineVersion) =>
  one.sourceTree === other.sourceTree;

/** Git's hash of `src/` as it stands on disk, written through an index of its own so that the checkout's index is left alone. */
function workingTreeOf(root: string): string {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "engine-version-"));
  const env = { ...process.env, GIT_INDEX_FILE: path.join(folder, "index") };
  try {
    git(root, ["read-tree", "HEAD"], env);
    git(root, ["add", "--all", "--", "src"], env);
    return git(root, ["rev-parse", `${git(root, ["write-tree"], env)}:src`]);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

const git = (root: string, args: readonly string[], env = process.env) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", env }).trim();
