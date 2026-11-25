import clsx from "clsx";
import { type CSSProperties, Fragment, memo, useMemo } from "react";
import { z } from "zod";
import { parse } from "#core/schema.ts";
import { actions } from "#state/app/appAction.ts";
import {
  type Analysis,
  type Hypothesis,
  hasSnapshots,
  type Standing,
} from "#state/harmonicAnalysis/analysis.ts";
import { isEndOf } from "#state/harmonicAnalysis/analysisEnd.ts";
import { heardUntil } from "#state/harmonicAnalysis/belief.ts";
import { layerTerm } from "#state/harmonicAnalysis/glossary.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import {
  labelShown,
  layerName,
  likelihoodWord,
} from "#state/harmonicAnalysis/wording.ts";
import type { BarPiece } from "#state/page/harmonicAnalysis/barPieces.ts";
import {
  bassNotesShown,
  isBassReading,
} from "#state/page/harmonicAnalysis/bassNotes.ts";
import { changeCounts } from "#state/page/harmonicAnalysis/changes.ts";
import type { DroppedKey } from "#state/page/harmonicAnalysis/droppedKeys.ts";
import { expectedRow } from "#state/page/harmonicAnalysis/expected.ts";
import {
  expectationsOnRows,
  type RowExpectations,
} from "#state/page/harmonicAnalysis/expectedOnRows.ts";
import { expertRowsOf } from "#state/page/harmonicAnalysis/expertRows.ts";
import {
  analysisOf,
  type Model,
  type Placement,
  SCORE_ZOOM,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { homeKeyAt } from "#state/page/harmonicAnalysis/homeKey.ts";
import { readingNamed } from "#state/page/harmonicAnalysis/keyNames.ts";
import { labelWidthOf } from "#state/page/harmonicAnalysis/labelForms.ts";
import {
  type FoldedLane,
  foldedLanes,
  rowsShownFolded,
} from "#state/page/harmonicAnalysis/laneFolds.ts";
import {
  idsJoinedToOf,
  linkedIdsOf,
} from "#state/page/harmonicAnalysis/linkedEmphasis.ts";
import type { OpenChordGroup } from "#state/page/harmonicAnalysis/openChordGroup.ts";
import { unworkedLeft } from "#state/page/harmonicAnalysis/progress.ts";
import { scoreStepOf } from "#state/page/harmonicAnalysis/scoreSteps.ts";
import {
  eventsIn,
  type Stretch,
  stretchInView,
} from "#state/page/harmonicAnalysis/stretch.ts";
import {
  type Bar,
  blocksOf,
  eventLeftOf,
  type Lane,
  lanes,
  leftOf,
  ROWS_PER_BLOCK,
} from "#state/page/harmonicAnalysis/timeline.ts";
import type { TimeSpan } from "#state/page/harmonicAnalysis/timeSpans.ts";
import type { ScoreInfo } from "#state/page/piece.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";
import {
  barRoomOf,
  chipLeftBeside,
  labelEndOf,
} from "#view/page/harmonicAnalysis/barRoom.ts";
import {
  ChordGroupBar,
  ChordGroupList,
} from "#view/page/harmonicAnalysis/HarmonicAnalysisChordGroup.tsx";
import { ExpectedRow } from "#view/page/harmonicAnalysis/HarmonicAnalysisExpectedRow.tsx";
import { ExpertRowView } from "#view/page/harmonicAnalysis/HarmonicAnalysisExpertRows.tsx";
import {
  CadenceForms,
  FittingForms,
  isLyingBack,
  LabelForms,
} from "#view/page/harmonicAnalysis/HarmonicAnalysisLabelForms.tsx";
import { MarkButton } from "#view/page/harmonicAnalysis/HarmonicAnalysisMark.tsx";
import { MeasureNumbers } from "#view/page/harmonicAnalysis/HarmonicAnalysisMeasureNumbers.tsx";
import { RowExpectationsView } from "#view/page/harmonicAnalysis/HarmonicAnalysisRowExpectations.tsx";
import { TabButton } from "#view/page/harmonicAnalysis/HarmonicAnalysisTab.tsx";
import { TailButton } from "#view/page/harmonicAnalysis/HarmonicAnalysisTail.tsx";
import { TensionRow } from "#view/page/harmonicAnalysis/HarmonicAnalysisTensionRow.tsx";
import { TermButton } from "#view/page/harmonicAnalysis/HarmonicAnalysisTerms.tsx";
import {
  GAP,
  LANE_PADDING,
  LEAD_IN,
  NARROW_BELOW,
  plainLabelRoomOf,
  ROW_HEIGHT,
  TIGHT_BELOW,
} from "#view/page/harmonicAnalysis/layout.ts";
import { usePointing } from "#view/page/harmonicAnalysis/pointing.ts";
import {
  type Positions,
  positionsOf,
} from "#view/page/harmonicAnalysis/positions.ts";

/** The color of the note heads of the bass. */
const BASS_FILL = "var(--analysis-voice-bass)";

/**
 * How much of the blank margin above and below the score is cut away, in pixels for each percent of zoom.
 * The score is drawn with a margin of half a pixel per percent of zoom on each side, beyond the highest and lowest note.
 */
const SCORE_TRIM_PER_ZOOM = 0.3;

/** The room the sheet leaves past the end of the score, in pixels, for what the last notes lead the ear to expect. */
const ROOM_PAST_END = 200;

/**
 * The score on a single line, with the events and the lanes of hypotheses beneath it, each bar under the music it is about.
 * The music not heard yet is veiled.
 */
export function HarmonicAnalysisTimeline({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  const { placement, eventIndex } = model;
  const analysis = analysisOf(model);
  const { source, chosenId } = model;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the bass notes depend only on these parts of the model.
  const noteFills = useMemo(
    () =>
      bassNotesShown(model).map(({ eventIndex, midi }) => ({
        index: scoreStepOf(analysis, eventIndex),
        midi,
        fill: BASS_FILL,
      })),
    [analysis, source, eventIndex, chosenId],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: the stretch in view depends only on what the score drew and where it placed its steps.
  const expected = useMemo(
    () =>
      expectedRow(
        analysis,
        eventIndex,
        chosenId,
        model.rowsKept.expected,
        stretchInView(model),
      ),
    [
      analysis,
      eventIndex,
      chosenId,
      model.rowsKept.expected,
      model.drawn,
      model.placement,
    ],
  );
  const onRows = useMemo(
    () => expectationsOnRows(analysis, eventIndex, chosenId),
    [analysis, eventIndex, chosenId],
  );
  const expertRows = useMemo(
    () => (analysis.experts ?? []).flatMap(expertRowsOf),
    [analysis.experts],
  );
  /** The experts' chords rows go beneath the app's chords, and their key rows beneath its keys. */
  const expertRowsAfter = (layer: string) =>
    expertRows.filter(
      (row) =>
        (layer === "Harmony" && row.kind === "Chords") ||
        (layer === "Key" && row.kind === "Key"),
    );
  const inspectedId =
    model.inspected?.kind === "Expectation"
      ? model.inspected.expectationId
      : undefined;
  const positions = useMemo(
    () => placement && positionsOf(analysis, placement),
    [analysis, placement],
  );
  const stretch = stretchInView(model);
  const home = homeKeyAt(analysis, eventIndex, chosenId);
  const named = (hypothesis: Hypothesis) =>
    readingNamed(analysis, hypothesis, home, eventIndex);
  return (
    <section
      className="analysis-timeline"
      aria-label="Score and analysis"
      data-score-scroller
    >
      <div
        className="analysis-sheet"
        style={{ width: placement && placement.width + ROOM_PAST_END }}
      >
        <div
          className={clsx(
            "analysis-score",
            isEndOf(analysis, eventIndex) && "at-end",
          )}
          style={
            {
              "--score-trim": `${Math.round(SCORE_ZOOM * SCORE_TRIM_PER_ZOOM)}px`,
            } as CSSProperties
          }
        >
          <ScoreSheet
            properties={{
              xml: analysis.musicXml,
              noteFills,
              ghosts: expected.ghosts.map((ghost) => ({
                ...ghost,
                index: scoreStepOf(analysis, ghost.index),
                atIndex: scoreStepOf(analysis, ghost.atIndex),
              })),
            }}
            attributes={{
              "single-line": "",
              zoom: String(SCORE_ZOOM),
              "cursor-index": String(scoreStepOf(analysis, eventIndex)),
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
              "stretch-drawn": (event) => {
                const drawn = parse(stretchDrawnSchema, event.detail);
                if (drawn.ok)
                  dispatch(
                    actions.harmonicAnalysisStretchDrawn(
                      drawn.value.left,
                      drawn.value.right,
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
          {placement && positions && (
            <MeasureNumbers
              analysis={analysis}
              placement={placement}
              positions={positions}
              stretch={stretch}
            />
          )}
          {placement && <UnworkedVeil model={model} placement={placement} />}
        </div>
        {placement && positions && (
          <>
            {model.showsTensionAndNextRows && (
              <TensionRow
                model={model}
                positions={positions}
                stretch={stretch}
              />
            )}
            <EventRow
              analysis={analysis}
              placement={placement}
              stretch={stretch}
              eventIndex={eventIndex}
              counts={changeCounts(analysis, chosenId, eventIndex)}
            />
            {model.showsTensionAndNextRows && hasSnapshots(analysis) && (
              <ExpectedRow
                positions={positions}
                row={expected}
                inspected={model.inspected}
              />
            )}
            {foldedLanes(
              lanes(
                analysis,
                eventIndex,
                chosenId,
                model.rowsKept.lanes,
                stretch,
              ),
              model.rowsOpened,
              rowsShownFolded(model.isWindowShort),
              model.rowsKept.lines,
            ).map((lane) => (
              <Fragment key={lane.layer}>
                <LaneRow
                  lane={lane}
                  pointedId={model.pointedId}
                  positions={positions}
                  expectations={onRows.get(lane.layer)}
                  inspectedId={inspectedId}
                  openGroup={model.openChordGroup}
                  named={named}
                />
                <ChordGroupList
                  positions={positions}
                  bars={lane.bars}
                  open={model.openChordGroup}
                  chosenId={chosenId}
                />
                {expertRowsAfter(lane.layer).map((row) => (
                  <ExpertRowView
                    key={row.name}
                    positions={positions}
                    row={row}
                    inspected={model.inspected}
                  />
                ))}
              </Fragment>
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
const stretchDrawnSchema = z.object({ left: z.number(), right: z.number() });
const measureSchema = z.object({ measureNumber: z.number() });

/** A note that changed at least this many readings in the way of hearing followed has a larger dot. */
const BUSY_FROM = 5;

/**
 * One dot for each note in the stretch drawn, larger where a note heard so far changed more in the way of hearing followed,
 * and small where it changed nothing. Choosing a dot moves to its note.
 */
function EventRow({
  analysis,
  placement,
  stretch,
  eventIndex,
  counts,
}: {
  analysis: Analysis;
  placement: Placement;
  stretch: Stretch | undefined;
  eventIndex: number;
  counts: readonly (number | undefined)[];
}) {
  const dispatch = useAppDispatch();
  const { from, to } = eventsIn(analysis, stretch);
  return (
    <div className="analysis-lane analysis-events">
      <span className="analysis-lane-name">Changes</span>
      {analysis.events.slice(from, to).map((_, offset) => {
        const index = from + offset;
        return (
          <button
            type="button"
            key={index}
            className={clsx(
              "analysis-event",
              index === eventIndex && "current",
              index > eventIndex && "unheard",
              counts[index] === 0 && "quiet",
              (counts[index] ?? 0) >= BUSY_FROM && "busy",
            )}
            style={{ left: eventLeftOf(analysis, placement, index) }}
            aria-label={eventLabel(analysis, index, counts[index])}
            aria-current={index === eventIndex ? "step" : undefined}
            onClick={() => dispatch(actions.harmonicAnalysisEventChosen(index))}
          />
        );
      })}
    </div>
  );
}

/** The place of a note, or the end of the music, with how much it changed where that has been worked out. */
function eventLabel(
  analysis: Analysis,
  eventIndex: number,
  count: number | undefined,
): string {
  const place = isEndOf(analysis, eventIndex)
    ? "After the last note"
    : Position.label(analysis, analysis.events[eventIndex]?.onset ?? 0);
  if (count === undefined) return place;
  if (count === 0) return `${place}: no changes`;
  return count === 1 ? `${place}: 1 change` : `${place}: ${count} changes`;
}

function LaneRow({
  lane,
  pointedId,
  positions,
  expectations,
  inspectedId,
  openGroup,
  named,
}: {
  lane: FoldedLane;
  /** The reading pointed at, whose joined bars are outlined with it. */
  pointedId: string | undefined;
  positions: Positions;
  expectations: RowExpectations | undefined;
  inspectedId: string | undefined;
  openGroup: OpenChordGroup | undefined;
  /** Names a reading as the page shows it, such as a key by how it relates to the home key. */
  named: (hypothesis: Hypothesis) => Hypothesis;
}) {
  const linkables = lane.bars.flatMap((bar) => [
    linkableOf(bar),
    ...(bar.marks ?? []).map((mark) => ({
      id: mark.id,
      joinedTo: [bar.belief.hypothesis.id],
    })),
  ]);
  const linked = linkedIdsOf(linkables, pointedId);
  const joinedTo = idsJoinedToOf(linkables);
  return (
    <div
      className={`analysis-lane analysis-lane-${lane.layer.toLowerCase()}`}
      style={{ height: lane.rowCount * ROW_HEIGHT + 2 * LANE_PADDING }}
    >
      <TermButton term={layerTerm(lane.layer)} className="analysis-lane-name">
        {layerName(lane.layer)}
      </TermButton>
      <LaneFoldButton lane={lane} />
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
          {block.bars.map((bar) =>
            bar.dropped ? (
              <DroppedKeyBar
                key={`dropped:${bar.belief.hypothesis.id}:${bar.start}`}
                positions={positions}
                bar={bar}
                dropped={bar.dropped}
                row={bar.row % ROWS_PER_BLOCK}
              />
            ) : bar.group ? (
              <ChordGroupBar
                key={bar.belief.hypothesis.id}
                positions={positions}
                bar={bar}
                group={bar.group}
                row={bar.row % ROWS_PER_BLOCK}
                open={openGroup}
              />
            ) : bar.tail ? (
              <TailButton
                key={bar.belief.hypothesis.id}
                positions={positions}
                bar={bar}
                row={bar.row % ROWS_PER_BLOCK}
                isLinked={linked.has(bar.belief.hypothesis.id)}
              />
            ) : bar.tab ? (
              <TabButton
                key={bar.belief.hypothesis.id}
                positions={positions}
                bar={bar}
                row={bar.row % ROWS_PER_BLOCK}
                isLinked={linked.has(bar.belief.hypothesis.id)}
                named={named}
              />
            ) : (
              <BarButton
                key={bar.belief.hypothesis.id}
                positions={positions}
                hypothesis={named(bar.belief.hypothesis)}
                standing={bar.belief.standing}
                likelihood={bar.belief.likelihood}
                rank={bar.rank}
                pieces={bar.pieces}
                isOngoing={bar.belief.span.end === undefined}
                start={bar.start}
                end={bar.end}
                roomEnd={bar.roomEnd}
                row={bar.row % ROWS_PER_BLOCK}
                leads={bar.leads}
                isLinked={linked.has(bar.belief.hypothesis.id)}
                isJoinedTo={joinedTo.has(bar.belief.hypothesis.id)}
                isBracket={bar.isBracket === true}
                isBehind={bar.isBehind === true}
                keepsKey={bar.keepsKey === true}
                isClosed={bar.isClosed === true}
                change={bar.change}
                emphasis={bar.emphasis}
              />
            ),
          )}
          {block.bars.flatMap((bar) =>
            (bar.marks ?? []).map((mark) => (
              <MarkButton
                key={`mark:${mark.id}`}
                positions={positions}
                layer={lane.layer}
                mark={mark}
                row={bar.row % ROWS_PER_BLOCK}
                isLinked={linked.has(mark.id)}
              />
            )),
          )}
        </div>
      ))}
      {lane.chordless.map((span) => (
        <NoChordMark key={span.start} positions={positions} span={span} />
      ))}
      {expectations && (
        <RowExpectationsView
          positions={positions}
          row={expectations}
          chosenId={inspectedId}
          chipLeftIn={(row, left) =>
            chipLeftBeside(labelsInRow(lane, row, positions, named), left)
          }
        />
      )}
    </div>
  );
}

function linkableOf(bar: Bar) {
  return { id: bar.belief.hypothesis.id, joinedTo: bar.joinedTo };
}

/** Under the name of a row folded to its top rows, a button that opens the rest, or folds an opened row again. */
function LaneFoldButton({ lane }: { lane: FoldedLane }) {
  const dispatch = useAppDispatch();
  if (lane.hiddenCount === 0 && !lane.isOpened) return null;
  return (
    <button
      type="button"
      className="analysis-lane-fold"
      aria-expanded={lane.isOpened}
      onClick={() => dispatch(actions.harmonicAnalysisRowToggled(lane.layer))}
    >
      {lane.isOpened ? "Show fewer" : `Show ${lane.hiddenCount} more`}
    </button>
  );
}

/** Where the labels of a row of the lane's top block lie, in pixels from the left of the sheet. */
function labelsInRow(
  lane: Lane,
  row: number,
  positions: Positions,
  named: (hypothesis: Hypothesis) => Hypothesis,
): readonly Readonly<{ left: number; right: number }>[] {
  return lane.bars
    .filter((bar) => bar.row === row)
    .map((bar) => ({
      left: positions.leftAt(bar.start),
      right: labelEndOf(positions, bar, named),
    }));
}

const NO_CHORD = "No chord";

/** A mark on the top row of the chords lane over music where no chord is heard, so that the gap does not read as the chord before going on. */
function NoChordMark({
  positions,
  span,
}: {
  positions: Positions;
  span: TimeSpan;
}) {
  const left = positions.leftAt(span.start);
  const width = Math.max(positions.leftAt(span.end) - GAP - left, 6);
  return (
    <span
      className="analysis-no-chord"
      style={{ left, width, top: LANE_PADDING }}
      title="No chord is heard here."
      role="img"
      aria-label="No chord is heard here."
    >
      {labelWidthOf(NO_CHORD) <= width && NO_CHORD}
    </span>
  );
}

/** A bar, drawn again only when what it shows changes, since a step changes few of the many bars. */
const BarButton = memo(function BarButton({
  positions,
  hypothesis,
  standing,
  likelihood,
  rank,
  pieces,
  isOngoing,
  start,
  end,
  roomEnd,
  row,
  leads,
  isLinked,
  isJoinedTo,
  isBracket,
  isBehind,
  keepsKey,
  isClosed,
  change,
  emphasis,
}: {
  positions: Positions;
  hypothesis: Hypothesis;
  standing: Standing;
  likelihood: number;
  rank: Bar["rank"];
  pieces: Bar["pieces"];
  isOngoing: boolean;
  start: number;
  end: number;
  roomEnd: number;
  row: number;
  leads: boolean;
  /** Whether a shape joined to this bar, or the bar this one is joined to, is pointed at, so that it is outlined with it. */
  isLinked: boolean;
  /** Whether a shape such as a tail is joined to the bar, so that pointing at the bar outlines that shape too. */
  isJoinedTo: boolean;
  /** Whether the bar is drawn as a bracket under the bars it takes in, so that pointing at it outlines those bars too. */
  isBracket: boolean;
  /** Whether the bar is a chord offered behind the chord above it, or a numeral of one, drawn with a solid edge and plain type. */
  isBehind: boolean;
  /** Whether every form of the bar's label names its key (see `Bar`). */
  keepsKey: boolean;
  /** Whether the bar is a group closed by its cadence, so that it ends with a firm edge. */
  isClosed: boolean;
  change: Bar["change"];
  emphasis: Bar["emphasis"];
}) {
  const dispatch = useAppDispatch();
  const pointing = usePointing(
    isJoinedTo || isBracket ? hypothesis.id : undefined,
  );
  const { left, right, width, room, labelRoom } = barRoomOf(
    positions,
    { start, end, roomEnd },
    change !== undefined,
  );
  const liesBack = isLyingBack(hypothesis, right);
  return (
    <button
      type="button"
      className={clsx(
        "analysis-bar",
        leads && "leads",
        isLinked && "linked",
        isBracket && "bracket",
        isBehind && "behind",
        isClosed && "closed",
        (standing !== "Live" || rank === "SetAside") && "set-aside",
        pieces && "pieced",
        isOngoing && "ongoing",
        width < NARROW_BELOW && "narrow",
        width < TIGHT_BELOW && "tight",
        width < NARROW_BELOW && room > width && "spills",
        liesBack && "lies-back",
        change && `changed changed-${change.toLowerCase()}`,
        `emphasis-${emphasis.toLowerCase()}`,
        isBassReading(hypothesis) && "voice voice-bass",
      )}
      style={
        {
          left,
          width,
          top: row * ROW_HEIGHT,
          "--likelihood": likelihood,
          "--bar-width": `${width}px`,
          "--room": `${room}px`,
          "--bar-left": left,
          "--label-room": labelRoom,
        } as CSSProperties
      }
      title={hypothesis.claim}
      aria-label={`${layerName(hypothesis.layer)}: ${labelShown(hypothesis)}. ${hypothesis.claim} ${likelihoodWord(standing, rank)}.`}
      aria-pressed={emphasis === "Chosen"}
      onClick={() =>
        dispatch(actions.harmonicAnalysisHypothesisChosen(hypothesis.id))
      }
      {...pointing}
    >
      {pieces?.map((piece) => (
        <BarPieceView
          key={piece.start}
          piece={piece}
          left={positions.leftAt(piece.start) - left}
          right={positions.leftAt(piece.end) - left}
        />
      ))}
      <span className="analysis-bar-label">
        {liesBack ? (
          <CadenceForms hypothesis={hypothesis} right={right} />
        ) : (
          <LabelForms
            hypothesis={hypothesis}
            room={labelRoom}
            keepsKey={keepsKey}
          />
        )}
      </span>
    </button>
  );
});

/**
 * A light trace of a key offered earlier and dropped since, over the music it was offered for, saying why when pointed at.
 * Choosing it gives a closer look at the key.
 */
function DroppedKeyBar({
  positions,
  bar,
  dropped,
  row,
}: {
  positions: Positions;
  bar: Bar;
  dropped: DroppedKey;
  row: number;
}) {
  const dispatch = useAppDispatch();
  const left = positions.leftAt(bar.start);
  const width = Math.max(positions.leftAt(bar.end) - GAP - left, 14);
  const room = plainLabelRoomOf(width);
  return (
    <button
      type="button"
      className="analysis-bar analysis-dropped-key"
      style={
        {
          left,
          width,
          top: row * ROW_HEIGHT,
          "--bar-left": left,
          "--label-room": room,
        } as CSSProperties
      }
      title={dropped.reason}
      aria-label={`Key: ${dropped.label}. ${dropped.reason}`}
      onClick={() =>
        dispatch(
          actions.harmonicAnalysisHypothesisChosen(bar.belief.hypothesis.id),
        )
      }
    >
      <span className="analysis-bar-label">
        <FittingForms forms={dropped.labelForms} room={room} />
      </span>
    </button>
  );
}

/** A stretch of a bar drawn as its hypothesis stands there: fuller the likelier it is, and struck through where it is set aside. */
function BarPieceView({
  piece,
  left,
  right,
}: {
  piece: BarPiece;
  left: number;
  right: number;
}) {
  return (
    <span
      className={clsx(
        "analysis-bar-piece",
        piece.rank === "MostLikely" && "most-likely",
        piece.rank === "SetAside" && "set-aside",
      )}
      style={
        {
          left,
          width: Math.max(right - left, 0),
          "--likelihood": piece.likelihood,
        } as CSSProperties
      }
    />
  );
}

/** Covers the music that the analysis has not been worked out for yet. */
function UnworkedVeil({
  model,
  placement,
}: {
  model: Model;
  placement: Placement;
}) {
  const left = unworkedLeft(model, placement);
  if (left === undefined) return null;
  return (
    <div
      className="analysis-unworked"
      style={{ left: left - LEAD_IN }}
      title="Not worked out yet"
    />
  );
}
