import { describe, expect, it } from "vitest";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { voiceLines } from "#state/harmonicAnalysis/engine/lineHypotheses.ts";
import {
  type VoicesHeard,
  voicesRevised,
} from "#state/harmonicAnalysis/engine/voicesHeard.ts";
import { heardUpTo } from "#state/harmonicAnalysis/observations/heard.ts";
import { observe } from "#state/harmonicAnalysis/observations/observations.ts";
import {
  stepsOf,
  type TestEvent,
} from "#state/harmonicAnalysis/observations/passageForTest.ts";

const alberti: readonly TestEvent[] = ["C3", "G3", "E3", "G3", "D3", "G3"].map(
  (name, index) => ({
    at: index / 8,
    notes: [
      { name, length: 1 / 8, hand: "LeftHand" as const },
      ...(index % 2 === 0 ? [{ name: "C5", length: 1 / 4 }] : []),
    ],
  }),
);

/** The lines after each event, revised from the event before, with the bass taken as the given notes. */
function revisedLines(
  bassNoteIdsAt: (event: number) => ReadonlySet<number>,
): ReadonlyMap<string, Hypothesis> {
  const observations = observe(stepsOf(alberti));
  const lines = new Map<string, Hypothesis>();
  let voices: VoicesHeard | undefined;
  observations.events.forEach((_, event) => {
    const revised = voicesRevised(
      heardUpTo(observations, event),
      lines,
      bassNoteIdsAt(event),
      voices,
    );
    for (const line of revised.lines) lines.set(line.id, line);
    voices = revised.voices;
  });
  return lines;
}

function recountedLines(
  bassNoteIds: ReadonlySet<number>,
): ReadonlyMap<string, Hypothesis> {
  const observations = observe(stepsOf(alberti));
  const heard = heardUpTo(observations, observations.events.length - 1);
  return new Map(voiceLines(heard, bassNoteIds).map((line) => [line.id, line]));
}

/** The lines not closed, by id. */
function liveOf(
  lines: ReadonlyMap<string, Hypothesis>,
): ReadonlyMap<string, Hypothesis> {
  return new Map([...lines].filter(([, each]) => each.status !== "Closed"));
}

describe("voicesRevised", () => {
  it("gives the lines a recount gives, as notes are heard", () => {
    const bass = new Set([0, 3, 6]);
    expect(liveOf(revisedLines(() => bass))).toEqual(
      liveOf(recountedLines(bass)),
    );
  });

  it("gives the lines a recount gives, once an earlier note leaves the bass", () => {
    const after = new Set([0, 6]);
    expect(
      liveOf(revisedLines((event) => (event < 4 ? new Set([0, 3]) : after))),
    ).toEqual(liveOf(recountedLines(after)));
  });
});
