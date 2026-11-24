/** Which of the changes an event made only follow from another, so that the page can list them beneath the change they follow from. */
import { equals } from "#core/equals.ts";
import {
  type Analysis,
  groundIdsAt,
} from "#state/harmonicAnalysis/analysis.ts";
import type {
  ChangeGroup,
  ChangeLine,
} from "#state/page/harmonicAnalysis/changes.ts";

/** The lines that follow no other of the given lines, each with the lines that follow it, directly or through a line that follows it. */
export function grouped(
  analysis: Analysis,
  eventIndex: number,
  lines: readonly ChangeLine[],
): readonly ChangeGroup[] {
  const leaderOf = leaderFinder(analysis, eventIndex, lines);
  const leaders = new Map(
    lines.map((line) => [line.hypothesis.id, leaderOf(line)]),
  );
  // Lines said to follow one another in a circle each stand at the top, and a line that follows into the circle follows the one it reaches first.
  const topOf = (id: string, passed: readonly string[] = [id]): string => {
    const leader = leaders.get(passed.at(-1) ?? id);
    if (leader === undefined) return passed.at(-1) ?? id;
    return passed.includes(leader) ? leader : topOf(id, [...passed, leader]);
  };
  const tops = new Map(
    lines.map((line) => [line.hypothesis.id, topOf(line.hypothesis.id)]),
  );
  return lines
    .filter((line) => tops.get(line.hypothesis.id) === line.hypothesis.id)
    .map((line) => ({
      line,
      followers: lines.filter(
        (other) =>
          other !== line &&
          tops.get(other.hypothesis.id) === line.hypothesis.id,
      ),
    }));
}

/**
 * Finds the reading whose change a line follows, among the given lines. A change follows another when all its evidence came
 * through the other's reading, or when its reading needs everything it rests on and it has no evidence beyond that of the same
 * kind of change to one of those readings, as the parts of a phrase are new when the phrase is.
 */
function leaderFinder(
  analysis: Analysis,
  eventIndex: number,
  lines: readonly ChangeLine[],
): (line: ChangeLine) => string | undefined {
  const lineOf = new Map(lines.map((line) => [line.hypothesis.id, line]));
  const sourceOf = (line: ChangeLine) => {
    const [via, ...others] = new Set(line.evidence.map((each) => each.via));
    return others.length === 0 ? via : undefined;
  };
  const adds = (line: ChangeLine, ground: ChangeLine | undefined) =>
    ground === undefined ||
    !line.kinds.some((kind) => ground.kinds.includes(kind)) ||
    line.evidence.some(
      (each) => !ground.evidence.some((other) => equals(other, each)),
    );
  const groundRepeated = (line: ChangeLine) =>
    (line.hypothesis.dependence ?? "All") === "All"
      ? groundIdsAt(analysis, eventIndex, line.hypothesis.id).find(
          (ground) => !adds(line, lineOf.get(ground)),
        )
      : undefined;
  return (line) => {
    const source = sourceOf(line);
    const isLed =
      source !== undefined &&
      source !== line.hypothesis.id &&
      lineOf.has(source);
    return isLed ? source : groundRepeated(line);
  };
}
