import { describe, expect, it } from "vitest";
import { createElmTrace } from "#web/elm-trace.ts";

const print = (value: unknown) => JSON.stringify(value);
const running = (model: unknown) => ({ state: { $: "Running", a: model } });

function setUpTrace(maxLength = 100) {
  const recorded: string[] = [];
  const trace = createElmTrace(
    (kind, detail) => recorded.push(`${kind}: ${detail}`),
    maxLength,
  );
  return { trace, recorded };
}

describe("createElmTrace", () => {
  it("records the app's own messages", () => {
    const { trace, recorded } = setUpTrace();
    trace.observe(
      { $: "UserMsg", a: { $: "NoticeDismissed" } },
      running({}),
      print,
    );
    expect(recorded).toEqual(['elm msg: {"$":"NoticeDismissed"}']);
  });

  it("skips the debugger's own messages", () => {
    const { trace, recorded } = setUpTrace();
    trace.observe({ $: "Jump", a: 3 }, running({}), print);
    expect(recorded).toEqual([]);
  });

  it("skips the clock's tick", () => {
    const { trace, recorded } = setUpTrace();
    trace.observe({ $: "UserMsg", a: { $: "Tick", a: 0 } }, running({}), print);
    expect(recorded).toEqual([]);
  });

  it("skips bridge events that decoded, since the log already has them", () => {
    const { trace, recorded } = setUpTrace();
    const event = { $: "BridgeEvent", a: { $: "Ok", a: {} } };
    trace.observe({ $: "UserMsg", a: event }, running({}), print);
    expect(recorded).toEqual([]);
  });

  it("records bridge events that failed to decode", () => {
    const { trace, recorded } = setUpTrace();
    const event = { $: "BridgeEvent", a: { $: "Err", a: "bad" } };
    trace.observe({ $: "UserMsg", a: event }, running({}), print);
    expect(recorded).toHaveLength(1);
  });

  it("shortens long messages", () => {
    const { trace, recorded } = setUpTrace(10);
    trace.observe(
      { $: "UserMsg", a: { $: "NoticeDismissed" } },
      running({}),
      print,
    );
    expect(recorded[0]).toBe('elm msg: {"$":"Not…');
  });

  describe("describeModel", () => {
    it("lists each field of the latest model", () => {
      const { trace } = setUpTrace();
      trace.observe(
        { $: "Jump" },
        running({ route: "Scales", isDev: true }),
        print,
      );
      expect(trace.describeModel()).toEqual([
        'route = "Scales"',
        "isDev = true",
      ]);
    });

    it("lists the fields of a nested record separately", () => {
      const { trace } = setUpTrace();
      trace.observe(
        { $: "Jump" },
        running({ session: { heldKeys: [60] } }),
        print,
      );
      expect(trace.describeModel()).toEqual(["session.heldKeys = [60]"]);
    });

    it("reads the model while the debugger is paused", () => {
      const { trace } = setUpTrace();
      const paused = { state: { $: "Paused", a: 0, b: {}, c: { route: 1 } } };
      trace.observe({ $: "Jump" }, paused, print);
      expect(trace.describeModel()).toEqual(["route = 1"]);
    });

    it("says when no message has arrived yet", () => {
      expect(setUpTrace().trace.describeModel()).toEqual([
        "(no Elm messages observed)",
      ]);
    });
  });
});
