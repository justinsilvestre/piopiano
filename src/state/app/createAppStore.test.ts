import { createAppStore } from "#state/app/createAppStore.ts";
import { createFakeEffects } from "#state/app/fakeEffects.ts";
import type { Incoming } from "#web/protocol.ts";

const flags = { seed: 1, now: 1000, midiSupported: false, isDev: false };

describe("createAppStore", () => {
  it("asks the bridges for the stored data and the built-in pieces", () => {
    const fake = createFakeEffects();
    createAppStore(fake.effects, flags);
    expect(fake.sent.map((message) => message.tag)).toEqual([
      "storage/load",
      "builtIn/list",
    ]);
  });

  it("reads the time zone", () => {
    const fake = createFakeEffects();
    const store = createAppStore(fake.effects, flags);
    expect(store.getState().session.zone).toEqual({ offsetMinutes: 60 });
  });

  it("reports a message from a bridge that cannot be read", () => {
    const fake = createFakeEffects();
    const store = createAppStore(fake.effects, flags);
    fake.emit({ tag: "storage/error" } as Incoming);
    expect(store.getState().notice?.isProblem).toBe(true);
  });

  it("follows the address when the user goes back or forward", () => {
    const fake = createFakeEffects();
    const store = createAppStore(fake.effects, flags);
    fake.goTo("https://piopiano.test/settings");
    expect(store.getState().route).toEqual({ kind: "SettingsRoute" });
  });
});
