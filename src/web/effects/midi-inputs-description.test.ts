import { describe, expect, it } from "vitest";
import {
  describeMidiInputs,
  type InputAttachment,
  type ListedInput,
} from "#web/effects/midi-inputs-description.ts";

const handler = () => {};

function piano(overrides: Partial<ListedInput> = {}): ListedInput {
  return {
    id: "piano",
    name: "Piano",
    state: "connected",
    connection: "open",
    onmidimessage: handler,
    ...overrides,
  };
}

function attachedTo(port: ListedInput): Map<string, InputAttachment> {
  return new Map([[port.id, { port, handler }]]);
}

describe("describeMidiInputs", () => {
  describe("when the listed input is the one the app attached its handler to", () => {
    it("says so", () => {
      const input = piano();
      expect(describeMidiInputs([input], attachedTo(input), "piano")).toEqual([
        "Piano (piano) connected open, listening: same object, handler attached",
      ]);
    });
  });

  describe("when the browser lists a new object for an input", () => {
    it("says the object is new", () => {
      expect(
        describeMidiInputs([piano()], attachedTo(piano()), undefined)[0],
      ).toContain("new object");
    });
  });

  describe("when the input no longer has the app's handler", () => {
    it("says the handler is missing", () => {
      const input = piano();
      const attached = attachedTo(input);
      input.onmidimessage = null;
      expect(describeMidiInputs([input], attached, undefined)[0]).toContain(
        "handler missing",
      );
    });
  });

  describe("when an input the app attached to is no longer listed", () => {
    it("says so", () => {
      expect(describeMidiInputs([], attachedTo(piano()), undefined)).toEqual([
        "piano: no longer listed",
      ]);
    });
  });
});
