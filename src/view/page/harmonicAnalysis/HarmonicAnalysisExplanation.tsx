import { type CSSProperties, useEffect, useRef } from "react";
import { actions } from "#state/app/appAction.ts";
import {
  type Explanation,
  placementOf,
  wordingOf,
} from "#state/page/harmonicAnalysis/explanation.ts";
import { useAppDispatch } from "#view/app/hooks.ts";

/** The open explanation, in a popover beside the element that asked for it. */
export function ExplanationPopover({
  explanation,
}: {
  explanation: Explanation | undefined;
}) {
  return (
    explanation && (
      <Popover key={JSON.stringify(explanation)} explanation={explanation} />
    )
  );
}

function Popover({ explanation }: { explanation: Explanation }) {
  const dispatch = useAppDispatch();
  const ref = useClosingOutside(() =>
    dispatch(actions.harmonicAnalysisExplanationClosed()),
  );
  const { name, text } = wordingOf(explanation.topic);
  return (
    <section
      ref={ref}
      className="analysis-popover"
      role="dialog"
      aria-labelledby="analysis-popover-name"
      tabIndex={-1}
      style={styleOf(explanation)}
    >
      <div className="analysis-popover-head">
        <h2 id="analysis-popover-name">{name}</h2>
        <button
          type="button"
          className="button button-quiet"
          onClick={() => dispatch(actions.harmonicAnalysisExplanationClosed())}
        >
          Close
        </button>
      </div>
      <p>{text}</p>
    </section>
  );
}

function styleOf(explanation: Explanation): CSSProperties {
  const placement = placementOf(explanation);
  const { left, width, maxHeight } = placement;
  return placement.kind === "Below"
    ? { left, width, maxHeight, top: placement.top }
    : { left, width, maxHeight, bottom: placement.bottom };
}

/**
 * Focuses the popover, and calls `close` when the user presses outside it, presses Escape, scrolls, or resizes the window,
 * since the popover would then no longer sit by the element that asked for it.
 * Presses on buttons that open explanations are left to those buttons.
 */
function useClosingOutside(close: () => void) {
  const ref = useRef<HTMLElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  useEffect(() => {
    const popover = ref.current;
    const before = document.activeElement;
    popover?.focus({ preventScroll: true });
    const isOutside = (target: EventTarget | null) =>
      !(target instanceof Node && popover?.contains(target));
    const onPress = (event: Event) => {
      const opensExplanation =
        event.target instanceof Element &&
        event.target.closest("[data-explains]") !== null;
      if (isOutside(event.target) && !opensExplanation) closeRef.current();
    };
    // The browser reports a scroll of the page a moment after it happens, which can be after the press that opened the popover.
    // Such a scroll moved nothing since the popover was placed, so only a scroll that changes the page's position closes it.
    const opened = { x: window.scrollX, y: window.scrollY };
    const onScroll = (event: Event) => {
      const isPageWhereItWas =
        event.target === document &&
        window.scrollX === opened.x &&
        window.scrollY === opened.y;
      if (isOutside(event.target) && !isPageWhereItWas) closeRef.current();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    const onResize = () => closeRef.current();
    const listeners = [
      ["mousedown", onPress],
      ["touchstart", onPress],
      ["scroll", onScroll],
      ["keydown", onKey],
      ["resize", onResize],
    ] as const;
    for (const [type, listener] of listeners)
      window.addEventListener(type, listener as EventListener, {
        capture: true,
        passive: true,
      });
    return () => {
      for (const [type, listener] of listeners)
        window.removeEventListener(type, listener as EventListener, {
          capture: true,
        });
      // Focus returns to the button that opened the popover, unless the user has moved it elsewhere.
      const isFocusLost =
        document.activeElement === null ||
        document.activeElement === document.body;
      if (isFocusLost && before instanceof HTMLElement && before.isConnected)
        before.focus({ preventScroll: true });
    };
  }, []);
  return ref;
}
