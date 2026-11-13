import path from "node:path";
import { addPieces } from "./add-pieces";
import { startMode } from "./piece-page";
import { storedRecord } from "./stored-records";
import { expect, type Page, test } from "./without-built-ins";

const fixture = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);

/**
 * Replaces Web MIDI with a fake whose inputs the test can connect, so that device handling can be tested without hardware.
 * Each input has a matching output, which records the messages sent to it.
 */
async function fakeMidi(page: Page, initialInputs: string[]) {
  await page.addInitScript((names: string[]) => {
    type Port = { id: string; name: string; state: string; connection: string };
    const inputs = new Map<string, Port>();
    const outputs = new Map<
      string,
      { id: string; name: string; send(bytes: number[]): void }
    >();
    const sent: { outputId: string; bytes: number[] }[] = [];
    const access = {
      inputs,
      outputs,
      onstatechange: null as null | ((event: { port: Port }) => void),
    };
    const connect = (name: string) => {
      const id = `id-${name}`;
      const input = { id, name, state: "connected", connection: "closed" };
      inputs.set(id, input);
      outputs.set(id, {
        id,
        name,
        send: (bytes) => sent.push({ outputId: id, bytes: [...bytes] }),
      });
      access.onstatechange?.({ port: input });
    };
    for (const name of names) connect(name);
    Object.assign(navigator, { requestMIDIAccess: async () => access });
    Object.assign(window, { fakeMidi: { connect, sent } });
  }, initialInputs);
}

/** The note-on messages the fake has sent to its outputs, as MIDI note numbers. */
async function notesSent(page: Page) {
  return page.evaluate(() =>
    (
      window as unknown as {
        fakeMidi: { sent: { bytes: number[] }[] };
      }
    ).fakeMidi.sent
      .filter(({ bytes }) => (bytes[0] ?? 0) >> 4 === 0x9)
      .map(({ bytes }) => bytes[1]),
  );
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
  await expect
    .poll(async () => {
      const settings = await storedRecord(page, "settings", "settings");
      return (settings as { preferredInputs?: string[] } | null)
        ?.preferredInputs?.[0];
    })
    .toBe("Pad Controller");
  await page.reload();
  await expect(page.locator(".instrument-status")).toHaveText("Pad Controller");
});

test("the instrument menu closes on a click elsewhere", async ({ page }) => {
  await fakeMidi(page, ["Stage Piano"]);
  await page.goto("/");
  await page.locator(".instrument-status").click();
  await page.getByRole("heading", { name: "Welcome to Piopiano" }).click();
  await expect(page.locator(".instrument-menu")).toHaveCount(0);
});

test("the instrument menu stays open while keyboard focus moves within it", async ({
  page,
}) => {
  await fakeMidi(page, ["Stage Piano"]);
  await page.goto("/");
  await page.locator(".instrument-status").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.locator(".instrument-menu")).toHaveCount(1);
});

test("the instrument menu closes when keyboard focus leaves it", async ({
  page,
}) => {
  await fakeMidi(page, ["Stage Piano"]);
  await page.goto("/");
  await page.locator(".instrument-status").focus();
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "Instrument settings" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.locator(".instrument-menu")).toHaveCount(0);
});

test("the instrument menu stays open after a click on its text", async ({
  page,
}) => {
  await fakeMidi(page, []);
  await page.goto("/");
  await page.locator(".instrument-status").click();
  await page.getByText("No MIDI input is connected.").click();
  await expect(page.locator(".instrument-menu")).toHaveCount(1);
});

test("the notes the user plays while learning sound on the chosen MIDI output", async ({
  page,
}) => {
  await fakeMidi(page, ["Stage Piano"]);
  await addPieces(page, fixture);
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Sound output").selectOption("Stage Piano");
  await page.getByLabel("Sound the notes I play while practicing").check();
  await page.getByRole("link", { name: "← Home" }).click();
  await page
    .getByRole("navigation", { name: "Views" })
    .getByRole("link", { name: "Library" })
    .click();
  await page.getByRole("link", { name: /Little Study/ }).click();
  await startMode(page, "Learn");
  await page.evaluate(() => window.piopiano.noteOn(60));

  await expect.poll(() => notesSent(page)).toContain(60);
});
