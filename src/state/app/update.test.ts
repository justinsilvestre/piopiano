import { type AppAction, actions } from "#state/app/appAction.ts";
import { type AppState, init, isReady } from "#state/app/appState.ts";
import type { Effect } from "#state/app/effect.ts";
import { update } from "#state/app/update.ts";
import type { Piece } from "#state/library/piece.ts";
import { piece } from "#state/library/pieceFixtures.ts";

const flags = { seed: 1, now: 1000, midiSupported: false, isDev: false };

function start(path: string): AppState {
  return init(flags, new URL(`https://piopiano.test${path}`))[0];
}

function storageLoaded(pieces: readonly Piece[]): AppAction {
  return actions.bridgeStorageLoaded({
    pieces,
    builtInChoices: [],
    sections: [],
    attempts: [],
    exercises: [],
    exerciseAttempts: [],
    scaleAttempts: [],
    analyses: [],
    sightReading: undefined,
    scales: undefined,
    settings: undefined,
    assistantPassword: undefined,
  });
}

const builtInsListed = actions.bridgeBuiltInsListed([], [], undefined);

/** Applies an action, following the actions it dispatches as the store would, and gathers every other effect. */
function apply(
  model: AppState,
  action: AppAction,
): readonly [AppState, readonly Effect[]] {
  const [next, effects] = update(model, action);
  let current = next;
  const performed: Effect[] = [];
  for (const effect of effects) {
    if (effect.type !== "dispatch") {
      performed.push(effect);
      continue;
    }
    const [followed, followedEffects] = apply(current, effect.action);
    current = followed;
    performed.push(...followedEffects);
  }
  return [current, performed];
}

function stateAfter(model: AppState, ...steps: AppAction[]): AppState {
  return steps.reduce((current, action) => apply(current, action)[0], model);
}

function readyAt(path: string, pieces: readonly Piece[] = []): AppState {
  return stateAfter(start(path), storageLoaded(pieces), builtInsListed);
}

describe("update", () => {
  describe("when the app starts", () => {
    it("is not ready before the built-in pieces are listed", () => {
      expect(isReady(stateAfter(start("/"), storageLoaded([])))).toBe(false);
    });

    it("is ready once the stored data and the built-in pieces have arrived", () => {
      expect(isReady(readyAt("/"))).toBe(true);
    });

    it("loads storage, lists the built-in pieces, and reads the time zone", () => {
      expect(init(flags, new URL("https://piopiano.test/"))[1]).toEqual([
        { type: "send", message: { tag: "storage/load" } },
        { type: "send", message: { tag: "builtIn/list" } },
        { type: "readZone" },
      ]);
    });

    it("opens an own piece named in the address once ready", () => {
      expect(readyAt("/piece/waltz", [piece("Waltz")]).piece?.piece.id).toBe(
        "waltz",
      );
    });

    it("shows Not found for a piece that does not exist", () => {
      expect(readyAt("/piece/missing").route).toEqual({
        kind: "NotFoundRoute",
      });
    });
  });

  describe("when a link within the app is followed", () => {
    it("adds the address to the history", () => {
      expect(
        apply(
          readyAt("/"),
          actions.appLinkClicked("https://piopiano.test/library"),
        )[1],
      ).toEqual([{ type: "pushUrl", url: "https://piopiano.test/library" }]);
    });
  });

  describe("when the address changes", () => {
    it("shows the route of the new address", () => {
      expect(
        stateAfter(
          readyAt("/"),
          actions.appUrlChanged("https://piopiano.test/settings"),
        ).route,
      ).toEqual({ kind: "SettingsRoute" });
    });
  });

  describe("when a bridge sends a message it cannot read", () => {
    it("shows the problem until it is dismissed", () => {
      expect(
        stateAfter(readyAt("/"), actions.appBridgeEventUndecodable("bad"))
          .notice,
      ).toEqual({
        text: "Unexpected message from the bridge: bad",
        isProblem: true,
      });
    });
  });

  describe("when a confirmation is shown", () => {
    it("lets it expire after six seconds", () => {
      const [, effects] = apply(
        readyAt("/"),
        actions.settingsClearDataRequested(),
      );
      expect(effects).toContainEqual({
        type: "delay",
        ms: 6000,
        action: actions.appNoticeExpired("All data deleted."),
      });
    });
  });

  describe("when a page asks for an own piece to be deleted", () => {
    it("removes the piece", () => {
      expect(
        stateAfter(
          readyAt("/", [piece("Waltz")]),
          actions.ownPiecesDeletePieceRequested("waltz", "home"),
        ).session.data.pieces,
      ).toEqual([]);
    });
  });

  describe("when a page asks for an attempt to be recorded", () => {
    const attempt = {
      pieceId: "waltz",
      sectionId: "",
      mode: "LearnMode",
      hands: "Both",
      tempoPercent: 100,
      accuracy: 1,
      timing: undefined,
      wrongNotes: 0,
      stepsPlayed: 4,
      startedAt: 0,
      durationMs: 1000,
    } as const;

    it("gives it an id of its own", () => {
      const [recorded] = stateAfter(
        readyAt("/", [piece("Waltz")]),
        actions.pieceRecordAttemptRequested(attempt),
      ).session.data.attempts;
      expect(recorded?.id).toMatch(/^[0-9a-f]{32}$/);
    });
  });

  describe("when an own piece's menu is toggled on Home", () => {
    it("opens the menu on Home", () => {
      expect(
        stateAfter(
          readyAt("/", [piece("Waltz")]),
          actions.ownPiecesMenuToggled("waltz", "home"),
        ).home.own.openMenu,
      ).toBe("waltz");
    });

    it("leaves the Library's menus closed", () => {
      expect(
        stateAfter(
          readyAt("/", [piece("Waltz")]),
          actions.ownPiecesMenuToggled("waltz", "home"),
        ).library.own.openMenu,
      ).toBeUndefined();
    });
  });

  describe("when the instrument badge is chosen from", () => {
    it("closes the badge", () => {
      expect(
        stateAfter(
          readyAt("/"),
          actions.instrumentBadgeToggled(),
          actions.instrumentBadgeChosen({ id: "1", name: "Piano" }),
        ).instrumentBadge.open,
      ).toBe(false);
    });

    it("prefers the input chosen", () => {
      expect(
        stateAfter(
          readyAt("/"),
          actions.instrumentBadgeChosen({ id: "1", name: "Piano" }),
        ).session.data.settings.preferredInputs,
      ).toEqual(["Piano"]);
    });
  });
});
