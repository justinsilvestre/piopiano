import clsx from "clsx";
import { actions } from "#state/app/appAction.ts";
import * as NoteColors from "#state/noteColors.ts";
import * as NotePreview from "#state/notePreview.ts";
import * as NoteColoring from "#state/score/noteColoring.ts";
import type { Settings } from "#state/settings.ts";
import * as Aria from "#state/ui/aria.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";

const bases = [
  ["FixedDo", "Fixed do"],
  ["ScaleDegree", "Scale degree"],
] as const satisfies readonly (readonly [NoteColors.Basis, string])[];

const staffChoices = [
  ["BothStaves", "Both staves"],
  ["UpperStaff", "Upper staff"],
  ["LowerStaff", "Lower staff"],
] as const satisfies readonly (readonly [NoteColors.Staves, string])[];

const degreeLabels = ["1", "2", "3", "4", "5", "6", "7"];
const fixedDoLabels = [
  "do · C",
  "re · D",
  "mi · E",
  "fa · F",
  "sol · G",
  "la · A",
  "ti · B",
];

type Change = (next: NoteColors.NoteColors) => void;

/** The note colors part of the settings screen. */
export function SettingsNoteColors({ settings }: { settings: Settings }) {
  const dispatch = useAppDispatch();
  const { noteColors } = settings;
  const change = (next: NoteColors.NoteColors) =>
    dispatch(
      actions.settingsSettingsChanged({ ...settings, noteColors: next }),
    );
  return (
    <section
      className="settings-group"
      id="note-colors"
      tabIndex={-1}
      aria-labelledby="note-colors-heading"
    >
      <h2 id="note-colors-heading">Note colors</h2>
      <label className="checkbox">
        <input
          type="checkbox"
          checked={noteColors.enabled}
          onChange={(event) =>
            change({ ...noteColors, enabled: event.currentTarget.checked })
          }
        />
        Color the notes in the score
      </label>
      {noteColors.enabled ? (
        <Options noteColors={noteColors} change={change} />
      ) : null}
    </section>
  );
}

function Options({
  noteColors,
  change,
}: {
  noteColors: NoteColors.NoteColors;
  change: Change;
}) {
  const chosen = NoteColors.chosenPalette(noteColors);
  return (
    <>
      <StaffChoice noteColors={noteColors} change={change} />
      <PaletteChoice noteColors={noteColors} change={change} />
      <div className="palette-details">
        {NoteColors.isBuiltIn(chosen) ? (
          <>
            <BasisChoice
              noteColors={noteColors}
              palette={chosen}
              change={change}
            />
            <Preview palette={chosen} />
          </>
        ) : (
          <PaletteEditor
            noteColors={noteColors}
            palette={chosen}
            change={change}
          />
        )}
        <div className="button-row">
          <button
            type="button"
            className="button"
            onClick={() =>
              change(NoteColors.addCustomPalette(noteColors, chosen))
            }
          >
            New palette from this one
          </button>
        </div>
      </div>
      <p>
        Sight-reading and scales exercises show colors only when you play one
        again.
      </p>
    </>
  );
}

function StaffChoice({
  noteColors,
  change,
}: {
  noteColors: NoteColors.NoteColors;
  change: Change;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: the buttons are a group, not form controls
    <div className="segmented" role="group" aria-label="Staves colored">
      {staffChoices.map(([staves, label]) => (
        <button
          key={staves}
          type="button"
          className={clsx("button", {
            "button-selected": noteColors.staves === staves,
          })}
          {...Aria.pressed(noteColors.staves === staves)}
          onClick={() => change({ ...noteColors, staves })}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function PaletteChoice({
  noteColors,
  change,
}: {
  noteColors: NoteColors.NoteColors;
  change: Change;
}) {
  const chosen = NoteColors.chosenPalette(noteColors);
  return (
    // biome-ignore lint/a11y/useSemanticElements: the buttons are a group, not form controls
    <div role="group" aria-label="Palette" className="palette-choice">
      {NoteColors.allPalettes(noteColors).map((palette) => (
        <button
          key={palette.id}
          type="button"
          className={clsx("button palette-option", {
            "button-selected": palette.id === chosen.id,
          })}
          {...Aria.pressed(palette.id === chosen.id)}
          onClick={() => change({ ...noteColors, paletteId: palette.id })}
        >
          <span className="palette-name">{palette.name}</span>
          <span className="palette-basis">{basisName(palette.basis)}</span>
          <Swatches colors={palette.colors} />
        </button>
      ))}
    </div>
  );
}

function Swatches({ colors }: { colors: readonly string[] }) {
  return (
    <span className="palette-swatches" aria-hidden="true">
      {colors.map((color, index) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: a palette's colors are identified by their position
          key={index}
          className="palette-swatch"
          style={{ background: color }}
        />
      ))}
    </span>
  );
}

function PaletteEditor({
  noteColors,
  palette,
  change,
}: {
  noteColors: NoteColors.NoteColors;
  palette: NoteColors.Palette;
  change: Change;
}) {
  const labels = palette.basis === "FixedDo" ? fixedDoLabels : degreeLabels;
  return (
    <>
      <label>
        Palette name
        <input
          value={palette.name}
          onChange={(event) =>
            change(
              NoteColors.renamePalette(
                noteColors,
                palette.id,
                event.currentTarget.value,
              ),
            )
          }
        />
      </label>
      <BasisChoice noteColors={noteColors} palette={palette} change={change} />
      {/* The preview comes before the pickers, since a browser opens its color picker below the one chosen. */}
      <Preview palette={palette} />
      <div className="palette-pickers">
        {palette.colors.map((color, index) => (
          <label key={labels[index]}>
            {labels[index]}
            <input
              type="color"
              value={color}
              onChange={(event) =>
                change(
                  NoteColors.setPaletteColor(
                    noteColors,
                    palette.id,
                    index,
                    event.currentTarget.value,
                  ),
                )
              }
            />
          </label>
        ))}
      </div>
      <div className="button-row">
        <button
          type="button"
          className="button button-danger"
          onClick={() =>
            change(NoteColors.deletePalette(noteColors, palette.id))
          }
        >
          Delete this palette
        </button>
      </div>
    </>
  );
}

/** Whether a palette's colors count by scale degree or with fixed do, with a sentence on what that means. */
function BasisChoice({
  noteColors,
  palette,
  change,
}: {
  noteColors: NoteColors.NoteColors;
  palette: NoteColors.Palette;
  change: Change;
}) {
  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: the buttons are a group, not form controls */}
      <div className="segmented" role="group" aria-label="Colors follow">
        {bases.map(([basis, label]) => (
          <button
            key={basis}
            type="button"
            className={clsx("button", {
              "button-selected": palette.basis === basis,
            })}
            {...Aria.pressed(palette.basis === basis)}
            onClick={() =>
              change(NoteColors.setPaletteBasis(noteColors, palette.id, basis))
            }
          >
            {label}
          </button>
        ))}
      </div>
      <p>{basisDescription(palette.basis)}</p>
    </>
  );
}

/** A short passage in G major drawn in the palette's colors, on its one staff. */
function Preview({ palette }: { palette: NoteColors.Palette }) {
  return (
    <ScoreSheet
      className="palette-preview"
      properties={{
        xml: NotePreview.musicXml,
        noteColoring: NoteColoring.forPiece(
          { ...palette, staves: "BothStaves" },
          NotePreview.key,
          NotePreview.signature,
        ),
      }}
      attributes={{ zoom: "100", "no-cursor": "" }}
    />
  );
}

function basisName(basis: NoteColors.Basis): string {
  return basis === "FixedDo" ? "Fixed do" : "Scale degree";
}

function basisDescription(basis: NoteColors.Basis): string {
  return basis === "ScaleDegree"
    ? "Notes are colored by their place in the scale, counting from the key of the piece. The tonic always has the first color."
    : "Each letter name, from C to B, keeps the same color in every key.";
}
