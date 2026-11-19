import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import * as NoteColors from "#state/noteColors.ts";
import * as Aria from "#state/ui/aria.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

/** The More menu's note colors: a switch showing the chosen palette's colors, and a way to the color settings. */
export function PieceDockNoteColors({
  noteColors,
}: {
  noteColors: NoteColors.NoteColors;
}) {
  const dispatch = useAppDispatch();
  const chosen = NoteColors.chosenPalette(noteColors);
  return (
    <>
      <button
        type="button"
        className="menu-row"
        // biome-ignore lint/a11y/useAriaPropsForRole: Aria.checked supplies aria-checked
        role="switch"
        {...Aria.checked(noteColors.enabled)}
        onClick={() => dispatch(actions.pieceNoteColorsToggled())}
      >
        <span className="menu-row-label">Note colors</span>
        <span
          className="palette-swatches"
          role="img"
          aria-label={`${chosen.name} palette`}
        >
          {chosen.colors.map((color, index) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: a palette's colors are identified by their position
              key={index}
              className="palette-swatch palette-swatch-small"
              style={{ background: color }}
            />
          ))}
        </span>
        <span
          className={clsx("switch", { "switch-on": noteColors.enabled })}
          aria-hidden="true"
        />
      </button>
      <a className="menu-row" href="/settings#note-colors">
        <span className="menu-row-label">Note color settings</span>
        <span className="menu-row-note">›</span>
      </a>
    </>
  );
}
