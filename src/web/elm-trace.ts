import { clip } from "#web/diagnostics-log.ts";

/** The global function through which development builds report each message Elm handles. */
export const ELM_TRACE_HOOK = "__piopianoElmTrace";

/** A value from Elm's compiled code, where custom type variants carry their name in `$` and their arguments in `a`, `b`, `c`. */
type ElmValue = { $?: string; a?: unknown; c?: unknown; state?: unknown };
type Print = (value: unknown) => string;

/** Top-level messages too frequent to keep, or already in the log as messages from the bridges. */
function isWorthRecording(msg: ElmValue): boolean {
  if (msg.$ === "Tick") return false;
  return !(
    msg.$ === "BridgeEvent" && (msg.a as ElmValue | undefined)?.$ === "Ok"
  );
}

/**
 * Records the messages the Elm app handles and describes its latest model on request.
 * Expects the values Elm's debugger passes along: each app message wrapped in `UserMsg`,
 * and the app's model inside the debugger's `state`.
 */
export function createElmTrace(
  record: (kind: string, detail: string) => void,
  maxLength: number,
) {
  let latest: { model: unknown; print: Print } | null = null;
  return {
    observe(debuggerMsg: ElmValue, debuggerModel: ElmValue, print: Print) {
      latest = { model: appModel(debuggerModel.state as ElmValue), print };
      const msg =
        debuggerMsg.$ === "UserMsg" ? (debuggerMsg.a as ElmValue) : undefined;
      if (msg && isWorthRecording(msg))
        record("elm msg", clip(print(msg), maxLength));
    },
    describeModel(): string[] {
      if (!latest) return ["(no Elm messages observed)"];
      const { model, print } = latest;
      return Object.entries(model ?? {}).flatMap(([field, value]) =>
        isRecord(value)
          ? Object.entries(value).map(
              ([inner, innerValue]) =>
                `${field}.${inner} = ${clip(print(innerValue), maxLength)}`,
            )
          : [`${field} = ${clip(print(value), maxLength)}`],
      );
    },
  };
}

/** Tells Elm records apart from other values, which in compiled code are either primitives or objects tagged with `$`. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !("$" in value);
}

function appModel(state: ElmValue | undefined): unknown {
  return state?.$ === "Running" ? state.a : state?.c;
}
