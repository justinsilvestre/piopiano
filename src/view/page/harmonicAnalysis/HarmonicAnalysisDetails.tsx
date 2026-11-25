import { actions } from "#state/app/appAction.ts";
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import type { Change } from "#state/harmonicAnalysis/belief.ts";
import {
  type Citation,
  kostka,
  type Pattern,
} from "#state/harmonicAnalysis/patterns/pattern.ts";
import * as Position from "#state/harmonicAnalysis/position.ts";
import {
  kindName,
  labelShown,
  likelihoodWord,
} from "#state/harmonicAnalysis/wording.ts";
import { readingKindName } from "#state/page/harmonicAnalysis/chordRelations.ts";
import {
  detailsOf,
  type Held,
  likelihoodCurve,
} from "#state/page/harmonicAnalysis/details.ts";
import { expectationsOnRows } from "#state/page/harmonicAnalysis/expectedOnRows.ts";
import { changesInWords } from "#state/page/harmonicAnalysis/expertNumeral.ts";
import { expertRowsOf } from "#state/page/harmonicAnalysis/expertRows.ts";
import {
  analysisOf,
  type Inspected,
  type Model,
} from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import { homeKeyAt } from "#state/page/harmonicAnalysis/homeKey.ts";
import {
  expectationLookAt,
  readingHeldAt,
  tensionLookAt,
} from "#state/page/harmonicAnalysis/inspected.ts";
import {
  keyRelationOf,
  readingNamed,
} from "#state/page/harmonicAnalysis/keyNames.ts";
import { changeOfModeSources } from "#state/page/harmonicAnalysis/modeChanges.ts";
import { keyModeChangeOf } from "#state/page/harmonicAnalysis/parallelKeys.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { EvidenceList } from "#view/page/harmonicAnalysis/HarmonicAnalysisEvidence.tsx";
import { ExpectationDetails } from "#view/page/harmonicAnalysis/HarmonicAnalysisExpectations.tsx";
import {
  Beginnings,
  Related,
} from "#view/page/harmonicAnalysis/HarmonicAnalysisRelated.tsx";
import {
  ItemLine,
  TensionDetails,
} from "#view/page/harmonicAnalysis/HarmonicAnalysisTensionDetails.tsx";
import {
  TermButton,
  TermText,
} from "#view/page/harmonicAnalysis/HarmonicAnalysisTerms.tsx";
import { LikelihoodMeter } from "#view/ui/LikelihoodMeter.tsx";

/** The chosen hypothesis: what it claims, what it rests on and competes with, and how likely it has been note by note. */
export function HarmonicAnalysisDetails({ model }: { model: Model }) {
  const analysis = analysisOf(model);
  const inspected = inspectedOf(analysis, model);
  if (inspected !== undefined) return inspected;
  const details = detailsOf(analysis, model.eventIndex, model.chosenId);
  if (details === undefined)
    return (
      <section className="analysis-panel analysis-details empty">
        <h2>A closer look</h2>
        <p className="analysis-empty">
          Step through the music one note at a time. Each new note can change
          how the notes before it are heard.
        </p>
        <p className="analysis-empty">
          Choose a bar under the score, or a change in the list, to see what it
          claims, what it rests on, and how likely it has been.
          {model.showsTensionAndNextRows &&
            " Choose a column of the tension row to see what puts that note away from rest."}
        </p>
        <p className="analysis-empty">
          Choose any underlined word to see what it means.
        </p>
      </section>
    );
  const { held, dropped } = details;
  const home = homeKeyAt(analysis, model.eventIndex, model.chosenId);
  const named = (hypothesis: Hypothesis) =>
    readingNamed(analysis, hypothesis, home, model.eventIndex);
  const hypothesis = named(details.hypothesis);
  return (
    // Keyed by the hypothesis so that a newly chosen one is shown from the top.
    <section key={hypothesis.id} className="analysis-panel analysis-details">
      <h2>
        <span className="analysis-change-layer">
          {readingKindName(hypothesis)}
        </span>{" "}
        {labelShown(hypothesis)}
      </h2>
      <p className="analysis-claim">
        <TermText text={hypothesis.claim} />
      </p>
      <KeyRelation sentences={keyRelationOf(details.hypothesis, home)} />
      <ModeChange
        change={keyModeChangeOf(
          analysis,
          model.eventIndex,
          details.hypothesis,
          home,
        )}
      />
      {hypothesis.pattern !== undefined && (
        <PatternDefinition pattern={hypothesis.pattern} />
      )}
      {dropped.length > 0 && (
        <div className="analysis-dropped">
          <h3>Offered at first, dropped since</h3>
          {dropped.map(({ place, reason }) => (
            <p key={place}>
              <strong>{place}.</strong> {reason}
            </p>
          ))}
        </div>
      )}
      {held === undefined ? (
        <p className="analysis-empty">
          Nothing heard so far has suggested this. Step forward to see it come
          up.
        </p>
      ) : (
        <HeldDetails
          analysis={analysis}
          held={held}
          eventIndex={model.eventIndex}
          named={named}
        />
      )}
    </section>
  );
}

/** The closer look at a note's tension or at one thing expected, where one is chosen and still on the screen. */
function inspectedOf(analysis: Analysis, model: Model) {
  const { inspected, eventIndex, chosenId } = model;
  if (inspected?.kind === "Tension") {
    const look = tensionLookAt(
      analysis,
      eventIndex,
      chosenId,
      inspected.eventIndex,
    );
    return look && <TensionDetails look={look} />;
  }
  if (inspected?.kind === "Expert")
    return <ExpertLabelDetails analysis={analysis} inspected={inspected} />;
  if (inspected?.kind !== "Expectation") return undefined;
  const expectation = expectationLookAt(
    analysis,
    eventIndex,
    chosenId,
    inspected.expectationId,
  );
  const row =
    expectation === undefined || expectation.shownIn === "NoteMotion"
      ? undefined
      : expectationsOnRows(analysis, eventIndex, chosenId).get(
          expectation.shownIn,
        );
  return (
    expectation && (
      <ExpectationDetails
        analysis={analysis}
        expectation={expectation}
        undrawn={row?.undrawn ?? []}
      />
    )
  );
}

/** The closer look at a bar of an expert's row: the expert's label, its key, and where it begins. */
function ExpertLabelDetails({
  analysis,
  inspected,
}: {
  analysis: Analysis;
  inspected: Extract<Inspected, { kind: "Expert" }>;
}) {
  const reading = analysis.experts?.find(
    (each) => each.name === inspected.expert,
  );
  const row =
    reading &&
    expertRowsOf(reading).find((each) => each.kind === inspected.row);
  const bar = row?.bars.find((each) => each.start === inspected.start);
  if (row === undefined || bar === undefined) return null;
  const { first } = bar;
  const words =
    inspected.row === "Chords" ? changesInWords(bar.label) : undefined;
  return (
    <section className="analysis-panel analysis-details">
      <h2>
        <TermButton term="ExpertReading" className="analysis-change-layer">
          {row.name}
        </TermButton>{" "}
        {bar.label}
      </h2>
      <p className="analysis-claim">
        {inspected.row === "Chords"
          ? `${inspected.expert} labels this ${first.numeral} in ${first.key}, from measure ${first.measure}, beat ${Position.beatName(first.beat)}.`
          : `${inspected.expert} hears ${first.key} from measure ${first.measure}, beat ${Position.beatName(first.beat)}.`}
      </p>
      {words !== undefined && (
        <p className="analysis-claim">That is, {words}.</p>
      )}
      <p className="analysis-empty">
        The expert wrote this knowing the whole passage, so it is shown from the
        start rather than as the music is heard.
      </p>
    </section>
  );
}

/** How a key relates to the home key, and whether the two are closely related, with the textbook page that defines the relations. */
function KeyRelation({ sentences }: { sentences: readonly string[] }) {
  if (sentences.length === 0) return null;
  return (
    <div className="analysis-related">
      <h3>How it relates to the home key</h3>
      {sentences.map((sentence) => (
        <p key={sentence} className="analysis-rest">
          <TermText text={sentence} />
        </p>
      ))}
      <p>
        <cite>{citationText(KEY_RELATIONS_CITATION)}</cite>
      </p>
    </div>
  );
}

const KEY_RELATIONS_CITATION = kostka(300);

/** How a key changes only the mode of the key with the same tonic before it, with the textbook pages that call this a change of mode. */
function ModeChange({
  change,
}: {
  change: ReturnType<typeof keyModeChangeOf>;
}) {
  if (change === undefined) return null;
  return (
    <div className="analysis-related">
      <h3>How it relates to {change.against}</h3>
      <p className="analysis-rest">
        <TermText text={change.sentence} />
      </p>
      <p>
        <cite>{changeOfModeSources}</cite>
      </p>
    </div>
  );
}

/** What the textbooks call the pattern the hypothesis is an instance of, and where each says so. */
function PatternDefinition({ pattern }: { pattern: Pattern }) {
  return (
    <div className="analysis-definition">
      <p>
        <strong>{pattern.name}.</strong> {pattern.definition}{" "}
        <cite>{citationText(pattern.citation)}</cite>
      </p>
      {pattern.variants?.map((variant) => (
        <p key={variant.text}>
          {variant.text} <cite>{citationText(variant.citation)}</cite>
        </p>
      ))}
    </div>
  );
}

function citationText(citation: Citation): string {
  return `${citation.source}, p. ${citation.page}`;
}

function HeldDetails({
  analysis,
  held,
  eventIndex,
  named,
}: {
  analysis: Analysis;
  held: Held;
  eventIndex: number;
  named: (hypothesis: Hypothesis) => Hypothesis;
}) {
  return (
    <>
      <p className="analysis-standing">
        <span>{held.place}</span>
        <LikelihoodMeter likelihood={held.belief.likelihood} />
        <span>{likelihoodWord(held.belief.standing, held.rank)}</span>
      </p>
      <LikelihoodChart
        analysis={analysis}
        hypothesisId={held.belief.hypothesis.id}
        eventIndex={eventIndex}
      />
      <RestAndOpen
        analysis={analysis}
        eventIndex={eventIndex}
        readingId={held.belief.hypothesis.id}
      />
      <Related title="Takes in" beliefs={held.takesIn} named={named} />
      <Beginnings beginnings={held.beginnings} />
      <Related title="Rests on" beliefs={held.restsOn} named={named} />
      <Related title="Competes with" beliefs={held.rivals} named={named} />
      <Related
        title="Ruled out by the notes"
        beliefs={held.ruledOut}
        named={named}
      />
      <Related title="Carries" beliefs={held.carries} named={named} />
      <h3>How it got here</h3>
      <ol className="analysis-history">
        {held.history.map((change) => (
          <HistoryItem
            key={`${change.eventIndex} ${change.revision.kind}`}
            analysis={analysis}
            change={change}
          />
        ))}
      </ol>
    </>
  );
}

/** How likely the hypothesis has been over the course of the passage, drawn up to the current note. */
function LikelihoodChart({
  analysis,
  hypothesisId,
  eventIndex,
}: {
  analysis: Analysis;
  hypothesisId: string;
  eventIndex: number;
}) {
  const width = analysis.events.length;
  const points = likelihoodCurve(analysis, hypothesisId, eventIndex);
  const path = points
    .map(([x, likelihood], index) =>
      index === 0 ? `M${x} ${1 - likelihood}` : `H${x} V${1 - likelihood}`,
    )
    .join(" ");
  return (
    <svg
      className="analysis-chart"
      viewBox={`0 -0.05 ${width} 1.1`}
      preserveAspectRatio="none"
      role="img"
      aria-label="How likely this reading has been over the passage so far"
    >
      <line className="analysis-chart-base" x1="0" y1="1" x2={width} y2="1" />
      <path className="analysis-chart-line" d={path} />
    </svg>
  );
}

/** What the reading holds at rest, how far from it the reading stands at its latest note, and what it still expects. */
function RestAndOpen({
  analysis,
  eventIndex,
  readingId,
}: {
  analysis: Analysis;
  eventIndex: number;
  readingId: string;
}) {
  const dispatch = useAppDispatch();
  const held = readingHeldAt(analysis, eventIndex, readingId);
  if (held === undefined) return null;
  const hasRest = held.rest !== undefined || held.distance.length > 0;
  return (
    <>
      {hasRest && (
        <div className="analysis-related">
          <h3>At rest</h3>
          {held.rest !== undefined && (
            <p className="analysis-rest">
              <TermText text={held.rest} />
            </p>
          )}
          {held.distance.length > 0 && (
            <ul className="analysis-evidence">
              {held.distance.map((item) => (
                <ItemLine key={item.text} item={item} />
              ))}
            </ul>
          )}
        </div>
      )}
      {held.open.length > 0 && (
        <div className="analysis-related">
          <h3>Left open</h3>
          <ul>
            {held.open.map((expectation) => (
              <li key={expectation.id}>
                <button
                  type="button"
                  className="analysis-related-button"
                  onClick={() =>
                    dispatch(
                      actions.harmonicAnalysisExpectationChosen(expectation.id),
                    )
                  }
                >
                  <span className="analysis-change-layer">Expected</span>{" "}
                  <strong>{expectation.label}</strong>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function HistoryItem({
  analysis,
  change,
}: {
  analysis: Analysis;
  change: Change;
}) {
  const dispatch = useAppDispatch();
  const onset = analysis.events[change.eventIndex]?.onset ?? 0;
  return (
    <li className="analysis-history-item">
      <button
        type="button"
        className="analysis-history-when"
        onClick={() =>
          dispatch(actions.harmonicAnalysisEventChosen(change.eventIndex))
        }
      >
        {Position.label(analysis, onset)}
      </button>
      <span
        className={`analysis-kind analysis-kind-${change.revision.kind.toLowerCase()}`}
      >
        {kindName(change.revision.kind)}
      </span>
      <EvidenceList evidence={change.revision.evidence} />
    </li>
  );
}
