import { createAppStore } from "#state/app/createAppStore.ts";
import { createFakeEffects } from "#state/app/fakeEffects.ts";
import type { StoredRecords } from "#state/bridge/bridges.ts";

const flags = { seed: 1, now: 1000, midiSupported: false, isDev: false };

/** Lets the promises the platform has settled run their callbacks. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createAppStore", () => {
  it("asks the bridges for the stored data and the built-in pieces", () => {
    const fake = createFakeEffects();
    createAppStore(fake.effects, flags);
    expect(
      fake.calls
        .map((call) => call.method)
        .filter(
          (method) => method === "loadStorage" || method === "listBuiltIns",
        ),
    ).toEqual(["loadStorage", "listBuiltIns"]);
  });

  it("reads the time zone", () => {
    const fake = createFakeEffects();
    const store = createAppStore(fake.effects, flags);
    expect(store.getState().session.zone).toEqual({ offsetMinutes: 60 });
  });

  it("reports stored data that cannot be read", async () => {
    const fake = createFakeEffects({
      loadStorage: () =>
        Promise.resolve({ pieces: "not a list" } as unknown as StoredRecords),
    });
    const store = createAppStore(fake.effects, flags);
    await settle();
    expect(store.getState().notice?.isProblem).toBe(true);
  });

  it("follows the address when the user goes back or forward", () => {
    const fake = createFakeEffects();
    const store = createAppStore(fake.effects, flags);
    fake.goTo("https://piopiano.test/settings");
    expect(store.getState().route).toEqual({ kind: "SettingsRoute" });
  });
});
