import { defined, svgElement } from "#web/score-glow-defs.ts";
import type { Paint } from "#web/score-glow-shape.ts";

/** The share of a band's width over which it fades out at each end. */
const SIDEWAYS_FADE = 0.3;

type Stop = Readonly<{
  offset: number;
  color: string;
  opacity?: number;
  isWide?: boolean;
}>;

/** The value of a `fill` or `stroke` attribute painting a shape in an image. */
export function paintIn(svg: SVGSVGElement, paint: Paint): string {
  switch (paint.kind) {
    case "Solid":
      return paint.color;
    case "Sideways":
      return gradient(svg, sidewaysStops(paint.color), {});
    case "Downward":
      return gradient(svg, downwardStops(paint), {
        gradientUnits: "userSpaceOnUse",
        x1: 0,
        y1: paint.top,
        x2: 0,
        y2: paint.bottom,
      });
  }
}

/** The same channel values as an sRGB color, read in the wider Display P3 space, so that a screen able to shows it more saturated. */
export function wideColorOf(hex: string): string {
  const channels = [1, 3, 5].map((start) =>
    (Number.parseInt(hex.slice(start, start + 2), 16) / 255).toFixed(3),
  );
  return `color(display-p3 ${channels.join(" ")})`;
}

function sidewaysStops(color: string): Stop[] {
  return [
    { offset: 0, color, opacity: 0 },
    { offset: SIDEWAYS_FADE, color },
    { offset: 1 - SIDEWAYS_FADE, color },
    { offset: 1, color, opacity: 0 },
  ];
}

/** Stops that leave nothing above the top, then hold full strength and fade out. */
function downwardStops({
  color,
  hold,
  isWide,
}: Extract<Paint, { kind: "Downward" }>): Stop[] {
  return [
    { offset: 0, color, opacity: 0 },
    { offset: 0.001, color, isWide },
    { offset: hold, color, isWide },
    { offset: 1, color, opacity: 0, isWide },
  ];
}

function gradient(
  svg: SVGSVGElement,
  stops: Stop[],
  attributes: Record<string, string | number>,
): string {
  const key = `gradient ${JSON.stringify(stops)} ${JSON.stringify(attributes)}`;
  return defined(svg, key, (id) => gradientElement(id, stops, attributes));
}

function gradientElement(
  id: string,
  stops: readonly Stop[],
  attributes: Record<string, string | number>,
): Element {
  const element = svgElement("linearGradient", { id, ...attributes });
  for (const { offset, color, opacity, isWide } of stops) {
    const stop = svgElement("stop", { offset, "stop-color": color });
    if (opacity !== undefined)
      stop.setAttribute("stop-opacity", String(opacity));
    if (isWide) stop.setAttribute("style", `stop-color: ${wideColorOf(color)}`);
    element.append(stop);
  }
  return element;
}
