import { type IDBPDatabase, openDB } from "idb";
import type { Bridge, Emit, Outgoing, StoreName } from "../protocol";

const DATABASE_NAME = "piopiano";
const SETTINGS_KEY = "settings";
/** The assistant's password is a record of its own, so that it never travels with the settings into a bundle. */
const ASSISTANT_PASSWORD_KEY = "assistantPassword";
const RECORD_STORES = [
  "pieces",
  "sections",
  "attempts",
] as const satisfies readonly StoreName[];

/** Persists the user's data in IndexedDB. Every write is acknowledged implicitly by not failing. */
export function createStorageBridge(emit: Emit): Bridge {
  const database = openDatabase();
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

function openDatabase() {
  return openDB(DATABASE_NAME, 1, {
    upgrade(db) {
      for (const store of RECORD_STORES)
        db.createObjectStore(store, { keyPath: "id" });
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
        sections: await db.getAll("sections"),
        attempts: await db.getAll("attempts"),
        settings: (await db.get("settings", SETTINGS_KEY)) ?? null,
        assistantPassword:
          (await db.get("settings", ASSISTANT_PASSWORD_KEY)) ?? null,
      });
    case "storage/putAssistantPassword":
      return message.password === null
        ? db.delete("settings", ASSISTANT_PASSWORD_KEY)
        : db.put("settings", message.password, ASSISTANT_PASSWORD_KEY);
    case "storage/put":
      return message.store === "settings"
        ? db.put("settings", message.record, SETTINGS_KEY)
        : db.put(message.store, message.record);
    case "storage/delete":
      return deleteMany(db, message.store, message.ids);
    case "storage/clear":
      return clearAll(db);
    case "storage/replaceAll":
      return replaceAll(db, message);
  }
}

async function deleteMany(db: IDBPDatabase, store: StoreName, ids: string[]) {
  const tx = db.transaction(store, "readwrite");
  await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
}

async function clearAll(db: IDBPDatabase) {
  const tx = db.transaction([...RECORD_STORES, "settings"], "readwrite");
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
  const tx = db.transaction([...RECORD_STORES, "settings"], "readwrite");
  const writes: Promise<unknown>[] = [];
  for (const store of RECORD_STORES) {
    const objectStore = tx.objectStore(store);
    writes.push(objectStore.clear());
    for (const record of data[store]) writes.push(objectStore.put(record));
  }
  writes.push(tx.objectStore("settings").put(data.settings, SETTINGS_KEY));
  await Promise.all([...writes, tx.done]);
}

function describeError(error: unknown): string {
  if (error instanceof DOMException && error.name === "QuotaExceededError") {
    return "The browser's storage is full. Export your data and remove some pieces.";
  }
  return error instanceof Error ? error.message : String(error);
}
