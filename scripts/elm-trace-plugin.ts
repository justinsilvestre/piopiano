import type { Plugin } from "vite";
import { ELM_TRACE_HOOK } from "../src/web/elm-trace.ts";

/** The line in Elm's compiled runtime that applies a message to the model. */
const UPDATE_LINE = "var pair = A2(update, msg, model);";
const DEBUG_PRINTER = "_Debug_toString";

/**
 * Has the development server pass each message Elm handles, the resulting model, and Elm's debug printer
 * to a global function, so that feedback reports can include them.
 */
export function elmTracePlugin(): Plugin {
  return {
    name: "piopiano-elm-trace",
    apply: "serve",
    transform(code, id) {
      if (!/\.elm(\?|$)/.test(id)) return;
      const traced = injectElmTrace(code);
      if (traced === null)
        this.warn(
          "Elm's update loop was not found; feedback reports will lack Elm messages.",
        );
      return traced ?? undefined;
    },
  };
}

/** Adds a call to the trace hook after each update, or returns null when the code lacks the update loop or the debug printer. */
export function injectElmTrace(code: string): string | null {
  if (
    !code.includes(UPDATE_LINE) ||
    !code.includes(`function ${DEBUG_PRINTER}(`)
  )
    return null;
  return code.replace(
    UPDATE_LINE,
    `${UPDATE_LINE}\n\t\tglobalThis.${ELM_TRACE_HOOK}?.(msg, pair.a, ${DEBUG_PRINTER});`,
  );
}
