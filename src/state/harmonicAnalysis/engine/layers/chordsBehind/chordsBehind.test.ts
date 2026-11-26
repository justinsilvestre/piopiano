import { describe, expect, it } from "vitest";
import { detourOf } from "#state/harmonicAnalysis/detour.ts";
import { dependenceOf } from "#state/harmonicAnalysis/engine/dependence.ts";
import type { Snapshot } from "#state/harmonicAnalysis/engine/engine.ts";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import {
  type ChordHypothesis,
  isLive,
  isOfferedBehind,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  type BehindRule,
  chordsBehind,
} from "#state/harmonicAnalysis/engine/layers/chordsBehind/chordsBehind.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { nameOf } from "#state/harmonicAnalysis/engine/observations/pitch.ts";
import { likelihoodsAmong } from "#state/harmonicAnalysis/engine/ranking/likelihood.ts";
import { Revision } from "#state/harmonicAnalysis/engine/revision.ts";
import type { Chord } from "#state/harmonicAnalysis/patterns/chord.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** I in C major for a measure, then F and A over F for half a measure. */
const passage: readonly TestEvent[] = [
  {
    at: 0,
    notes: [left("C3", 1), right("E4", 1), right("G4", 1), right("C5", 1)],
  },
  { at: 1, notes: [left("F3", 0.5), right("A4", 0.5), right("F5", 0.5)] },
];

const LEADER = "chord:1:F";
const C_MAJOR = { tonic: { letter: "C", alter: 0 }, mode: "Major" } as const;

/** A rule that offers the given chord behind every F-major triad, ending where given. */
const ruleOffering = (offered: Chord, end?: number): BehindRule => ({
  name: "test",
  offerOf: (_heard, leader) =>
    leader.chord.root.letter === "F"
      ? {
          chord: offered,
          reason: { condition: "Test.", isMet: true, noteIds: [] },
        }
      : undefined,
  endOf: () => end,
});

const lastSnapshot = () => snapshotsOf(passage).at(-1) as Snapshot;

/**
 * The chords the rules given offer behind others at the end of the passage, with the leader given, and the chord ranking with them.
 * The engine's own rules' chords are left out, so that the chords given are not one with theirs.
 */
function offeredAtEnd(
  rules: BehindRule | readonly BehindRule[],
  leader: (chord: ChordHypothesis) => ChordHypothesis = (each) => each,
) {
  const snapshot = lastSnapshot();
  const hypotheses = new Revision(
    new Map(
      [...snapshot.hypotheses].filter(([, each]) => !isOfferedBehind(each)),
    ),
  );
  const found = hypotheses.get(LEADER) as ChordHypothesis;
  hypotheses.set(LEADER, leader(found));
  const ranked = snapshot.rankings.Chord;
  if (ranked === undefined) throw new Error("No chord ranking.");
  const ranking = {
    ...ranked,
    alternatives: ranked.alternatives.filter((each) => hypotheses.has(each.id)),
  };
  const offered = chordsBehind(
    snapshot.heard,
    hypotheses,
    ranking,
    C_MAJOR,
    [rules].flat(),
    () => false,
  );
  return { ...offered, hypotheses, snapshot };
}

/** The ids of the notes struck at the passage's last event with the pitch names given. */
const idsOf = (names: readonly string[]) =>
  lastSnapshot()
    .heard.notes.filter(
      (note) => note.eventIndex === 1 && names.includes(nameOf(note.spelling)),
    )
    .map((note) => note.id);

const companionOf = (chords: readonly ChordHypothesis[]) =>
  chords.find(
    (each) => each.behind?.leaderId === LEADER && each.behind.rule === "test",
  );

describe("chordsBehind", () => {
  it("offers the rule's chord behind a chord the ranking prefers", () => {
    const { chords } = offeredAtEnd(ruleOffering(chord("D", "Minor")));
    expect(companionOf(chords)?.chord).toEqual(chord("D", "Minor"));
  });

  it("rests the chord offered on its leader", () => {
    const { chords } = offeredAtEnd(ruleOffering(chord("D", "Minor")));
    expect(companionOf(chords)?.restsOn).toEqual([LEADER]);
  });

  it("names the chord offered over the bass the leader is heard over", () => {
    const { chords } = offeredAtEnd(ruleOffering(chord("D", "Minor")));
    expect(companionOf(chords)?.basses.map((each) => each.member)).toEqual([1]);
  });

  it("holds only the members of its own chord heard within its span", () => {
    const { chords } = offeredAtEnd(ruleOffering(chord("A", "Minor")));
    expect(companionOf(chords)?.memberIds).toEqual(idsOf(["A"]));
  });

  it("ranks the chord offered one halving behind its leader", () => {
    const { chords, ranking } = offeredAtEnd(ruleOffering(chord("D", "Minor")));
    const id = companionOf(chords)?.id;
    expect(ranking.alternatives.find((each) => each.id === id)?.shortfall).toBe(
      1,
    );
  });

  it("leaves the best path of chords as it was", () => {
    const { ranking, snapshot } = offeredAtEnd(
      ruleOffering(chord("D", "Minor")),
    );
    expect(ranking.best).toEqual(snapshot.rankings.Chord?.best);
  });

  it("makes the chord offered half as likely as its leader", () => {
    const { chords, ranking, hypotheses } = offeredAtEnd(
      ruleOffering(chord("D", "Minor")),
    );
    for (const each of chords) hypotheses.set(each.id, each);
    const likelihoods = likelihoodsAmong(hypotheses, { Chord: ranking });
    expect(likelihoods.get(companionOf(chords)?.id ?? "")).toBe(0.5);
  });

  it("ends the chord offered where its rule says it stops holding", () => {
    const { chords } = offeredAtEnd(ruleOffering(chord("D", "Minor"), 2));
    expect(companionOf(chords)?.end).toBe(2);
  });

  it("offers no chord where it would only begin where it ends", () => {
    const { chords } = offeredAtEnd(ruleOffering(chord("D", "Minor"), 1));
    expect(companionOf(chords)?.status ?? "Closed").toBe("Closed");
  });

  it("offers no copy of a chord already heard from the same start", () => {
    const { chords } = offeredAtEnd(ruleOffering(chord("F")));
    expect(companionOf(chords)).toBeUndefined();
  });

  describe("where the same chord from the same start was heard as a chord of its own", () => {
    /** The chords offered at the end of the passage where D minor was heard from the leader's start as a chord of its own, with the status given. */
    const offeredBeside = (status: ChordHypothesis["status"]) => {
      const snapshot = lastSnapshot();
      const hypotheses = new Revision(snapshot.hypotheses);
      const leader = hypotheses.get(LEADER) as ChordHypothesis;
      const own = { ...leader, id: "chord:1:Dm", chord: chord("D", "Minor") };
      hypotheses.set(own.id, { ...own, status });
      const ranking = snapshot.rankings.Chord;
      if (ranking === undefined) throw new Error("No chord ranking.");
      return chordsBehind(
        snapshot.heard,
        hypotheses,
        ranking,
        C_MAJOR,
        [ruleOffering(chord("D", "Minor"))],
        () => false,
      ).chords;
    };

    it("offers no copy while that chord is live", () => {
      expect(companionOf(offeredBeside("Ended"))).toBeUndefined();
    });

    it("offers the chord once the ranking has set that chord aside", () => {
      expect(companionOf(offeredBeside("Unlikely"))?.chord).toEqual(
        chord("D", "Minor"),
      );
    });
  });

  it("offers what the rule offers behind a leader from where it was opened, where it is now heard from an earlier event", () => {
    const fromOpening: BehindRule = {
      ...ruleOffering(chord("D", "Minor")),
      offerOf: (heard, leader, ...rest) =>
        leader.start === 1
          ? ruleOffering(chord("D", "Minor")).offerOf(heard, leader, ...rest)
          : undefined,
    };
    const { chords } = offeredAtEnd(fromOpening, (each) => ({
      ...each,
      start: 0,
      openedAt: 1,
    }));
    expect(companionOf(chords)?.start).toBe(1);
  });

  it("offers a chord whose own reading from the same start the ranking has set aside", () => {
    const { chords } = offeredAtEnd(ruleOffering(chord("D", "Minor")));
    const offered = companionOf(chords) as ChordHypothesis;
    const after = offeredAtEnd(ruleOffering(chord("D", "Minor")));
    const leader = after.hypotheses.get(LEADER) as ChordHypothesis;
    after.hypotheses.set(offered.id, { ...offered, status: "Closed" });
    after.hypotheses.set("chord:1:Dm", {
      ...leader,
      id: "chord:1:Dm",
      chord: chord("D", "Minor"),
      status: "Unlikely",
    });
    const again = chordsBehind(
      after.snapshot.heard,
      after.hypotheses,
      after.ranking,
      C_MAJOR,
      [ruleOffering(chord("D", "Minor"))],
      () => false,
    );
    expect(isLive(companionOf(again.chords) as ChordHypothesis)).toBe(true);
  });
});

describe("chordsBehind, where two rules offer the same chord from the same start", () => {
  const twoRules = (ends: readonly [number?, number?] = []) => [
    ruleOffering(chord("D", "Minor"), ends[0]),
    { ...ruleOffering(chord("D", "Minor"), ends[1]), name: "other" },
  ];

  it("offers one chord", () => {
    expect(offeredAtEnd(twoRules()).chords).toHaveLength(1);
  });

  it("lists both rules as its reasons", () => {
    const [offered] = offeredAtEnd(twoRules()).chords;
    expect(offered?.behind?.reasons.map((each) => each.rule)).toEqual([
      "test",
      "other",
    ]);
  });

  it("keeps it offered while one rule still has it hold", () => {
    const [offered] = offeredAtEnd(twoRules([1, undefined])).chords;
    expect(offered && isLive(offered)).toBe(true);
  });

  it("holds it up to the end of the rule that still has it hold", () => {
    const [offered] = offeredAtEnd(twoRules([1, undefined])).chords;
    expect(offered?.end).toBe(2);
  });
});

describe("chordsBehind, once its leader no longer stands", () => {
  const rule = (end?: number, namedByItsRoot?: boolean): BehindRule => ({
    ...ruleOffering(chord("D", "Minor"), end),
    ...(namedByItsRoot === undefined ? {} : { namedByItsRoot }),
  });

  /** The chord offered by the rule, worked out again once its leader has the status and end given, as the chord given. */
  const offeredAfterLeader = (
    status: ChordHypothesis["status"],
    {
      end,
      as,
      namedByItsRoot,
      leaderEnd,
    }: Readonly<{
      end?: number;
      as?: Chord;
      namedByItsRoot?: boolean;
      leaderEnd?: number;
    }> = {},
  ) => {
    const { chords } = offeredAtEnd(rule(end, namedByItsRoot));
    const offered = companionOf(chords) as ChordHypothesis;
    const after = offeredAtEnd(rule(end, namedByItsRoot), (each) => ({
      ...each,
      status,
      ...(leaderEnd === undefined ? {} : { end: leaderEnd }),
    }));
    after.hypotheses.set(offered.id, {
      ...offered,
      chord: as ?? offered.chord,
    });
    const again = chordsBehind(
      after.snapshot.heard,
      after.hypotheses,
      after.ranking,
      C_MAJOR,
      [rule(end, namedByItsRoot)],
      () => false,
    );
    return { chord: companionOf(again.chords), ranking: again.ranking };
  };

  it("keeps the chord offered where its leader is set aside", () => {
    const offered = offeredAfterLeader("Unlikely").chord;
    expect(offered && isLive(offered)).toBe(true);
  });

  it("keeps the chord offered where its leader is closed", () => {
    const offered = offeredAfterLeader("Closed").chord;
    expect(offered && isLive(offered)).toBe(true);
  });

  it("makes the chord offered need none of what it rests on", () => {
    const offered = companionOf(offeredAtEnd(rule()).chords);
    expect(offered && dependenceOf(offered)).toBe("Suggested");
  });

  it("ranks the chord offered at the margin where its leader no longer stands", () => {
    const { chord: offered, ranking } = offeredAfterLeader("Unlikely");
    expect(
      ranking.alternatives.find((each) => each.id === offered?.id)?.shortfall,
    ).toBe(ranking.margin);
  });

  it("ends the chord offered where its rule says it stops holding", () => {
    expect(offeredAfterLeader("Unlikely", { end: 2 }).chord?.end).toBe(2);
  });

  it("closes the chord offered where the best path takes the same chord", () => {
    expect(
      offeredAfterLeader("Unlikely", { as: chord("F") }).chord?.status,
    ).toBe("Closed");
  });

  it("keeps the chord offered where the best path takes another chord on its root", () => {
    const offered = offeredAfterLeader("Unlikely", {
      as: chord("F", "Minor"),
    }).chord;
    expect(offered && isLive(offered)).toBe(true);
  });

  it("closes the chord offered where the best path takes a chord on its root that holds its triad, for a rule named by its root", () => {
    expect(
      offeredAfterLeader("Unlikely", {
        as: chord("F", "DominantSeventh"),
        namedByItsRoot: true,
      }).chord?.status,
    ).toBe("Closed");
  });

  it("keeps the chord offered where the best path takes a triad of another kind on its root, for a rule named by its root", () => {
    const offered = offeredAfterLeader("Unlikely", {
      as: chord("F", "Minor"),
      namedByItsRoot: true,
    }).chord;
    expect(offered && isLive(offered)).toBe(true);
  });

  it("ends the chord offered no later than its leader, where the rule's end is the leader's", () => {
    expect(offeredAfterLeader("Unlikely", { leaderEnd: 2 }).chord?.end).toBe(2);
  });
});

describe("chordsBehind, where the leader ends before the rule's end", () => {
  /** I, IV and V in C major, a measure each, then I again. */
  const progression: readonly TestEvent[] = [
    { at: 0, notes: [left("C3", 1), right("E4", 1), right("G4", 1)] },
    { at: 1, notes: [left("F3", 1), right("A4", 1), right("C5", 1)] },
    { at: 2, notes: [left("G3", 1), right("B4", 1), right("D5", 1)] },
    { at: 3, notes: [left("C3", 1), right("E4", 1), right("G4", 1)] },
  ];

  /**
   * The chord offered behind IV at the end of the progression by a rule offering D minor up to the fourth event, whose end is its own or its leader's,
   * with D minor heard from IV's start as a chord of its own up to the event given, if any.
   */
  const offeredPastLeader = (endsOnItsOwn: boolean, ownEnd?: number) => {
    const snapshot = snapshotsOf(progression).at(-1) as Snapshot;
    const hypotheses = new Revision(snapshot.hypotheses);
    const leader = hypotheses.get(LEADER) as ChordHypothesis;
    if (ownEnd !== undefined)
      hypotheses.set("chord:1:Dm", {
        ...leader,
        id: "chord:1:Dm",
        chord: chord("D", "Minor"),
        status: "Ended",
        end: ownEnd,
      });
    const ranking = snapshot.rankings.Chord;
    if (ranking === undefined) throw new Error("No chord ranking.");
    const rule = { ...ruleOffering(chord("D", "Minor"), 3), endsOnItsOwn };
    return companionOf(
      chordsBehind(
        snapshot.heard,
        hypotheses,
        ranking,
        C_MAJOR,
        [rule],
        () => false,
      ).chords,
    );
  };

  it("ends the chord offered with its leader where the rule's end is the leader's", () => {
    expect(offeredPastLeader(false)?.end).toBe(2);
  });

  it("holds the chord offered behind the chord preferred next up to its own end", () => {
    expect(offeredPastLeader(true)?.end).toBe(3);
  });

  it("changes the chord offered's bass where the chord preferred next begins", () => {
    expect(offeredPastLeader(true)?.basses.map((each) => each.from)).toEqual([
      1, 2,
    ]);
  });

  it("offers the chord beside its own reading from the same start where that reading ends sooner", () => {
    expect(offeredPastLeader(true, 2)?.chord).toEqual(chord("D", "Minor"));
  });

  it("offers no copy beside its own reading from the same start where that reading lasts as long", () => {
    expect(offeredPastLeader(true, 3)).toBeUndefined();
  });

  /** The end of the chord given, offered behind IV up to the fourth event by a rule that hears its end on its own. */
  const endPastLeaderOf = (offered: Chord) => {
    const snapshot = snapshotsOf(progression).at(-1) as Snapshot;
    const ranking = snapshot.rankings.Chord;
    if (ranking === undefined) throw new Error("No chord ranking.");
    const rule = { ...ruleOffering(offered, 3), endsOnItsOwn: true };
    const { chords } = chordsBehind(
      snapshot.heard,
      new Revision(snapshot.hypotheses),
      ranking,
      C_MAJOR,
      [rule],
      () => false,
    );
    return companionOf(chords)?.end;
  };

  it("ends the chord offered where the chord preferred next stands on its root and holds its triad", () => {
    expect(endPastLeaderOf(chord("G", "DominantSeventh"))).toBe(2);
  });

  it("holds the chord offered behind a triad of another kind on its root, preferred next", () => {
    expect(endPastLeaderOf(chord("G", "Minor"))).toBe(3);
  });

  describe("where the ranking keeps the leader behind the best path", () => {
    /** The chords offered at the end, with the leader moved off the best path to the shortfall given. */
    const offeredBehindAlternative = (
      shortfall: number,
      tiedBehind: ReadonlySet<string> = new Set(),
      leader: (chord: ChordHypothesis) => ChordHypothesis = (each) => each,
    ) => {
      const snapshot = lastSnapshot();
      const ranking = snapshot.rankings.Chord;
      if (ranking === undefined) throw new Error("No chord ranking.");
      const best = ranking.best.filter((each) => each.id !== LEADER);
      const hypotheses = new Revision(snapshot.hypotheses);
      hypotheses.set(LEADER, leader(hypotheses.get(LEADER) as ChordHypothesis));
      return chordsBehind(
        snapshot.heard,
        hypotheses,
        {
          ...ranking,
          best,
          alternatives: [
            { id: LEADER, shortfall, detour: detourOf(best, ranking.best) },
          ],
        },
        C_MAJOR,
        [ruleOffering(chord("D", "Minor"))],
        () => false,
        tiedBehind,
      );
    };

    it("offers the rule's chord behind it", () => {
      expect(companionOf(offeredBehindAlternative(1).chords)?.chord).toEqual(
        chord("D", "Minor"),
      );
    });

    it("ranks the chord offered one halving behind it", () => {
      const { chords, ranking } = offeredBehindAlternative(1);
      const id = companionOf(chords)?.id;
      expect(
        ranking.alternatives.find((each) => each.id === id)?.shortfall,
      ).toBe(2);
    });

    it("names the chord offered over the bass the best path holds, not its leader's", () => {
      const overA = (each: ChordHypothesis) => ({
        ...each,
        basses: each.basses.map((stretch) => ({
          ...stretch,
          noteId: idsOf(["A"])[0],
        })),
      });
      const { chords } = offeredBehindAlternative(1, new Set(), overA);
      expect(companionOf(chords)?.basses.map((each) => each.member)).toEqual([
        1,
      ]);
    });

    it("offers nothing behind it where the chord offered would fall past the margin", () => {
      expect(companionOf(offeredBehindAlternative(1.5).chords)).toBeUndefined();
    });

    it("offers the rule's chord behind it where it ties with a reading of its root", () => {
      expect(
        companionOf(offeredBehindAlternative(1.5, new Set([LEADER])).chords)
          ?.chord,
      ).toEqual(chord("D", "Minor"));
    });
  });
});
