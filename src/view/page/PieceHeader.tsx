import { Fragment, type ReactElement } from "react";
import { actions } from "#state/app/appAction.ts";
import type { Edition } from "#state/library/piece.ts";
import type { Model, Origin } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import * as PieceGradeLine from "#state/page/pieceGradeLine.ts";
import {
  chosenMark,
  explanation,
  isLoaded,
  loadedMeasures,
} from "#state/page/pieceHeader.ts";
import * as PieceKeys from "#state/page/pieceKeys.ts";
import * as Route from "#state/route.ts";
import type { Session } from "#state/session.ts";
import * as Aria from "#state/ui/aria.ts";
import type { State as BadgeState } from "#state/ui/instrumentBadge.ts";
import { keyName } from "#state/ui/keyLabel.ts";
import * as Pointer from "#state/ui/pointer.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { PieceSectionsEarnedMedals } from "#view/page/PieceSections.tsx";
import { InstrumentBadge } from "#view/ui/InstrumentBadge.tsx";
import { KeyPicker } from "#view/ui/KeyPicker.tsx";

/**
 * The top of the score view: the way back, the piece's title, collection, composer, key and grade, its scores, and the instrument's status.
 * A scale's or arpeggio's score has a button to play it from memory in place of the scores.
 */
export function PieceHeader({
  session,
  badge,
  model,
}: {
  session: Session;
  badge: BadgeState;
  model: Model;
}) {
  return (
    <header className="piece-header">
      <BackLink origin={model.origin} />
      <div className="piece-header-info">
        <div className="piece-title-line">
          <h1 className="piece-header-title">{model.piece.title}</h1>
          <CollectionLink session={session} model={model} />
        </div>
        {model.origin === "FromLibrary" ? (
          <Byline session={session} model={model} />
        ) : null}
      </div>
      {model.origin === "FromLibrary" ? (
        <>
          <PieceSectionsEarnedMedals
            session={session}
            model={model}
            sectionId={model.piece.id}
          />
          <AnalysisLink pieceId={model.piece.id} />
        </>
      ) : (
        <FromMemoryLink itemId={model.piece.id} />
      )}
      <InstrumentBadge midi={session.midi} state={badge} />
    </header>
  );
}

function BackLink({ origin }: { origin: Origin }) {
  return origin === "FromLibrary" ? (
    <a className="button button-quiet piece-header-back" href="/">
      ‹ Home
    </a>
  ) : (
    <a className="button button-quiet piece-header-back" href="/scales">
      ‹ Scales
    </a>
  );
}

/** Opens the harmonic analysis of a piece of the library. */
function AnalysisLink({ pieceId }: { pieceId: string }) {
  return (
    <a
      className="button button-quiet piece-header-analysis"
      href={Route.toPath({ kind: "HarmonicAnalysisRoute", pieceId })}
    >
      Harmonic analysis
    </a>
  );
}

/** Starts a practice sitting of a scale or arpeggio from memory, given its id, which is also the id of its generated score. */
function FromMemoryLink({ itemId }: { itemId: string }) {
  return (
    <a
      className="button piece-header-from-memory"
      href={Route.toPath({
        kind: "ScalesExerciseRoute",
        value: { kind: "Practice", value: itemId },
      })}
    >
      Play from memory
    </a>
  );
}

/** The composer, and the collection a built-in piece belongs to, linking to it. */
function CollectionLink({
  session,
  model,
}: {
  session: Session;
  model: Model;
}) {
  const found = session.collections.find((candidate) =>
    candidate.pieces.includes(model.piece.id),
  );
  const parts: ReactElement[] = [];
  if (model.piece.composer !== "")
    parts.push(
      <span key="composer" className="piece-composer">
        {model.piece.composer}
      </span>,
    );
  if (found !== undefined)
    parts.push(
      <a key="collection" href={`/collection/${found.id}`}>
        {found.title}
      </a>,
    );
  if (parts.length === 0) return null;
  return (
    <span className="piece-collection">
      {parts.map((part, index) => (
        <Fragment key={part.key}>
          {index > 0 ? " · " : null}
          {part}
        </Fragment>
      ))}
    </span>
  );
}

/** The key and grade. Hovering over or tapping the key, the grade or the info mark opens one popover about both, which also says where a built-in piece's edition comes from. */
function Byline({ session, model }: { session: Session; model: Model }) {
  const dispatch = useAppDispatch();
  const key = keyName(model.piece.chosenKey, PieceKeys.ofPiece(model.keys));
  const grade = PieceGradeLine.label(session, model.piece.id);
  return (
    <div
      className="piece-byline"
      id={Piece.menuElementId("FactsMenu")}
      {...Pointer.onMouseEnter(() =>
        dispatch(actions.pieceMenuOpened("FactsMenu")),
      )}
      {...Pointer.onMouseLeave(() =>
        dispatch(actions.pieceMenuLeft("FactsMenu")),
      )}
    >
      {key === undefined ? null : (
        <span className="piece-byline-item">
          <FactButton
            model={model}
            className="piece-fact piece-key"
            label={key + chosenMark(model)}
          />
        </span>
      )}
      {grade === undefined ? null : (
        <span className="piece-byline-item piece-fact piece-grade">
          <FactButton
            model={model}
            className="piece-fact-value"
            label={grade}
          />
        </span>
      )}
      <button
        className="piece-facts-info"
        aria-label="About this piece"
        {...Aria.expanded(model.openMenu === "FactsMenu")}
        onClick={() => dispatch(actions.pieceMenuOpened("FactsMenu"))}
      >
        i
      </button>
      <FactsPopover session={session} model={model} />
    </div>
  );
}

function FactButton({
  model,
  className,
  label,
}: {
  model: Model;
  className: string;
  label: string;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      className={`piece-fact-button ${className}`}
      {...Aria.expanded(model.openMenu === "FactsMenu")}
      onClick={() => dispatch(actions.pieceMenuOpened("FactsMenu"))}
    >
      {label}
    </button>
  );
}

/** The piece's key, with the means to choose another once the score has loaded. */
function KeyLine({ model }: { model: Model }) {
  const dispatch = useAppDispatch();
  const workedOut = PieceKeys.ofPiece(model.keys);
  return (
    <div className="piece-key-line">
      <b>{keyName(model.piece.chosenKey, workedOut) ?? "No key"}</b>
      {!isLoaded(model.score) ? null : model.keyPickerOpen ? (
        <KeyPicker
          label="Key of the piece"
          workedOut={workedOut}
          chosen={model.piece.chosenKey}
          onChoose={(chosen) => dispatch(actions.piecePieceKeyChosen(chosen))}
        />
      ) : (
        // biome-ignore lint/a11y/useButtonType: the DOM must match the original markup
        <button
          className="button button-small"
          onClick={() => dispatch(actions.pieceKeyPickerOpened())}
        >
          Assign different key
        </button>
      )}
    </div>
  );
}

function FactsPopover({ session, model }: { session: Session; model: Model }) {
  if (model.openMenu !== "FactsMenu") return null;
  const grade = PieceGradeLine.label(session, model.piece.id);
  const passage = PieceGradeLine.harderPassage(
    session,
    loadedMeasures(model.score),
    model.piece.id,
  );
  return (
    <div
      className="popover piece-facts-popover"
      role="dialog"
      aria-label="About this piece"
    >
      <KeyLine model={model} />
      {grade === undefined ? null : (
        <p className="piece-grade-sentence">
          <b>{grade}</b>
          {passage === undefined ? "." : `, but ${passage}`}
        </p>
      )}
      <p className="piece-facts-note">{explanation}</p>
      <EditionLine edition={model.piece.edition} />
    </div>
  );
}

/** Where a built-in piece's edition comes from, and under what license. */
function EditionLine({ edition }: { edition: Edition | undefined }) {
  if (edition === undefined) return null;
  return (
    <p className="piece-edition">
      <a href={edition.source} target="_blank" rel="noopener">
        Source of this edition
      </a>
      {` · ${edition.license}`}
    </p>
  );
}
