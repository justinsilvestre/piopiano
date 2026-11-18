import { type CSSProperties, useEffect, useRef } from "react";
import { equals } from "#core/equals.ts";

type Props = {
  /** Values set as properties of the element, such as `xml` and `marks`. */
  properties?: Readonly<Record<string, unknown>>;
  /** Values set as attributes, such as `cursor-index` and `zoom`. */
  attributes?: Readonly<Record<string, string>>;
  /** Listeners for the element's custom events, such as `score-loaded`, by event name. */
  events?: Readonly<Record<string, (event: CustomEvent) => void>>;
  className?: string;
  style?: CSSProperties;
};

/**
 * The `<score-sheet>` custom element, which renders MusicXML with OpenSheetMusicDisplay.
 * React does not set properties or listen to custom events on custom elements the way the app needs,
 * so this sets them directly on the element.
 */
export function ScoreSheet({
  properties = {},
  attributes = {},
  events = {},
  className,
  style,
}: Props) {
  const ref = useRef<HTMLElement>(null);
  const latestEvents = useRef(events);
  latestEvents.current = events;
  // The element's properties can only be set, not read back, so the values last set are kept here to compare with.
  const propertiesSet = useRef(new Map<string, unknown>());

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    for (const [name, value] of Object.entries(properties)) {
      if (
        propertiesSet.current.has(name) &&
        equals(propertiesSet.current.get(name), value)
      )
        continue;
      propertiesSet.current.set(name, value);
      (element as unknown as Record<string, unknown>)[name] = value;
    }
  });

  const eventNames = Object.keys(events).sort().join(" ");
  useEffect(() => {
    const element = ref.current;
    if (!element || eventNames === "") return;
    const names = eventNames.split(" ");
    const listener = (event: Event) =>
      latestEvents.current[event.type]?.(event as CustomEvent);
    for (const name of names) element.addEventListener(name, listener);
    return () => {
      for (const name of names) element.removeEventListener(name, listener);
    };
  }, [eventNames]);

  return (
    <score-sheet ref={ref} class={className} style={style} {...attributes} />
  );
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "score-sheet": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        class?: string;
        [attribute: `${string}-${string}`]: string | undefined;
      };
    }
  }
}
