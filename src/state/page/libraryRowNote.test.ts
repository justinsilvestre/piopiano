import type { Status } from "#state/assistant/status.ts";
import * as RowNote from "#state/page/libraryRowNote.ts";

function noteFor(
  assistantReady: boolean,
  status: Status | undefined,
  hasFilledDetails: boolean,
): RowNote.Note {
  return RowNote.which({ assistantReady, status, hasFilledDetails });
}

describe("Page.LibraryRowNote", () => {
  describe("which", () => {
    it("says the assistant is filling in while it reads the file", () => {
      expect(
        noteFor(true, { kind: "Reading", value: "FillIn" }, false),
      ).toEqual({ kind: "Filling" });
    });

    it("offers a retry when filling in failed and the assistant is ready", () => {
      expect(noteFor(true, { kind: "Failed", value: "FillIn" }, false)).toEqual(
        {
          kind: "CouldNotFill",
          canRetry: true,
        },
      );
    });

    it("offers no retry when filling in failed and the assistant is not ready", () => {
      expect(
        noteFor(false, { kind: "Failed", value: "FillIn" }, false),
      ).toEqual({ kind: "CouldNotFill", canRetry: false });
    });

    it("asks for a review when details were filled in and nothing else is going on", () => {
      expect(noteFor(true, undefined, true)).toEqual({ kind: "NeedsReview" });
    });

    it("shows the progress over the review while filling in", () => {
      expect(noteFor(true, { kind: "Reading", value: "FillIn" }, true)).toEqual(
        {
          kind: "Filling",
        },
      );
    });

    it("says nothing when there is nothing to report", () => {
      expect(noteFor(true, undefined, false)).toEqual({ kind: "NoNote" });
    });

    it("ignores a failed question put to the assistant while editing", () => {
      expect(
        noteFor(true, { kind: "Failed", value: "Propose" }, false),
      ).toEqual({ kind: "NoNote" });
    });
  });
});
