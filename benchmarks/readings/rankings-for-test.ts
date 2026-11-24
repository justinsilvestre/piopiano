import type { Rankings } from "#state/harmonicAnalysis/engine/engine.ts";

/** Key rankings in which the best path takes the key up to the event and leaves it there for another, so that it falls far beyond the margin after the event, up to event 8. */
export function keyLeftAt(id: string, event: number): Rankings {
  return {
    Key: {
      best: [
        { id, from: 0, to: event },
        { id: "away", from: event, to: 8 },
      ],
      alternatives: [],
      margin: 6,
      shortfallsByPlace: new Map([
        [
          id,
          [
            { from: 0, to: event, shortfall: 0 },
            { from: event, to: 8, shortfall: 10 },
          ],
        ],
      ]),
    },
  };
}
