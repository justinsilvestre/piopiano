/** A session of the W3C WebDriver protocol, which drives one launch of the app. */
export type Session = Readonly<{ url: string }>;

type Locator = "css selector" | "partial link text";

/** How long looking for an element waits for it to appear, in milliseconds. */
const ELEMENT_WAIT = 30_000;

/** Launches the application through the WebDriver server and waits for its window. */
export async function openSession(
  server: string,
  application: string,
): Promise<Session> {
  const capabilities = {
    alwaysMatch: { browserName: "wry", "tauri:options": { application } },
  };
  const { sessionId } = await send("POST", `${server}/session`, {
    capabilities,
  });
  const session = { url: `${server}/session/${sessionId}` };
  await send("POST", `${session.url}/timeouts`, { implicit: ELEMENT_WAIT });
  return session;
}

/** Quits the application. */
export async function closeSession(session: Session) {
  await send("DELETE", session.url);
}

/** Clicks the first element that matches, once it appears. */
export async function click(session: Session, using: Locator, value: string) {
  const element = await findElement(session, using, value);
  await send("POST", `${session.url}/element/${element}/click`, {});
}

/** Gives the visible text of the first element that matches, once it appears. */
export async function textOf(
  session: Session,
  using: Locator,
  value: string,
): Promise<string> {
  const element = await findElement(session, using, value);
  return send("GET", `${session.url}/element/${element}/text`);
}

/** Tells whether the WebDriver server is accepting sessions. */
export async function isReady(server: string): Promise<boolean> {
  return fetch(`${server}/status`).then(
    (response) => response.ok,
    () => false,
  );
}

async function findElement(session: Session, using: Locator, value: string) {
  const found = await send("POST", `${session.url}/element`, { using, value });
  return Object.values(found)[0];
}

async function send(method: string, url: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const { value } = await response.json();
  if (!response.ok) throw new Error(`${method} ${url}: ${value.error}`);
  return value;
}
