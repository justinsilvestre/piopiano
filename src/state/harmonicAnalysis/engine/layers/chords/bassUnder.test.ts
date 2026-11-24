import { describe, expect, it } from "vitest";
import { chordForTest } from "#state/harmonicAnalysis/engine/hypothesesForTest.ts";
import {
  bassesUnder,
  bassNoteOf,
  innerNoteIdsOf,
  inversionStretchesOf,
  memberInBassAt,
  openingBassUnder,
} from "#state/harmonicAnalysis/engine/layers/chords/bassUnder.ts";
import { heardUpTo } from "#state/harmonicAnalysis/engine/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/engine/observations/observations.ts";
import {
  stepsOf,
  type TestNote,
} from "#state/harmonicAnalysis/engine/observations/passageForTest.ts";
import { chord } from "#state/harmonicAnalysis/patterns/chordForTest.ts";

const right = (name: string, length: number): TestNote => ({ name, length });
const left = (name: string, length: number): TestNote => ({
  name,
  length,
  hand: "LeftHand",
});

/** C4 and E4 over C3, then over G2, then over F2: notes 0–2, then 3 and 4. */
const heard = heardUpTo(
  observe(
    stepsOf([
      { at: 0, notes: [right("C4", 1), right("E4", 1), left("C3", 0.25)] },
      { at: 0.25, notes: [left("G2", 0.25)] },
      { at: 0.5, notes: [left("F2", 0.25)] },
    ]),
  ),
  2,
);

const C3 = 2;
const G2 = 3;
const F2 = 4;

describe("openingBassUnder", () => {
  const notes = heard.notes;
  it("hears the chord over the first of the bass notes given that is its member", () => {
    expect(
      openingBassUnder(heard, chord("C"), 2, [notes[F2], notes[G2]])[0]?.noteId,
    ).toBe(G2);
  });

  it("names it over no bass where none of them is its member", () => {
    expect(
      openingBassUnder(heard, chord("C"), 2, [notes[F2]])[0]?.noteId,
    ).toBeUndefined();
  });
});

describe("bassesUnder", () => {
  it("gives each bass the member it is of the chord", () => {
    expect(
      bassesUnder(heard, chord("C"), [
        { from: 0, noteId: C3 },
        { from: 1, noteId: G2 },
      ]).map((each) => each.member),
    ).toEqual([0, 2]);
  });

  it("leaves the member before standing under a bass outside the chord", () => {
    expect(
      bassesUnder(heard, chord("C"), [
        { from: 0, noteId: G2 },
        { from: 2, noteId: F2 },
      ]).at(-1)?.member,
    ).toBe(2);
  });

  it("leaves the member before standing under a member struck between beats", () => {
    const offBeat = heardUpTo(
      observe(
        stepsOf([
          { at: 0, notes: [right("E4", 1), left("C3", 0.125)] },
          { at: 0.125, notes: [left("G2", 0.125)] },
        ]),
      ),
      1,
    );
    expect(
      bassesUnder(offBeat, chord("C"), [
        { from: 0, noteId: 1 },
        { from: 1, noteId: 2 },
      ]).at(-1)?.member,
    ).toBe(0);
  });

  describe("when the left hand breaks the chord into a figure", () => {
    /** C3, then E3 on beat 2, then C3 on beat 3, then E2 on beat 4: notes 0–3. */
    const figure = heardUpTo(
      observe(
        stepsOf([
          { at: 0, notes: [left("C3", 0.25)] },
          { at: 0.25, notes: [left("E3", 0.25)] },
          { at: 0.5, notes: [left("C3", 0.25)] },
          { at: 0.75, notes: [left("E2", 0.25)] },
        ]),
      ),
      3,
    );
    const stretches = [0, 1, 2, 3].map((noteId) => ({ from: noteId, noteId }));

    it("leaves the member standing under a member struck on a beat above the bass", () => {
      expect(
        bassesUnder(figure, chord("C"), stretches.slice(0, 2)).at(-1)?.member,
      ).toBe(0);
    });

    it("gives a new member to a member struck on a beat below the bass", () => {
      expect(bassesUnder(figure, chord("C"), stretches).at(-1)?.member).toBe(1);
    });

    it("gives a new member to a member above a bass held over from before the chord", () => {
      const held = heardUpTo(
        observe(
          stepsOf([
            { at: 0, notes: [left("E2", 0.5)] },
            { at: 0.25, notes: [right("G4", 0.25)] },
            { at: 0.5, notes: [left("C3", 0.25)] },
          ]),
        ),
        2,
      );
      expect(
        bassesUnder(held, chord("C"), [
          { from: 1, noteId: 0 },
          { from: 2, noteId: 2 },
        ]).at(-1)?.member,
      ).toBe(0);
    });

    describe("across a bar line", () => {
      /** E3 on beat 2, G3 on the next downbeat, then E3 on the downbeat after: notes 0–2. */
      const bars = heardUpTo(
        observe(
          stepsOf([
            { at: 0.25, notes: [left("E3", 0.25)] },
            { at: 1, notes: [left("G3", 0.25)] },
            { at: 2, notes: [left("C4", 0.25)] },
          ]),
        ),
        2,
      );

      it("gives a new member to a member above the bass struck on a downbeat, where the bass was struck off one", () => {
        expect(
          bassesUnder(bars, chord("C"), [
            { from: 0, noteId: 0 },
            { from: 1, noteId: 1 },
          ]).at(-1)?.member,
        ).toBe(2);
      });

      it("leaves the member standing under a member above the bass struck on a downbeat, where the bass was struck on one", () => {
        expect(
          bassesUnder(bars, chord("C"), [
            { from: 0, noteId: 0 },
            { from: 1, noteId: 1 },
            { from: 2, noteId: 2 },
          ]).at(-1)?.member,
        ).toBe(2);
      });
    });

    it("names the real bass under a member struck above it, which fills in the chord", () => {
      expect(
        bassesUnder(figure, chord("C"), stretches.slice(0, 2)).at(-1)
          ?.realNoteId,
      ).toBe(0);
    });

    it("names the real bass struck again an octave higher as the real bass", () => {
      const octave = heardUpTo(
        observe(
          stepsOf([
            { at: 0, notes: [left("C3", 0.5)] },
            { at: 0.5, notes: [left("C4", 0.5)] },
          ]),
        ),
        1,
      );
      expect(
        bassesUnder(octave, chord("C"), [
          { from: 0, noteId: 0 },
          { from: 1, noteId: 1 },
        ]).at(-1)?.realNoteId,
      ).toBe(1);
    });

    it("names a member struck below the real bass as the real bass", () => {
      expect(
        bassesUnder(figure, chord("C"), stretches).at(-1)?.realNoteId,
      ).toBe(3);
    });

    it("names a member above a bass held over from before the chord as the real bass, once it gives the chord its member", () => {
      const held = heardUpTo(
        observe(
          stepsOf([
            { at: 0, notes: [left("E2", 0.5)] },
            { at: 0.25, notes: [right("G4", 0.25)] },
            { at: 0.5, notes: [left("C3", 0.25)] },
          ]),
        ),
        2,
      );
      expect(
        bassesUnder(held, chord("C"), [
          { from: 1, noteId: 0 },
          { from: 2, noteId: 2 },
        ]).at(-1)?.realNoteId,
      ).toBe(2);
    });

    describe("when the dominant on the chord's fifth follows", () => {
      /** E3, G3 and C4 on beats 1–3, then G2, B2 and C3 on the beats after: notes 0–5. */
      const cadence = heardUpTo(
        observe(
          stepsOf([
            { at: 0, notes: [left("E3", 0.25)] },
            { at: 0.25, notes: [left("G3", 0.25)] },
            { at: 0.5, notes: [left("C4", 0.25)] },
            { at: 0.75, notes: [left("G2", 0.25)] },
            { at: 1, notes: [left("B2", 0.25)] },
            { at: 1.25, notes: [left("C3", 0.25)] },
          ]),
        ),
        5,
      );
      const sixFour = [
        { from: 0, noteId: 0 },
        { from: 1, noteId: 1 },
      ];
      const dominant = { from: 3, noteId: 3 };

      it("hears the fifth above the bass as the bass of a six-four that the dominant resolves over it", () => {
        expect(
          bassesUnder(cadence, chord("C"), sixFour, dominant).at(-1)?.member,
        ).toBe(2);
      });

      it("hears the six-four's bass from where it is struck, where the path gives it in two stretches", () => {
        expect(
          bassesUnder(
            cadence,
            chord("C"),
            [...sixFour, { from: 2, noteId: 1 }],
            dominant,
          ).map((each) => each.member),
        ).toEqual([1, 2]);
      });

      it("names the six-four's bass as the real bass", () => {
        expect(
          bassesUnder(cadence, chord("C"), sixFour, dominant).at(-1)
            ?.realNoteId,
        ).toBe(1);
      });

      it("keeps the higher notes after the six-four's bass as inner voices", () => {
        expect(
          bassesUnder(
            cadence,
            chord("C"),
            [...sixFour, { from: 2, noteId: 2 }],
            dominant,
          ).at(-1)?.member,
        ).toBe(2);
      });

      it("leaves the member standing where the dominant follows over another bass", () => {
        expect(
          bassesUnder(cadence, chord("C"), sixFour, { from: 4, noteId: 4 }).at(
            -1,
          )?.member,
        ).toBe(1);
      });

      it("leaves the member standing where the fifth stops before the dominant begins", () => {
        const gap = heardUpTo(
          observe(
            stepsOf([
              { at: 0, notes: [left("E3", 0.25)] },
              { at: 0.5, notes: [left("G3", 0.125)] },
              { at: 0.75, notes: [right("D4", 0.25)] },
            ]),
          ),
          2,
        );
        expect(
          bassesUnder(gap, chord("C"), sixFour, { from: 2, noteId: 1 }).at(-1)
            ?.member,
        ).toBe(1);
      });

      it("leaves the member standing where the fifth falls on a weaker beat than the dominant", () => {
        const upbeat = heardUpTo(
          observe(
            stepsOf([
              { at: 0, notes: [left("E3", 0.25)] },
              { at: 0.75, notes: [left("G3", 0.25)] },
              { at: 1, notes: [left("G2", 0.25)] },
            ]),
          ),
          2,
        );
        expect(
          bassesUnder(upbeat, chord("C"), sixFour, { from: 2, noteId: 2 }).at(
            -1,
          )?.member,
        ).toBe(1);
      });

      it("leaves the member standing where the fifth lies in another voice than the dominant's bass", () => {
        const melody = heardUpTo(
          observe(
            stepsOf([
              { at: 0, notes: [left("E3", 0.25)] },
              { at: 0.25, notes: [right("G4", 0.25)] },
              { at: 0.5, notes: [left("G2", 0.25), right("F4", 0.25)] },
            ]),
          ),
          2,
        );
        const idOf = (midi: number) =>
          melody.observations.notes.find((note) => note.midi === midi)?.id;
        expect(
          bassesUnder(
            melody,
            chord("C"),
            [
              { from: 0, noteId: idOf(52) },
              { from: 1, noteId: idOf(67) },
            ],
            { from: 2, noteId: idOf(43) ?? -1 },
          ).at(-1)?.member,
        ).toBe(1);
      });

      it("leaves the member standing where a lower bass comes before the dominant", () => {
        expect(
          bassesUnder(
            cadence,
            chord("C"),
            [...sixFour, { from: 2, noteId: 5 }],
            dominant,
          ).map((each) => each.member),
        ).toEqual([1, 1, 0]);
      });
    });

    it("gives a new member where the bass moves down to the root", () => {
      expect(
        bassesUnder(figure, chord("C"), [
          { from: 0, noteId: 1 },
          { from: 2, noteId: 2 },
        ]).at(-1)?.member,
      ).toBe(0);
    });
  });

  it("names a bass struck between beats below the real bass as the real bass", () => {
    const offBeat = heardUpTo(
      observe(
        stepsOf([
          { at: 0, notes: [right("E4", 1), left("C3", 0.125)] },
          { at: 0.125, notes: [left("G2", 0.125)] },
        ]),
      ),
      1,
    );
    expect(
      bassesUnder(offBeat, chord("C"), [
        { from: 0, noteId: 1 },
        { from: 1, noteId: 2 },
      ]).at(-1)?.realNoteId,
    ).toBe(2);
  });

  describe("when the bass carries a line down by step above its first note", () => {
    /** G2, then G3 on beat 3, F3 between beats, and E3 on beat 4: notes 0–3. */
    const line = heardUpTo(
      observe(
        stepsOf([
          { at: 0, notes: [left("G2", 0.5)] },
          { at: 0.5, notes: [left("G3", 0.125)] },
          { at: 0.625, notes: [left("F3", 0.125)] },
          { at: 0.75, notes: [left("E3", 0.25)] },
        ]),
      ),
      3,
    );
    const stretches = [0, 1, 2, 3].map((noteId) => ({ from: noteId, noteId }));

    it("names a note the line passes through as the real bass", () => {
      expect(bassesUnder(line, chord("G"), stretches)[2]?.realNoteId).toBe(2);
    });

    it("names the note the line passes from as the real bass", () => {
      expect(bassesUnder(line, chord("G"), stretches)[1]?.realNoteId).toBe(1);
    });

    it("leaves the member of the first note standing", () => {
      expect(bassesUnder(line, chord("G"), stretches).at(-1)?.member).toBe(0);
    });
  });

  it("names a bass outside the chord below the real bass as the real bass", () => {
    expect(
      bassesUnder(heard, chord("C"), [
        { from: 0, noteId: G2 },
        { from: 2, noteId: F2 },
      ]).at(-1)?.realNoteId,
    ).toBe(F2);
  });

  describe("when the chord begins over a bass held only in the ear", () => {
    /**
     * G3 struck and released before the chord, then E5 as the chord begins on beat 2, a lower note within it or after it,
     * and C4 on beat 4: notes 0–3.
     */
    const heldInEar = (lower: TestNote, at: number, heldLength = 0.125) =>
      heardUpTo(
        observe(
          stepsOf([
            { at: 0, notes: [left("G3", heldLength)] },
            { at: 0.25, notes: [right("E5", 0.5)] },
            { at, notes: [lower] },
            { at: 0.75, notes: [left("C4", 0.25)] },
          ]),
        ),
        3,
      );
    const stretches = [
      { from: 1, noteId: 0 },
      { from: 2, noteId: 2 },
      { from: 3, noteId: 3 },
    ];
    const membersOf = (passage: ReturnType<typeof heldInEar>) =>
      bassesUnder(passage, chord("C"), stretches).map((each) => each.member);

    it("hears a member struck below it within the chord's first beat as the chord's bass from where it begins", () => {
      expect(membersOf(heldInEar(left("E3", 0.0625), 0.3125))[0]).toBe(1);
    });

    it("hears the chord over that member from where it begins", () => {
      expect(
        bassesUnder(
          heldInEar(left("E3", 0.0625), 0.3125),
          chord("C"),
          stretches,
        )[0]?.noteId,
      ).toBe(2);
    });

    it("keeps that member as the real bass where the chord's basses are given again from where it begins", () => {
      expect(
        bassesUnder(heldInEar(left("E3", 0.0625), 0.3125), chord("C"), [
          { from: 1, noteId: 2 },
          { from: 3, noteId: 3 },
        ]).at(-1)?.member,
      ).toBe(1);
    });

    it("names that member as the real bass from where the chord begins", () => {
      expect(
        bassesUnder(
          heldInEar(left("E3", 0.0625), 0.3125),
          chord("C"),
          stretches,
        )[0]?.realNoteId,
      ).toBe(2);
    });

    it("keeps a higher member struck on a later beat as an inner voice", () => {
      expect(membersOf(heldInEar(left("E3", 0.0625), 0.3125)).at(-1)).toBe(1);
    });

    it("leaves the held bass's member standing where the lower member comes after the first beat", () => {
      expect(membersOf(heldInEar(left("E3", 0.0625), 0.5625))[0]).toBe(2);
    });

    it("leaves the held bass's member standing where the lower note is outside the chord", () => {
      expect(membersOf(heldInEar(left("D3", 0.0625), 0.3125))[0]).toBe(2);
    });

    it("leaves the bass's member standing where the bass still sounds as the chord begins", () => {
      expect(membersOf(heldInEar(left("E3", 0.0625), 0.3125, 0.5))[0]).toBe(2);
    });
  });

  it("gives the root under a bass outside the chord where it begins", () => {
    expect(
      bassesUnder(heard, chord("C"), [{ from: 0, noteId: F2 }])[0]?.member,
    ).toBe(0);
  });
});

describe("innerNoteIdsOf", () => {
  /** C3, then E3 on beat 2: notes 0 and 1. */
  const figure = heardUpTo(
    observe(
      stepsOf([
        { at: 0, notes: [left("C3", 0.25)] },
        { at: 0.25, notes: [left("E3", 0.25)] },
      ]),
    ),
    1,
  );
  const tonicOver = (
    stretches: readonly { from: number; noteId: number }[],
  ) => ({
    ...chordForTest("C", [0, 2]),
    basses: bassesUnder(figure, chord("C"), stretches),
  });

  it("gives the notes in the bass above the real bass", () => {
    expect([
      ...innerNoteIdsOf([
        tonicOver([
          { from: 0, noteId: 0 },
          { from: 1, noteId: 1 },
        ]),
      ]),
    ]).toEqual([1]);
  });

  it("leaves out a note another chord hears as its real bass", () => {
    expect([
      ...innerNoteIdsOf([
        tonicOver([
          { from: 0, noteId: 0 },
          { from: 1, noteId: 1 },
        ]),
        tonicOver([{ from: 1, noteId: 1 }]),
      ]),
    ]).toEqual([]);
  });
});

describe("inversionStretchesOf", () => {
  it("gives a stretch for each member in the bass", () => {
    const tonic = {
      ...chordForTest("C", [0, 3]),
      basses: bassesUnder(heard, chord("C"), [
        { from: 0, noteId: C3 },
        { from: 1, noteId: G2 },
      ]),
    };
    expect(inversionStretchesOf(tonic)).toEqual([
      { from: 0, to: 1, member: 0 },
      { from: 1, to: 3, member: 2 },
    ]);
  });

  it("begins the first stretch where the chord begins", () => {
    const tonic = {
      ...chordForTest("C", [0, 3]),
      basses: bassesUnder(heard, chord("C"), [{ from: 1, noteId: G2 }]),
    };
    expect(inversionStretchesOf(tonic)[0]?.from).toBe(0);
  });

  it("keeps one stretch where a bass outside the chord comes between", () => {
    const tonic = {
      ...chordForTest("C", [0, 3]),
      basses: bassesUnder(heard, chord("C"), [
        { from: 0, noteId: C3 },
        { from: 2, noteId: F2 },
      ]),
    };
    expect(inversionStretchesOf(tonic)).toHaveLength(1);
  });
});

describe("memberInBassAt", () => {
  it("gives the member the bass gives the chord at the event", () => {
    const tonic = {
      ...chordForTest("C", [0, 3]),
      basses: bassesUnder(heard, chord("C"), [
        { from: 0, noteId: C3 },
        { from: 1, noteId: G2 },
      ]),
    };
    expect(memberInBassAt(tonic, 2)).toBe(2);
  });
});

describe("bassNoteOf", () => {
  it("gives the note of the bass the chord is heard over", () => {
    const tonic = {
      ...chordForTest("C", [0, 3]),
      basses: bassesUnder(heard, chord("C"), [{ from: 0, noteId: G2 }]),
    };
    expect(bassNoteOf(heard, tonic)?.midi).toBe(43);
  });

  it("gives the observed bass where the chord is heard over none", () => {
    const tonic = { ...chordForTest("C", [0, 3]), basses: [] };
    expect(bassNoteOf(heard, tonic)?.midi).toBe(48);
  });
});
