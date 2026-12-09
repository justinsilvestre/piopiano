/**
 * A piece's sections arranged as an outline, with the whole piece at the root.
 * Each section is listed under the smallest other section that contains all of its measures.
 */
import { sortBy } from "#core/compare.ts";
import type { Section } from "#state/library/section.ts";

export type Outline = Readonly<{
  section: Section;
  children: readonly Outline[];
}>;

export type Row = Readonly<{
  section: Section;
  depth: number;
}>;

/** Arranges sections under the whole piece. Sections with the same measures stay side by side. */
export function build(whole: Section, sections: readonly Section[]): Outline {
  const ordered = sortBy(
    (section) => [section.startMeasure, -section.endMeasure],
    sections,
  );
  return {
    section: whole,
    children: childrenOf((section) => isWithin(whole, section), ordered),
  };
}

/** The sections directly under a parent, given whether a section lies inside that parent. */
function childrenOf(
  isInsideParent: (section: Section) => boolean,
  candidates: readonly Section[],
): Outline[] {
  const inside = candidates.filter(isInsideParent);
  const isDirect = (section: Section) =>
    !inside.some(
      (other) =>
        other.id !== section.id &&
        isWithin(other, section) &&
        !isWithin(section, other),
    );
  return inside.filter(isDirect).map((child) => ({
    section: child,
    children: childrenOf(
      (section) => isWithin(child, section) && !isWithin(section, child),
      inside,
    ),
  }));
}

function isWithin(outer: Section, inner: Section): boolean {
  return (
    outer.startMeasure <= inner.startMeasure &&
    inner.endMeasure <= outer.endMeasure
  );
}

/** The outline's sections in reading order, each with how deeply it is nested. */
export function rows(outline: Outline): Row[] {
  return rowsAt(0, outline);
}

function rowsAt(depth: number, outline: Outline): Row[] {
  return [
    { section: outline.section, depth },
    ...outline.children.flatMap((child) => rowsAt(depth + 1, child)),
  ];
}

/** The section to work on after the one with the given id: the next one at the same level, or else the section it lies within (the whole piece for a top-level section). */
export function next(sectionId: string, outline: Outline): Section | undefined {
  return nextAmong(sectionId, outline.children, outline.section);
}

function nextAmong(
  sectionId: string,
  siblings: readonly Outline[],
  parent: Section,
): Section | undefined {
  for (const [index, sibling] of siblings.entries()) {
    const following = siblings[index + 1]?.section ?? parent;
    if (sibling.section.id === sectionId) return following;
    const found = nextAmong(sectionId, sibling.children, sibling.section);
    if (found !== undefined) return found;
  }
  return undefined;
}
