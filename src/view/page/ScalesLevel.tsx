import { groupByFirstKind, levelHeading } from "#state/page/scalesSummary.ts";
import { toPath } from "#state/route.ts";
import * as Item from "#state/scales/item.ts";
import * as Kind from "#state/scales/kind.ts";
import * as Level from "#state/scales/level.ts";
import * as Requirements from "#state/scales/requirements.ts";
import * as Standing from "#state/scales/standing.ts";
import type { Scales } from "#state/scales.ts";
import type { Session } from "#state/session.ts";
import type { Mark } from "#state/ui/standingMark.ts";
import { count } from "#state/ui/standingTally.ts";
import { StandingMark } from "#view/ui/StandingMark.tsx";
import { StandingTally } from "#view/ui/StandingTally.tsx";

/** The level's card on the scales home: the level, how its scales and arpeggios stand, and a chip for each one grouped by kind. */
export function ScalesLevel({
  session,
  scales,
}: {
  session: Session;
  scales: Scales;
}) {
  const items = Requirements.forLevel(scales.level);
  const standingOf = (item: Item.Item) =>
    Standing.standing(session.zone, Item.id(item), session.data.scaleAttempts);
  return (
    <section className="training-card">
      <div className="training-card-head">
        <h2 className="training-card-title">{levelHeading(scales.level)}</h2>
        <p className="training-card-lead">{Level.description(scales.level)}</p>
      </div>
      <StandingTally
        wellLabel="played well"
        tally={count(items.map((item) => markOf(standingOf(item))))}
      />
      {groupByFirstKind(items).map(([kind, kindItems]) => (
        <KindGroup
          key={Kind.id(kind)}
          kind={kind}
          items={kindItems}
          standingOf={standingOf}
        />
      ))}
    </section>
  );
}

function KindGroup({
  kind,
  items,
  standingOf,
}: {
  kind: Kind.Kind;
  items: readonly Item.Item[];
  standingOf: (item: Item.Item) => Standing.Standing;
}) {
  return (
    <>
      <h3 className="training-group-title">{Kind.name(kind)}</h3>
      <div className="pattern-grid">
        {items.map((item) => (
          <ItemChip
            key={Item.id(item)}
            item={item}
            itemStanding={standingOf(item)}
          />
        ))}
      </div>
    </>
  );
}

/**
 * The chip shows the item's name on two lines, split after its first part, as in "G major scale" above "right hand, two octaves".
 * Its label for screen readers is the name in full, followed by the standing.
 */
function ItemChip({
  item,
  itemStanding,
}: {
  item: Item.Item;
  itemStanding: Standing.Standing;
}) {
  const [title = "", ...rest] = Item.name(item).split(", ");
  return (
    <a
      className="pattern-chip"
      href={toPath({ kind: "ScaleItemRoute", value: Item.id(item) })}
      aria-label={`${Item.name(item)} ${standingLabel(itemStanding)}`}
    >
      <span className="pattern-chip-name">{title}</span>
      <span className="pattern-chip-detail">{rest.join(", ")}</span>
      <StandingMark
        mark={markOf(itemStanding)}
        label={standingLabel(itemStanding)}
      />
    </a>
  );
}

function markOf(itemStanding: Standing.Standing): Mark {
  switch (itemStanding) {
    case "ComingUp":
      return "ComingUp";
    case "BeingWorkedOn":
      return "WorkedOn";
    case "PlayedWell":
      return "Well";
  }
}

function standingLabel(itemStanding: Standing.Standing): string {
  switch (itemStanding) {
    case "ComingUp":
      return "coming up";
    case "BeingWorkedOn":
      return "working on";
    case "PlayedWell":
      return "played well";
  }
}
