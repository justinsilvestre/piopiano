import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import type { Section } from "#state/library/section.ts";
import * as SectionOutline from "#state/library/sectionOutline.ts";
import type { Model } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import * as PieceKeys from "#state/page/pieceKeys.ts";
import {
  currentName,
  findSection,
  isLoaded,
  keyAbove,
  rangeLabel,
  sectionAttempts,
  showsHandLine,
  showsKey,
} from "#state/page/pieceSections.ts";
import type { Suggested } from "#state/page/sectionSuggestions.ts";
import * as SectionSuggestions from "#state/page/sectionSuggestions.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import type { Hands } from "#state/score/hand.ts";
import * as Hand from "#state/score/hand.ts";
import type { ChosenKey } from "#state/score/key.ts";
import * as Key from "#state/score/key.ts";
import * as Session from "#state/session.ts";
import * as Aria from "#state/ui/aria.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import {
  PieceSectionDetails,
  PieceSectionDetailsForm,
} from "#view/page/PieceSectionDetails.tsx";
import { KeyLabel } from "#view/ui/KeyLabel.tsx";
import { MedalColumns, MedalOnlyEarned } from "#view/ui/Medal.tsx";

/** The bar above the score: the selected section or temporary range, Loop, and what to tap next while measures are being picked. */
export function PieceSectionsBar({
  session,
  model,
}: {
  session: Session.Session;
  model: Model;
}) {
  return (
    <div className="section-bar">
      {model.origin === "FromLibrary" ? (
        <SectionControl session={session} model={model} />
      ) : null}
      <LoopToggle model={model} />
    </div>
  );
}

function SectionControl({
  session,
  model,
}: {
  session: Session.Session;
  model: Model;
}) {
  const dispatch = useAppDispatch();
  const range = Piece.activeRange(session, model);
  const sectionId = Piece.activeSectionId(model);
  const [chosen, workedOut] = Piece.activeKeySources(session, model);
  return (
    <div
      className="menu-anchor section-control"
      id={Piece.menuElementId("SectionMenu")}
    >
      <button
        className="section-bar-button"
        {...Aria.expanded(model.openMenu === "SectionMenu")}
        aria-controls="section-menu-popover"
        aria-label={`Section: ${currentName(session, model)}`}
        disabled={!isLoaded(model.score)}
        onClick={() => dispatch(actions.pieceMenuToggled("SectionMenu"))}
      >
        <span className="section-bar-heading">
          <span className="section-bar-name">
            {currentName(session, model)}
          </span>
          {range === undefined ? null : (
            <span className="section-range">
              {rangeLabel(range[0], range[1])}
            </span>
          )}
        </span>
        <span className="outline-key">
          <SectionKeyLabel
            model={model}
            chosen={chosen}
            workedOut={workedOut}
          />
        </span>
        {model.temporaryRange === undefined && sectionId !== undefined ? (
          <Medals session={session} model={model} sectionId={sectionId} />
        ) : (
          <span className="section-bar-temporary">
            <span className="tag">Temporary</span>
          </span>
        )}
        <span className="icon icon-chevron" aria-hidden="true" />
      </button>
      <TemporaryActions model={model} />
      {model.openMenu === "SectionMenu" ? (
        <Menu session={session} model={model} />
      ) : null}
    </div>
  );
}

function TemporaryActions({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  if (model.temporaryRange === undefined) return null;
  return (
    <>
      {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
      <button
        className="button button-small-quiet"
        onClick={() => dispatch(actions.pieceSaveTemporaryPressed())}
      >
        Save
      </button>
      {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
      <button
        className="button button-small-quiet"
        onClick={() => dispatch(actions.pieceTemporaryRangeCleared())}
      >
        Clear
      </button>
    </>
  );
}

function LoopToggle({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  return (
    <button
      className={clsx("loop-toggle", { "loop-on": model.loop })}
      {...Aria.pressed(model.loop)}
      title="Repeat the section while listening"
      onClick={() => dispatch(actions.pieceLoopToggled())}
    >
      <span className="icon icon-loop" aria-hidden="true" />
      Loop
    </button>
  );
}

function Menu({ session, model }: { session: Session.Session; model: Model }) {
  const detailsSection =
    model.detailsSectionId === undefined
      ? undefined
      : findSection(session, model, model.detailsSectionId);
  return (
    <div
      className="popover section-menu"
      id="section-menu-popover"
      aria-label="Sections"
      role="dialog"
    >
      {model.sectionForm !== undefined ? (
        <PieceSectionDetailsForm
          model={model}
          sectionForm={model.sectionForm}
        />
      ) : detailsSection !== undefined ? (
        <PieceSectionDetails
          session={session}
          model={model}
          section={detailsSection}
        />
      ) : (
        <MenuList session={session} model={model} />
      )}
    </div>
  );
}

function MenuList({
  session,
  model,
}: {
  session: Session.Session;
  model: Model;
}) {
  const dispatch = useAppDispatch();
  return (
    <>
      <SuggestionList session={session} model={model} />
      <OutlineList session={session} model={model} />
      <div className="section-menu-actions">
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="button"
          onClick={() => dispatch(actions.pieceRangePickStarted())}
        >
          Select measures
        </button>
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="button"
          onClick={() => dispatch(actions.pieceNewSectionPressed())}
        >
          New section
        </button>
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="button"
          onClick={() => dispatch(actions.pieceSuggestPressed())}
        >
          Suggest sections
        </button>
      </div>
    </>
  );
}

function OutlineList({
  session,
  model,
}: {
  session: Session.Session;
  model: Model;
}) {
  const outline = Piece.outline(session, model);
  const rows = outline === undefined ? [] : SectionOutline.rows(outline);
  return (
    <ul className="section-outline" aria-label="Sections">
      {rows.map((row, position) => (
        <OutlineRow
          key={row.section.id}
          session={session}
          model={model}
          above={keyAbove(model, position, rows)}
          row={row}
        />
      ))}
    </ul>
  );
}

function OutlineRow({
  session,
  model,
  above,
  row,
}: {
  session: Session.Session;
  model: Model;
  above: Key.Key | undefined;
  row: SectionOutline.Row;
}) {
  const dispatch = useAppDispatch();
  const { section } = row;
  const isWhole = section.id === model.piece.id;
  const selected =
    model.temporaryRange === undefined &&
    (model.selectedSectionId === section.id ||
      (isWhole && model.selectedSectionId === undefined));
  const attempts = sectionAttempts(session, model, section.id);
  const [chosen, workedOut] = Piece.sectionKeySources(model, section);
  return (
    <>
      <li className={clsx("outline-row", { "outline-selected": selected })}>
        <button
          className="outline-select"
          style={{ paddingLeft: `${12 + 16 * row.depth}px` }}
          {...Aria.pressed(selected)}
          onClick={() =>
            dispatch(
              actions.pieceSectionSelected(isWhole ? undefined : section.id),
            )
          }
        >
          <span className="section-name">{section.name}</span>
          <span className="section-range">
            {rangeLabel(section.startMeasure, section.endMeasure)}
          </span>
        </button>
        <span className="outline-key">
          {showsKey(model, section, above) ? (
            <SectionKeyLabel
              model={model}
              chosen={chosen}
              workedOut={workedOut}
            />
          ) : null}
        </span>
        <MedalColumns scores={Score.shown("Both", attempts)} />
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="outline-more"
          aria-label={`Details of ${section.name}`}
          onClick={() =>
            dispatch(actions.pieceSectionDetailsOpened(section.id))
          }
        >
          ⋯
        </button>
      </li>
      {(["LeftOnly", "RightOnly"] as const).map((hands) => (
        <HandLine key={hands} attempts={attempts} hands={hands} />
      ))}
    </>
  );
}

/** A line for one hand under a section, when that hand alone has scored higher than both hands in either mode. */
function HandLine({
  attempts,
  hands,
}: {
  attempts: readonly Attempt[];
  hands: Hands;
}) {
  if (!showsHandLine(attempts, hands)) return null;
  return (
    <li className="outline-row outline-hand">
      <span className="outline-hand-name">{Hand.handsLabel(hands)}</span>
      <span />
      <MedalColumns scores={Score.shown(hands, attempts)} />
      <span />
    </li>
  );
}

/** The Learn and Perform medals of a section, or of the whole piece given the piece's id, with both hands, in the section menu's two medal columns. */
function Medals({
  session,
  model,
  sectionId,
}: {
  session: Session.Session;
  model: Model;
  sectionId: string;
}) {
  return (
    <span className="medals">
      <MedalColumns
        scores={Score.shown("Both", sectionAttempts(session, model, sectionId))}
      />
    </span>
  );
}

/** Only the medals a section, or the whole piece given the piece's id, has earned with both hands. */
export function PieceSectionsEarnedMedals({
  session,
  model,
  sectionId,
}: {
  session: Session.Session;
  model: Model;
  sectionId: string;
}) {
  return (
    <span className="medals">
      <MedalOnlyEarned
        scores={Score.shown("Both", sectionAttempts(session, model, sectionId))}
      />
    </span>
  );
}

/**
 * The key of a section or a range of measures, given what the user chose, if anything, and the key the app worked out.
 * A "Key change" tag points it out when it differs from the piece's key.
 */
function SectionKeyLabel({
  model,
  chosen,
  workedOut,
}: {
  model: Model;
  chosen: ChosenKey | undefined;
  workedOut: Key.Key | undefined;
}) {
  return (
    <span className="section-key">
      <KeyLabel chosen={chosen} workedOut={workedOut} />
      {PieceKeys.isKeyChange(
        Piece.pieceKey(model),
        Key.shown(chosen, workedOut),
      ) ? (
        <span className="key-change">Key change</span>
      ) : null}
    </span>
  );
}

function SuggestionList({
  session,
  model,
}: {
  session: Session.Session;
  model: Model;
}) {
  const dispatch = useAppDispatch();
  const { suggestions } = model;
  switch (suggestions.kind) {
    case "NotSuggested":
      return null;
    case "NoneFound":
      return (
        <p className="suggestions-empty" role="status">
          The app found nothing in the score to divide it by, such as double
          bars, key changes, or passages that return. Your sections are
          unchanged.
        </p>
      );
    case "Listed": {
      const sections = Session.sectionsForPiece(model.piece.id, session);
      return (
        <section className="suggestions" aria-label="Suggested sections">
          <div className="sections-header">
            <h3>Suggested sections</h3>
            {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
            <button
              className="button"
              onClick={() => dispatch(actions.pieceAllSuggestionsKept())}
            >
              Keep all
            </button>
          </div>
          <ul className="section-list">
            {suggestions.value.map((suggested) => (
              <SuggestionRow
                key={suggested.position}
                sections={sections}
                model={model}
                suggested={suggested}
              />
            ))}
          </ul>
        </section>
      );
    }
  }
}

function SuggestionRow({
  sections,
  model,
  suggested,
}: {
  sections: readonly Section[];
  model: Model;
  suggested: Suggested;
}) {
  const dispatch = useAppDispatch();
  const selected =
    model.temporaryRange !== undefined &&
    model.temporaryRange[0] === suggested.startMeasure &&
    model.temporaryRange[1] === suggested.endMeasure;
  const matched = SectionSuggestions.match(sections, suggested);
  return (
    <li
      className={clsx("section-row", "suggestion-row", {
        "section-selected": selected,
      })}
      data-start-position={String(suggested.position)}
    >
      <button
        className="section-select"
        {...Aria.pressed(selected)}
        onClick={() => dispatch(actions.pieceSuggestionSelected(suggested))}
      >
        <span className="section-heading">
          <span className="section-name">{suggested.name}</span>
          <span className="section-range">
            {rangeLabel(suggested.startMeasure, suggested.endMeasure)}
          </span>
        </span>
        <span className="suggestion-reason">
          {suggested.reasons.join(" · ")}
        </span>
        {matched === undefined ? null : (
          <span className="suggestion-match">{matched}</span>
        )}
      </button>
      <span className="section-actions">
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="button button-quiet"
          onClick={() => dispatch(actions.pieceSuggestionKept(suggested))}
        >
          Keep
        </button>
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="button button-quiet"
          onClick={() =>
            dispatch(actions.pieceSuggestionEditPressed(suggested))
          }
        >
          Edit
        </button>
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="button button-quiet"
          onClick={() => dispatch(actions.pieceSuggestionDismissed(suggested))}
        >
          Dismiss
        </button>
      </span>
    </li>
  );
}
