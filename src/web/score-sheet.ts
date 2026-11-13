import {
  type Cursor,
  type GraphicalMeasure,
  type GraphicalNote,
  OpenSheetMusicDisplay,
} from "opensheetmusicdisplay";
import { extractMeasures } from "#web/score-measures.ts";
import { extractSteps, firstStaffIndexOf, midiOf } from "#web/score-steps.ts";

/** OSMD lays out in its own units; the SVG drawer uses ten pixels per unit before zoom. */
const PIXELS_PER_UNIT = 10;
const CURSOR_COLORS: Record<string, string> = {
  idle: "#2f6fcf",
  waiting: "#2f6fcf",
  playing: "#2f6fcf",
  wrong: "#d13c3c",
};

/** The vertical extent of one line of music, in pixels from the top of the element. */
type SystemBox = { top: number; bottom: number };
/** The keys to mark on one step's note heads. Any wrong key marks every head not played correctly. */
type StepMarks = { correct: number[]; wrong: number[]; missed: number[] };
/** Marks for the step under the cursor, and for earlier steps identified by their cursor index. */
type Marks = StepMarks & { earlier?: (StepMarks & { index: number })[] };

/**
 * `<score-sheet>` renders a MusicXML string with OpenSheetMusicDisplay and exposes the step model.
 * Properties: `xml`, `marks`. Attributes: `cursor-index`, `zoom`, `range-start`, `range-end`, `cursor-state`,
 * `divisions` (comma-separated measure numbers to mark as the start of a new section),
 * `suggestion-starts` (comma-separated `number=label` pairs marking where suggested sections begin, such as `9=B`),
 * `highlight-measures` (comma-separated measure numbers to highlight lightly), `tapped-measure` (a measure to outline),
 * `measure-labels` (comma-separated names for the measures in order, read as the score is drawn, for a score whose measures
 * are numbered otherwise elsewhere, such as an excerpt of a longer piece),
 * and `single-line`, which, when present as the score loads, lays the whole score out on one line of music, as wide as it needs.
 * Events: `score-loaded`, `score-error`, `measure-selected` with the measure's number, its position in the score from 0, and its box in pixels,
 * `cursor-placed` with the cursor's position in pixels, and, on a single line, `steps-placed` after every rendering,
 * with, for each position of the cursor, its horizontal position in pixels, its measure's position in the score from 0,
 * and its time within the measure in whole notes, and with the score's width in pixels.
 *
 * While playing or practicing, the page is scrolled so that the line after the cursor's is in view.
 * Elements marked `data-sticky-header` or `data-sticky-footer` are treated as covering the top or bottom of the window.
 * A score on a single line is instead scrolled sideways, within the nearest element marked `data-score-scroller`, to keep the cursor in view.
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
  ];

  private xmlValue = "";
  private marksValue: Marks = { correct: [], wrong: [], missed: [] };
  private osmd: OpenSheetMusicDisplay | null = null;
  private container!: HTMLDivElement;
  private overlay!: HTMLDivElement;
  private cursorIndex = 0;
  private resizeTimer = 0;
  private painted = new Map<Element, string | null>();
  /** The note heads at each cursor index the cursor has visited since the last render, by key. */
  private headsByIndex = new Map<number, [number, Element][]>();
  private systemBoxes: SystemBox[] = [];

  set xml(value: string) {
    if (value === this.xmlValue) return;
    this.xmlValue = value;
    if (this.isConnected) this.load();
  }

  set marks(value: Marks) {
    this.marksValue = value;
    this.paintMarks();
  }

  connectedCallback() {
    if (!this.container) {
      this.container = document.createElement("div");
      this.container.className = "score-sheet-canvas";
      this.overlay = document.createElement("div");
      this.overlay.className = "score-sheet-overlay";
      this.append(this.container, this.overlay);
      new ResizeObserver(() => {
        // A single line is as wide as its music, whatever the width of the element.
        if (!this.isSingleLine()) this.scheduleRerender();
      }).observe(this);
    }
    if (this.xmlValue) this.load();
  }

  attributeChangedCallback(name: string) {
    if (!this.osmd) return;
    if (name === "cursor-index")
      this.moveCursor(this.integerAttribute("cursor-index", 0));
    if (name === "zoom") this.scheduleRerender();
    if (
      name === "range-start" ||
      name === "range-end" ||
      name === "divisions" ||
      name === "suggestion-starts" ||
      name === "highlight-measures" ||
      name === "tapped-measure"
    )
      this.paintRange();
    if (name === "cursor-state") {
      this.paintCursorState();
      if (this.osmd.cursor) this.scrollAhead(this.osmd.cursor);
    }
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
        const osmd = new OpenSheetMusicDisplay(this.container, {
          autoResize: false,
          backend: "svg",
          drawTitle: false,
          drawComposer: false,
          drawLyricist: false,
          drawMeasureNumbers: true,
          drawMeasureNumbersOnlyAtSystemStart: true,
          followCursor: false,
          renderSingleHorizontalStaffline: this.isSingleLine(),
          cursorsOptions: [
            {
              type: 0,
              color: CURSOR_COLORS.idle ?? "#2f6fcf",
              alpha: 0.5,
              follow: true,
            },
          ],
        });
        await osmd.load(xml);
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
    this.headsByIndex.clear();
    this.cursorIndex = 0;
    osmd.cursor.show();
    osmd.cursor.reset();
    if (this.isSingleLine()) this.reportSteps(osmd.cursor);
    this.moveCursor(this.integerAttribute("cursor-index", 0));
    this.buildOverlay();
    this.paintCursorState();
  }

  private scheduleRerender() {
    if (!this.osmd) return;
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => this.render(), 120);
  }

  /** Walks the cursor over every position it takes to report where and when each one is, then puts it back at the start. */
  private reportSteps(cursor: Cursor) {
    const origin = this.getBoundingClientRect().left;
    const lefts: number[] = [];
    const measureIndexes: number[] = [];
    const offsets: number[] = [];
    const measures = this.osmd?.Sheet.SourceMeasures ?? [];
    while (!cursor.iterator.EndReached) {
      const rect = cursor.cursorElement.getBoundingClientRect();
      const measure = cursor.iterator.CurrentMeasure;
      lefts.push(rect.left + rect.width / 2 - origin);
      measureIndexes.push(measures.indexOf(measure));
      offsets.push(
        cursor.iterator.currentTimeStamp.RealValue -
          measure.AbsoluteTimestamp.RealValue,
      );
      cursor.next();
    }
    cursor.reset();
    this.dispatchEvent(
      new CustomEvent("steps-placed", {
        detail: {
          lefts,
          measureIndexes,
          offsets,
          width: this.container.scrollWidth,
        },
      }),
    );
  }

  private moveCursor(index: number) {
    const cursor = this.osmd?.cursor;
    if (!cursor) return;
    if (index < this.cursorIndex) {
      cursor.reset();
      this.cursorIndex = 0;
    }
    this.rememberHeads(cursor);
    while (this.cursorIndex < index && !cursor.iterator.EndReached) {
      cursor.next();
      this.cursorIndex += 1;
      this.rememberHeads(cursor);
    }
    cursor.update();
    this.paintMarks();
    this.reportCursor(cursor);
    this.scrollAhead(cursor);
    if (this.isSingleLine()) this.scrollAlong(cursor);
  }

  /** Scrolls a single line sideways when the cursor comes near either edge of the visible part. */
  private scrollAlong(cursor: Cursor) {
    const scroller = this.closest("[data-score-scroller]");
    const rect = cursor.cursorElement?.getBoundingClientRect();
    if (!scroller || !rect || rect.height === 0) return;
    const visible = scroller.getBoundingClientRect();
    const margin = visible.width * SIDE_MARGIN_SHARE;
    const isComfortable =
      rect.left >= visible.left + margin &&
      rect.right <= visible.right - margin;
    if (isComfortable) return;
    const distance = rect.left - visible.left - visible.width / 3;
    scroller.scrollBy({ left: distance, behavior: "smooth" });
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
  private scrollAhead(cursor: Cursor) {
    if ((this.getAttribute("cursor-state") ?? "idle") === "idle") return;
    const rect = cursor.cursorElement?.getBoundingClientRect();
    if (!rect || rect.height === 0) return;
    const origin = this.getBoundingClientRect().top;
    const middle = (rect.top + rect.bottom) / 2 - origin;
    const line = this.systemBoxes.findIndex(
      (box) => middle >= box.top && middle <= box.bottom,
    );
    const current = this.systemBoxes[line] ?? {
      top: rect.top - origin,
      bottom: rect.bottom - origin,
    };
    const following = this.systemBoxes[line + 1] ?? current;
    const { top, bottom } = visibleArea();
    const fitsAlready =
      origin + current.top >= top && origin + following.bottom <= bottom;
    if (fitsAlready) return;
    const distance = origin + current.top - SCROLL_GAP_PIXELS - top;
    if (Math.abs(distance) > 4)
      window.scrollBy({ top: distance, behavior: "smooth" });
  }

  /**
   * Lays transparent, clickable boxes over every measure, used for tapping and for dimming measures outside the range.
   * Every box in a line of music spans the same height, from above the top staff to below the bottom one.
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
    const systemExtents = extentsBySystem(measureRows.flat(), staffHeight);
    this.systemBoxes = [...systemExtents.values()]
      .map((extent) => ({
        top: extent.top * scale,
        bottom: extent.bottom * scale,
      }))
      .sort((a, b) => a.top - b.top);
    this.overlay.replaceChildren();
    const measureLabels = (this.getAttribute("measure-labels") ?? "").split(
      ",",
    );
    for (const [measureIndex, measures] of measureRows.entries()) {
      const first = measures[0];
      const extent = first && systemExtents.get(first.ParentMusicSystem);
      const box = extent && horizontalExtent(measures);
      const source = first?.parentSourceMeasure;
      if (!box || !extent || !source) continue;
      const element = document.createElement("button");
      element.type = "button";
      element.className = "score-sheet-measure";
      element.dataset.measure = String(source.MeasureNumber);
      const label = measureLabels[measureIndex] || source.MeasureNumber;
      element.setAttribute("aria-label", `Measure ${label}`);
      element.style.left = `${box.left * scale}px`;
      element.style.top = `${extent.top * scale}px`;
      element.style.width = `${(box.right - box.left) * scale}px`;
      element.style.height = `${(extent.bottom - extent.top) * scale}px`;
      element.addEventListener("click", () =>
        this.dispatchEvent(
          new CustomEvent("measure-selected", {
            detail: {
              measureNumber: source.MeasureNumber,
              measureIndex,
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
    this.paintRange();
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
    }
  }

  private paintCursorState() {
    const cursor = this.osmd?.cursor;
    if (!cursor) return;
    const state = this.getAttribute("cursor-state") ?? "idle";
    cursor.CursorOptions.color =
      CURSOR_COLORS[state] ?? CURSOR_COLORS.idle ?? "#2f6fcf";
    cursor.update();
  }

  private rememberHeads(cursor: Cursor) {
    if (this.headsByIndex.has(this.cursorIndex)) return;
    try {
      this.headsByIndex.set(
        this.cursorIndex,
        noteheadsByMidi(cursor.GNotesUnderCursor()),
      );
    } catch {
      // A position without notes the renderer can report has nothing to mark.
    }
  }

  /**
   * Colors the note heads of the marked steps: those whose keys were played correctly, those that were missed,
   * and on a wrong note the rest. Each head of a chord is colored on its own.
   */
  private paintMarks() {
    for (const [element, fill] of this.painted) restoreFill(element, fill);
    this.painted.clear();
    for (const earlier of this.marksValue.earlier ?? [])
      this.paintStep(this.headsByIndex.get(earlier.index) ?? [], earlier);
    this.paintStep(
      this.headsByIndex.get(this.cursorIndex) ?? [],
      this.marksValue,
    );
  }

  private paintStep(heads: [number, Element][], marks: StepMarks) {
    for (const [midi, head] of heads) {
      if (marks.correct.includes(midi))
        this.paint(head, "var(--color-correct)");
      else if (marks.missed.includes(midi))
        this.paint(head, "var(--color-missed)");
      else if (marks.wrong.length > 0) this.paint(head, "var(--color-wrong)");
    }
  }

  private paint(element: Element, fill: string) {
    if (!this.painted.has(element))
      this.painted.set(element, element.getAttribute("style"));
    (element as SVGElement).style.setProperty("--note-fill", fill);
    element.classList.add("note-marked");
  }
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

/** How close to either edge of the visible part of a single line the cursor may come before the line is scrolled, as a share of its width. */
const SIDE_MARGIN_SHARE = 0.12;
/** How much space to leave above the cursor's line when scrolling it to the top, in pixels. */
const SCROLL_GAP_PIXELS = 8;
/** How far above the top staff and below the bottom staff the measure boxes reach, in OSMD units. */
const STAFF_PADDING_UNITS = 2;

/** The part of the window not covered by sticky headers or footers, in viewport pixels. */
function visibleArea(): { top: number; bottom: number } {
  const header = document.querySelector("[data-sticky-header]");
  const footer = document.querySelector("[data-sticky-footer]");
  return {
    top: header?.getBoundingClientRect().bottom ?? 0,
    bottom: footer?.getBoundingClientRect().top ?? window.innerHeight,
  };
}

function restoreFill(element: Element, style: string | null) {
  element.classList.remove("note-marked");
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
 * Pairs each sounding note with its note head. The renderer draws a chord as one group of heads,
 * so heads are matched to notes by height: the lowest head belongs to the lowest pitch.
 */
function noteheadsByMidi(notes: GraphicalNote[]): [number, Element][] {
  const byChord = new Map<Element, { midi: number; note: HeadedNote }[]>();
  for (const note of notes as HeadedNote[]) {
    const midi = midiOf(note.sourceNote);
    const chord = safely(() => note.getVFNoteSVG?.());
    if (midi === null || !chord) continue;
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

function safely<T>(get: () => T): T | undefined {
  try {
    return get();
  } catch {
    return undefined;
  }
}

/** The top of the highest staff and the bottom of the lowest staff in each line of music, in OSMD units. */
function extentsBySystem(
  measures: GraphicalMeasure[],
  staffHeight: number,
): Map<unknown, { top: number; bottom: number }> {
  const extents = new Map<unknown, { top: number; bottom: number }>();
  for (const measure of measures) {
    const staffTop = measure.PositionAndShape.AbsolutePosition.y;
    const known = extents.get(measure.ParentMusicSystem);
    extents.set(measure.ParentMusicSystem, {
      top: Math.min(known?.top ?? staffTop, staffTop - STAFF_PADDING_UNITS),
      bottom: Math.max(
        known?.bottom ?? staffTop,
        staffTop + staffHeight + STAFF_PADDING_UNITS,
      ),
    });
  }
  return extents;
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
