import { ok } from "#core/result.ts";
import { parse, parseJson } from "#core/schema.ts";
import * as NoteColors from "#state/noteColors.ts";
import * as Assistant from "#state/settings/assistant.ts";
import * as Settings from "#state/settings.ts";

const storedBeforeTheAssistant =
  '{"soundOutput": "synth", "preferredInputs": [], "hearOwnNotes": false, "appearance": "system"}';

describe("Settings", () => {
  it("reads settings stored before the assistant existed as having it turned off", () => {
    expect(
      parseJson(
        Settings.schema.transform((settings) => settings.assistant),
        storedBeforeTheAssistant,
      ),
    ).toEqual(ok(Assistant.default_));
  });

  it("reads back the assistant's settings", () => {
    const settings: Settings.Settings = {
      ...Settings.default_,
      assistant: {
        enabled: true,
        serverUrl: "/ollama",
        username: "ana",
        model: "small",
        fillNewPieces: true,
      },
    };
    expect(parse(Settings.schema, Settings.encode(settings))).toEqual(
      ok(settings),
    );
  });

  it("reads settings stored before the Home list choice as recently practiced", () => {
    expect(
      parseJson(
        Settings.schema.transform((settings) => settings.homeList),
        storedBeforeTheAssistant,
      ),
    ).toEqual(ok("RecentlyPracticed"));
  });

  it("reads settings stored before the suggestion grade as worked out", () => {
    expect(
      parseJson(
        Settings.schema.transform((settings) => settings.suggestionGrade),
        storedBeforeTheAssistant,
      ),
    ).toEqual(ok({ kind: "WorkedOut" }));
  });

  it("reads an unknown suggestion grade as worked out", () => {
    expect(
      parseJson(
        Settings.schema.transform((settings) => settings.suggestionGrade),
        '{"soundOutput": "synth", "hearOwnNotes": false, "appearance": "system", "suggestionGrade": "lots"}',
      ),
    ).toEqual(ok({ kind: "WorkedOut" }));
  });

  it("reads back the Home list choice and a chosen suggestion grade", () => {
    const settings: Settings.Settings = {
      ...Settings.default_,
      homeList: "BestScores",
      suggestionGrade: { kind: "ChosenGrade", value: 4 },
    };
    expect(parse(Settings.schema, Settings.encode(settings))).toEqual(
      ok(settings),
    );
  });

  it("reads settings stored before note colors as having them off", () => {
    expect(
      parseJson(
        Settings.schema.transform((settings) => settings.noteColors),
        storedBeforeTheAssistant,
      ),
    ).toEqual(ok(NoteColors.default_));
  });

  it("reads back the note colors", () => {
    const settings: Settings.Settings = {
      ...Settings.default_,
      noteColors: {
        ...NoteColors.default_,
        enabled: true,
        paletteId: NoteColors.bright.id,
      },
    };
    expect(parse(Settings.schema, Settings.encode(settings))).toEqual(
      ok(settings),
    );
  });

  it("reads settings stored before the other hand could be silenced as playing it", () => {
    expect(
      parseJson(
        Settings.schema.transform((settings) => settings.playOtherHand),
        storedBeforeTheAssistant,
      ),
    ).toEqual(ok(true));
  });

  it("reads back the other hand turned off", () => {
    const settings: Settings.Settings = {
      ...Settings.default_,
      playOtherHand: false,
    };
    expect(parse(Settings.schema, Settings.encode(settings))).toEqual(
      ok(settings),
    );
  });

  it("reads settings stored before the piece mode as Listen", () => {
    expect(
      parseJson(
        Settings.schema.transform((settings) => settings.pieceMode),
        storedBeforeTheAssistant,
      ),
    ).toEqual(ok("Listen"));
  });

  it("reads back the piece mode", () => {
    const settings: Settings.Settings = {
      ...Settings.default_,
      pieceMode: "Learn",
    };
    expect(parse(Settings.schema, Settings.encode(settings))).toEqual(
      ok(settings),
    );
  });

  describe("Settings.Assistant.isReady", () => {
    it("is false while the assistant is off, even with a server and model", () => {
      expect(
        Assistant.isReady({
          enabled: false,
          serverUrl: "/ollama",
          username: "",
          model: "small",
          fillNewPieces: true,
        }),
      ).toEqual(false);
    });

    it("is false without a model", () => {
      expect(
        Assistant.isReady({
          enabled: true,
          serverUrl: "/ollama",
          username: "",
          model: "",
          fillNewPieces: true,
        }),
      ).toEqual(false);
    });
  });
});
