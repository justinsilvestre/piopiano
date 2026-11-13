import type { ReactNode } from "react";
import { equals } from "#core/equals.ts";
import { actions } from "#state/app/appAction.ts";
import { adoptAll } from "#state/assistant/fill.ts";
import type { Proposal, Proposals } from "#state/assistant/reply.ts";
import * as Detail from "#state/library/detail.ts";
import * as Genre from "#state/library/genre.ts";
import * as Period from "#state/library/period.ts";
import type { Details, Piece } from "#state/library/piece.ts";
import { fieldId, type Model } from "#state/page/libraryDetails.ts";
import type { Place } from "#state/page/libraryDetailsActions.ts";
import * as Session from "#state/session.ts";
import * as Assistant from "#state/settings/assistant.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { Choice } from "#view/ui/Choice.tsx";

const noProposals = {
  title: undefined,
  composer: undefined,
  arranger: undefined,
  genre: undefined,
  period: undefined,
} satisfies Proposals;

export function LibraryDetails({
  session,
  piece,
  model,
  place,
}: {
  session: Session.Session;
  piece: Piece;
  model: Model;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  const { details } = model;
  const status = Session.assistantStatus(piece.id, session);
  const proposals = status?.kind === "Proposed" ? status : noProposals;
  const change = (changed: Details) =>
    dispatch(actions.libraryDetailsChanged(changed, place));
  return (
    <form
      className="details-form"
      onSubmit={(event) => {
        event.preventDefault();
        dispatch(actions.libraryDetailsSubmitted(place));
      }}
    >
      <Field
        piece={piece}
        detail="Title"
        suggestion={
          <TextOffer
            current={details.title}
            proposal={proposals.title}
            use={(title) => ({ ...details, title })}
            onUse={change}
          />
        }
      >
        <TextInput
          name="Title"
          value={details.title}
          onChange={(title) => change({ ...details, title })}
        />
      </Field>
      <Field
        piece={piece}
        detail="Composer"
        suggestion={
          <TextOffer
            current={details.composer}
            proposal={proposals.composer}
            use={(composer) => ({ ...details, composer })}
            onUse={change}
          />
        }
      >
        <TextInput
          name="Composer"
          value={details.composer}
          onChange={(composer) => change({ ...details, composer })}
        />
      </Field>
      <Field
        piece={piece}
        detail="Arranger"
        suggestion={
          <TextOffer
            current={details.arranger}
            proposal={proposals.arranger}
            use={(arranger) => ({ ...details, arranger })}
            onUse={change}
          />
        }
      >
        <TextInput
          name="Arranger"
          value={details.arranger}
          onChange={(arranger) => change({ ...details, arranger })}
        />
      </Field>
      <Field
        piece={piece}
        detail="Genre"
        suggestion={
          <ChoiceOffer
            toLabel={Genre.label}
            current={details.genre}
            proposal={proposals.genre}
            use={(genre) => ({ ...details, genre })}
            onUse={change}
          />
        }
      >
        <Choice
          label="Genre"
          options={Genre.choices("None")}
          selected={details.genre}
          onChoose={(genre) => change({ ...details, genre })}
        />
      </Field>
      {details.genre === undefined || details.genre === "Classical" ? (
        <Field
          piece={piece}
          detail="Period"
          suggestion={
            <ChoiceOffer
              toLabel={Period.label}
              current={details.period}
              proposal={proposals.period}
              use={(period) => ({ ...details, period })}
              onUse={change}
            />
          }
        >
          <Choice
            label="Period"
            options={Period.choices("None")}
            selected={details.period}
            onChoose={(period) => change({ ...details, period })}
          />
        </Field>
      ) : null}
      <AssistantControls
        session={session}
        piece={piece}
        model={model}
        place={place}
      />
      <div className="button-row">
        <button className="button button-primary" type="submit">
          Save
        </button>
        <button
          className="button"
          type="button"
          onClick={() => dispatch(actions.libraryDetailsCancelled(place))}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function Field({
  piece,
  detail,
  suggestion,
  children,
}: {
  piece: Piece;
  detail: Detail.Detail;
  suggestion: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="details-field">
      {children}
      <FilledNote piece={piece} detail={detail} />
      {suggestion}
    </div>
  );
}

function TextInput({
  name,
  value,
  onChange,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      {name}
      <input
        id={fieldId(name)}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </label>
  );
}

function FilledNote({
  piece,
  detail,
}: {
  piece: Piece;
  detail: Detail.Detail;
}) {
  const filled = piece.filledByAssistant.find(
    (entry) => entry.detail === detail,
  );
  if (filled === undefined) return null;
  return (
    <span className="filled-note">
      {`Filled in by the assistant ${Detail.describeSource(filled.source)}`}
    </span>
  );
}

function TextOffer({
  current,
  proposal,
  use,
  onUse,
}: {
  current: string;
  proposal: Proposal<string> | undefined;
  use: (value: string) => Details;
  onUse: (details: Details) => void;
}) {
  if (proposal === undefined || proposal.value === current) return null;
  return (
    <Offer
      shown={proposal.value}
      source={proposal.source}
      onUse={() => onUse(use(proposal.value))}
    />
  );
}

function ChoiceOffer<A>({
  toLabel,
  current,
  proposal,
  use,
  onUse,
}: {
  toLabel: (value: A) => string;
  current: A | undefined;
  proposal: Proposal<A> | undefined;
  use: (value: A) => Details;
  onUse: (details: Details) => void;
}) {
  if (proposal === undefined || equals(proposal.value, current)) return null;
  return (
    <Offer
      shown={toLabel(proposal.value)}
      source={proposal.source}
      onUse={() => onUse(use(proposal.value))}
    />
  );
}

function Offer({
  shown,
  source,
  onUse,
}: {
  shown: string;
  source: Detail.Source;
  onUse: () => void;
}) {
  return (
    <span className="suggestion">
      {`Suggested ${Detail.describeSource(source)}: ${shown}`}
      <button
        className="button button-quiet"
        type="button"
        aria-label={`Use ${shown}`}
        onClick={onUse}
      >
        Use
      </button>
    </span>
  );
}

/** Asking the assistant, and what came of it. Hidden while the assistant is off. */
function AssistantControls({
  session,
  piece,
  model,
  place,
}: {
  session: Session.Session;
  piece: Piece;
  model: Model;
  place: Place;
}) {
  const dispatch = useAppDispatch();
  if (!Assistant.isReady(session.data.settings.assistant)) return null;
  const ask = () => dispatch(actions.libraryDetailsAskPressed(place));
  const status = Session.assistantStatus(piece.id, session);
  return (
    <div className="button-row assistant-controls" role="status">
      {assistantContent()}
    </div>
  );

  function assistantContent(): ReactNode {
    if (status?.kind === "Reading" || status?.kind === "Asking")
      return "Asking the assistant…";
    if (status?.kind === "Failed" && status.value === "Propose")
      return (
        <>
          The assistant could not be reached, or its reply could not be used.
          <ControlButton label="Try again" onClick={ask} />
        </>
      );
    if (status?.kind === "Proposed") {
      const adopted = adoptAll(status, model.details);
      return equals(adopted, model.details) ? (
        "The assistant has nothing to add."
      ) : (
        <ControlButton
          label="Use all suggestions"
          onClick={() =>
            dispatch(actions.libraryDetailsChanged(adopted, place))
          }
        />
      );
    }
    return <ControlButton label="Ask the assistant" onClick={ask} />;
  }
}

function ControlButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button className="button" type="button" onClick={onClick}>
      {label}
    </button>
  );
}
