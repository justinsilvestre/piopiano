import { describe, expect, it } from "vitest";
import { injectElmTrace } from "./elm-trace-plugin";

const compiled = [
  "function _Debug_toString(value)",
  "{ return value; }",
  "function sendToApp(msg, viewMetadata)",
  "{",
  "\t\tvar pair = A2(update, msg, model);",
  "}",
].join("\n");

describe("injectElmTrace", () => {
  it("calls the trace hook after each update", () => {
    expect(injectElmTrace(compiled)).toContain(
      "var pair = A2(update, msg, model);\n\t\tglobalThis.__piopianoElmTrace?.(msg, pair.a, _Debug_toString);",
    );
  });

  describe("when the code has no debug printer, as in an optimized build", () => {
    it("leaves it alone", () => {
      expect(
        injectElmTrace(
          compiled.replace("_Debug_toString", "_Debug_toString_UNUSED"),
        ),
      ).toBeNull();
    });
  });

  describe("when the code has no update loop", () => {
    it("leaves it alone", () => {
      expect(injectElmTrace("function _Debug_toString(value) {}")).toBeNull();
    });
  });
});
