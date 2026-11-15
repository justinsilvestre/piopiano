/**
 * How a phrase is laid out. Within a phrase, a melodic segment of two measures, or else one, followed at once by its repetition, exact or transposed,
 * is a basic idea and its presentation, and the rest of the phrase its continuation: the phrase is a sentence. A segment followed by a different one,
 * then by music more active than the two, makes a sentence-like phrase. In a continuation, a unit half as long as the basic idea repeated at once
 * is fragmentation. Where the music at a cadence's goal begins as the phrase it ends began, the phrase overlaps the next.
 */
import type {
  Hypothesis,
  PhraseHypothesis,
} from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  DIFFERENT_IDEA,
  melodyFrom,
  SAME_IDEA,
  similarityOf,
} from "#state/harmonicAnalysis/engine/melodicMatch.ts";
import { phrasesIn } from "#state/harmonicAnalysis/engine/phrasePairHypotheses.ts";
import {
  changedRanges,
  meetsAny,
  type Range,
  rebuiltFrom,
} from "#state/harmonicAnalysis/engine/rebuilding.ts";
import {
  type Changes,
  ofKinds,
} from "#state/harmonicAnalysis/engine/revision.ts";
import type { Heard } from "#state/harmonicAnalysis/observations/heard.ts";
import type { Pattern } from "#state/harmonicAnalysis/patterns/pattern.ts";
import {
  basicIdea,
  continuation,
  fragmentation,
  phraseOverlap,
  presentation,
  sentence,
  sentenceLikePhrase,
} from "#state/harmonicAnalysis/patterns/sentence.ts";

export const layoutConditions = {
  repeated: "The opening segment is repeated at once, exactly or transposed.",
  contrasting: "The opening segment is followed by a different one.",
  active:
    "The music after the opening is more active, with more notes struck in each measure.",
  fragment: "A unit shorter than the basic idea is repeated at once.",
  overlap: "The music at the cadence's goal begins as the phrase did.",
} as const;

/** The lengths of a basic idea to try, in measures, the usual one first. */
const IDEA_LENGTHS = [2, 1];

const OWN_PATTERNS: readonly Pattern[] = [
  basicIdea,
  presentation,
  continuation,
  fragmentation,
  sentence,
  sentenceLikePhrase,
  phraseOverlap,
];

type Span = Readonly<{ from: number; to: number }>;

/**
 * The layouts of the phrases near what changed, and, closed, those they gave before and no longer give.
 * A phrase's layout reads the notes up to its end, or up to a measure past its cadence's goal for an overlap, so it is near any change in that time.
 */
export function derivedPhraseLayouts(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  changes: Changes,
): readonly PhraseHypothesis[] {
  const all = ofKinds(hypotheses, ["Cadence", "Phrase"]);
  const ranges = changedRanges(
    changes,
    hypotheses,
    (each) => each.kind === "Phrase" || each.kind === "Cadence",
    heard.eventIndex,
  );
  const near = new Set(changes.keys());
  for (const phrase of phrasesIn(all))
    if (meetsAny(ranges, reachOf(heard, hypotheses, phrase)))
      near.add(phrase.id);
  const found = new Map<string, PhraseHypothesis>();
  for (const phrase of phrasesIn(all).filter((each) => near.has(each.id)))
    for (const each of [
      ...layoutOf(heard, phrase),
      ...overlapOf(heard, hypotheses, phrase),
    ])
      found.set(each.id, each);
  return rebuiltFrom(
    found,
    all.flatMap((each) =>
      each.kind === "Phrase" && OWN_PATTERNS.includes(each.pattern)
        ? [each]
        : [],
    ),
    (each) => each.restsOn[0],
    near,
  );
}

/** The events whose notes and hypotheses the phrase's layout reads. */
function reachOf(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  phrase: PhraseHypothesis,
): Range {
  const goal = hypotheses.get(phrase.cadenceIds[0] ?? "");
  const arrival = goal === undefined ? undefined : heard.events[goal.start];
  const overlapEnd =
    arrival === undefined
      ? undefined
      : heard.events.find(
          (each) => each.onset >= arrival.onset + arrival.measureLength,
        )?.index;
  const end = Math.max(
    phrase.end ?? Number.POSITIVE_INFINITY,
    arrival === undefined ? 0 : (overlapEnd ?? Number.POSITIVE_INFINITY),
  );
  return [phrase.start - 1, end + 1];
}

function layoutOf(
  heard: Heard,
  phrase: PhraseHypothesis,
): readonly PhraseHypothesis[] {
  const first = heard.events[phrase.start];
  if (first === undefined) return [];
  const end =
    phrase.end === undefined
      ? heard.time
      : (heard.events[phrase.end]?.onset ?? heard.time);
  const measure = first.measureLength;
  for (const ideaMeasures of IDEA_LENGTHS) {
    const idea = ideaMeasures * measure;
    if (end - first.onset <= 2 * idea) continue;
    const opening = melodyFrom(heard, first.onset, idea);
    const next = melodyFrom(heard, first.onset + idea, idea);
    const similarity = similarityOf(opening, next);
    const isActive =
      density(heard, { from: first.onset + 2 * idea, to: end }) >
      density(heard, { from: first.onset, to: first.onset + 2 * idea });
    const spans = {
      idea: { from: first.onset, to: first.onset + idea },
      presentation: { from: first.onset, to: first.onset + 2 * idea },
      continuation: { from: first.onset + 2 * idea, to: end },
    };
    if (similarity >= SAME_IDEA)
      return sentenceOf(heard, phrase, spans, isActive, similarity);
    if (
      similarity < DIFFERENT_IDEA &&
      isActive &&
      ideaMeasures === IDEA_LENGTHS[0]
    )
      return [
        layoutPart(
          heard,
          phrase,
          basicIdea,
          spans.idea,
          "The phrase's opening idea.",
        ),
        {
          ...layoutPart(
            heard,
            phrase,
            sentenceLikePhrase,
            { from: first.onset, to: end },
            "A basic idea followed by a contrasting idea, then a more active passage to the cadence.",
          ),
          support: 1,
          reasons: [
            {
              condition: layoutConditions.contrasting,
              isMet: true,
              noteIds: [],
            },
            { condition: layoutConditions.active, isMet: true, noteIds: [] },
          ],
        },
      ];
  }
  return [];
}

function sentenceOf(
  heard: Heard,
  phrase: PhraseHypothesis,
  spans: Readonly<Record<"idea" | "presentation" | "continuation", Span>>,
  isActive: boolean,
  similarity: number,
): readonly PhraseHypothesis[] {
  const whole = { from: spans.presentation.from, to: spans.continuation.to };
  const fragment = fragmentIn(
    heard,
    spans.continuation,
    spans.idea.to - spans.idea.from,
  );
  return [
    layoutPart(
      heard,
      phrase,
      basicIdea,
      spans.idea,
      "The segment the sentence begins with, repeated in its presentation.",
    ),
    layoutPart(
      heard,
      phrase,
      presentation,
      spans.presentation,
      "The basic idea and its repetition.",
    ),
    layoutPart(
      heard,
      phrase,
      continuation,
      spans.continuation,
      "The part of the sentence that leads on to its cadence.",
    ),
    {
      ...layoutPart(
        heard,
        phrase,
        sentence,
        whole,
        "A presentation of a basic idea and its repetition, then a continuation to the cadence.",
      ),
      support: (similarity + (isActive ? 1 : 0)) / 2,
      reasons: [
        { condition: layoutConditions.repeated, isMet: true, noteIds: [] },
        { condition: layoutConditions.active, isMet: isActive, noteIds: [] },
      ],
    },
    ...(fragment === undefined
      ? []
      : [
          layoutPart(
            heard,
            phrase,
            fragmentation,
            fragment,
            "A short unit of the continuation repeated at once.",
          ),
        ]),
  ];
}

/** The first two units in the continuation, each half as long as the basic idea, where the second repeats the first. */
function fragmentIn(
  heard: Heard,
  continuationSpan: Span,
  idea: number,
): Span | undefined {
  const unit = idea / 2;
  for (
    let from = continuationSpan.from;
    from + 2 * unit <= continuationSpan.to + 1e-9;
    from += unit
  ) {
    const similarity = similarityOf(
      melodyFrom(heard, from, unit),
      melodyFrom(heard, from + unit, unit),
    );
    if (similarity >= SAME_IDEA) return { from, to: from + 2 * unit };
  }
  return undefined;
}

/** The notes struck in the span, per whole note. */
function density(heard: Heard, span: Span): number {
  const struck = heard.events
    .filter((each) => each.onset >= span.from && each.onset < span.to)
    .reduce((sum, each) => sum + each.struckIds.length, 0);
  return span.to > span.from ? struck / (span.to - span.from) : 0;
}

/** The phrase overlapping the next one, where the music at its cadence's goal begins as the phrase began. */
function overlapOf(
  heard: Heard,
  hypotheses: ReadonlyMap<string, Hypothesis>,
  phrase: PhraseHypothesis,
): readonly PhraseHypothesis[] {
  const first = heard.events[phrase.start];
  const goal = hypotheses.get(phrase.cadenceIds[0] ?? "");
  const arrival = goal === undefined ? undefined : heard.events[goal.start];
  if (phrase.end === undefined || first === undefined || arrival === undefined)
    return [];
  const length = first.measureLength;
  const similarity = similarityOf(
    melodyFrom(heard, first.onset, length),
    melodyFrom(heard, arrival.onset, length),
  );
  if (similarity < SAME_IDEA) return [];
  return [
    {
      ...layoutPart(
        heard,
        phrase,
        phraseOverlap,
        {
          from: arrival.onset,
          to: heard.events[phrase.end]?.onset ?? arrival.onset,
        },
        "The cadence's goal also begins the next phrase.",
      ),
      support: similarity,
      reasons: [
        { condition: layoutConditions.overlap, isMet: true, noteIds: [] },
      ],
    },
  ];
}

/** The first event at or after the time, or the latest event heard. */
function eventAt(heard: Heard, time: number): number {
  const found = heard.events.find((each) => each.onset >= time - 1e-9);
  return found?.index ?? heard.eventIndex;
}

function layoutPart(
  heard: Heard,
  phrase: PhraseHypothesis,
  pattern: Pattern,
  span: Span,
  claim: string,
): PhraseHypothesis {
  const isToEnd =
    span.to >=
    (phrase.end === undefined
      ? heard.time
      : (heard.events[phrase.end]?.onset ?? heard.time)) -
      1e-9;
  return {
    kind: "Phrase",
    id: `${pattern.id}:${phrase.id}`,
    layer: "Phrase",
    label: pattern.name,
    claim,
    pattern,
    start: eventAt(heard, span.from),
    end: isToEnd ? phrase.end : eventAt(heard, span.to),
    status: isToEnd ? phrase.status : "Ended",
    support: 1,
    restsOn: [phrase.id],
    reasons: [],
    cadenceIds: phrase.cadenceIds,
    goal: phrase.goal,
  };
}
