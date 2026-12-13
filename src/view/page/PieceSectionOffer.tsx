import type { CSSProperties } from "react";
import { actions } from "#state/app/appAction.ts";
import * as Section from "#state/library/section.ts";
import type { MeasureBox, Model, SectionOffer } from "#state/page/piece.ts";
import {
  type Option,
  options,
  startsBefore,
  type Target,
} from "#state/page/pieceSectionOffer.ts";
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
  const { sectionOffer } = model;
  if (sectionOffer === undefined) return null;
  const choices = options(session, sectionOffer.measure, model);
  if (choices.length === 0) return null;
  return (
    <div
      className="popover section-offer"
      id="section-offer"
      role="dialog"
      aria-label="Switch section"
      style={placement(sectionOffer)}
    >
      {choices.map((choice) => (
        <OfferOption
          key={targetKey(choice.target)}
          choice={choice}
          measure={sectionOffer.measure}
        />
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

function targetKey(target: Target): string {
  switch (target.kind) {
    case "WholePiece":
      return "whole";
    case "Saved":
      return `saved-${target.sectionId}`;
    case "Suggested":
      return `suggested-${target.suggested.position}`;
  }
}

function OfferOption({ choice, measure }: { choice: Option; measure: number }) {
  const dispatch = useAppDispatch();
  const { target, name, startMeasure, endMeasure } = choice;
  const range = Section.rangeName(startMeasure, endMeasure);
  return (
    <div className="section-offer-row">
      <button
        type="button"
        className="menu-item"
        onClick={() =>
          dispatch(actions.pieceOfferedSectionChosen(target, "AtTappedMeasure"))
        }
      >
        <span className="menu-item-name">{name}</span>
        <span className="menu-item-note">
          {target.kind === "Suggested" ? `Suggested · ${range}` : range}
        </span>
      </button>
      {startsBefore(measure, choice) && (
        <button
          type="button"
          className="section-offer-from-start"
          aria-label={`${name} from measure ${startMeasure}`}
          onClick={() =>
            dispatch(
              actions.pieceOfferedSectionChosen(target, "AtSectionStart"),
            )
          }
        >
          From m. {startMeasure}
        </button>
      )}
    </div>
  );
}
