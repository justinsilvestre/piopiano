import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import * as NoteColors from "#state/noteColors.ts";
import * as Aria from "#state/ui/aria.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

/** The More menu's note colors: a switch, the palettes to choose from while colors are on, and a way to the color settings. */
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
          className={clsx("switch", { "switch-on": noteColors.enabled })}
          aria-hidden="true"
        />
      </button>
      {noteColors.enabled ? (
        // biome-ignore lint/a11y/useSemanticElements: the buttons are a group, not form controls
        <div role="group" aria-label="Palette" className="menu-palettes">
          {NoteColors.allPalettes(noteColors).map((palette) => (
            <button
              key={palette.id}
              type="button"
              className={clsx("menu-row menu-palette", {
                "menu-palette-chosen": palette.id === chosen.id,
              })}
              {...Aria.pressed(palette.id === chosen.id)}
              onClick={() =>
                dispatch(actions.pieceNotePaletteChosen(palette.id))
              }
            >
              <span className="menu-row-label">{palette.name}</span>
              <span className="palette-swatches" aria-hidden="true">
                {palette.colors.map((color, index) => (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: a palette's colors are identified by their position
                    key={index}
                    className="palette-swatch palette-swatch-small"
                    style={{ background: color }}
                  />
                ))}
              </span>
            </button>
          ))}
        </div>
      ) : null}
      <a className="menu-row" href="/settings#note-colors">
        <span className="menu-row-label">Note color settings</span>
        <span className="menu-row-note">›</span>
      </a>
    </>
  );
}
