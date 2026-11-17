import { describe, expect, it } from "vitest";
import { snapshotsOf } from "#state/harmonicAnalysis/engine/engineForTest.ts";
import type {
  TestEvent,
  TestNote,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** The confirmed embellishing tones once the whole passage is heard, as "role at MIDI pitch". */
function confirmedIn(events: readonly TestEvent[]): readonly string[] {
  const snapshot = snapshotsOf(events).at(-1);
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((hypothesis) =>
    hypothesis.kind === "Embellishment" && hypothesis.status === "Ended"
      ? [`${hypothesis.role} at ${hypothesis.beforeMidi}`]
      : [],
  );
}

/** The labels of the embellishing-tone hypotheses about the note with the given id, live or not, after the given event. */
function rolesOfNoteAt(
  events: readonly TestEvent[],
  eventIndex: number,
  noteId: number,
): readonly string[] {
  const snapshot = snapshotsOf(events)[eventIndex];
  return [...(snapshot?.hypotheses.values() ?? [])].flatMap((hypothesis) =>
    hypothesis.kind === "Embellishment" && hypothesis.noteId === noteId
      ? [hypothesis.label]
      : [],
  );
}

/** C and E over a C in the bass, then an F left by leap down to C. The F is note 3. */
const escaping: readonly TestEvent[] = [
  { at: 0, notes: [left("C3", 1), right("C5", 0.25)] },
  { at: 0.25, notes: [right("E5", 0.25)] },
  { at: 0.5, notes: [right("F5", 0.25)] },
  { at: 0.75, notes: [right("C5", 0.25)] },
];

describe("embellishing tones heard by the engine", () => {
  it("open a note reached by step as a passing tone and a neighbor tone only, while the note after it is unheard", () => {
    expect(rolesOfNoteAt(escaping, 2, 3)).toEqual(["P", "N"]);
  });

  it("name a note reached by step and left by leap an escape tone in its claim as in its label", () => {
    const snapshot = snapshotsOf(escaping).at(-1);
    const escapeTone = snapshot?.hypotheses.get("melody:3:IncompleteNeighbor");
    expect([escapeTone?.label, escapeTone?.claim]).toEqual([
      "ET",
      "The F in measure 1, beat 3 is an escape tone, reached by step from E.",
    ]);
  });

  it("hears an F struck again over a C chord, falling to E, as a suspension", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("F3", 0.5), right("A4", 0.5), right("F5", 0.5)] },
      { at: 0.5, notes: [left("C3", 1), right("G4", 1), right("F5", 0.25)] },
      { at: 0.75, notes: [right("E5", 0.75)] },
    ];
    expect(confirmedIn(events)).toContain("Suspension at 77");
  });

  it("hears an F held over a C chord, falling to E, as a suspension", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("F3", 0.5), right("A4", 0.5), right("F5", 0.75)] },
      { at: 0.5, notes: [left("C3", 1), right("G4", 1)] },
      { at: 0.75, notes: [right("E5", 0.75)] },
    ];
    expect(confirmedIn(events)).toContain("Suspension at 77");
  });

  it("hears a B struck again over a C chord, rising to C, as a retardation", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("G2", 0.5), right("D4", 0.5), right("B4", 0.5)] },
      { at: 0.5, notes: [left("C3", 1), right("E4", 1), right("B4", 0.25)] },
      { at: 0.75, notes: [right("C5", 0.75)] },
    ];
    expect(confirmedIn(events)).toContain("Retardation at 71");
  });

  it("hears a D reached by step and struck again with the next chord as an anticipation", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("C3", 0.75), right("C5", 0.25)] },
      { at: 0.25, notes: [right("E5", 0.25)] },
      { at: 0.5, notes: [right("D5", 0.25)] },
      { at: 0.75, notes: [left("G2", 0.5), right("D5", 0.5)] },
    ];
    expect(confirmedIn(events)).toContain("Anticipation at 76");
  });

  it("hears a D reached by step and left by leap as an incomplete neighbor tone", () => {
    const events: readonly TestEvent[] = [
      { at: 0, notes: [left("C3", 1), right("C5", 0.25)] },
      { at: 0.25, notes: [right("E5", 0.25)] },
      { at: 0.5, notes: [right("F5", 0.25)] },
      { at: 0.75, notes: [right("C5", 0.25)] },
    ];
    expect(confirmedIn(events)).toContain("IncompleteNeighbor at 76");
  });

  it("hears a C held in the bass under G⁷ and back under C as a pedal point", () => {
    const events: readonly TestEvent[] = [
      {
        at: 0,
        notes: [
          left("C2", 1.5),
          right("E4", 0.5),
          right("G4", 0.5),
          right("C5", 0.5),
        ],
      },
      {
        at: 0.5,
        notes: [right("D4", 0.5), right("F4", 0.5), right("B4", 0.5)],
      },
      { at: 1, notes: [right("E4", 0.5), right("G4", 0.5), right("C5", 0.5)] },
      { at: 1.5, notes: [left("C3", 0.5), right("E4", 0.5), right("G4", 0.5)] },
    ];
    expect(confirmedIn(events)).toContain("Pedal at 36");
  });
});

describe("embellishing tones heard by the engine, where the line is silent past the note's reach", () => {
  /** C then D on top over C major, the top line silent over F, G, and C major in measures 2 to 4, and E on top in measure 5. The D is note 3. */
  const silent: readonly TestEvent[] = [
    { at: 0, notes: [left("C3", 1), left("E3", 1), right("C5", 0.5)] },
    { at: 0.5, notes: [right("D5", 0.5)] },
    { at: 1, notes: [left("F2", 1), left("A2", 1)] },
    { at: 2, notes: [left("G2", 1), left("B2", 1)] },
    { at: 3, notes: [left("C3", 1), left("E3", 1)] },
    { at: 4, notes: [left("C3", 1), left("E3", 1), right("E5", 1)] },
  ];
  const last = snapshotsOf(silent).at(-1);
  const readings = [...(last?.hypotheses.values() ?? [])].filter(
    (hypothesis) =>
      hypothesis.kind === "Embellishment" && hypothesis.noteId === 3,
  );

  it("leave the note unconfirmed by the note its line comes back with", () => {
    expect(readings.map((each) => each.status)).not.toContain("Ended");
  });

  it("let what each reading expects of how the note is left lapse", () => {
    const outcomes = readings.flatMap((each) =>
      [...(last?.expectations.values() ?? [])]
        .filter((expectation) => expectation.raisedBy === each.id)
        .flatMap((expectation) =>
          expectation.answers.map((answer) => answer.outcome),
        ),
    );
    expect(new Set(outcomes)).toEqual(new Set(["Lapsed"]));
  });
});
