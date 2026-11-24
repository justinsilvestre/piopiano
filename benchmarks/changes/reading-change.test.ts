import { describe, expect, it } from "vitest";
import { cadencePartingOf, changeOf } from "./reading-change";

describe("changeOf", () => {
  it("finds no change between the same partings", () => {
    expect(changeOf("Dropped", "Dropped")).toBeUndefined();
  });

  it("calls a reading offered before and not after lost", () => {
    expect(changeOf("NotPreferred", "Dropped")).toBe("Lost");
  });

  it("calls a reading preferred before and only offered after weakened", () => {
    expect(changeOf("Preferred", "NotPreferred")).toBe("Weakened");
  });

  it("calls a reading offered after and not before gained", () => {
    expect(changeOf("NeverOffered", "Preferred")).toBe("Gained");
  });

  it("calls a reading only offered before and preferred after strengthened", () => {
    expect(changeOf("NotPreferred", "Preferred")).toBe("Strengthened");
  });

  it("calls a reading never offered before and dropped after offered at the time only", () => {
    expect(changeOf("NeverOffered", "Dropped")).toBe("OfferedAtTheTimeOnly");
  });

  it("calls a reading dropped before and never offered after no longer offered at the time", () => {
    expect(changeOf("Dropped", "NeverOffered")).toBe(
      "NoLongerOfferedAtTheTime",
    );
  });
});

describe("cadencePartingOf", () => {
  it("takes a cadence named in hindsight as offered and not preferred", () => {
    expect(cadencePartingOf("SetAside", "Named")).toBe("NotPreferred");
  });

  it("takes a cadence named at the time and set aside in hindsight as dropped", () => {
    expect(cadencePartingOf("Named", "SetAside")).toBe("Dropped");
  });

  it("takes a cadence of another kind at the time as never offered", () => {
    expect(cadencePartingOf("OtherKind", "SetAside")).toBe("NeverOffered");
  });
});
