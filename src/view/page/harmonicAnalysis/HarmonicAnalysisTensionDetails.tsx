import { actions } from "#state/app/appAction.ts";
import type {
  TensionBand,
  TensionItem,
} from "#state/harmonicAnalysis/hearing.ts";
import type { TensionLook } from "#state/page/harmonicAnalysis/inspected.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import {
  TermButton,
  TermText,
} from "#view/page/harmonicAnalysis/HarmonicAnalysisTerms.tsx";

const BANDS = [
  { band: "key", title: "Key from home", absent: "No key is heard here yet." },
  {
    band: "chord",
    title: "Chord from tonic",
    absent: "No key and chord are heard here together yet.",
  },
  {
    band: "notes",
    title: "How the notes sit in the chord",
    absent: "No key and chord are heard here together yet.",
  },
] as const;

/** The closer look at one note's tension: each band with what it counts, and the most likely way of hearing's total beside a rival's. */
export function TensionDetails({ look }: { look: TensionLook }) {
  const totalOf = (column: TensionLook["column"]) =>
    BANDS.reduce((sum, { band }) => sum + (column[band]?.sum ?? 0), 0);
  return (
    <section className="analysis-panel analysis-details">
      <h2>
        <TermButton term="Tension" className="analysis-change-layer">
          Tension
        </TermButton>{" "}
        {look.place}
      </h2>
      <p className="analysis-claim">
        As the music is heard so far, this note lies {totalOf(look.column)} away
        from rest.
        {look.behind !== undefined &&
          ` In the most likely way of hearing the passage, it lies ${totalOf(look.behind)} away.`}{" "}
        The number is only a guide; what counts is listed below.
      </p>
      {BANDS.map(({ band, title, absent }) => (
        <BandDetails
          key={band}
          title={title}
          band={look.column[band]}
          absent={absent}
        />
      ))}
    </section>
  );
}

function BandDetails({
  title,
  band,
  absent,
}: {
  title: string;
  band: TensionBand | undefined;
  absent: string;
}) {
  return (
    <div className="analysis-related">
      <h3>
        {title}: {band?.sum ?? "not measured"}
      </h3>
      {band === undefined ? (
        <p className="analysis-empty">{absent}</p>
      ) : band.items.length === 0 ? (
        <p className="analysis-empty">Nothing here; it is at rest.</p>
      ) : (
        <ul className="analysis-evidence">
          {band.items.map((item) => (
            <ItemLine key={`${item.text} ${item.readingId}`} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** One thing a band counts, with the reading it comes from and the source of the rule that counts it. */
export function ItemLine({ item }: { item: TensionItem }) {
  const dispatch = useAppDispatch();
  return (
    <li>
      <span className="analysis-evidence-note">
        <TermText text={item.text} />{" "}
        <button
          type="button"
          className="analysis-reading-link"
          title="Look closer at this reading"
          onClick={() =>
            dispatch(actions.harmonicAnalysisHypothesisChosen(item.readingId))
          }
        >
          Reading: {item.reading}
        </button>{" "}
        <cite>{item.citation}</cite>
      </span>
      <span className="analysis-weight">+{item.amount}</span>
    </li>
  );
}
