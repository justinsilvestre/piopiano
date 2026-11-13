import clsx from "clsx";
import type { CSSProperties } from "react";
import { z } from "zod";
import { parse } from "#core/schema.ts";
import { actions } from "#state/app/appAction.ts";
import type { Analysis } from "#state/harmonicAnalysis/analysis.ts";
import { SET_ASIDE_BELOW } from "#state/harmonicAnalysis/belief.ts";
import { layerTerm } from "#state/harmonicAnalysis/glossary.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import { layerName, supportWord } from "#state/harmonicAnalysis/wording.ts";
import type { Open } from "#state/page/harmonicAnalysis.ts";
import { membersHeard } from "#state/page/harmonicAnalysisReadings.ts";
import {
  cursorIndexAt,
  type Drawn,
  leftAt,
  type Sheet,
  timeSpanOf,
} from "#state/page/harmonicAnalysisStretch.ts";
import {
  type Bar,
  eventsWithin,
  heardUntil,
  type Lane,
  lanes,
  type View,
} from "#state/page/harmonicAnalysisTimeline.ts";
import type { ScoreInfo } from "#state/page/piece.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";
import { TermButton } from "#view/page/HarmonicAnalysisTerms.tsx";

/** How far a bar starts to the left of the note it begins on, and the gap it leaves before the next bar, in pixels. */
const LEAD_IN = 9;
const GAP = 3;
const ROW_HEIGHT = 22;
/** A bar narrower than this has no room for the mark of what changed beside its label. */
const NARROW_BELOW = 64;

/**
 * A stretch of the score on a single line, with the events and the lanes of interpretation beneath it, each bar under the music it is about.
 * The music not heard yet is veiled. While the stretch around the cursor is still on its way, the one before stays in view.
 */
export function HarmonicAnalysisTimeline({ model }: { model: Open }) {
  const { sheet } = model;
  if (sheet === undefined)
    return (
      <section className="analysis-timeline" aria-label="Score and analysis">
        <p className="analysis-notice" role="status">
          {model.sheetFailed
            ? "The score could not be drawn here."
            : "Drawing the score…"}
        </p>
      </section>
    );
  return <DrawnTimeline model={model} sheet={sheet} />;
}

function DrawnTimeline({ model, sheet }: { model: Open; sheet: Sheet }) {
  const dispatch = useAppDispatch();
  const { analysis, eventIndex } = model;
  const { drawn } = sheet;
  const onset = analysis.events[eventIndex]?.onset ?? 0;
  const view = {
    eventIndex,
    span: timeSpanOf(analysis.measures, sheet.stretch),
  };
  const measures = analysis.measures.slice(
    sheet.stretch.firstMeasure,
    sheet.stretch.lastMeasure + 1,
  );
  return (
    <section
      className="analysis-timeline"
      aria-label="Score and analysis"
      aria-busy={model.awaited !== undefined}
      data-score-scroller
    >
      <div className="analysis-sheet" style={{ width: drawn?.width }}>
        <div className="analysis-score">
          <ScoreSheet
            properties={{ xml: sheet.musicXml }}
            attributes={{
              "single-line": "",
              zoom: "70",
              "cursor-index": String(
                drawn === undefined ? 0 : cursorIndexAt(drawn.times, onset),
              ),
              "measure-labels": measures.map(({ number }) => number).join(","),
            }}
            events={{
              "score-loaded": (event) => {
                const { steps } = event.detail as ScoreInfo;
                dispatch(actions.harmonicAnalysisScoreLoaded(steps));
              },
              "steps-placed": (event) => {
                const placed = parse(placementSchema, event.detail);
                if (placed.ok)
                  dispatch(actions.harmonicAnalysisStepsPlaced(placed.value));
              },
              "measure-selected": (event) => {
                const selected = parse(measureSchema, event.detail);
                if (selected.ok)
                  dispatch(
                    actions.harmonicAnalysisMeasureChosen(
                      selected.value.measureIndex,
                    ),
                  );
              },
            }}
          />
          {drawn &&
            measures.map((measure) =>
              // A pickup has the number 0, which no score prints.
              measure.number === 0 ? null : (
                <span
                  key={measure.start}
                  className="analysis-measure-number"
                  style={{ left: leftAt(drawn, measure.start) - LEAD_IN }}
                  aria-hidden="true"
                >
                  {measure.number}
                </span>
              ),
            )}
          {drawn && (
            <div
              className="analysis-veil"
              style={{
                left: leftAt(drawn, heardUntil(analysis, eventIndex)) - LEAD_IN,
              }}
            />
          )}
        </div>
        {drawn && <Rows model={model} view={view} drawn={drawn} />}
      </div>
    </section>
  );
}

const placementSchema = z.object({
  lefts: z.array(z.number()),
  measureIndexes: z.array(z.number()),
  offsets: z.array(z.number()),
  width: z.number(),
});
const measureSchema = z.object({ measureIndex: z.number() });

/** The row of events, and under it the lanes of an analysis that has readings. */
function Rows({
  model,
  view,
  drawn,
}: {
  model: Open;
  view: View;
  drawn: Drawn;
}) {
  const { analysis, eventIndex } = model;
  const hasReadings = analysis.hypotheses.length > 0;
  return (
    <>
      <EventRow
        analysis={analysis}
        view={view}
        drawn={drawn}
        name={hasReadings ? "Changes" : "Notes"}
      />
      {hasReadings &&
        lanes(
          analysis,
          view,
          model.chosenId,
          membersHeard(analysis, eventIndex, model.heardAs),
        ).map((lane) => <LaneRow key={lane.layer} lane={lane} drawn={drawn} />)}
    </>
  );
}

/** One dot for each note in view, larger where the note changed more. Choosing a dot moves to its note. */
function EventRow({
  analysis,
  view,
  drawn,
  name,
}: {
  analysis: Analysis;
  view: View;
  drawn: Drawn;
  name: string;
}) {
  const dispatch = useAppDispatch();
  const [first, end] = eventsWithin(analysis, view.span);
  return (
    <div className="analysis-lane analysis-events">
      <span className="analysis-lane-name">{name}</span>
      {analysis.events.slice(first, end).map((event, position) => {
        const index = first + position;
        return (
          <button
            type="button"
            key={index}
            className={clsx(
              "analysis-event",
              index === view.eventIndex && "current",
              index > view.eventIndex && "unheard",
              event.revisions.length === 0 && "quiet",
              event.revisions.length >= 5 && "busy",
            )}
            style={{ left: leftAt(drawn, event.onset) }}
            aria-label={`${Position.label(analysis.measures, event.onset)}: ${changeCount(event.revisions.length)}`}
            aria-current={index === view.eventIndex ? "step" : undefined}
            onClick={() => dispatch(actions.harmonicAnalysisEventChosen(index))}
          />
        );
      })}
    </div>
  );
}

function changeCount(count: number): string {
  if (count === 0) return "no changes";
  return count === 1 ? "1 change" : `${count} changes`;
}

function LaneRow({ lane, drawn }: { lane: Lane; drawn: Drawn }) {
  return (
    <div
      className={`analysis-lane analysis-lane-${lane.layer.toLowerCase()}`}
      style={{ height: lane.rowCount * ROW_HEIGHT + 6 }}
    >
      <TermButton term={layerTerm(lane.layer)} className="analysis-lane-name">
        {layerName(lane.layer)}
      </TermButton>
      {lane.bars.map((bar) => (
        <BarButton key={bar.belief.hypothesis.id} bar={bar} drawn={drawn} />
      ))}
    </div>
  );
}

function BarButton({ bar, drawn }: { bar: Bar; drawn: Drawn }) {
  const dispatch = useAppDispatch();
  const { hypothesis, support } = bar.belief;
  const left = leftAt(drawn, bar.start) - LEAD_IN;
  const right = leftAt(drawn, bar.end) - LEAD_IN - GAP;
  const width = Math.max(right - left, 14);
  return (
    <button
      type="button"
      className={clsx(
        "analysis-bar",
        bar.leads && "leads",
        support < SET_ASIDE_BELOW && "set-aside",
        bar.belief.span.end === undefined && "ongoing",
        bar.startsEarlier && "starts-earlier",
        bar.endsLater && "ends-later",
        width < NARROW_BELOW && "narrow",
        bar.change && `changed changed-${bar.change.toLowerCase()}`,
        `emphasis-${bar.emphasis.toLowerCase()}`,
      )}
      style={
        {
          left,
          width,
          top: bar.row * ROW_HEIGHT + 3,
          "--support": support,
        } as CSSProperties
      }
      title={hypothesis.claim}
      aria-label={`${layerName(hypothesis.layer)}: ${hypothesis.label}. ${hypothesis.claim} ${supportWord(support)}.`}
      aria-pressed={bar.emphasis === "Chosen"}
      onClick={() =>
        dispatch(actions.harmonicAnalysisHypothesisChosen(hypothesis.id))
      }
    >
      <span className="analysis-bar-label">{hypothesis.label}</span>
    </button>
  );
}
