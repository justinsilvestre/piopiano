import { expect, type Page, test } from "@playwright/test";

/** Replaces Web MIDI with a fake whose inputs the test can connect, so that device handling can be tested without hardware. */
async function fakeMidi(page: Page, initialInputs: string[]) {
  await page.addInitScript((names: string[]) => {
    const inputs = new Map<string, { id: string; name: string }>();
    const access = {
      inputs,
      outputs: new Map(),
      onstatechange: null as null | (() => void),
    };
    const connect = (name: string) => {
      inputs.set(`id-${name}`, { id: `id-${name}`, name });
      access.onstatechange?.();
    };
    for (const name of names) connect(name);
    Object.assign(navigator, { requestMIDIAccess: async () => access });
    Object.assign(window, { fakeMidi: { connect } });
  }, initialInputs);
}

async function connect(page: Page, name: string) {
  await page.evaluate(
    (device) =>
      (
        window as unknown as { fakeMidi: { connect(name: string): void } }
      ).fakeMidi.connect(device),
    name,
  );
}

test("the instrument status marks a newly connected input, which can be switched to", async ({
  page,
}) => {
  await fakeMidi(page, ["Stage Piano"]);
  await page.goto("/");
  await expect(page.locator(".instrument-status")).toHaveText("Stage Piano");
  await connect(page, "Pad Controller");
  await expect(page.locator(".instrument-status")).toContainText(
    "New: Pad Controller",
  );
  await page.locator(".instrument-status").click();
  await page.getByRole("button", { name: /^Pad Controller/ }).click();
  await expect(page.locator(".instrument-status")).toHaveText("Pad Controller");
});

test("the instrument badge switches inputs and remembers the choice", async ({
  page,
}) => {
  await fakeMidi(page, ["Stage Piano", "Pad Controller"]);
  await page.goto("/");
  await page.locator(".instrument-status").click();
  await page.getByRole("button", { name: "Pad Controller" }).click();
  await expect(page.locator(".instrument-status")).toHaveText("Pad Controller");
  await page.reload();
  await expect(page.locator(".instrument-status")).toHaveText("Pad Controller");
});

test("the instrument menu closes on a click elsewhere", async ({ page }) => {
  await fakeMidi(page, ["Stage Piano"]);
  await page.goto("/");
  await page.locator(".instrument-status").click();
  await page.getByRole("heading", { name: "Library" }).click();
  await expect(page.locator(".instrument-menu")).toHaveCount(0);
});
