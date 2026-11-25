import type { CSSProperties } from "react";
import type { Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import {
  labelFormsOf,
  labelWidthOf,
} from "#state/page/harmonicAnalysis/labelForms.ts";
import { labelFormsFor } from "#state/page/harmonicAnalysis/timeline.ts";

/**
 * The forms of a bar's label that fit in `room` pixels, the longest first.
 * The stylesheet shows the longest of them that still fits once the label has moved along beside the row names, or none.
 */
export function LabelForms({
  hypothesis,
  room,
  keepsKey = false,
}: {
  hypothesis: Hypothesis;
  room: number;
  /** Whether every form shown names the key the label begins with. */
  keepsKey?: boolean;
}) {
  return (
    <FormSpans forms={labelFormsFor(hypothesis, room, keepsKey)} room={room} />
  );
}

/**
 * The forms of a label, given from the widest down, that fit in `room` pixels.
 * The stylesheet shows them as it shows a reading's label: the longest that still fits beside the row names, or none.
 */
export function FittingForms({
  forms,
  room,
}: {
  forms: readonly string[];
  room: number;
}) {
  return (
    <FormSpans
      forms={forms.filter((form) => labelWidthOf(form) <= room)}
      room={room}
    />
  );
}

function FormSpans({
  forms,
  room,
}: {
  forms: readonly string[];
  room: number;
}) {
  const widthOf = (form: string | undefined) =>
    form === undefined ? NEVER_FITS : Math.min(labelWidthOf(form), room);
  return forms.map((form, index) => (
    <span
      key={form}
      className="analysis-label-form"
      style={
        {
          "--form-width": widthOf(form),
          "--longer-form-width": widthOf(forms[index - 1]),
        } as CSSProperties
      }
    >
      {form}
    </span>
  ));
}

/**
 * Whether a cadence's bar lies back from the cadence's beat over the music before it, which it does where even the shortest form of its label
 * fits between the start of the passage and the cadence's beat, `right` pixels from the start.
 */
export function isLyingBack(hypothesis: Hypothesis, right: number): boolean {
  if (hypothesis.layer !== "Cadence") return false;
  const shortest = labelFormsOf(hypothesis).at(-1) ?? "";
  return right >= labelWidthOf(shortest);
}

/**
 * The forms of the label of a cadence lying back from its beat, `right` pixels from the start of the passage.
 * The stylesheet shows the longest of them that begins in view beside the row names, or none.
 */
export function CadenceForms({
  hypothesis,
  right,
}: {
  hypothesis: Hypothesis;
  right: number;
}) {
  const forms = labelFormsOf(hypothesis).filter(
    (form) => labelWidthOf(form) <= right,
  );
  const leftOf = (form: string | undefined) =>
    form === undefined ? NEVER_IN_VIEW : right - labelWidthOf(form);
  return forms.map((form, index) => (
    <span
      key={form}
      className="analysis-cadence-form"
      style={
        {
          "--form-left": leftOf(form),
          "--longer-form-left": leftOf(forms[index - 1]),
        } as CSSProperties
      }
    >
      {form}
    </span>
  ));
}

/** A width no room holds and a position left of anything that can be in view, for the form before the longest, which there is not. */
const NEVER_FITS = 1000000;
const NEVER_IN_VIEW = -1000000;
