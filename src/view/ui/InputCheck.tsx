import clsx from "clsx";
import { inputCheckText, invitation } from "#state/ui/inputCheck.ts";

/**
 * Lets the user confirm that their instrument is heard before playing, given the last note heard.
 * The invitation, the longest text, always takes up its space unseen, so that the shown text can change without moving anything.
 */
export function InputCheck({ heard }: { heard: number | undefined }) {
  return (
    <span className="exercise-input-check" role="status">
      <span className="exercise-input-check-space" aria-hidden="true">
        {invitation}
      </span>
      <span
        className={clsx({ "exercise-input-check-heard": heard !== undefined })}
      >
        {inputCheckText(heard)}
      </span>
    </span>
  );
}
