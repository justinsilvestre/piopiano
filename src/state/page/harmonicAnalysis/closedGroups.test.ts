import { describe, expect, it } from "vitest";
import type { MusicalEvent } from "#state/harmonicAnalysis/analysis.ts";
import { because, emerged, from } from "#state/harmonicAnalysis/authoring.ts";
import {
  closingCadenceKindOf,
  endOf,
  withClosedEnds,
} from "#state/page/harmonicAnalysis/closedGroups.ts";
import {
  groupHeard,
  groupsAnalysis,
  groupsShown,
} from "#state/page/harmonicAnalysis/groupsForTest.ts";

describe("endOf", () => {
  it("gives a group still going on the end of the cadence that closes it", () => {
    expect(endOf(groupsAnalysis, 0, groupHeard("from-beat-2"))).toBe(1);
  });

  it("gives a group closed by another cadence that cadence's end", () => {
    expect(endOf(groupsAnalysis, 0, groupHeard("to-the-pac"))).toBe(0.5);
  });
});

describe("closingCadenceKindOf", () => {
  it("names the kind of cadence a group closes with", () => {
    expect(
      closingCadenceKindOf(
        groupsAnalysis,
        0,
        groupHeard("from-beat-1").hypothesis,
      ),
    ).toBe("half cadence");
  });

  it("names nothing for a reading that is not a group closed by a cadence", () => {
    const { hypothesis } = groupHeard("from-beat-1");
    expect(
      closingCadenceKindOf(groupsAnalysis, 0, {
        ...hypothesis,
        pattern: undefined,
      }),
    ).toBeUndefined();
  });

  it("names nothing where cadences of different kinds are as likely", () => {
    const toEither = {
      ...groupHeard("from-beat-1").hypothesis,
      id: "to-either",
      dependsOn: ["hc", "pac"],
    };
    const event = groupsAnalysis.events[0] as MusicalEvent;
    const passage = {
      ...groupsAnalysis,
      hypotheses: [...groupsAnalysis.hypotheses, toEither],
      events: [
        {
          ...event,
          revisions: [
            ...event.revisions,
            emerged("to-either", from(1, 1), because("Continuity", 0.6, "")),
          ],
        },
      ],
    };
    expect(closingCadenceKindOf(passage, 0, toEither)).toBeUndefined();
  });
});

describe("withClosedEnds", () => {
  const closed = (id: string) =>
    withClosedEnds(groupsAnalysis, 0, groupsShown()).find(
      (bar) => bar.belief.hypothesis.id === id,
    );

  it("draws a group closed by a cadence up to the end of that cadence", () => {
    expect(closed("from-beat-1")?.belief.span.end).toBe(1);
  });

  it("says that the group is closed, for its firm edge", () => {
    expect(closed("from-beat-1")?.isClosed).toBe(true);
  });
});
