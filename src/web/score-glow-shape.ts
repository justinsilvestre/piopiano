/**
 * The shapes drawn behind a colored note, described as data so that working them out needs no browser.
 * Lengths are in the units of VexFlow's drawing, which has ten to a staff space.
 */

/**
 * The groups the shapes are drawn into, beneath the notation and in this order,
 * except for head outlines, which are drawn within the note itself, over the edge of the head.
 * Shapes in a blurred layer are blurred together, by the amount `blurOf` gives.
 */
export type GlowLayer =
  | "Bands"
  | "Glow"
  | "Cues"
  | "CueBloom"
  | "CueSoft"
  | "CueBlur"
  | "PaleLines"
  | "HeadOutlines";

/**
 * How a shape is colored: in one color, fading out toward both ends sideways,
 * or with nothing above `top`, full strength down to `hold` (a share of the way to `bottom`), and fading out to nothing at `bottom`.
 * A wide color is shown more saturated on a screen that can show colors beyond sRGB.
 */
export type Paint =
  | Readonly<{ kind: "Solid"; color: string }>
  | Readonly<{ kind: "Sideways"; color: string }>
  | Readonly<{
      kind: "Downward";
      color: string;
      top: number;
      bottom: number;
      hold: number;
      isWide: boolean;
    }>;

/** A stretch from one height to another, `top` above `bottom`. */
export type Span = Readonly<{ top: number; bottom: number }>;

export type Shape = Readonly<{
  layer: GlowLayer;
  tag: "path" | "rect" | "ellipse";
  geometry: Readonly<Record<string, string | number>>;
  paint: Paint;
  /** How wide a stroke in the same paint is drawn around the shape, if any. */
  stroke?: number;
  /** Whether the shape is only stroked, and not filled. */
  isHollow?: boolean;
  /** The heights outside which nothing of the shape is drawn. */
  clip?: Span;
  /** Which way the shape fades out over its own height. */
  fade?: "Down" | "Up";
  opacity?: number;
}>;

/** A note head as drawn: the outline of its path, and the box around it. */
export type Head = Readonly<{
  outline: string;
  box: Readonly<{ x: number; y: number; width: number; height: number }>;
}>;

export const BLUR = 0.9;
const BLURS: Partial<Record<GlowLayer, number>> = {
  Glow: BLUR,
  CueBloom: 2.4,
  CueSoft: 1.8,
  CueBlur: BLUR,
};

/** How much a layer is blurred, or undefined when it is drawn sharp. */
export function blurOf(layer: GlowLayer): number | undefined {
  return BLURS[layer];
}

export function centerXOf({ box }: Head): number {
  return box.x + box.width / 2;
}

export function centerYOf({ box }: Head): number {
  return box.y + box.height / 2;
}
