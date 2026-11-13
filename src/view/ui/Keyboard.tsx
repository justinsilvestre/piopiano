import clsx from "clsx";
import { range } from "#core/basics.ts";
import { member } from "#core/list.ts";
import type { Config } from "#state/ui/keyboard.ts";
import { keyLabel } from "#state/ui/keyboard.ts";
import * as Note from "#state/ui/note.ts";

/**
 * An on-screen piano keyboard, for playing without a MIDI instrument.
 * Keys report note-on when pressed and note-off when released.
 */
export function Keyboard({ config }: { config: Config }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: the DOM must match the original markup
    <div
      className="keyboard"
      data-sticky-footer=""
      role="group"
      aria-label="On-screen piano keyboard"
    >
      {range(config.lowest, config.highest).map((midi) => (
        <KeyboardKey key={midi} config={config} midi={midi} />
      ))}
    </div>
  );
}

function KeyboardKey({ config, midi }: { config: Config; midi: number }) {
  return (
    // biome-ignore lint/a11y/useButtonType: the DOM must match the original markup
    <button
      className={clsx("key", {
        "key-black": Note.isBlack(midi),
        "key-lit": member(midi, config.highlighted),
      })}
      aria-label={Note.name(midi)}
      data-midi={String(midi)}
      onPointerDown={() => config.onNoteOn(midi)}
      onPointerUp={() => config.onNoteOff(midi)}
      onPointerLeave={() => config.onNoteOff(midi)}
    >
      <span className="key-label">{keyLabel(midi)}</span>
    </button>
  );
}
