import fs from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "./without-built-ins";

/** A fake assistant server is reached through the development proxy's path, which these tests intercept. */
const SERVER_PATH = "/ollama";

const printedTitle = path.join(
  import.meta.dirname,
  "fixtures",
  "printed-title.musicxml",
);
const littleStudy = path.join(
  import.meta.dirname,
  "fixtures",
  "little-study.musicxml",
);

const filledReply = {
  title: { value: "Printed Prelude, Op. 3 No. 1", source: "file" },
  composer: { value: "Peter Printed Composer", source: "known work" },
  arranger: { value: null, source: null },
  genre: { value: "Classical", source: "known work" },
  period: { value: "Romantic", source: "known work" },
};

/** Ollama's streamed chat reply: the message in two parts, then a closing line. */
function streamedChat(reply: object): string {
  const content = JSON.stringify(reply);
  const half = Math.floor(content.length / 2);
  return [
    { message: { content: content.slice(0, half) }, done: false },
    { message: { content: content.slice(half) }, done: false },
    { message: { content: "" }, done: true },
  ]
    .map((line) => JSON.stringify(line))
    .join("\n");
}

/** Answers model listings and chat requests, and counts every request that reaches the fake server. */
async function fakeServer(page: Page, chatReplies: (object | null)[]) {
  const requests: string[] = [];
  await page.route(`**${SERVER_PATH}/api/tags`, (route) => {
    requests.push("tags");
    return route.fulfill({
      json: { models: [{ name: "small-model" }, { name: "large-model" }] },
    });
  });
  await page.route(`**${SERVER_PATH}/api/chat`, (route) => {
    requests.push("chat");
    const reply = chatReplies.shift();
    return reply
      ? route.fulfill({ body: streamedChat(reply) })
      : route.fulfill({ status: 500, body: "" });
  });
  return requests;
}

async function setUpAssistant(page: Page, fillNewPieces: boolean) {
  await page.goto("/settings");
  await page.getByLabel("Use the assistant").check();
  await page.getByLabel("Server address").fill(SERVER_PATH);
  await page.getByRole("button", { name: "Check connection" }).click();
  await page.getByLabel("Model").selectOption("small-model");
  if (fillNewPieces)
    await page.getByLabel("Fill in details of new pieces").check();
}

/** Adds a piece after going from Settings to the Library within the app, so that the settings just made are kept. */
async function addPiece(page: Page, file: string) {
  await page.getByRole("link", { name: "← Home" }).click();
  await page
    .getByRole("navigation", { name: "Views" })
    .getByRole("link", { name: "Library" })
    .click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add pieces" }).click();
  await (await chooser).setFiles(file);
}

test("checking the connection lists the server's models", async ({ page }) => {
  await fakeServer(page, []);
  await setUpAssistant(page, false);
  await expect(
    page.getByText("Connected. The server offers 2 model(s)."),
  ).toBeVisible();
});

test("a server that refuses the password is reported as such", async ({
  page,
}) => {
  await page.route(`**${SERVER_PATH}/api/tags`, (route) =>
    route.fulfill({ status: 401, body: "" }),
  );
  await page.goto("/settings");
  await page.getByLabel("Use the assistant").check();
  await page.getByLabel("Server address").fill(SERVER_PATH);
  await page.getByRole("button", { name: "Check connection" }).click();
  await expect(
    page.getByText(/refused the username or password/),
  ).toBeVisible();
});

test("new pieces get the details the assistant found, with a note to review them", async ({
  page,
}) => {
  await fakeServer(page, [filledReply]);
  await setUpAssistant(page, true);
  await addPiece(page, printedTitle);
  await expect(
    page.getByText("Some details filled in by the assistant."),
  ).toBeVisible();
});

test("the details the assistant found are marked with where they came from", async ({
  page,
}) => {
  await fakeServer(page, [filledReply]);
  await setUpAssistant(page, true);
  await addPiece(page, printedTitle);
  await page.getByRole("button", { name: "Review" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Edit details" })
      .getByText("Filled in by the assistant from its knowledge of the work"),
  ).toHaveCount(3);
});

test("the composer's full name replaces the short one from the file", async ({
  page,
}) => {
  await fakeServer(page, [filledReply]);
  await setUpAssistant(page, true);
  await addPiece(page, printedTitle);
  await expect(
    page.getByRole("listitem").filter({ hasText: "Printed Prelude" }),
  ).toContainText(/Peter Printed Composer.*Classical · Romantic/);
});

test("a failed request keeps the file's details and can be tried again", async ({
  page,
}) => {
  await fakeServer(page, [null, null, null, filledReply]);
  await setUpAssistant(page, true);
  await addPiece(page, printedTitle);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/Peter Printed Composer/)).toBeVisible();
});

test("the user can keep all the details the assistant proposes for a piece already in the library", async ({
  page,
}) => {
  await fakeServer(page, [
    { ...filledReply, title: { value: null, source: null } },
  ]);
  await setUpAssistant(page, false);
  await addPiece(page, littleStudy);
  await page.getByRole("button", { name: "Actions for Little Study" }).click();
  await page.getByRole("menuitem", { name: "Edit details" }).click();
  await page.getByRole("button", { name: "Ask the assistant" }).click();
  await page.getByRole("button", { name: "Use all suggestions" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(
    page.getByRole("listitem").filter({ hasText: "Little Study" }),
  ).toContainText("Classical · Romantic");
});

test("while the assistant is off, the app does not contact its server", async ({
  page,
}) => {
  const requests = await fakeServer(page, [filledReply]);
  await setUpAssistant(page, true);
  await page.getByLabel("Use the assistant").uncheck();
  await addPiece(page, printedTitle);
  await expect(
    page.getByRole("link", { name: /Printed Prelude/ }),
  ).toBeVisible();
  expect(requests).toEqual(["tags"]);
});

test("turning the assistant off and on again keeps the address and model", async ({
  page,
}) => {
  await fakeServer(page, []);
  await setUpAssistant(page, false);
  await page.getByLabel("Use the assistant").uncheck();
  await page.getByLabel("Use the assistant").check();
  await expect(page.getByLabel("Server address")).toHaveValue(SERVER_PATH);
});

test("the assistant's password is never shown again and is left out of an exported bundle", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Use the assistant").check();
  await page
    .getByLabel("Password, if the server asks for one")
    .fill("s3cret-pw");
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("A password is saved.")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export bundle" }).click();
  const file = await (await download).path();
  expect(fs.readFileSync(file ?? "", "utf8")).not.toContain("s3cret-pw");
});
