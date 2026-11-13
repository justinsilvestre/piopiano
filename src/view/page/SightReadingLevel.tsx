/** The level's card on the sight-reading home: the level, how its patterns stand, and a chip for each pattern grouped by kind. */

import { actions } from "#state/app/appAction.ts";
import type { Model } from "#state/page/sightReading.ts";
import {
  chipLabel,
  chipsOf,
  gradeName,
  kindLabel,
  levelHeading,
  markOf,
} from "#state/page/sightReadingLevel.ts";
import type { Chip } from "#state/page/sightReadingSummary.ts";
import type { Session } from "#state/session.ts";
import * as Level from "#state/sightReading/level.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import type { SightReading } from "#state/sightReading.ts";
import * as Aria from "#state/ui/aria.ts";
import * as StandingTally from "#state/ui/standingTally.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { SightReadingPattern } from "#view/page/SightReadingPattern.tsx";
import { StandingMark } from "#view/ui/StandingMark.tsx";
import { StandingTally as StandingTallyView } from "#view/ui/StandingTally.tsx";

const kinds = [
  "Keys",
  "TimeAndRhythm",
  "Hands",
  "Chords",
  "Range",
] as const satisfies readonly Pattern.Kind[];

type Chipped = readonly (readonly [Pattern.Pattern, Chip])[];

/** `inReach` lists the ids of the patterns that enough excerpts contain. */
export function SightReadingLevel({
  session,
  model,
  inReach,
  sightReading,
}: {
  session: Session;
  model: Model;
  inReach: readonly string[];
  sightReading: SightReading;
}) {
  const chips = chipsOf(
    session,
    inReach,
    Pattern.practicedAt(sightReading.level),
  );
  return (
    <section className="training-card">
      <div className="training-card-head">
        <h2 className="training-card-title">
          {levelHeading(sightReading.level)}
        </h2>
        <p className="training-card-lead">
          {Level.description(sightReading.level)}
        </p>
      </div>
      <StandingTallyView
        wellLabel="read well"
        tally={StandingTally.count(chips.map(([, chip]) => markOf(chip)))}
      />
      {kinds.map((kind) => (
        <PatternGroup
          key={kind}
          session={session}
          model={model}
          chips={chips}
          kind={kind}
        />
      ))}
      <Omissions atLevel={sightReading.level} />
    </section>
  );
}

function PatternGroup({
  session,
  model,
  chips,
  kind,
}: {
  session: Session;
  model: Model;
  chips: Chipped;
  kind: Pattern.Kind;
}) {
  const ofKind = chips.filter(([pattern]) => pattern.kind === kind);
  if (ofKind.length === 0) return null;
  const open = ofKind.find(([pattern]) => model.openPatternId === pattern.id);
  return (
    <>
      <h3 className="training-group-title">{kindLabel(kind)}</h3>
      <div className="pattern-grid">
        {ofKind.map(([pattern, chip]) => (
          <PatternChip
            key={pattern.id}
            model={model}
            pattern={pattern}
            chip={chip}
          />
        ))}
      </div>
      {open === undefined ? null : (
        <SightReadingPattern
          session={session}
          pattern={open[0]}
          chip={open[1]}
        />
      )}
    </>
  );
}

function PatternChip({
  model,
  pattern,
  chip,
}: {
  model: Model;
  pattern: Pattern.Pattern;
  chip: Chip;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="pattern-chip"
      {...Aria.expanded(model.openPatternId === pattern.id)}
      onClick={() => dispatch(actions.sightReadingPatternToggled(pattern.id))}
    >
      <span className="pattern-chip-name">{pattern.name}</span>
      <StandingMark mark={markOf(chip)} label={chipLabel(chip)} />
    </button>
  );
}

/** The level's patterns that ABRSM's parameters include but exercises leave out, with the reason for each. */
function Omissions({ atLevel }: { atLevel: number }) {
  const omitted = Pattern.omittedAt(atLevel);
  if (omitted.length === 0) return null;
  return (
    <div className="training-footnote">
      <h3 className="training-group-title">Not practiced</h3>
      <p>
        {`These are part of ABRSM's ${gradeName(atLevel)} sight-reading, but exercises here leave them out.`}
      </p>
      <ul>
        {omitted.map(([pattern, reason]) => (
          <li key={pattern.id}>
            <strong>{pattern.name}</strong>
            {`: ${reason}.`}
          </li>
        ))}
      </ul>
    </div>
  );
}
