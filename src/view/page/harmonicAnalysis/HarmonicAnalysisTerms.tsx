import type { ReactNode } from "react";
import { actions } from "#state/app/appAction.ts";
import { piecesOf, type Term } from "#state/harmonicAnalysis/glossary.ts";
import type { Topic } from "#state/page/harmonicAnalysis/explanation.ts";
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

/** A button that opens a term's explanation beside itself, or closes it when it is already open there. */
export function TermButton({
  term,
  className,
  children,
}: {
  term: Term;
  className: string;
  children: string;
}) {
  return (
    <ExplainButton
      topic={{ kind: "Term", term }}
      className={className}
      label={`${children}: what it means`}
    >
      {children}
    </ExplainButton>
  );
}

/** A button that opens an explanation in a popover beside itself, or closes it when it is already open there. */
export function ExplainButton({
  topic,
  className,
  label,
  children,
}: {
  topic: Topic;
  className: string;
  label: string;
  children: ReactNode;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      aria-haspopup="dialog"
      data-explains=""
      onClick={(event) =>
        dispatch(
          actions.harmonicAnalysisExplanationChosen(
            topic,
            rectOf(event.currentTarget),
            viewportSize(),
          ),
        )
      }
    >
      {children}
    </button>
  );
}

function rectOf(element: Element) {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return { left, top, right, bottom };
}

function viewportSize() {
  const { clientWidth, clientHeight } = document.documentElement;
  return { width: clientWidth, height: clientHeight };
}
