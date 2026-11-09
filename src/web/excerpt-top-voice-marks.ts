const BEAM_COUNTS: Record<string, number> = {
  eighth: 1,
  "16th": 2,
  "32nd": 3,
  "64th": 4,
};

/**
 * Names the beamed group each note belongs to, by its voice and its place among that voice's groups in the measure.
 * Notes outside a beamed group are left out.
 */
export function beamGroups(
  notes: Element[],
  measure: number,
): Map<Element, string> {
  const groups = new Map<Element, string>();
  const counts = new Map<string, number>();
  for (const note of notes) {
    const beam = note.querySelector(
      ":scope > beam:not([number]), :scope > beam[number='1']",
    );
    if (!beam) continue;
    const voice = note.querySelector(":scope > voice")?.textContent ?? "1";
    const count =
      (counts.get(voice) ?? 0) + (beam.textContent === "begin" ? 1 : 0);
    counts.set(voice, count);
    groups.set(note, `${measure}/${voice}/${count}`);
  }
  return groups;
}

/**
 * Beams again the notes of a line whose beamed groups lost notes: the notes that remain of a group, side by side in the line, are beamed together,
 * and a note left alone loses its beams.
 */
export function repairBeams(line: Element[], groups: Map<Element, string>) {
  const sizes = new Map<string, number>();
  for (const group of groups.values())
    sizes.set(group, (sizes.get(group) ?? 0) + 1);
  for (const run of runsOf(line, groups)) {
    const group = groups.get(run[0] as Element) ?? "";
    if (run.length !== sizes.get(group)) beam(run);
  }
}

function runsOf(line: Element[], groups: Map<Element, string>): Element[][] {
  const runs: Element[][] = [];
  let previous: string | undefined;
  for (const note of line) {
    const group = groups.get(note);
    if (group === undefined) previous = undefined;
    else if (group === previous) runs.at(-1)?.push(note);
    else runs.push([note]);
    previous = group;
  }
  return runs;
}

function beam(run: Element[]) {
  run.forEach((note, place) => {
    for (const old of note.querySelectorAll(":scope > beam")) old.remove();
    const levels = run.length > 1 ? beamCount(note) : 0;
    const beams: Element[] = [];
    for (let level = 1; level <= levels; level++) {
      const value = beamValue(
        beamCount(run[place - 1]) >= level,
        beamCount(run[place + 1]) >= level,
        place === run.length - 1,
      );
      beams.push(beamElement(note, level, value));
    }
    const after = note.querySelector(":scope > :is(notations, lyric, play)");
    for (const each of beams) note.insertBefore(each, after);
  });
}

/** A beam's value at one level: joined to its neighbors, or a short hook toward the next note, or toward the previous one for the last. */
function beamValue(
  joinsPrevious: boolean,
  joinsNext: boolean,
  isLast: boolean,
): string {
  if (joinsPrevious && joinsNext) return "continue";
  if (joinsPrevious) return "end";
  if (joinsNext) return "begin";
  return isLast ? "backward hook" : "forward hook";
}

function beamCount(note: Element | undefined): number {
  return (
    BEAM_COUNTS[
      note?.querySelector(":scope > type")?.textContent?.trim() ?? ""
    ] ?? 0
  );
}

function beamElement(note: Element, level: number, value: string): Element {
  const element = note.ownerDocument.createElement("beam");
  element.setAttribute("number", String(level));
  element.textContent = value;
  return element;
}

/** Removes the slur starts and stops of a line that have no partner in it, as when the other end was left out. */
export function removeUnmatchedSlurs(line: Element[]) {
  const open = new Map<string, Element>();
  for (const note of line)
    for (const slur of note.querySelectorAll(":scope > notations > slur")) {
      const number = slur.getAttribute("number") ?? "1";
      const type = slur.getAttribute("type");
      if (type === "start") open.set(number, slur);
      else if (type === "stop" && open.has(number)) open.delete(number);
      else if (type === "stop") slur.remove();
    }
  for (const slur of open.values()) slur.remove();
  for (const note of line)
    for (const notations of note.querySelectorAll(":scope > notations"))
      if (notations.children.length === 0) notations.remove();
}
