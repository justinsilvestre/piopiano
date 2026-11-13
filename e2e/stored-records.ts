import type { Page } from "@playwright/test";

/**
 * The record stored under a key in one of the app's IndexedDB stores, or `null` when there is none.
 * Tests poll it before reloading, since the page shows a change before the browser has finished storing it.
 */
export function storedRecord(
  page: Page,
  store: string,
  key: string,
): Promise<unknown> {
  return page.evaluate(
    ({ store, key }) =>
      new Promise<unknown>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const request = opened.result
            .transaction(store)
            .objectStore(store)
            .get(key);
          request.onsuccess = () => resolve(request.result ?? null);
        };
      }),
    { store, key },
  );
}

/** Every record in one of the app's IndexedDB stores. */
export function storedRecords(page: Page, store: string): Promise<unknown[]> {
  return page.evaluate(
    (store) =>
      new Promise<unknown[]>((resolve) => {
        const opened = indexedDB.open("piopiano");
        opened.onsuccess = () => {
          const request = opened.result
            .transaction(store)
            .objectStore(store)
            .getAll();
          request.onsuccess = () => resolve(request.result);
        };
      }),
    store,
  );
}
