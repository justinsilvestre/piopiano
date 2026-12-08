import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  closeSession,
  isReady,
  openSession,
  type Session,
} from "./webDriver.ts";

const application = path.resolve("src-tauri/target/release/piopiano");
const server = "http://127.0.0.1:4444";

/**
 * Launches the app built by `npm run build:desktop`, gives what `use` makes of it, and quits it.
 * The app keeps its data in a folder of its own, so that it starts as on a first launch.
 * It needs `tauri-driver` and `WebKitWebDriver` on the path.
 */
export async function withDesktopApp<Result>(
  use: (session: Session) => Promise<Result>,
): Promise<Result> {
  const dataFolder = fs.mkdtempSync(path.join(os.tmpdir(), "piopiano-"));
  const driver = startDriver(dataFolder);
  return withSession(driver, use).finally(async () => {
    await stopDriver(driver);
    fs.rmSync(dataFolder, { recursive: true, force: true, maxRetries: 10 });
  });
}

async function withSession<Result>(
  driver: ChildProcess,
  use: (session: Session) => Promise<Result>,
) {
  await untilReady(driver);
  const session = await openSession(server, application);
  return use(session).finally(() => closeSession(session));
}

function startDriver(dataFolder: string) {
  const env = {
    ...process.env,
    XDG_DATA_HOME: dataFolder,
    XDG_CACHE_HOME: dataFolder,
  };
  return spawn("tauri-driver", [], { env, stdio: "inherit", detached: true });
}

/** Kills the driver's whole process group, since the app can outlive both its session and the driver. */
async function stopDriver(driver: ChildProcess) {
  if (driver.pid === undefined) return;
  const exited = driver.exitCode ?? once(driver, "exit");
  process.kill(-driver.pid, "SIGKILL");
  await exited;
}

async function untilReady(driver: ChildProcess) {
  while (!(await isReady(server))) {
    if (driver.exitCode !== null) throw new Error("tauri-driver has exited.");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
