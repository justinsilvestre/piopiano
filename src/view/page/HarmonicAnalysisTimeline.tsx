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
import {
  analysisOf,
  type Model,
  type Placement,
} from "#state/page/harmonicAnalysis.ts";
import { membersHeard } from "#state/page/harmonicAnalysisReadings.ts";
import {
  type Bar,
  heardUntil,
  type Lane,
  lanes,
  leftOf,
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
 * The score on a single line, with the events and the lanes of interpretation beneath it, each bar under the music it is about.
 * The music not heard yet is veiled.
 */
export function HarmonicAnalysisTimeline({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  const { placement, eventIndex } = model;
  const analysis = analysisOf(model);
  return (
    <section
      className="analysis-timeline"
      aria-label="Score and analysis"
      data-score-scroller
    >
      <div className="analysis-sheet" style={{ width: placement?.width }}>
        <div className="analysis-score">
          <ScoreSheet
            properties={{ xml: analysis.musicXml }}
            attributes={{
              "single-line": "",
              zoom: "70",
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
            />
            {lanes(
              analysis,
              eventIndex,
              model.chosenId,
              membersHeard(analysis, eventIndex, model.heardAs),
            ).map((lane) => (
              <LaneRow
                key={lane.layer}
                analysis={analysis}
                lane={lane}
                placement={placement}
              />
            ))}
          </>
        )}
      </div>
    </section>
  );
}

const placementSchema = z.object({
  lefts: z.array(z.number()),
  width: z.number(),
});
const measureSchema = z.object({ measureNumber: z.number() });

/** One dot for each note, larger where the note changed more. Choosing a dot moves to its note. */
function EventRow({
  analysis,
  placement,
  eventIndex,
}: {
  analysis: Analysis;
  placement: Placement;
  eventIndex: number;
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
            event.revisions.length === 0 && "quiet",
            event.revisions.length >= 5 && "busy",
          )}
          style={{ left: placement.lefts[index] }}
          aria-label={`${Position.label(analysis, event.onset)}: ${changeCount(event.revisions.length)}`}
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
}: {
  analysis: Analysis;
  lane: Lane;
  placement: Placement;
}) {
  return (
    <div
      className={`analysis-lane analysis-lane-${lane.layer.toLowerCase()}`}
      style={{ height: lane.rowCount * ROW_HEIGHT + 6 }}
    >
      <TermButton term={layerTerm(lane.layer)} className="analysis-lane-name">
        {layerName(lane.layer)}
      </TermButton>
      {lane.bars.map((bar) => (
        <BarButton
          key={bar.belief.hypothesis.id}
          analysis={analysis}
          bar={bar}
          placement={placement}
        />
      ))}
    </div>
  );
}

function BarButton({
  analysis,
  bar,
  placement,
}: {
  analysis: Analysis;
  bar: Bar;
  placement: Placement;
}) {
  const dispatch = useAppDispatch();
  const { hypothesis, support } = bar.belief;
  const left = leftOf(analysis, placement, bar.start) - LEAD_IN;
  const right = leftOf(analysis, placement, bar.end) - LEAD_IN - GAP;
  const width = Math.max(right - left, 14);
  return (
    <button
      type="button"
      className={clsx(
        "analysis-bar",
        bar.leads && "leads",
        support < SET_ASIDE_BELOW && "set-aside",
        bar.belief.span.end === undefined && "ongoing",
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
