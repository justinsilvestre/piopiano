// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { createAppStore } from "#state/app/createAppStore.ts";
import { createFakeEffects } from "#state/app/fakeEffects.ts";
import { App } from "#view/app/App.tsx";
import type { Incoming } from "#web/protocol.ts";

const flags = { seed: 1, now: 1000, midiSupported: false, isDev: false };

const storageLoaded: Incoming = {
  tag: "storage/loaded",
  pieces: [],
  builtInChoices: [],
  sections: [],
  attempts: [],
  exercises: [],
  exerciseAttempts: [],
  scaleAttempts: [],
  analyses: [],
  sightReading: null,
  scales: null,
  settings: null,
  assistantPassword: null,
};

const builtInsListed: Incoming = {
  tag: "builtIn/listed",
  entries: [],
  collections: [],
  grades: null,
};

function renderApp(...messages: Incoming[]) {
  const fake = createFakeEffects();
  const store = createAppStore(fake.effects, flags);
  for (const message of messages) fake.emit(message);
  return render(
    <Provider store={store}>
      <App />
    </Provider>,
  );
}

describe("App", () => {
  it("shows that the library is loading until the data arrives", () => {
    renderApp();
    expect(screen.getByText("Loading your library…")).toBeTruthy();
  });

  it("shows Home once the data has arrived", () => {
    const { container } = renderApp(storageLoaded, builtInsListed);
    expect(container.querySelector(".app > .app-page .app-shell")).toBeTruthy();
  });

  it("titles the document after the page", () => {
    renderApp(storageLoaded, builtInsListed);
    expect(document.title).toBe("Home · piopiano");
  });
});
