import { actions } from "#state/app/appAction.ts";
import {
  entryOf,
  piecesOf,
  type Term,
} from "#state/harmonicAnalysis/glossary.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

/** A sentence of the analysis, with each music-theory term in it made a button that explains the term. */
export function TermText({ text }: { text: string }) {
  return piecesOf(text).map((piece, index) =>
    piece.term === undefined ? (
      piece.text
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of a sentence never change order.
      <TermButton key={index} term={piece.term} className="analysis-term">
        {piece.text}
      </TermButton>
    ),
  );
}

/** A button that shows a term's explanation, or puts it away when it is already shown. */
export function TermButton({
  term,
  className,
  children,
}: {
  term: Term;
  className: string;
  children: string;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className={className}
      aria-label={`${children}: what it means`}
      onClick={() => dispatch(actions.harmonicAnalysisTermChosen(term))}
    >
      {children}
    </button>
  );
}

/** The explanation of the chosen term, which takes up no room while no term is chosen. It is announced when it fills. */
export function TermExplanation({ term }: { term: Term | undefined }) {
  const dispatch = useAppDispatch();
  const entry = term === undefined ? undefined : entryOf(term);
  return (
    <aside className="analysis-term-card" aria-live="polite">
      {entry && (
        <>
          <div className="analysis-term-card-head">
            <h2>{entry.name}</h2>
            <button
              type="button"
              className="button button-quiet"
              onClick={() =>
                dispatch(actions.harmonicAnalysisTermChosen(entry.term))
              }
            >
              Close
            </button>
          </div>
          <p>{entry.explanation}</p>
        </>
      )}
    </aside>
  );
}
