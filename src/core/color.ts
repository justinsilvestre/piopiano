/**
 * Colors written as `#rrggbb`, adjusted in the OKLCH color space, which describes a color by its lightness, chroma (intensity), and hue.
 * Changing lightness or chroma there keeps the hue a person sees.
 */

/** Lightness from 0 (black) to 1 (white), chroma from 0 (gray) up, and hue as an angle in radians. */
export type Oklch = Readonly<{
  lightness: number;
  chroma: number;
  hue: number;
}>;

const LIGHTENING = 0.35;
const PAPER_LIGHTNESS = 0.97;

/** A paler, softer color of the same hue, which reads well filling a small space behind black lines. */
export function lightened(hex: string): string {
  const { lightness, chroma, hue } = oklchOf(hex);
  return hexOf({
    lightness: lightness + (PAPER_LIGHTNESS - lightness) * LIGHTENING,
    chroma: chroma * (1 - LIGHTENING * 0.55),
    hue,
  });
}

/** Whether a string is a color written as `#rrggbb`. */
export function isHexColor(text: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(text);
}

export function oklchOf(hex: string): Oklch {
  const [red, green, blue] = [1, 3, 5].map((start) =>
    linear(Number.parseInt(hex.slice(start, start + 2), 16) / 255),
  ) as [number, number, number];
  const long = Math.cbrt(
    0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue,
  );
  const medium = Math.cbrt(
    0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue,
  );
  const short = Math.cbrt(
    0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue,
  );
  const a = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short;
  const b = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short;
  return {
    lightness:
      0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    chroma: Math.hypot(a, b),
    hue: Math.atan2(b, a),
  };
}

/**
 * The `#rrggbb` color nearest to a color in OKLCH.
 * A color too intense for a screen to show keeps its lightness and hue, with its chroma reduced until it can be shown.
 */
export function hexOf({ lightness, chroma, hue }: Oklch): string {
  let reduced = chroma;
  for (let attempt = 0; attempt < 60; attempt++) {
    const rgb = linearRgbOf(lightness, reduced, hue);
    if (rgb.every((channel) => channel >= -0.001 && channel <= 1.001))
      return `#${rgb.map(channelHex).join("")}`;
    reduced *= 0.93;
  }
  return `#${linearRgbOf(lightness, 0, hue).map(channelHex).join("")}`;
}

function linearRgbOf(lightness: number, chroma: number, hue: number) {
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

function channelHex(channel: number): string {
  const clamped = Math.min(1, Math.max(0, channel));
  return Math.round(gamma(clamped) * 255)
    .toString(16)
    .padStart(2, "0");
}

/** Converts an sRGB channel from 0 to 1 to the linear light it stands for. */
function linear(channel: number): number {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

function gamma(channel: number): number {
  return channel <= 0.0031308
    ? 12.92 * channel
    : 1.055 * channel ** (1 / 2.4) - 0.055;
}
