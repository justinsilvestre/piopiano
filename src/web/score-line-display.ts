import {
  type IOSMDOptions,
  type MusicSystem,
  OpenSheetMusicDisplay,
} from "opensheetmusicdisplay";
import {
  chunksWithin,
  type LineChunk,
  lineChunksOf,
} from "#web/score-line-chunks.ts";

/** How many measures are drawn or removed together. */
const CHUNK_MEASURES = 8;
/** OSMD lays out in its own units; the SVG drawer uses ten pixels per unit before zoom. */
const PIXELS_PER_UNIT = 10;
/**
 * How wide a line of music may grow, in pixels, before OSMD breaks it. OSMD's own limit suits its canvas backend,
 * whose images cannot be wider than 32767 pixels, and breaks long scores into several lines.
 */
const UNLIMITED_WIDTH = 1e9;

/** The parts of VexFlow's SVG drawing context that decide where drawn elements are appended. */
type DrawingContext = {
  svg: SVGSVGElement;
  parent: Element;
  groups: Element[];
};

/**
 * OpenSheetMusicDisplay laying a score out on a single line, as wide as it needs, and drawing only the stretches of it asked for.
 * `render` lays the line out and sizes its image without drawing any music, and `showOnly` draws the stretches of it that reach into a part of the image,
 * each into a group of its own, and removes the others.
 */
export class ScoreLineDisplay extends OpenSheetMusicDisplay {
  private chunks: LineChunk[] = [];
  /** The groups of the image holding the stretches drawn, by their position in the line. */
  private drawn = new Map<number, SVGGElement>();

  constructor(container: HTMLElement, options: IOSMDOptions) {
    super(container, { ...options, renderSingleHorizontalStaffline: true });
    this.EngravingRules.SheetMaximumWidth = UNLIMITED_WIDTH;
  }

  /**
   * Lays the score out without its metronome marks. OSMD places each mark with a scratch image three times as wide as the line,
   * so on a long line with many tempo changes the marks would take longer to place than the rest of the music.
   */
  override render() {
    this.EngravingRules.MetronomeMarksDrawn = false;
    super.render();
    this.chunks = this.chunksOf(CHUNK_MEASURES);
    this.drawn.clear();
  }

  /**
   * Draws the stretches of the line that reach into the extent, in pixels from the left of the image, and removes the others.
   * Returns whether it drew or removed any.
   */
  showOnly(extent: Readonly<{ left: number; right: number }>): boolean {
    const scale = PIXELS_PER_UNIT * this.Zoom;
    const wanted = new Set(
      chunksWithin(this.chunks, {
        left: extent.left / scale,
        right: extent.right / scale,
      }),
    );
    const removed = [...this.drawn.keys()].filter(
      (index) => !wanted.has(index),
    );
    for (const index of removed) {
      this.drawn.get(index)?.remove();
      this.drawn.delete(index);
    }
    const added = [...wanted].filter((index) => !this.drawn.has(index));
    for (const index of added) {
      const chunk = this.chunks[index];
      const group = chunk && this.drawChunk(chunk);
      if (group) this.drawn.set(index, group);
    }
    return removed.length > 0 || added.length > 0;
  }

  /** The extent of the stretches drawn, in pixels from the left of the image, or undefined when none is drawn. */
  drawnExtent(): Readonly<{ left: number; right: number }> | undefined {
    const drawn = [...this.drawn.keys()].flatMap((index) => {
      const chunk = this.chunks[index];
      return chunk ? [chunk] : [];
    });
    if (drawn.length === 0) return undefined;
    const scale = PIXELS_PER_UNIT * this.Zoom;
    return {
      left: Math.min(...drawn.map((chunk) => chunk.left)) * scale,
      right: Math.max(...drawn.map((chunk) => chunk.right)) * scale,
    };
  }

  protected override createOrRefreshRenderBackend(pageWidth?: number) {
    super.createOrRefreshRenderBackend(pageWidth);
    // An empty set of windows makes `render` draw no system at all.
    this.drawer.LazyDrawSystemWindows = new Map();
    this.drawer.LazySkipPageLabels = true;
  }

  private chunksOf(size: number): LineChunk[] {
    const systems = this.systems();
    const line = systems.length === 1 ? systems[0] : undefined;
    const measures = (line?.StaffLines[0]?.Measures ?? []).map(
      ({ PositionAndShape: { AbsolutePosition, BorderRight } }) => ({
        left: AbsolutePosition.x,
        right: AbsolutePosition.x + BorderRight,
      }),
    );
    return lineChunksOf(measures, size);
  }

  /** Draws one stretch of the line into a new group of the score's image, and returns the group. */
  private drawChunk({ fromX, toX }: LineChunk): SVGGElement | undefined {
    const context = this.drawer.Backends[0]?.getContext() as unknown as
      | DrawingContext
      | undefined;
    if (!context?.svg) return undefined;
    const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    group.classList.add("score-line-chunk");
    context.svg.append(group);
    context.groups = [group];
    context.parent = group;
    this.drawer.LazyDrawSystemWindows = new Map(
      this.systems().map((system) => [system, { fromX, toX }]),
    );
    try {
      this.drawer.drawSheet(this.GraphicSheet);
    } finally {
      this.drawer.LazyDrawSystemWindows = new Map();
      context.groups = [context.svg];
      context.parent = context.svg;
    }
    return group;
  }

  /**
   * The systems the score was laid out as: one, unless the score asks for a new line somewhere.
   * Stretches are made only of a single system, so a score in several is drawn as one stretch.
   */
  private systems(): MusicSystem[] {
    return this.GraphicSheet.MusicPages.flatMap((page) => page.MusicSystems);
  }
}
