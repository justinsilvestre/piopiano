import {
  type Cursor,
  type GraphicalMeasure,
  type GraphicalNote,
  MusicPartManagerIterator,
  type Note,
  OpenSheetMusicDisplay,
  type VoiceEntry,
} from "opensheetmusicdisplay";

/** OSMD lays out in its own units; the SVG drawer uses ten pixels per unit before zoom. */
const PIXELS_PER_UNIT = 10;
/** OSMD counts octaves from a different origin than MIDI does. */
const MIDI_OFFSET = 12;
const DEFAULT_BPM = 120;
const CURSOR_COLORS: Record<string, string> = {
  idle: "#2f6fcf",
  waiting: "#2f6fcf",
  playing: "#2f6fcf",
  wrong: "#d13c3c",
};

type StepNote = {
  midi: number;
  hand: "right" | "left";
  duration: number;
  tiedFromPrevious: boolean;
};
type Step = {
  index: number;
  measureNumber: number;
  timestamp: number;
  bpm: number;
  notes: StepNote[];
};
type Marks = { correct: number[]; wrong: number | null };

/**
 * `<score-sheet>` renders a MusicXML string with OpenSheetMusicDisplay and exposes the step model.
 * Properties: `xml`, `marks`. Attributes: `cursor-index`, `zoom`, `range-start`, `range-end`, `cursor-state`.
 * Events: `score-loaded`, `score-error`, `measure-selected`.
 */
export class ScoreSheet extends HTMLElement {
  static observedAttributes = [
    "cursor-index",
    "zoom",
    "range-start",
    "range-end",
    "cursor-state",
  ];

  private xmlValue = "";
  private marksValue: Marks = { correct: [], wrong: null };
  private osmd: OpenSheetMusicDisplay | null = null;
  private container!: HTMLDivElement;
  private overlay!: HTMLDivElement;
  private cursorIndex = 0;
  private resizeTimer = 0;
  private painted = new Map<SVGElement, string | null>();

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
      new ResizeObserver(() => this.scheduleRerender()).observe(this);
    }
    if (this.xmlValue) this.load();
  }

  attributeChangedCallback(name: string) {
    if (!this.osmd) return;
    if (name === "cursor-index")
      this.moveCursor(this.integerAttribute("cursor-index", 0));
    if (name === "zoom") this.scheduleRerender();
    if (name === "range-start" || name === "range-end") this.paintRange();
    if (name === "cursor-state") this.paintCursorState();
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
        const numbers = osmd.Sheet.SourceMeasures.map(
          (measure) => measure.MeasureNumber,
        );
        this.dispatchEvent(
          new CustomEvent("score-loaded", {
            detail: {
              steps,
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
    this.cursorIndex = 0;
    osmd.cursor.show();
    osmd.cursor.reset();
    this.moveCursor(this.integerAttribute("cursor-index", 0));
    this.buildOverlay();
    this.paintCursorState();
  }

  private scheduleRerender() {
    if (!this.osmd) return;
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => this.render(), 120);
  }

  private moveCursor(index: number) {
    const cursor = this.osmd?.cursor;
    if (!cursor) return;
    if (index < this.cursorIndex) {
      cursor.reset();
      this.cursorIndex = 0;
    }
    while (this.cursorIndex < index && !cursor.iterator.EndReached) {
      cursor.next();
      this.cursorIndex += 1;
    }
    cursor.update();
    this.paintMarks();
    this.scrollCursorIntoView(cursor);
  }

  /** Keeps the cursor on screen while the piece is playing or being practiced. */
  private scrollCursorIntoView(cursor: Cursor) {
    if ((this.getAttribute("cursor-state") ?? "idle") === "idle") return;
    const rect = cursor.cursorElement?.getBoundingClientRect();
    if (!rect || rect.height === 0) return;
    const margin = 80;
    if (rect.top < margin || rect.bottom > window.innerHeight - margin) {
      cursor.cursorElement.scrollIntoView({
        block: "center",
        behavior: "smooth",
      });
    }
  }

  /** Lays transparent, clickable boxes over every measure, used for tapping and for dimming measures outside the range. */
  private buildOverlay() {
    const osmd = this.osmd;
    if (!osmd) return;
    const scale = PIXELS_PER_UNIT * osmd.Zoom;
    this.overlay.replaceChildren();
    for (const measures of osmd.GraphicSheet.MeasureList) {
      const box = unionBox(
        measures.filter((measure): measure is GraphicalMeasure =>
          Boolean(measure),
        ),
      );
      const source = measures.find(Boolean)?.parentSourceMeasure;
      if (!box || !source) continue;
      const element = document.createElement("button");
      element.type = "button";
      element.className = "score-sheet-measure";
      element.dataset.measure = String(source.MeasureNumber);
      element.setAttribute("aria-label", `Measure ${source.MeasureNumber}`);
      element.style.left = `${box.x * scale}px`;
      element.style.top = `${box.y * scale}px`;
      element.style.width = `${box.width * scale}px`;
      element.style.height = `${box.height * scale}px`;
      element.addEventListener("click", () =>
        this.dispatchEvent(
          new CustomEvent("measure-selected", {
            detail: { measureNumber: source.MeasureNumber },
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
    for (const element of this.overlay.querySelectorAll<HTMLElement>(
      ".score-sheet-measure",
    )) {
      const number = Number(element.dataset.measure);
      element.classList.toggle("outside-range", number < start || number > end);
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

  /** Colors the notes under the cursor that have been played correctly, and flashes the rest on a wrong note. */
  private paintMarks() {
    const cursor = this.osmd?.cursor;
    if (!cursor) return;
    for (const [element, fill] of this.painted) restoreFill(element, fill);
    this.painted.clear();
    let notes: GraphicalNote[] = [];
    try {
      notes = cursor.GNotesUnderCursor();
    } catch {
      return;
    }
    for (const note of notes) {
      const midi = midiOf(note.sourceNote);
      if (midi === null) continue;
      const element = svgElementOf(note);
      if (!element) continue;
      if (this.marksValue.correct.includes(midi))
        this.paint(element, "var(--color-correct)");
      else if (this.marksValue.wrong !== null)
        this.paint(element, "var(--color-wrong)");
    }
  }

  private paint(element: SVGElement, fill: string) {
    this.painted.set(element, element.getAttribute("style"));
    element.style.setProperty("--note-fill", fill);
    element.classList.add("note-marked");
  }
}

function restoreFill(element: SVGElement, style: string | null) {
  element.classList.remove("note-marked");
  if (style === null) element.removeAttribute("style");
  else element.setAttribute("style", style);
}

function svgElementOf(note: GraphicalNote): SVGElement | null {
  const candidate = note as GraphicalNote & {
    getSVGGElement?: () => SVGGElement;
  };
  try {
    return candidate.getSVGGElement?.() ?? null;
  } catch {
    return null;
  }
}

function unionBox(measures: GraphicalMeasure[]) {
  let box: { x: number; y: number; width: number; height: number } | null =
    null;
  for (const measure of measures) {
    const shape = measure.PositionAndShape;
    const x = shape.AbsolutePosition.x;
    const y = shape.AbsolutePosition.y + shape.BorderTop;
    const right = x + shape.Size.width;
    const bottom = shape.AbsolutePosition.y + shape.BorderBottom;
    box = box
      ? {
          x: Math.min(box.x, x),
          y: Math.min(box.y, y),
          width: Math.max(box.x + box.width, right) - Math.min(box.x, x),
          height: Math.max(box.y + box.height, bottom) - Math.min(box.y, y),
        }
      : { x, y, width: right - x, height: bottom - y };
  }
  return box;
}

function midiOf(note: Note): number | null {
  if (note.isRest() || !note.Pitch) return null;
  return note.halfTone + MIDI_OFFSET;
}

/**
 * Walks the sheet in performance order and records, for each cursor position, the notes that begin there.
 * Only the first instrument's notes are kept; its first staff is the right hand and the others the left.
 */
export function extractSteps(osmd: OpenSheetMusicDisplay): Step[] {
  const sheet = osmd.Sheet;
  const instrument = sheet.Instruments[0];
  const rightStaffId = instrument?.Staves[0]?.idInMusicSheet;
  const staffIds = new Set(
    instrument?.Staves.map((staff) => staff.idInMusicSheet) ?? [],
  );
  const iterator = new MusicPartManagerIterator(sheet);
  const steps: Step[] = [];
  let index = 0;
  while (!iterator.EndReached) {
    const bpm =
      iterator.CurrentBpm > 0
        ? iterator.CurrentBpm
        : sheet.DefaultStartTempoInBpm || DEFAULT_BPM;
    steps.push({
      index,
      measureNumber: iterator.CurrentMeasure.MeasureNumber,
      timestamp: iterator.currentTimeStamp.RealValue,
      bpm,
      notes: iterator.CurrentVoiceEntries.flatMap((entry) =>
        notesOf(entry, staffIds, rightStaffId),
      ),
    });
    iterator.moveToNext();
    index += 1;
  }
  return steps;
}

function notesOf(
  entry: VoiceEntry,
  staffIds: Set<number>,
  rightStaffId: number | undefined,
): StepNote[] {
  if (entry.IsGrace) return [];
  const staffId = entry.ParentSourceStaffEntry?.ParentStaff?.idInMusicSheet;
  if (staffId === undefined || !staffIds.has(staffId)) return [];
  const notes: StepNote[] = [];
  for (const note of entry.Notes) {
    const midi = midiOf(note);
    if (midi === null) continue;
    const tie = note.NoteTie;
    const isTieStart = Boolean(tie && tie.StartNote === note);
    notes.push({
      midi,
      hand: staffId === rightStaffId ? "right" : "left",
      duration:
        isTieStart && tie ? tie.Duration.RealValue : note.Length.RealValue,
      tiedFromPrevious: Boolean(tie) && !isTieStart,
    });
  }
  return notes;
}

customElements.define("score-sheet", ScoreSheet);
