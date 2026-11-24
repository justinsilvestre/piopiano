/** How the reports write a figure: a share as a percentage, an average per unit of time, a length in whole notes, and "–" where there is nothing to divide by. */

const TOLERANCE = 1e-9;

export const share = (part: number, whole: number) =>
  whole <= TOLERANCE ? "–" : `${((part / whole) * 100).toFixed(1)}%`;

export const perTime = (sum: number, time: number) =>
  time <= TOLERANCE ? "–" : (sum / time).toFixed(2);

export const wholeNotes = (time: number) => time.toFixed(1);
