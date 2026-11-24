/**
 * A hand-written analysis of the opening of Clementi's Sonatina in C major, Op. 36 No. 1, note by note.
 * It stands in for the analyser while the analysis screen is designed, so every judgment in it is the author's own.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { hypotheses } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaHypotheses.ts";
import { events as firstPhrase } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaMeasures1to4.ts";
import { events as secondPhrase } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaMeasures5to8.ts";
import { musicXml } from "#state/harmonicAnalysis/clementiSonatina/clementiSonatinaScore.ts";

export const clementiSonatina: Analysis = {
  title: "Sonatina in C major, Op. 36 No. 1",
  composer: "Muzio Clementi",
  excerpt: "First movement, measures 1 to 8",
  musicXml,
  firstMeasureNumber: 1,
  measureLength: 1,
  beatLength: 0.25,
  length: 8,
  events: [...firstPhrase, ...secondPhrase],
  hypotheses,
};
