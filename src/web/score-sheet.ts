import {
  type Cursor,
  type GraphicalMeasure,
  type GraphicalNote,
  OpenSheetMusicDisplay,
} from "opensheetmusicdisplay";
import { equals } from "#core/equals.ts";
import type { NoteColoring } from "#state/score/noteColoring.ts";
import { MeasureDragGesture } from "#web/measure-drag-gesture.ts";
import { safely } from "#web/safely.ts";
import { cursorLookOf } from "#web/score-cursor-look.ts";
import { type CursorPlace, followsOn } from "#web/score-cursor-path.ts";
import { ghostElements } from "#web/score-ghost-draw.ts";
import {
  type GhostPlace,
  ghostBox,
  ghostPlaces,
  ledgerLineOffsets,
} from "#web/score-ghost-place.ts";
import { stepShare } from "#web/score-ghost-share.ts";
import { GHOST_GAP } from "#web/score-ghost-stack.ts";
import {
  type Box,
  beamBoxesNear,
  boxOf,
  graphicalMeasureOf,
  measurePlaceOf,
  neighborPartBoxes,
  obstaclesNear,
  stepPartBoxes,
} from "#web/score-ghost-surroundings.ts";
import { showGlow } from "#web/score-glow-draw.ts";
import { ScoreLineDisplay } from "#web/score-line-display.ts";
import { extractMeasures } from "#web/score-measures.ts";
import { parseMistakeMeasures } from "#web/score-mistake-measures.ts";
import { withoutNoChordSymbols } from "#web/score-no-chord-symbols.ts";
import { colorNotes } from "#web/score-note-colors.ts";
import {
  revealedExtent,
  revealedMeasureNumber,
  stuckHeaderBottom,
  uncoveredArea,
} from "#web/score-reveal-measure.ts";
import {
  type Extent,
  scrollDistance,
  sidewaysScroll,
} from "#web/score-scroll.ts";
import {
  extractSteps,
  firstStaffIndexOf,
  midiOf,
  pianoStaffIndexOf,
} from "#web/score-steps.ts";
import { extentsBySystem } from "#web/score-system-extents.ts";

/** OSMD lays out in its own units; the SVG drawer uses ten pixels per unit before zoom. */
const PIXELS_PER_UNIT = 10;

/** How wide a ghost's accidental is drawn, as a share of the height of its head. */
const ACCIDENTAL_SHARE = 0.8;

/**
 * The keys to mark on one step's note heads. Any wrong key marks every head not played correctly,
 * or, given `practiced`, the keys of the hand practiced alone, only those heads among them.
 */
type StepMarks = {
  correct: number[];
  wrong: number[];
  missed: number[];
  practiced?: number[];
};
/** Marks for the step under the cursor, and for earlier steps identified by their cursor index. */
type Marks = StepMarks & { earlier?: (StepMarks & { index: number })[] };
/** A color for one note head, by the cursor index of its step and its key. */
type NoteFill = { index: number; midi: number; fill: string };
/**
 * A note head drawn as many letter names above (or, if negative, below) a head already drawn,
 * named by the cursor index of its step and its key, with the accidental written before it, if any.
 * Given a `staff` instead of a key, it is measured from the top line of that staff of the piano, at its step.
 * It is drawn faint at the step with cursor index `atIndex`, which only a score on a single line can place,
 * or, without `atIndex`, at its own step, in line with the step's heads where it clears them and otherwise just before them, clear of the notes of other steps, with ledger lines off the staff. A `tone` of `"Wrong"` draws it in the color of wrong notes.
 */
type Ghost = {
  index: number;
  midi?: number;
  staff?: "upper" | "lower";
  letterSteps: number;
  accidental?: string;
  atIndex?: number;
  tone?: "Wrong";
};

/**
 * What drawing a ghost needs and adds to: the pixels per layout unit, the line of music its step is in,
 * the boxes of the ghosts drawn so far, and how far they reach on each line of music, by the line's top.
 */
type GhostsDrawn = {
  scale: number;
  line: Extent;
  drawn: Box[];
  reach: Map<number, Extent>;
};

/**
 * `<score-sheet>` renders a MusicXML string with OpenSheetMusicDisplay and exposes the step model.
 * Properties: `xml`, `marks`, `noteColoring`, the colors notes are drawn in when note colors are on, `noteFills`, colors for single note heads of the steps the cursor has reached, and `ghosts`, extra note heads drawn beside them. Attributes: `cursor-index`, `zoom`, `range-start`, `range-end`, `cursor-state`,
 * `divisions` (comma-separated measure numbers to mark as the start of a new section),
 * `suggestion-starts` (comma-separated `number=label` pairs marking where suggested sections begin, such as `9=B`),
 * `highlight-measures` (comma-separated measure numbers to highlight lightly), `tapped-measure` (a measure to outline),
 * `mistake-measures` (comma-separated `number:count` pairs for measures to outline with their number of mistakes, such as `5:2`),
 * `reveal-measure` (a measure number and a serial, such as `5@2`: whenever it changes, the page is scrolled to bring that measure fully into view),
 * `no-cursor`, which, when present as the score is drawn, leaves the cursor out, and `single-line`, which, when present as the score loads, lays the whole score out on one line of music, as wide as it needs.
 * Events: `score-loaded`, `score-error`, `measure-selected` with the measure's number and box in pixels,
 * `cursor-placed` with the cursor's position in pixels, and, on a single line, `steps-placed` after every rendering,
 * with the horizontal position of each step and the score's width in pixels, and `stretch-drawn` whenever the part of the line drawn changes,
 * with its `left` and `right` in pixels, measured as the steps are.
 * Pressing a measure and dragging across others, or on a touch screen holding a finger still on it first, outlines the measures between them;
 * `measure-drag-started` reports the pressed measure's `measureNumber` as the drag starts, and `measures-dragged` reports
 * `firstMeasureNumber`, the pressed measure, and `lastMeasureNumber`, the last one reached, when it is let go. Escape cancels a drag.
 *
 * While playing or practicing, the page is scrolled so that the line after the cursor's is in view.
 * When the range changes, the page is scrolled so that the cursor's line is in view.
 * Elements marked `data-sticky-header` or `data-sticky-footer` are treated as covering the top or bottom of the window.
 * A score on a single line is instead scrolled sideways, within the nearest element marked `data-score-scroller`, to keep the cursor in view.
 * Only the music in and near the visible part of a single line is drawn, so that a long score stays quick to draw.
 */
export class ScoreSheet extends HTMLElement {
  static observedAttributes = [
    "cursor-index",
    "zoom",
    "range-start",
    "range-end",
    "cursor-state",
    "divisions",
    "suggestion-starts",
    "highlight-measures",
    "tapped-measure",
    "mistake-measures",
    "reveal-measure",
  ];

  private xmlValue = "";
  private marksValue: Marks = { correct: [], wrong: [], missed: [] };
  private noteFillsValue: readonly NoteFill[] = [];
  private noteColoringValue: NoteColoring | undefined;
  private ghostsValue: readonly Ghost[] = [];
  private ghostLayer!: HTMLDivElement;
  /** Where each step was drawn, in pixels from the left of the element, on a single line. */
  private stepLefts: readonly number[] = [];
  private osmd: OpenSheetMusicDisplay | null = null;
  private container!: HTMLDivElement;
  private overlay!: HTMLDivElement;
  private cursorIndex = 0;
  private resizeTimer = 0;
  private painted = new Map<Element, string | null>();
  /** Where each step the cursor has visited since the last render lies in the score, by cursor index. */
  private places: CursorPlace[] = [];
  /** The first cursor index the cursor reached by a jump, such as at a repeat sign, since the last render. */
  private firstJumpIndex = Number.POSITIVE_INFINITY;
  /** The notes at each cursor index, as found when the score was last rendered. */
  private notesByIndex = new Map<number, GraphicalNote[]>();
  /** The note heads drawn for the notes at each cursor index, by key, as far as they have been looked up since the music drawn last changed. */
  private headsByIndex = new Map<number, [number, Element][]>();
  /** The element whose sideways scrolling decides which part of a single line is drawn. */
  private watchedScroller: EventTarget | null = null;
  private drawFrame = 0;
  /** The vertical extent of each line of music, in pixels from the top of the element. */
  private systemBoxes: Extent[] = [];
  private isRevealPending = false;
  /** Whether the range changed since the last scroll to reveal something. */
  private isRangeChanged = false;
  /** The last value of `reveal-measure` whose measure was scrolled into view. */
  private revealedValue = "";
  /** Whether a single line was too narrow to scroll the cursor into view when it last tried. */
  private isScrollAlongPending = false;
  private measureDrag: MeasureDragGesture | undefined;

  set xml(value: string) {
    if (value === this.xmlValue) return;
    this.xmlValue = value;
    if (this.isConnected) this.load();
  }

  set marks(value: Marks) {
    this.marksValue = value;
    this.paintMarks();
  }

  set noteColoring(value: NoteColoring | undefined) {
    if (equals(value, this.noteColoringValue)) return;
    this.noteColoringValue = value;
    if (this.osmd) this.render();
  }

  set noteFills(value: readonly NoteFill[]) {
    this.noteFillsValue = value;
    this.paintMarks();
  }

  set ghosts(value: readonly Ghost[]) {
    this.ghostsValue = value;
    this.drawGhosts();
  }

  connectedCallback() {
    if (!this.container) {
      this.container = document.createElement("div");
      this.container.className = "score-sheet-canvas";
      this.overlay = document.createElement("div");
      this.overlay.className = "score-sheet-overlay";
      this.ghostLayer = document.createElement("div");
      this.ghostLayer.className = "score-sheet-ghosts";
      this.ghostLayer.setAttribute("aria-hidden", "true");
      this.append(this.container, this.overlay, this.ghostLayer);
      this.measureDrag = new MeasureDragGesture(
        this,
        this.overlay,
        visibleArea,
      );
      new ResizeObserver(() => {
        // A single line is as wide as its music, whatever the width of the element.
        if (!this.isSingleLine()) this.scheduleRerender();
        else if (this.isScrollAlongPending && this.osmd)
          this.scrollAlong(this.osmd.cursor);
        else this.scheduleDrawing();
      }).observe(this);
    }
    this.measureDrag?.attach();
    if (this.xmlValue) this.load();
  }

  disconnectedCallback() {
    this.unwatchScroller();
    this.measureDrag?.detach();
  }

  attributeChangedCallback(name: string) {
    if (!this.osmd) return;
    if (name === "cursor-index")
      this.moveCursor(this.integerAttribute("cursor-index", 0));
    if (name === "zoom") this.scheduleRerender();
    if (name === "range-start" || name === "range-end")
      this.scheduleReveal(true);
    if (
      name === "range-start" ||
      name === "range-end" ||
      name === "divisions" ||
      name === "suggestion-starts" ||
      name === "highlight-measures" ||
      name === "tapped-measure" ||
      name === "mistake-measures"
    )
      this.paintRange();
    if (name === "cursor-state") {
      this.paintCursorState();
      this.scrollAhead();
    }
    if (name === "reveal-measure") this.scheduleReveal(false);
  }

  private isSingleLine(): boolean {
    return this.hasAttribute("single-line");
  }

  private integerAttribute(name: string, fallback: number): number {
    const value = Number.parseInt(this.getAttribute(name) ?? "", 10);
    return Number.isFinite(value) ? value : fallback;
  }

  private load() {
    const xml = this.xmlValue;
    void (async () => {
      try {
        this.osmd?.clear();
        this.container.replaceChildren();
        const options = {
          autoResize: false,
          backend: "svg",
          drawTitle: false,
          drawComposer: false,
          drawLyricist: false,
          drawMeasureNumbers: true,
          drawMeasureNumbersOnlyAtSystemStart: true,
          followCursor: false,
          cursorsOptions: [
            {
              type: 0,
              ...cursorLookOf("idle", false),
              follow: true,
            },
          ],
        };
        const osmd = this.isSingleLine()
          ? new ScoreLineDisplay(this.container, options)
          : new OpenSheetMusicDisplay(this.container, options);
        await osmd.load(withoutNoChordSymbols(xml));
        if (xml !== this.xmlValue) return;
        this.osmd = osmd;
        this.render();
        const steps = extractSteps(osmd);
        const measures = extractMeasures(
          osmd.Sheet,
          firstStaffIndexOf(osmd.Sheet),
        );
        const numbers = osmd.Sheet.SourceMeasures.map(
          (measure) => measure.MeasureNumber,
        );
        this.dispatchEvent(
          new CustomEvent("score-loaded", {
            detail: {
              steps,
              measures,
              firstMeasure: Math.min(...numbers),
              lastMeasure: Math.max(...numbers),
            },
          }),
        );
      } catch (error) {
        this.dispatchEvent(
          new CustomEvent("score-error", {
            detail: {
              message: error instanceof Error ? error.message : String(error),
            },
          }),
        );
      }
    })();
  }

  private render() {
    const osmd = this.osmd;
    if (!osmd) return;
    osmd.Zoom = this.integerAttribute("zoom", 100) / 100;
    osmd.render();
    this.colorNotes();
    this.notesByIndex.clear();
    this.headsByIndex.clear();
    this.places = [];
    this.firstJumpIndex = Number.POSITIVE_INFINITY;
    this.cursorIndex = 0;
    // The cursor stops at every step `extractSteps` lists, so that a cursor index is a step's index.
    // By default it passes over steps whose notes are all hidden, such as a trill written out for playback.
    osmd.cursor.SkipInvisibleNotes = false;
    if (!this.hasAttribute("no-cursor")) osmd.cursor.show();
    osmd.cursor.reset();
    this.rememberEveryStepsNotes(osmd.cursor);
    if (this.isSingleLine()) this.reportSteps(osmd.cursor);
    this.moveCursor(this.integerAttribute("cursor-index", 0));
    this.buildOverlay();
    this.paintCursorState();
    if (osmd instanceof ScoreLineDisplay) {
      this.watchScroller();
      this.drawVisibleMusic();
    }
  }

  /** Draws the music of a single line again as it is scrolled sideways or its visible part is resized. */
  private watchScroller() {
    const scroller = this.closest("[data-score-scroller]") ?? window;
    if (scroller === this.watchedScroller) return;
    this.unwatchScroller();
    this.watchedScroller = scroller;
    scroller.addEventListener("scroll", this.scheduleDrawing, {
      passive: true,
    });
    window.addEventListener("resize", this.scheduleDrawing);
  }

  private unwatchScroller() {
    this.watchedScroller?.removeEventListener("scroll", this.scheduleDrawing);
    window.removeEventListener("resize", this.scheduleDrawing);
    this.watchedScroller = null;
  }

  private scheduleDrawing = () => {
    if (this.drawFrame) return;
    this.drawFrame = window.requestAnimationFrame(() => {
      this.drawFrame = 0;
      this.drawVisibleMusic();
    });
  };

  /**
   * Draws the music of a single line in its visible part and as far again on either side, and removes the rest.
   * The note heads drawn anew are then marked and given their ghosts, and the part drawn is reported.
   */
  private drawVisibleMusic() {
    const osmd = this.osmd;
    if (!(osmd instanceof ScoreLineDisplay)) return;
    const scroller = this.closest("[data-score-scroller]");
    const visible = scroller?.getBoundingClientRect() ?? {
      left: 0,
      right: window.innerWidth,
      width: window.innerWidth,
    };
    const origin = this.getBoundingClientRect().left;
    const isChanged = osmd.showOnly({
      left: visible.left - origin - visible.width,
      right: visible.right - origin + visible.width,
    });
    if (!isChanged) return;
    this.colorNotes();
    this.headsByIndex.clear();
    this.paintMarks();
    this.drawGhosts();
    const extent = osmd.drawnExtent();
    if (extent)
      this.dispatchEvent(new CustomEvent("stretch-drawn", { detail: extent }));
  }

  private colorNotes() {
    if (this.osmd && this.noteColoringValue)
      colorNotes(this.osmd, this.noteColoringValue);
  }

  private scheduleRerender() {
    if (!this.osmd) return;
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => this.render(), 120);
  }

  /**
   * Walks the cursor over every step to report where each one was drawn, then puts it back at the start.
   * The page's layout is read only at the first step: the others are placed by how far the cursor moved from it.
   */
  private reportSteps(cursor: Cursor) {
    const element = cursor.cursorElement;
    const first = element.getBoundingClientRect();
    const shift =
      first.left +
      first.width / 2 -
      this.getBoundingClientRect().left -
      cursorCenterOf(element);
    const lefts: number[] = [];
    while (!cursor.iterator.EndReached) {
      lefts.push(cursorCenterOf(element) + shift);
      cursor.next();
    }
    cursor.reset();
    this.stepLefts = lefts;
    this.dispatchEvent(
      new CustomEvent("steps-placed", {
        detail: { lefts, width: this.container.scrollWidth },
      }),
    );
  }

  private moveCursor(index: number) {
    const cursor = this.osmd?.cursor;
    if (!cursor) return;
    if (index < this.cursorIndex && !this.stepBack(cursor, index)) {
      cursor.reset();
      this.cursorIndex = 0;
    }
    this.rememberPlace(cursor);
    this.rememberHeads(cursor);
    while (this.cursorIndex < index && !cursor.iterator.EndReached) {
      cursor.next();
      this.cursorIndex += 1;
      this.rememberPlace(cursor);
      this.rememberHeads(cursor);
    }
    cursor.update();
    this.paintMarks();
    this.drawGhosts();
    this.reportCursor(cursor);
    this.scrollAhead();
    if (this.isSingleLine()) this.scrollAlong(cursor);
  }

  /**
   * Moves the cursor back to an earlier step one step at a time, when that is shorter than walking from the start
   * and the steps up to the cursor followed on from one another, so that going back retraces them. Returns whether it did.
   */
  private stepBack(cursor: Cursor, index: number): boolean {
    const distance = this.cursorIndex - index;
    if (
      distance > index ||
      this.cursorIndex >= this.firstJumpIndex ||
      cursor.iterator.EndReached
    )
      return false;
    for (let step = 0; step < distance; step++)
      cursor.iterator.moveToPreviousVisibleVoiceEntry(false);
    if (!equals(placeOf(cursor), this.places[index])) return false;
    this.cursorIndex = index;
    return true;
  }

  private rememberPlace(cursor: Cursor) {
    const place = placeOf(cursor);
    const before = this.places[this.cursorIndex - 1];
    if (before && !followsOn(before, place))
      this.firstJumpIndex = Math.min(this.firstJumpIndex, this.cursorIndex);
    this.places[this.cursorIndex] = place;
  }

  /**
   * Scrolls a single line sideways when the cursor comes near either edge of the visible part.
   * Where the line is not yet laid out wide enough to reach the cursor, as when the page opens at a later note, it scrolls again once it is.
   */
  private scrollAlong(cursor: Cursor) {
    const scroller = this.closest("[data-score-scroller]");
    const rect = cursor.cursorElement?.getBoundingClientRect();
    if (!scroller || !rect || rect.height === 0) return;
    const visible = scroller.getBoundingClientRect();
    const { distance, isJump, isReachable } = sidewaysScroll(rect, {
      left: visible.left,
      width: visible.width,
      scrollLeft: scroller.scrollLeft,
      scrollWidth: scroller.scrollWidth,
    });
    this.isScrollAlongPending = !isReachable;
    if (distance !== 0)
      scroller.scrollBy({
        left: distance,
        behavior: isJump ? "instant" : "smooth",
      });
  }

  private reportCursor(cursor: Cursor) {
    const rect = cursor.cursorElement?.getBoundingClientRect();
    if (!rect || rect.height === 0) return;
    const origin = this.getBoundingClientRect();
    this.dispatchEvent(
      new CustomEvent("cursor-placed", {
        detail: {
          left: rect.left - origin.left,
          top: rect.top - origin.top,
          bottom: rect.bottom - origin.top,
        },
      }),
    );
  }

  /**
   * While playing or practicing, scrolls the cursor's line to the top of the visible area
   * whenever the line after it is not fully in view.
   */
  private scrollAhead() {
    if ((this.getAttribute("cursor-state") ?? "idle") === "idle") return;
    const current = this.cursorLine();
    if (current) this.scrollToShow([current, this.lineAfter(current)]);
  }

  /**
   * Scrolls once every attribute set along with this one has been applied, and the page around the score has been updated:
   * to the measure named by `reveal-measure` when that is new, and otherwise, when the range changed, to the cursor's line in its new place.
   */
  private scheduleReveal(isRangeChanged: boolean) {
    this.isRangeChanged ||= isRangeChanged;
    if (this.isRevealPending) return;
    this.isRevealPending = true;
    queueMicrotask(() => {
      this.isRevealPending = false;
      const showsCursor = this.isRangeChanged;
      this.isRangeChanged = false;
      if (this.revealMeasure() || !showsCursor) return;
      const current = this.cursorLine();
      if (current) this.scrollToShow([current]);
    });
  }

  /** Scrolls the first of the given lines to the top of the visible area, unless all of them are in view already. */
  private scrollToShow(lines: readonly Extent[]) {
    const origin = this.getBoundingClientRect().top;
    const onPage = lines.map(({ top, bottom }) => ({
      top: origin + top,
      bottom: origin + bottom,
    }));
    const distance = scrollDistance(onPage, visibleArea());
    if (distance !== 0) window.scrollBy({ top: distance, behavior: "smooth" });
  }

  /** The line of music the cursor is on, in pixels from the top of the element. */
  private cursorLine(): Extent | undefined {
    const rect = this.osmd?.cursor?.cursorElement?.getBoundingClientRect();
    if (!rect || rect.height === 0) return undefined;
    const origin = this.getBoundingClientRect().top;
    const middle = (rect.top + rect.bottom) / 2 - origin;
    return (
      this.systemBoxes.find(
        (box) => middle >= box.top && middle <= box.bottom,
      ) ?? { top: rect.top - origin, bottom: rect.bottom - origin }
    );
  }

  private lineAfter(line: Extent): Extent {
    return this.systemBoxes.find((box) => box.top > line.top) ?? line;
  }

  /**
   * Lays transparent, clickable boxes over every measure, used for tapping and for dimming measures outside the range.
   * Every box in a line of music spans the same height, from above the top staff to below the bottom one, taking in the measure numbers and any notes drawn beyond the staves.
   */
  private buildOverlay() {
    const osmd = this.osmd;
    if (!osmd) return;
    const scale = PIXELS_PER_UNIT * osmd.Zoom;
    const staffHeight = osmd.EngravingRules.StaffHeight || 4;
    const measureRows = osmd.GraphicSheet.MeasureList.map((measures) =>
      measures.filter((measure): measure is GraphicalMeasure =>
        Boolean(measure),
      ),
    );
    const systemExtents = extentsBySystem(
      measureRows.flat(),
      staffHeight,
      this.notesByIndex.values(),
      { root: this.container, origin: this.getBoundingClientRect(), scale },
    );
    this.systemBoxes = [...systemExtents.values()]
      .map((extent) => ({
        top: extent.top * scale,
        bottom: extent.bottom * scale,
      }))
      .sort((a, b) => a.top - b.top);
    this.overlay.replaceChildren();
    for (const measures of measureRows) {
      const first = measures[0];
      const extent = first && systemExtents.get(first.ParentMusicSystem);
      const box = extent && horizontalExtent(measures);
      const source = first?.parentSourceMeasure;
      if (!box || !extent || !source) continue;
      const element = document.createElement("button");
      element.type = "button";
      element.className = "score-sheet-measure";
      element.dataset.measure = String(source.MeasureNumber);
      element.setAttribute("aria-label", `Measure ${source.MeasureNumber}`);
      element.style.left = `${box.left * scale}px`;
      element.style.top = `${extent.top * scale}px`;
      element.dataset.lineTop = String(extent.top * scale);
      element.dataset.lineBottom = String(extent.bottom * scale);
      element.style.width = `${(box.right - box.left) * scale}px`;
      element.style.height = `${(extent.bottom - extent.top) * scale}px`;
      element.addEventListener("click", () =>
        this.dispatchEvent(
          new CustomEvent("measure-selected", {
            detail: {
              measureNumber: source.MeasureNumber,
              box: {
                left: element.offsetLeft,
                top: element.offsetTop,
                width: element.offsetWidth,
                height: element.offsetHeight,
              },
            },
          }),
        ),
      );
      this.overlay.append(element);
    }
    this.measureDrag?.paint();
    this.paintRange();
    this.drawGhosts();
    this.revealMeasure();
  }

  /**
   * Scrolls the page so that the measure named by `reveal-measure`, with its count of mistakes, is fully in view between the sticky headers and footers, unless it is already,
   * once for each new value of the attribute. Tells whether it dealt with a new value.
   */
  private revealMeasure(): boolean {
    const value = this.getAttribute("reveal-measure") ?? "";
    const number = revealedMeasureNumber(value);
    if (number === undefined || value === this.revealedValue) return false;
    const element = this.overlay.querySelector(
      `.score-sheet-measure[data-measure="${number}"]`,
    );
    if (!element) return false;
    this.revealedValue = value;
    const extent = revealedExtent(element.getBoundingClientRect());
    const distance = scrollDistance([extent], visibleArea());
    if (distance !== 0) window.scrollBy({ top: distance, behavior: "smooth" });
    return true;
  }

  private paintRange() {
    const start = this.integerAttribute(
      "range-start",
      Number.NEGATIVE_INFINITY,
    );
    const end = this.integerAttribute("range-end", Number.POSITIVE_INFINITY);
    const divisions = new Set(
      (this.getAttribute("divisions") ?? "").split(",").map(Number),
    );
    const highlighted = new Set(
      (this.getAttribute("highlight-measures") ?? "")
        .split(",")
        .filter(Boolean)
        .map(Number),
    );
    const suggestionLabels = parseSuggestionStarts(
      this.getAttribute("suggestion-starts") ?? "",
    );
    const tapped = this.integerAttribute("tapped-measure", Number.NaN);
    const mistakeCounts = parseMistakeMeasures(
      this.getAttribute("mistake-measures") ?? "",
    );
    for (const element of this.overlay.querySelectorAll<HTMLElement>(
      ".score-sheet-measure",
    )) {
      const number = Number(element.dataset.measure);
      element.classList.toggle("tapped", number === tapped);
      element.classList.toggle("outside-range", number < start || number > end);
      element.classList.toggle("division-start", divisions.has(number));
      element.classList.toggle("highlighted", highlighted.has(number));
      const label = suggestionLabels.get(number);
      element.classList.toggle("suggestion-start", label !== undefined);
      if (label === undefined) delete element.dataset.suggestion;
      else element.dataset.suggestion = label;
      showMistakeCount(element, number, mistakeCounts.get(number));
    }
  }

  private paintCursorState() {
    const cursor = this.osmd?.cursor;
    if (!cursor) return;
    const state = this.getAttribute("cursor-state") ?? "idle";
    const look = cursorLookOf(state, this.noteColoringValue !== undefined);
    cursor.CursorOptions.color = look.color;
    cursor.CursorOptions.alpha = look.alpha;
    cursor.update();
  }

  /**
   * Walks the cursor over every step to note the notes at each one, then puts it back at the start,
   * so that any step can be marked, not only those the cursor has visited.
   */
  private rememberEveryStepsNotes(cursor: Cursor) {
    while (!cursor.iterator.EndReached) {
      this.rememberHeads(cursor);
      cursor.next();
      this.cursorIndex += 1;
    }
    cursor.reset();
    this.cursorIndex = 0;
  }

  private rememberHeads(cursor: Cursor) {
    if (this.notesByIndex.has(this.cursorIndex)) return;
    try {
      this.notesByIndex.set(this.cursorIndex, cursor.GNotesUnderCursor());
    } catch {
      // A position without notes the renderer can report has nothing to mark.
    }
  }

  /** The note heads drawn for the notes at a cursor index, by key. */
  private headsAt(index: number): [number, Element][] {
    const known = this.headsByIndex.get(index);
    const notes = this.notesByIndex.get(index);
    if (known || !notes) return known ?? [];
    const heads = noteheadsByMidi(notes);
    this.headsByIndex.set(index, heads);
    return heads;
  }

  /**
   * Colors the note heads given colors, then those of the marked steps: those whose keys were played correctly, those that were missed,
   * and on a wrong note the rest, or with one hand practiced alone the rest of that hand's. Each head of a chord is colored on its own.
   */
  private paintMarks() {
    for (const [element, fill] of this.painted) restoreFill(element, fill);
    this.painted.clear();
    // Every head is looked up before any is painted, since the lookup measures where heads are drawn.
    const fills: [Element, string][] = [];
    for (const { index, midi, fill } of this.noteFillsValue)
      for (const [key, head] of this.headsAt(index))
        if (key === midi) fills.push([head, fill]);
    for (const earlier of this.marksValue.earlier ?? [])
      fills.push(...stepFills(this.headsAt(earlier.index), earlier));
    fills.push(...stepFills(this.headsAt(this.cursorIndex), this.marksValue));
    for (const [head, fill] of fills) this.paint(head, fill);
  }

  /** Draws each ghost the size of the head it is measured from, half a staff space higher for each letter name above it. */
  private drawGhosts() {
    const osmd = this.osmd;
    if (!this.ghostLayer) return;
    this.ghostLayer.replaceChildren();
    if (!osmd) return;
    const scale = PIXELS_PER_UNIT * osmd.Zoom;
    const indexes = new Set(this.ghostsValue.map((ghost) => ghost.index));
    const drawn: Box[] = [];
    const reach = new Map<number, Extent>();
    for (const index of [...indexes].sort((a, b) => a - b))
      this.drawStepGhosts(index, scale, drawn, reach);
    this.fitOverlayToGhosts(reach, scale / 2);
  }

  /**
   * Stretches the measure boxes of each line of music to take in the ghosts drawn beyond them,
   * given how far the ghosts reach on each line, by the line's top, in pixels.
   */
  private fitOverlayToGhosts(
    reach: ReadonlyMap<number, Extent>,
    margin: number,
  ) {
    for (const element of this.overlay.querySelectorAll<HTMLElement>(
      ".score-sheet-measure",
    )) {
      const top = Number(element.dataset.lineTop);
      const bottom = Number(element.dataset.lineBottom);
      const ghosts = reach.get(top);
      const fitted = {
        top: Math.min(top, (ghosts?.top ?? top) - margin),
        bottom: Math.max(bottom, (ghosts?.bottom ?? bottom) + margin),
      };
      element.style.top = `${fitted.top}px`;
      element.style.height = `${fitted.bottom - fitted.top}px`;
    }
  }

  /**
   * Draws the ghosts measured from the heads of one step, staff by staff, clear of the notes around it and of the ghosts already `drawn`, which it adds to,
   * with ledger lines where they lie off the staff. Notes in `reach` how far the ghosts reach above and below their line of music.
   */
  private drawStepGhosts(
    index: number,
    scale: number,
    drawn: Box[],
    reach: Map<number, Extent>,
  ) {
    const origin = this.getBoundingClientRect();
    const notes = this.notesByIndex.get(index) ?? [];
    const heads = this.headsAt(index).map(([midi, head]) => {
      const note = notes.find((each) => midiOf(each.sourceNote) === midi);
      const measure = note && graphicalMeasureOf(note);
      return {
        midi,
        box: boxOf(head, origin),
        staffTop:
          measure &&
          measurePlaceOf(measure, scale, { root: this.container, origin })
            .staffTop,
      };
    });
    const placed = this.ghostsValue.flatMap((ghost) => {
      const anchor =
        ghost.index === index
          ? this.ghostAnchor(
              ghost,
              heads.map(({ midi, box }) => [midi, box] as const),
              notes,
              scale,
            )
          : undefined;
      if (!anchor) return [];
      const { head, measure } = anchor;
      const center = head.left + head.width / 2;
      const box = ghostBox(head, ghost.letterSteps, scale / 2, center);
      const accidentalWidth =
        ghost.accidental === undefined ? 0 : head.height * ACCIDENTAL_SHARE;
      return [{ ghost, box, accidentalWidth, measure }];
    });
    const line = this.lineAround(heads.map(({ box }) => box));
    const atOtherSteps = placed.filter(
      ({ ghost }) => ghost.atIndex !== undefined,
    );
    for (const { ghost, box, measure } of atOtherSteps) {
      const center = this.stepLefts[ghost.atIndex ?? 0];
      if (center !== undefined)
        this.drawGhost(
          ghost,
          { box, measure },
          {
            center,
            size: 1,
            isOverNote: false,
            showsAccidental: true,
            accidentalLeft: undefined,
            accidentalWidth: undefined,
          },
          { scale, line, drawn, reach },
        );
    }
    const staffTops = new Set(
      placed
        .filter(({ ghost }) => ghost.atIndex === undefined)
        .map(({ measure }) => measure.staffTop),
    );
    for (const staffTop of staffTops) {
      const onStaff = placed.filter(
        (each) =>
          each.ghost.atIndex === undefined &&
          each.measure.staffTop === staffTop,
      );
      const staffHeads = heads.filter((head) => head.staffTop === staffTop);
      const headBoxes = (staffHeads.length > 0 ? staffHeads : heads).map(
        ({ box }) => box,
      );
      const measure = onStaff[0]?.measure;
      if (!measure || headBoxes.length === 0) continue;
      const halfSpace = scale / 2;
      const measureSpan = { left: measure.signsEnd, right: measure.right };
      const own = [...headBoxes, ...stepPartBoxes(notes, origin)];
      const share = stepShare(
        own,
        neighborPartBoxes(index, this.notesByIndex, own, { origin, line }),
        measureSpan,
      );
      const surroundings = {
        heads: headBoxes,
        obstacles: [
          ...obstaclesNear(index, this.notesByIndex, origin),
          ...beamBoxesNear(this.container, share, {
            origin,
            line,
            sliceWidth: halfSpace,
          }),
        ],
        ghosts: drawn,
        share,
        measure: measureSpan,
      };
      const places = ghostPlaces(onStaff, surroundings, halfSpace);
      onStaff.forEach((each, position) => {
        const place = places[position];
        if (place)
          this.drawGhost(each.ghost, each, place, {
            scale,
            line,
            drawn,
            reach,
          });
      });
    }
  }

  /**
   * Draws one ghost, first placed in `box` and drawn in `measure`, at its place, with its accidental and ledger lines,
   * adding its boxes to `drawn` and how far it reaches to `reach`.
   */
  private drawGhost(
    ghost: Ghost,
    { box, measure }: { box: Box; measure: ReturnType<typeof measurePlaceOf> },
    place: GhostPlace,
    { scale, line, drawn, reach }: GhostsDrawn,
  ) {
    const halfSpace = scale / 2;
    const { center, size, accidentalLeft } = place;
    const moved = {
      left: center - (box.width * size) / 2,
      top: box.top + (box.height * (1 - size)) / 2,
      width: box.width * size,
      height: box.height * size,
    };
    const staffPlace = Math.round(
      (moved.top + moved.height / 2 - measure.staffTop) / halfSpace,
    );
    const accidentalWidth =
      place.accidentalWidth ?? box.height * size * ACCIDENTAL_SHARE;
    const elements = ghostElements(
      moved,
      { isWrong: ghost.tone === "Wrong", isOverNote: place.isOverNote },
      ghost.accidental === undefined || !place.showsAccidental
        ? undefined
        : {
            sign: ghost.accidental,
            left:
              accidentalLeft ??
              moved.left - GHOST_GAP * halfSpace - accidentalWidth,
            width: accidentalWidth,
          },
      {
        middles: ledgerLineOffsets(staffPlace).map(
          (offset) => measure.staffTop + offset * halfSpace,
        ),
        thickness: Math.max(1, halfSpace * 0.25),
      },
    );
    this.ghostLayer.append(...elements);
    for (const element of elements) {
      const drawnBox = styledBox(element);
      if (!element.classList.contains("score-sheet-ghost-ledger"))
        drawn.push(drawnBox);
      const known = reach.get(line.top);
      reach.set(line.top, {
        top: Math.min(known?.top ?? drawnBox.top, drawnBox.top),
        bottom: Math.max(
          known?.bottom ?? drawnBox.top,
          drawnBox.top + drawnBox.height,
        ),
      });
    }
  }

  /**
   * The head a ghost is measured from and the measure it is drawn in: the head of the ghost's key at its step,
   * or for a ghost given a staff, the step's first head moved to sit on that staff's top line.
   */
  private ghostAnchor(
    ghost: Ghost,
    heads: readonly (readonly [number, Box])[],
    notes: readonly GraphicalNote[],
    scale: number,
  ): { head: Box; measure: ReturnType<typeof measurePlaceOf> } | undefined {
    if (ghost.staff === undefined) {
      const head = heads.find(([midi]) => midi === ghost.midi)?.[1];
      const note = notes.find((each) => midiOf(each.sourceNote) === ghost.midi);
      const measure = note && graphicalMeasureOf(note);
      return head && measure
        ? {
            head,
            measure: measurePlaceOf(measure, scale, {
              root: this.container,
              origin: this.getBoundingClientRect(),
            }),
          }
        : undefined;
    }
    const head = heads[0]?.[1];
    const note = notes[0];
    const measure =
      this.osmd &&
      note &&
      graphicalMeasureOf(note, pianoStaffIndexOf(this.osmd.Sheet, ghost.staff));
    if (!head || !measure) return undefined;
    const place = measurePlaceOf(measure, scale, {
      root: this.container,
      origin: this.getBoundingClientRect(),
    });
    return {
      head: { ...head, top: place.staffTop - head.height / 2 },
      measure: place,
    };
  }

  /** The vertical extent of the line of music the given heads are in, in pixels from the top of the element. */
  private lineAround(heads: readonly Box[]): Extent {
    const middle = (heads[0]?.top ?? 0) + (heads[0]?.height ?? 0) / 2;
    return (
      this.systemBoxes.find(
        (box) => middle >= box.top && middle <= box.bottom,
      ) ?? { top: Number.NEGATIVE_INFINITY, bottom: Number.POSITIVE_INFINITY }
    );
  }

  private paint(element: Element, fill: string) {
    if (!this.painted.has(element))
      this.painted.set(element, element.getAttribute("style"));
    (element as SVGElement).style.setProperty("--note-fill", fill);
    element.classList.add("note-marked");
    showGlow(element, false);
  }
}

/** The box an element was placed in by its inline style. */
function styledBox(element: HTMLElement): Box {
  return {
    left: Number.parseFloat(element.style.left),
    top: Number.parseFloat(element.style.top),
    width: Number.parseFloat(element.style.width),
    height: Number.parseFloat(element.style.height),
  };
}

/**
 * Outlines a measure's box when it has mistakes and shows their count in it.
 * The count is also put in the box's accessible name, so that it is not given by color alone.
 */
function showMistakeCount(
  element: HTMLElement,
  measure: number,
  count: number | undefined,
) {
  element.classList.toggle("has-mistakes", count !== undefined);
  element.querySelector(".score-sheet-mistake-count")?.remove();
  if (count === undefined) {
    element.setAttribute("aria-label", `Measure ${measure}`);
    return;
  }
  const mistakes = `${count} ${count === 1 ? "mistake" : "mistakes"}`;
  element.setAttribute("aria-label", `Measure ${measure}, ${mistakes}`);
  const badge = document.createElement("span");
  badge.className = "score-sheet-mistake-count";
  badge.setAttribute("aria-hidden", "true");
  badge.textContent = String(count);
  element.append(badge);
}

/** Reads `number=label` pairs into the label for each measure number. */
export function parseSuggestionStarts(text: string): Map<number, string> {
  const labels = new Map<number, string>();
  for (const pair of text.split(",")) {
    const [number, label] = pair.split("=");
    if (number && label) labels.set(Number(number), label);
  }
  return labels;
}

/** The part of the window not covered by sticky headers, once they stick, or by sticky footers, in viewport pixels. */
function visibleArea(): Extent {
  const headerBottoms = [
    ...document.querySelectorAll("[data-sticky-header]"),
  ].map((header) =>
    stuckHeaderBottom(
      header.getBoundingClientRect(),
      Number.parseFloat(getComputedStyle(header).top) || 0,
    ),
  );
  const footerTops = [...document.querySelectorAll("[data-sticky-footer]")].map(
    (footer) => footer.getBoundingClientRect().top,
  );
  return uncoveredArea(headerBottoms, footerTops, window.innerHeight);
}

/**
 * The middle of the cursor, in pixels from the left of the element it is placed in, as OSMD set it on the cursor's image.
 * The width is read from the attribute OSMD sets, since reading the image's drawn width would make the browser lay out the page for every step.
 */
function cursorCenterOf(cursor: HTMLImageElement): number {
  return (
    Number.parseFloat(cursor.style.left) +
    Number(cursor.getAttribute("width")) / 2
  );
}

function placeOf(cursor: Cursor): CursorPlace {
  return {
    time: cursor.iterator.currentTimeStamp.RealValue,
    measureIndex: cursor.iterator.CurrentMeasureIndex,
  };
}

/** The colors for one step's note heads: those whose keys were played correctly, those that were missed, and on a wrong note the rest of the practiced hand's. */
function stepFills(
  heads: [number, Element][],
  marks: StepMarks,
): [Element, string][] {
  return heads.flatMap(([midi, head]): [Element, string][] => {
    if (marks.correct.includes(midi)) return [[head, "var(--color-correct)"]];
    if (marks.missed.includes(midi)) return [[head, "var(--color-missed)"]];
    if (marks.wrong.length > 0 && (marks.practiced?.includes(midi) ?? true))
      return [[head, "var(--color-wrong)"]];
    return [];
  });
}

function restoreFill(element: Element, style: string | null) {
  element.classList.remove("note-marked");
  showGlow(element, true);
  if (style === null) element.removeAttribute("style");
  else element.setAttribute("style", style);
}

/**
 * A note as drawn by OSMD's VexFlow backend. These methods are not part of OSMD's documented API,
 * so they may be missing or throw in other versions; every call to them goes through `safely`.
 */
type HeadedNote = GraphicalNote & {
  getVFNoteSVG?: () => Element | undefined;
  getNoteheadSVGs?: () => Element[];
};

/**
 * Pairs each sounding note that is drawn with its note head. The renderer draws a chord as one group of heads,
 * so heads are matched to notes by height: the lowest head belongs to the lowest pitch.
 */
function noteheadsByMidi(notes: GraphicalNote[]): [number, Element][] {
  const byChord = new Map<Element, { midi: number; note: HeadedNote }[]>();
  for (const note of notes as HeadedNote[]) {
    const midi = midiOf(note.sourceNote);
    const chord = safely(() => note.getVFNoteSVG?.());
    if (midi === null || !chord?.isConnected) continue;
    byChord.set(chord, [...(byChord.get(chord) ?? []), { midi, note }]);
  }
  const pairs: [number, Element][] = [];
  for (const members of byChord.values()) {
    const heads = [
      ...(safely(() => members[0]?.note.getNoteheadSVGs?.()) ?? []),
    ].sort((a, b) => centerY(b) - centerY(a));
    const ascending = [...members].sort((a, b) => a.midi - b.midi);
    ascending.forEach((member, position) => {
      const head = heads[position];
      if (head) pairs.push([member.midi, head]);
    });
  }
  return pairs;
}

function centerY(element: Element): number {
  const rect = element.getBoundingClientRect();
  return rect.top + rect.height / 2;
}

function horizontalExtent(measures: GraphicalMeasure[]) {
  if (measures.length === 0) return null;
  const lefts = measures.map(
    (measure) => measure.PositionAndShape.AbsolutePosition.x,
  );
  const rights = measures.map(
    (measure) =>
      measure.PositionAndShape.AbsolutePosition.x +
      measure.PositionAndShape.Size.width,
  );
  return { left: Math.min(...lefts), right: Math.max(...rights) };
}

customElements.define("score-sheet", ScoreSheet);
