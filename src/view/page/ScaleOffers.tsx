import { actionLabel, actionRoute } from "#state/page/scaleOffers.ts";
import { toPath } from "#state/route.ts";
import type { Offer } from "#state/scales/choice.ts";
import * as Choice from "#state/scales/choice.ts";
import * as Item from "#state/scales/item.ts";
import type { Session } from "#state/session.ts";

/**
 * The scales and arpeggios offered for practice today, each with one button to learn it or to play it from memory.
 * Shown on Home and on the scales home.
 */
export function ScaleOffers({
  session,
  level,
}: {
  session: Session;
  level: number;
}) {
  return (
    <ScaleOffersList
      offers={Choice.forHome(
        session.zone,
        session.now,
        level,
        session.data.scaleAttempts,
      )}
    />
  );
}

export function ScaleOffersList({ offers }: { offers: readonly Offer[] }) {
  return (
    <ul className="scale-offers">
      {offers.map((offer) => (
        <ScaleOfferRow key={Item.id(offer.item)} offer={offer} />
      ))}
    </ul>
  );
}

function ScaleOfferRow({ offer }: { offer: Offer }) {
  return (
    <li className="scale-offer">
      <span className="scale-offer-name">
        {offer.practicedToday ? (
          <span
            className="scale-offer-done"
            role="img"
            aria-label="practiced today"
          >
            ✓
          </span>
        ) : null}
        {Item.name(offer.item)}
        {offer.isNew ? <span className="scale-offer-new">new</span> : null}
      </span>
      <a
        className="button button-small scale-offer-action"
        href={toPath(actionRoute(offer))}
      >
        {actionLabel(offer.action)}
      </a>
    </li>
  );
}
