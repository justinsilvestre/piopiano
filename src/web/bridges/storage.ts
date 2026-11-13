import { type IDBPDatabase, openDB } from "idb";
import type { Bridge, Emit, Outgoing, StoreName } from "#web/protocol.ts";

const DATABASE_NAME = "piopiano";
const SETTINGS_KEY = "settings";
const SIGHT_READING_KEY = "sightReading";
const SCALES_KEY = "scales";
/** Each version's upgrade creates whatever stores are missing, so a new store needs only a new version number. */
const DATABASE_VERSION = 5;
/** The assistant's password is a record of its own, so that it never travels with the settings into a bundle. */
const ASSISTANT_PASSWORD_KEY = "assistantPassword";
const RECORD_STORES = [
  "pieces",
  "builtInChoices",
  "sections",
  "attempts",
  "exercises",
  "exerciseAttempts",
  "scaleAttempts",
] as const satisfies readonly StoreName[];
const BLOCKED_MESSAGE =
  "Your library can't open while the app is open in another tab or window. Close the others to continue.";
const BLOCKING_MESSAGE =
  "A newer version of the app opened in another tab or window. Reload this one to keep saving your progress.";
/** Results of analysing pieces. They can be recomputed, so they stay out of bundles. */
const ANALYSES_STORE = "analyses";

/** Persists the user's data in IndexedDB. Every write is acknowledged implicitly by not failing. */
export function createStorageBridge(emit: Emit): Bridge {
  const database = openDatabase(emit);
  return {
    async handle(message: Outgoing) {
      if (!message.tag.startsWith("storage/")) return false;
      try {
        await dispatch(await database, message, emit);
      } catch (error) {
        emit({ tag: "storage/error", message: describeError(error) });
      }
      return true;
    },
  };
}

/**
 * Opens the database, upgrading it if needed. An upgrade waits until every other tab has closed its connection,
 * so each side reports the situation instead of waiting silently.
 */
function openDatabase(emit: Emit) {
  return openDB(DATABASE_NAME, DATABASE_VERSION, {
    blocked() {
      emit({ tag: "storage/error", message: BLOCKED_MESSAGE });
    },
    blocking(_current, _blocked, event) {
      (event.target as IDBDatabase).close();
      emit({ tag: "storage/error", message: BLOCKING_MESSAGE });
    },
    upgrade(db) {
      for (const store of RECORD_STORES)
        if (!db.objectStoreNames.contains(store))
          db.createObjectStore(store, { keyPath: "id" });
      if (!db.objectStoreNames.contains(ANALYSES_STORE))
        db.createObjectStore(ANALYSES_STORE, { keyPath: "pieceId" });
      if (!db.objectStoreNames.contains("settings"))
        db.createObjectStore("settings");
    },
  });
}

async function dispatch(db: IDBPDatabase, message: Outgoing, emit: Emit) {
  switch (message.tag) {
    case "storage/load":
      return emit({
        tag: "storage/loaded",
        pieces: await db.getAll("pieces"),
        builtInChoices: await db.getAll("builtInChoices"),
        sections: await db.getAll("sections"),
        attempts: await db.getAll("attempts"),
        exercises: await db.getAll("exercises"),
        exerciseAttempts: await db.getAll("exerciseAttempts"),
        scaleAttempts: await db.getAll("scaleAttempts"),
        analyses: await db.getAll(ANALYSES_STORE),
        sightReading: (await db.get("settings", SIGHT_READING_KEY)) ?? null,
        scales: (await db.get("settings", SCALES_KEY)) ?? null,
        settings: (await db.get("settings", SETTINGS_KEY)) ?? null,
        assistantPassword:
          (await db.get("settings", ASSISTANT_PASSWORD_KEY)) ?? null,
      });
    case "storage/putAssistantPassword":
      return message.password === null
        ? db.delete("settings", ASSISTANT_PASSWORD_KEY)
        : db.put("settings", message.password, ASSISTANT_PASSWORD_KEY);
    case "storage/put":
      return putRecord(db, message.store, message.record);
    case "storage/delete":
      return deleteMany(db, message.store, message.ids);
    case "storage/clear":
      return clearAll(db);
    case "storage/replaceAll":
      return replaceAll(db, message);
  }
}

function putRecord(
  db: IDBPDatabase,
  store: StoreName,
  record: Record<string, unknown>,
) {
  if (store === "settings") return db.put("settings", record, SETTINGS_KEY);
  if (store === "sightReading")
    return db.put("settings", record, SIGHT_READING_KEY);
  if (store === "scales") return db.put("settings", record, SCALES_KEY);
  return db.put(store, record);
}

async function deleteMany(db: IDBPDatabase, store: StoreName, ids: string[]) {
  if (store === "sightReading" || store === "scales" || store === "settings")
    return;
  const tx = db.transaction(store, "readwrite");
  await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
}

async function clearAll(db: IDBPDatabase) {
  const tx = db.transaction(
    [...RECORD_STORES, ANALYSES_STORE, "settings"],
    "readwrite",
  );
  await Promise.all(
    [...tx.objectStoreNames].map((name) => tx.objectStore(name).clear()),
  );
  await tx.done;
}

/** Writes a whole data set in one transaction, so a failure leaves the previous data intact. */
async function replaceAll(
  db: IDBPDatabase,
  data: Extract<Outgoing, { tag: "storage/replaceAll" }>,
) {
  const tx = db.transaction(
    [...RECORD_STORES, ANALYSES_STORE, "settings"],
    "readwrite",
  );
  const writes: Promise<unknown>[] = [tx.objectStore(ANALYSES_STORE).clear()];
  for (const store of RECORD_STORES) {
    const objectStore = tx.objectStore(store);
    writes.push(objectStore.clear());
    for (const record of data[store]) writes.push(objectStore.put(record));
  }
  const settingsStore = tx.objectStore("settings");
  writes.push(settingsStore.put(data.settings, SETTINGS_KEY));
  writes.push(
    data.sightReading === null
      ? settingsStore.delete(SIGHT_READING_KEY)
      : settingsStore.put(data.sightReading, SIGHT_READING_KEY),
  );
  writes.push(
    data.scales === null
      ? settingsStore.delete(SCALES_KEY)
      : settingsStore.put(data.scales, SCALES_KEY),
  );
  await Promise.all([...writes, tx.done]);
}

function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === "QuotaExceededError") {
    return "The browser's storage is full. Export your data and remove some pieces.";
  }
  return error instanceof Error ? error.message : String(error);
}
