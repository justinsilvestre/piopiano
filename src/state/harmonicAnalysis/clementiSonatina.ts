/**
 * A hand-written analysis of the opening of Clementi's Sonatina in C major, Op. 36 No. 1, note by note.
 * It shows what the analysis screen can say about a passage before the app can work readings out from the notes,
 * so every judgment in it is the author's own.
 */
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { commonTimeMeasures } from "#state/harmonicAnalysis/authoring.ts";
import { hypotheses } from "#state/harmonicAnalysis/clementiSonatinaHypotheses.ts";
import { events as firstPhrase } from "#state/harmonicAnalysis/clementiSonatinaMeasures1to4.ts";
import { events as secondPhrase } from "#state/harmonicAnalysis/clementiSonatinaMeasures5to8.ts";
import { musicXml } from "#state/harmonicAnalysis/clementiSonatinaScore.ts";

export const clementiSonatina: Analysis = {
  measures: commonTimeMeasures(8),
  length: 8,
  events: [...firstPhrase, ...secondPhrase],
  hypotheses,
};

/** The analysis with what the screen shows around it: what the music is, and its notation. */
export const clementiSonatinaExample = {
  title: "Sonatina in C major, Op. 36 No. 1",
  composer: "Muzio Clementi",
  passage: "First movement, measures 1 to 8",
  musicXml,
  analysis: clementiSonatina,
};
