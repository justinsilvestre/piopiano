import { z } from "zod";
import { stringToInt } from "#core/basics.ts";
import { equals } from "#core/equals.ts";
import { parse } from "#core/schema.ts";
import { actions } from "#state/app/appAction.ts";
import type { Model, Reading } from "#state/page/scalesSamples.ts";
import { soundingSteps } from "#state/page/scalesSamples.ts";
import * as Item from "#state/scales/item.ts";
import * as Kind from "#state/scales/kind.ts";
import * as Level from "#state/scales/level.ts";
import * as Notation from "#state/scales/notation.ts";
import * as Requirements from "#state/scales/requirements.ts";
import * as Speed from "#state/scales/speed.ts";
import * as Step from "#state/score/step.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";

/**
 * The view of the development-only page of every scale and arpeggio of a level.
 * Each score's figure carries what a test needs to compare the score reader's steps with the item's:
 * `data-item-id`, `data-expected-steps`, `data-found-steps` (empty until the score is read, or "error"),
 * and `data-expected-notes` and `data-found-notes`, which list each step's sounding MIDI notes.
 */
export function ScalesSamplesView({ model }: { model: Model }) {
  return (
    <main className="page exercise-samples">
      <h1>Example scales</h1>
      <LevelSelect current={model.level} />
      <p>{Level.description(model.level)}</p>
      {Requirements.forLevel(model.level).map((item) => (
        <ItemSection key={Item.id(item)} model={model} item={item} />
      ))}
    </main>
  );
}

function LevelSelect({ current }: { current: number }) {
  const dispatch = useAppDispatch();
  return (
    <label>
      Level{" "}
      <select
        value={current}
        onChange={(event) =>
          dispatch(
            actions.scalesSamplesLevelChosen(
              stringToInt(event.currentTarget.value) ?? current,
            ),
          )
        }
      >
        {Level.all.map((level) => (
          <option key={level} value={level}>
            {Level.name(level)}
          </option>
        ))}
      </select>
    </label>
  );
}

function ItemSection({ model, item }: { model: Model; item: Item.Item }) {
  const dispatch = useAppDispatch();
  const itemId = Item.id(item);
  const expected = soundingSteps(item);
  const reading = model.readings.get(itemId);
  return (
    <section>
      <h2>{Item.name(item)}</h2>
      <figure
        className="scale-sample"
        data-item-id={itemId}
        data-expected-steps={String(expected.length)}
        data-found-steps={foundSteps(reading)}
        data-expected-notes={notesText(expected)}
        data-found-notes={foundNotes(reading)}
      >
        <ScoreSheet
          properties={{ xml: Notation.musicXml(model.level, item) }}
          attributes={{ zoom: "60" }}
          events={{
            "score-loaded": (event) => {
              const decoded = parse(
                z.object({ steps: Step.listSchema }),
                event.detail,
              );
              if (decoded.ok)
                dispatch(
                  actions.scalesSamplesScoreLoaded(itemId, decoded.value.steps),
                );
            },
            "score-error": (event) => {
              const decoded = parse(
                z.object({ message: z.string() }),
                event.detail,
              );
              if (decoded.ok)
                dispatch(
                  actions.scalesSamplesScoreFailed(
                    itemId,
                    decoded.value.message,
                  ),
                );
            },
          }}
        />
        <figcaption>
          {caption(model.level, item, expected, reading).map((line) => (
            <div key={line}>{line}</div>
          ))}
        </figcaption>
      </figure>
    </section>
  );
}

function caption(
  level: number,
  item: Item.Item,
  expected: readonly (readonly number[])[],
  reading: Reading | undefined,
): string[] {
  return [
    `Id: ${Item.id(item)}`,
    `Kinds: ${Item.kinds(item).map(Kind.name).join(", ")}`,
    `Speed: ${Speed.beatsPerMinute(level, item)} beats per minute, ${Math.round(Speed.notesPerSecond(level, item) * 10) / 10} notes per second`,
    `Steps: ${foundSteps(reading)} found, ${expected.length} expected`,
    readingLine(expected, reading),
  ];
}

function readingLine(
  expected: readonly (readonly number[])[],
  reading: Reading | undefined,
): string {
  if (reading === undefined) return "Reading the score…";
  if (reading.kind === "Unreadable")
    return `The score could not be read: ${reading.value}`;
  return equals(reading.value, expected)
    ? "Notes: as expected"
    : "Notes: different from those expected";
}

function foundSteps(reading: Reading | undefined): string {
  if (reading === undefined) return "";
  return reading.kind === "Read" ? String(reading.value.length) : "error";
}

function foundNotes(reading: Reading | undefined): string {
  return reading?.kind === "Read" ? notesText(reading.value) : "";
}

function notesText(steps: readonly (readonly number[])[]): string {
  return steps.map((step) => step.join("+")).join(" ");
}
