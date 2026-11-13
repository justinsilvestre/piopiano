import { type IDBPDatabase, openDB } from "idb";
import type { Json } from "#core/json.ts";
import type {
  ReplacedRecords,
  StorageEffects,
  Store,
  StoredRecords,
} from "#state/effects/storageEffects.ts";

/** The object stores, and the keys in the settings store, that hold the app's records. */
type StoreName =
  | "pieces"
  | "builtInChoices"
  | "sections"
  | "attempts"
  | "exercises"
  | "exerciseAttempts"
  | "scaleAttempts"
  | "analyses"
  | "sightReading"
  | "scales"
  | "settings";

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

/** Persists the user's data in IndexedDB. The database is opened when it is first needed. */
export function createStorageEffects(): StorageEffects {
  let reportProblem: (reason: string) => void = () => {};
  let database: Promise<IDBPDatabase> | undefined;
  const withDatabase = async <T>(task: (db: IDBPDatabase) => Promise<T>) => {
    database ??= openDatabase((reason) => reportProblem(reason));
    try {
      return await task(await database);
    } catch (error) {
      throw new Error(describeError(error));
    }
  };
  return {
    loadStorage: () => withDatabase(load),
    putRecord: (store, record) =>
      withDatabase((db) => putRecord(db, storeName(store), record)),
    deleteRecords: (store, ids) =>
      withDatabase((db) => deleteMany(db, storeName(store), ids)),
    clearStorage: () => withDatabase(clearAll),
    replaceAll: (records) => withDatabase((db) => replaceAll(db, records)),
    putAssistantPassword: (password) =>
      withDatabase(async (db) => {
        await (password === undefined
          ? db.delete("settings", ASSISTANT_PASSWORD_KEY)
          : db.put("settings", password, ASSISTANT_PASSWORD_KEY));
      }),
    subscribeToStorageProblems: (listener) => {
      reportProblem = listener;
    },
  };
}

/**
 * Opens the database, upgrading it if needed. An upgrade waits until every other tab has closed its connection,
 * so each side reports the situation instead of waiting silently.
 */
function openDatabase(reportProblem: (reason: string) => void) {
  return openDB(DATABASE_NAME, DATABASE_VERSION, {
    blocked() {
      reportProblem(BLOCKED_MESSAGE);
    },
    blocking(_current, _blocked, event) {
      (event.target as IDBDatabase).close();
      reportProblem(BLOCKING_MESSAGE);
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

async function load(db: IDBPDatabase): Promise<StoredRecords> {
  return {
    pieces: await db.getAll("pieces"),
    builtInChoices: await db.getAll("builtInChoices"),
    sections: await db.getAll("sections"),
    attempts: await db.getAll("attempts"),
    exercises: await db.getAll("exercises"),
    exerciseAttempts: await db.getAll("exerciseAttempts"),
    scaleAttempts: await db.getAll("scaleAttempts"),
    analyses: await db.getAll(ANALYSES_STORE),
    sightReading: await db.get("settings", SIGHT_READING_KEY),
    scales: await db.get("settings", SCALES_KEY),
    settings: await db.get("settings", SETTINGS_KEY),
    assistantPassword: await db.get("settings", ASSISTANT_PASSWORD_KEY),
  };
}

/** The name of the object store, or of the key in the settings store, that holds a store's records. */
function storeName(store: Store): StoreName {
  switch (store) {
    case "Pieces":
      return "pieces";
    case "BuiltInChoices":
      return "builtInChoices";
    case "Sections":
      return "sections";
    case "Attempts":
      return "attempts";
    case "Exercises":
      return "exercises";
    case "ExerciseAttempts":
      return "exerciseAttempts";
    case "ScaleAttempts":
      return "scaleAttempts";
    case "Analyses":
      return "analyses";
    case "SightReadingStore":
      return "sightReading";
    case "ScalesStore":
      return "scales";
    case "SettingsStore":
      return "settings";
  }
}

async function putRecord(db: IDBPDatabase, store: StoreName, record: Json) {
  if (store === "settings") await db.put("settings", record, SETTINGS_KEY);
  else if (store === "sightReading")
    await db.put("settings", record, SIGHT_READING_KEY);
  else if (store === "scales") await db.put("settings", record, SCALES_KEY);
  else await db.put(store, record);
}

async function deleteMany(
  db: IDBPDatabase,
  store: StoreName,
  ids: readonly string[],
) {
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
async function replaceAll(db: IDBPDatabase, records: ReplacedRecords) {
  const tx = db.transaction(
    [...RECORD_STORES, ANALYSES_STORE, "settings"],
    "readwrite",
  );
  const writes: Promise<unknown>[] = [tx.objectStore(ANALYSES_STORE).clear()];
  for (const store of RECORD_STORES) {
    const objectStore = tx.objectStore(store);
    writes.push(objectStore.clear());
    for (const record of records[store]) writes.push(objectStore.put(record));
  }
  const settingsStore = tx.objectStore("settings");
  writes.push(settingsStore.put(records.settings, SETTINGS_KEY));
  writes.push(
    records.sightReading === undefined
      ? settingsStore.delete(SIGHT_READING_KEY)
      : settingsStore.put(records.sightReading, SIGHT_READING_KEY),
  );
  writes.push(
    records.scales === undefined
      ? settingsStore.delete(SCALES_KEY)
      : settingsStore.put(records.scales, SCALES_KEY),
  );
  await Promise.all([...writes, tx.done]);
}

function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === "QuotaExceededError") {
    return "The browser's storage is full. Export your data and remove some pieces.";
  }
  return error instanceof Error ? error.message : String(error);
}
