const HARMONY = /<harmony\b[^>]*>(?:(?!<\/harmony>)[\s\S])*<\/harmony>\s*/g;
const NO_CHORD_KIND = /<kind\b[^>]*>\s*none\s*<\/kind>/;

/**
 * Removes the chord symbols that say no chord is sounding, which would otherwise be drawn as "N.C.".
 * Scores of the When in Rome corpus use them to carry an analyst's Roman numerals, one above nearly every measure.
 */
export function withoutNoChordSymbols(xml: string): string {
  return xml.replace(HARMONY, (harmony) =>
    NO_CHORD_KIND.test(harmony) ? "" : harmony,
  );
}
