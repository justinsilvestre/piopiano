/**
 * Three keys weighed by place, over eight events a quarter apart in measures of a half note.
 * C major is taken over the first four events and G major after them, where C major falls slightly behind.
 * A minor is offered at the third event as the first key off the best path and is ruled out at the fifth.
 */
import type {
  Analysis,
  Hypothesis,
  Ranking,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  between,
  emerged,
  from,
  heard,
} from "#state/harmonicAnalysis/authoring.ts";
import { majorKey, minorKey } from "#state/harmonicAnalysis/patterns/key.ts";

const key = (id: string, label: string, isMinor = false): Hypothesis => ({
  id,
  layer: "Key",
  label,
  claim: `The music is in ${label}.`,
  pattern: isMinor ? minorKey : majorKey,
});

function rankingAt(event: number): Ranking {
  const heardTo = event + 1;
  const isAwayTaken = event >= 4;
  return {
    best: isAwayTaken
      ? [
          { id: "home", from: 0, to: 4 },
          { id: "away", from: 4, to: heardTo },
        ]
      : [{ id: "home", from: 0, to: heardTo }],
    alternatives:
      event === 2 || event === 3
        ? [
            {
              id: "aside",
              shortfall: 1,
              detour: { keptBefore: 2, own: [], rejoinsAt: heardTo },
            },
          ]
        : [],
    margin: 6,
    shortfallsByPlace: new Map([
      [
        "home",
        isAwayTaken
          ? [
              { from: 0, to: 4, shortfall: 0 },
              { from: 4, to: heardTo, shortfall: 1 },
            ]
          : [{ from: 0, to: heardTo, shortfall: 0 }],
      ],
      [
        "away",
        isAwayTaken
          ? [
              { from: 0, to: 4, shortfall: 1 },
              { from: 4, to: heardTo, shortfall: 0 },
            ]
          : [{ from: 0, to: heardTo, shortfall: 1 }],
      ],
      ...(event === 2 || event === 3
        ? [["aside", [{ from: 2, to: heardTo, shortfall: 1 }]] as const]
        : []),
    ]),
  };
}

function revisionsAt(event: number) {
  if (event === 0)
    return ["home", "away"].map((id) => ({
      ...emerged(id, from(1, 1)),
      standing: "Live" as const,
    }));
  if (event === 2)
    return [
      {
        ...emerged("aside", from(1, 3), {
          kind: "Finding" as const,
          finding:
            "The notes heard here fit A minor almost as well as C major.",
        }),
        standing: "Live" as const,
      },
    ];
  if (event === 4)
    return [
      {
        hypothesisId: "aside",
        kind: "Closure" as const,
        span: between(0.5, 1),
        standing: "RuledOut" as const,
        evidence: [],
      },
    ];
  return [];
}

export const keysByPlace: Analysis = {
  title: "",
  composer: "",
  excerpt: "",
  musicXml: "",
  firstMeasureNumber: 1,
  measureLength: 0.5,
  beatLength: 0.25,
  length: 2,
  events: [0, 1, 2, 3, 4, 5, 6, 7].map((event) => ({
    ...heard(event / 4, "", ...revisionsAt(event)),
    rankings: { Key: rankingAt(event) },
  })),
  hypotheses: [
    key("home", "C major"),
    key("away", "G major"),
    key("aside", "A minor", true),
  ],
};
