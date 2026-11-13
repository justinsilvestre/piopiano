import * as D from "#core/decode.ts";
import { ok } from "#core/result.ts";
import * as Assistant from "#state/settings/assistant.ts";
import * as Settings from "#state/settings.ts";

const storedBeforeTheAssistant =
  '{"soundOutput": "synth", "preferredInputs": [], "hearOwnNotes": false, "appearance": "system"}';

describe("Settings", () => {
  it("reads settings stored before the assistant existed as having it turned off", () => {
    expect(
      D.decodeString(
        D.map((settings) => settings.assistant, Settings.decoder),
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
    expect(D.decodeValue(Settings.decoder, Settings.encode(settings))).toEqual(
      ok(settings),
    );
  });

  it("reads settings stored before the Home list choice as recently practiced", () => {
    expect(
      D.decodeString(
        D.map((settings) => settings.homeList, Settings.decoder),
        storedBeforeTheAssistant,
      ),
    ).toEqual(ok("RecentlyPracticed"));
  });

  it("reads settings stored before the suggestion grade as worked out", () => {
    expect(
      D.decodeString(
        D.map((settings) => settings.suggestionGrade, Settings.decoder),
        storedBeforeTheAssistant,
      ),
    ).toEqual(ok({ kind: "WorkedOut" }));
  });

  it("reads an unknown suggestion grade as worked out", () => {
    expect(
      D.decodeString(
        D.map((settings) => settings.suggestionGrade, Settings.decoder),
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
    expect(D.decodeValue(Settings.decoder, Settings.encode(settings))).toEqual(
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
