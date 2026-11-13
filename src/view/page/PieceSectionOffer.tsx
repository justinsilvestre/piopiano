import type { CSSProperties } from "react";
import { actions } from "#state/app/appAction.ts";
import * as Section from "#state/library/section.ts";
import type { MeasureBox, Model, SectionOffer } from "#state/page/piece.ts";
import { type Option, options } from "#state/page/pieceSectionOffer.ts";
import type { Session } from "#state/session.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

/** The offer to switch sections, shown at the measure the user tapped outside the section they are working on. */
export function PieceSectionOffer({
  session,
  model,
}: {
  session: Session;
  model: Model;
}) {
  const { sectionOffer, score } = model;
  if (sectionOffer === undefined || score.kind !== "Loaded") return null;
  const choices: readonly Option[] = [
    ...options(session, sectionOffer.measure, model),
    [undefined, "Whole piece", [score.firstMeasure, score.lastMeasure]],
  ];
  return (
    <div
      className="popover section-offer"
      id="section-offer"
      role="dialog"
      aria-label="Switch section"
      style={placement(sectionOffer)}
    >
      {choices.map((choice) => (
        <OfferOption key={choice[0] ?? ""} choice={choice} />
      ))}
    </div>
  );
}

function placement(offer: SectionOffer): CSSProperties {
  const box: MeasureBox | undefined = offer.box;
  return box === undefined
    ? { left: "0", top: "0" }
    : { left: `${box.left}px`, top: `${box.top + box.height}px` };
}

function OfferOption({ choice }: { choice: Option }) {
  const dispatch = useAppDispatch();
  const [sectionId, name, [start, end]] = choice;
  return (
    // biome-ignore lint/a11y/useButtonType: the DOM must match the original markup
    <button
      className="menu-item"
      onClick={() => dispatch(actions.pieceOfferedSectionChosen(sectionId))}
    >
      <span className="menu-item-name">{name}</span>
      <span className="menu-item-note">{Section.rangeName(start, end)}</span>
    </button>
  );
}
