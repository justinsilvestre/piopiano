import clsx from "clsx";
import { type CSSProperties, memo, useEffect, useMemo, useRef } from "react";
import { z } from "zod";
import { parse } from "#core/schema.ts";
import { actions } from "#state/app/appAction.ts";
import type {
  Analysis,
  Hypothesis,
  Standing,
} from "#state/harmonicAnalysis/analysis.ts";
import { heardUntil } from "#state/harmonicAnalysis/belief.ts";
import { layerTerm } from "#state/harmonicAnalysis/glossary.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import { layerName, likelihoodWord } from "#state/harmonicAnalysis/wording.ts";
import {
  analysisOf,
  type Model,
  type Placement,
  USUAL_ZOOM,
} from "#state/page/harmonicAnalysis.ts";
import { changeCounts } from "#state/page/harmonicAnalysisChanges.ts";
import {
  type ExpectedChord,
  expectedShown,
} from "#state/page/harmonicAnalysisExpected.ts";
import {
  type Bar,
  blocksOf,
  type Lane,
  labelFor,
  labelWidthOf,
  lanes,
  leftOf,
  ROWS_PER_BLOCK,
} from "#state/page/harmonicAnalysisTimeline.ts";
import {
  noteVoicesShown,
  type Voice,
  voiceOf,
} from "#state/page/harmonicAnalysisVoices.ts";
import type { ScoreInfo } from "#state/page/piece.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";
import { TermButton } from "#view/page/HarmonicAnalysisTerms.tsx";

/** The color of the note heads of each voice. */
const VOICE_FILLS: Readonly<Record<Voice, string>> = {
  Melody: "var(--analysis-voice-melody)",
  Inner: "var(--analysis-voice-inner)",
  Bass: "var(--analysis-voice-bass)",
};

/** How far a bar starts to the left of the note it begins on, and the gap it leaves before the next bar, in pixels. */
const LEAD_IN = 9;
const GAP = 3;
/** The height of each row of bars, and the room left above and below a lane's rows, in pixels. */
const ROW_HEIGHT = 19;
const LANE_PADDING = 2;
/**
 * How much of the blank margin above and below the score is cut away, in pixels for each percent of zoom.
 * The score is drawn with a margin of half a pixel per percent of zoom on each side, beyond the highest and lowest note.
 */
const SCORE_TRIM_PER_ZOOM = 0.3;
/** A bar narrower than this has no room for the mark of what changed beside its label. */
const NARROW_BELOW = 64;
/** A bar narrower than this, such as a one-beat chord when the whole passage is shown, has no room for padding either. */
const TIGHT_BELOW = 34;

/**
 * The score on a single line, with the events and the lanes of hypotheses beneath it, each bar under the music it is about.
 * The music not heard yet is veiled.
 */
export function HarmonicAnalysisTimeline({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  const { placement, eventIndex } = model;
  const analysis = analysisOf(model);
  const { source, heardAs } = model;
  const zoom = model.passageZoom ?? USUAL_ZOOM;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the voices depend only on these parts of the model.
  const noteFills = useMemo(
    () =>
      noteVoicesShown(model).map(({ eventIndex, midi, voice }) => ({
        index: eventIndex,
        midi,
        fill: VOICE_FILLS[voice],
      })),
    [source, eventIndex, heardAs],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: what is expected depends only on these parts of the model.
  const expected = useMemo(
    () => expectedShown(model),
    [source, eventIndex, heardAs],
  );
  const box = useRefittedPassage(model.passageZoom !== undefined);
  return (
    <section
      ref={box}
      className="analysis-timeline"
      aria-label="Score and analysis"
      data-score-scroller
    >
      <div className="analysis-sheet" style={{ width: placement?.width }}>
        <div
          className="analysis-score"
          style={
            {
              "--score-trim": `${Math.round(zoom * SCORE_TRIM_PER_ZOOM)}px`,
            } as CSSProperties
          }
        >
          <ScoreSheet
            properties={{
              xml: analysis.musicXml,
              noteFills,
              ghosts: expected.ghosts,
            }}
            attributes={{
              "single-line": "",
              zoom: String(zoom),
              "cursor-index": String(eventIndex),
            }}
            events={{
              "score-loaded": (event) => {
                const { steps } = event.detail as ScoreInfo;
                dispatch(actions.harmonicAnalysisScoreLoaded(steps));
              },
              "steps-placed": (event) => {
                const placed = parse(placementSchema, event.detail);
                if (placed.ok)
                  dispatch(
                    actions.harmonicAnalysisStepsPlaced(
                      placed.value.lefts,
                      placed.value.width,
                    ),
                  );
              },
              "measure-selected": (event) => {
                const selected = parse(measureSchema, event.detail);
                if (selected.ok)
                  dispatch(
                    actions.harmonicAnalysisMeasureChosen(
                      selected.value.measureNumber,
                    ),
                  );
              },
            }}
          />
          {placement && (
            <div
              className="analysis-veil"
              style={{
                left:
                  leftOf(
                    analysis,
                    placement,
                    heardUntil(analysis, eventIndex),
                  ) - LEAD_IN,
              }}
            />
          )}
        </div>
        {placement && (
          <>
            <EventRow
              analysis={analysis}
              placement={placement}
              eventIndex={eventIndex}
              counts={changeCounts(analysis, model.heardAs)}
            />
            {lanes(analysis, eventIndex, model.chosenId, model.heardAs).map(
              (lane) => (
                <LaneRow
                  key={lane.layer}
                  analysis={analysis}
                  lane={lane}
                  placement={placement}
                  expectedChords={
                    lane.layer === "Harmony" ? expected.chords : []
                  }
                />
              ),
            )}
          </>
        )}
      </div>
    </section>
  );
}

/**
 * A reference for the box the score scrolls in. While the whole passage is shown, the passage is fitted again
 * whenever the box changes width, as it does when the window is resized.
 */
function useRefittedPassage(isFitted: boolean) {
  const dispatch = useAppDispatch();
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = box.current;
    if (!isFitted || element === null || !("ResizeObserver" in window)) return;
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      dispatch(actions.harmonicAnalysisWholePassageSet(true, width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [isFitted, dispatch]);
  return box;
}

const placementSchema = z.object({
  lefts: z.array(z.number()),
  width: z.number(),
});
const measureSchema = z.object({ measureNumber: z.number() });

/** A note that changed at least this many readings in the way of hearing followed has a larger dot. */
const BUSY_FROM = 5;

/** One dot for each note, larger where the note changed more in the way of hearing followed, and small where it changed nothing. Choosing a dot moves to its note. */
function EventRow({
  analysis,
  placement,
  eventIndex,
  counts,
}: {
  analysis: Analysis;
  placement: Placement;
  eventIndex: number;
  counts: readonly number[];
}) {
  const dispatch = useAppDispatch();
  return (
    <div className="analysis-lane analysis-events">
      <span className="analysis-lane-name">Changes</span>
      {analysis.events.map((event, index) => (
        <button
          type="button"
          // biome-ignore lint/suspicious/noArrayIndexKey: the events never change order.
          key={index}
          className={clsx(
            "analysis-event",
            index === eventIndex && "current",
            index > eventIndex && "unheard",
            counts[index] === 0 && "quiet",
            (counts[index] ?? 0) >= BUSY_FROM && "busy",
          )}
          style={{ left: placement.lefts[index] }}
          aria-label={`${Position.label(analysis, event.onset)}: ${changeCount(counts[index] ?? 0)}`}
          aria-current={index === eventIndex ? "step" : undefined}
          onClick={() => dispatch(actions.harmonicAnalysisEventChosen(index))}
        />
      ))}
    </div>
  );
}

function changeCount(count: number): string {
  if (count === 0) return "no changes";
  return count === 1 ? "1 change" : `${count} changes`;
}

function LaneRow({
  analysis,
  lane,
  placement,
  expectedChords,
}: {
  analysis: Analysis;
  lane: Lane;
  placement: Placement;
  expectedChords: readonly ExpectedChord[];
}) {
  return (
    <div
      className={`analysis-lane analysis-lane-${lane.layer.toLowerCase()}`}
      style={{ height: lane.rowCount * ROW_HEIGHT + 2 * LANE_PADDING }}
    >
      <TermButton term={layerTerm(lane.layer)} className="analysis-lane-name">
        {layerName(lane.layer)}
      </TermButton>
      {blocksOf(lane).map((block) => (
        <div
          key={block.index}
          className="analysis-lane-block"
          style={{
            top: block.index * ROWS_PER_BLOCK * ROW_HEIGHT + LANE_PADDING,
            height:
              Math.min(
                ROWS_PER_BLOCK,
                lane.rowCount - block.index * ROWS_PER_BLOCK,
              ) * ROW_HEIGHT,
          }}
        >
          {block.bars.map((bar) => (
            <BarButton
              key={bar.belief.hypothesis.id}
              analysis={analysis}
              placement={placement}
              hypothesis={bar.belief.hypothesis}
              standing={bar.belief.standing}
              likelihood={bar.belief.likelihood}
              rank={bar.rank}
              isOngoing={bar.belief.span.end === undefined}
              start={bar.start}
              end={bar.end}
              roomEnd={bar.roomEnd}
              row={bar.row % ROWS_PER_BLOCK}
              leads={bar.leads}
              change={bar.change}
              emphasis={bar.emphasis}
            />
          ))}
        </div>
      ))}
      {expectedChords.map((chord, row) => (
        <ExpectedChordBar
          key={chord.label}
          analysis={analysis}
          placement={placement}
          chord={chord}
          row={row}
        />
      ))}
    </div>
  );
}

/** A dashed bar just past the cursor naming a chord that the music heard so far leads a listener to expect. */
function ExpectedChordBar({
  analysis,
  placement,
  chord,
  row,
}: {
  analysis: Analysis;
  placement: Placement;
  chord: ExpectedChord;
  row: number;
}) {
  const left = leftOf(analysis, placement, chord.start) - LEAD_IN;
  const right = leftOf(analysis, placement, chord.end) - LEAD_IN - GAP;
  return (
    <span
      className="analysis-expected-chord"
      style={{
        left,
        width: Math.max(right - left, 28),
        top: row * ROW_HEIGHT + LANE_PADDING,
      }}
      title={`${chord.label} is expected next.`}
    >
      → {chord.label}
    </span>
  );
}

/** A bar, drawn again only when what it shows changes, since a step changes few of the many bars. */
const BarButton = memo(function BarButton({
  analysis,
  placement,
  hypothesis,
  standing,
  likelihood,
  rank,
  isOngoing,
  start,
  end,
  roomEnd,
  row,
  leads,
  change,
  emphasis,
}: {
  analysis: Analysis;
  placement: Placement;
  hypothesis: Hypothesis;
  standing: Standing;
  likelihood: number;
  rank: Bar["rank"];
  isOngoing: boolean;
  start: number;
  end: number;
  roomEnd: number;
  row: number;
  leads: boolean;
  change: Bar["change"];
  emphasis: Bar["emphasis"];
}) {
  const dispatch = useAppDispatch();
  const left = leftOf(analysis, placement, start) - LEAD_IN;
  const right = leftOf(analysis, placement, end) - LEAD_IN - GAP;
  const width = Math.max(right - left, 14);
  const room = Math.max(
    width,
    leftOf(analysis, placement, roomEnd) - LEAD_IN - GAP - left,
  );
  const voice = voiceOf(hypothesis);
  return (
    <button
      type="button"
      className={clsx(
        "analysis-bar",
        leads && "leads",
        standing !== "Live" && "set-aside",
        isOngoing && "ongoing",
        width < NARROW_BELOW && "narrow",
        width < TIGHT_BELOW && "tight",
        width < NARROW_BELOW && room > width && "spills",
        hypothesis.layer === "Cadence" &&
          right >= labelWidthOf(hypothesis.label) &&
          "lies-back",
        change && `changed changed-${change.toLowerCase()}`,
        `emphasis-${emphasis.toLowerCase()}`,
        voice && `voice voice-${voice.toLowerCase()}`,
      )}
      style={
        {
          left,
          width,
          top: row * ROW_HEIGHT,
          "--likelihood": likelihood,
          "--bar-width": `${width}px`,
          "--room": `${room}px`,
        } as CSSProperties
      }
      title={hypothesis.claim}
      aria-label={`${layerName(hypothesis.layer)}: ${hypothesis.label}. ${hypothesis.claim} ${likelihoodWord(standing, rank)}.`}
      aria-pressed={emphasis === "Chosen"}
      onClick={() =>
        dispatch(actions.harmonicAnalysisHypothesisChosen(hypothesis.id))
      }
    >
      <span className="analysis-bar-label">{labelFor(hypothesis, room)}</span>
    </button>
  );
});
