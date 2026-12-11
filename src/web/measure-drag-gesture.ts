import {
  autoScrollSpeed,
  hasMovedFarEnough,
  isMeasureBetween,
  type Point,
} from "#web/measure-drag.ts";
import type { Extent } from "#web/score-scroll.ts";

/** How long a finger must stay still on a measure before it starts a drag, in milliseconds. */
const HOLD_MILLISECONDS = 500;
/** How long after a press is let go a click may still arrive for it, in milliseconds. */
const CLICK_WAIT_MILLISECONDS = 300;

/** A press on a measure box, from pointerdown until it is let go or cancelled. */
type Press = {
  pointerId: number;
  start: Point;
  last: Point;
  pressed: number;
  reached: number;
  isDragging: boolean;
  /** Whether the drag was cancelled with Escape, so that letting go reports nothing. */
  isCancelled: boolean;
};

/**
 * Lets a press on a measure box of a `<score-sheet>` be dragged across other measures, outlining them with the class `dragged`.
 * A mouse or pen drags as soon as it moves beyond a tap; a finger must first stay still for about half a second, so that a swipe still scrolls.
 * Dispatches `measure-drag-started` with the pressed measure's number when a drag starts,
 * and `measures-dragged` with the first and last measure numbers when it is let go. Escape cancels a drag.
 */
export class MeasureDragGesture {
  private press: Press | undefined;
  private holdTimer = 0;
  private scrollFrame = 0;
  private isClickSuppressed = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly overlay: HTMLElement,
    private readonly visibleArea: () => Extent,
  ) {}

  attach() {
    this.host.addEventListener("pointerdown", this.onPointerDown);
    this.host.addEventListener("pointermove", this.onPointerMove);
    this.host.addEventListener("pointerup", this.onPointerUp);
    this.host.addEventListener("pointercancel", this.onPointerCancel);
    this.host.addEventListener("contextmenu", this.onContextMenu);
    this.host.addEventListener("touchmove", this.onTouchMove, {
      passive: false,
    });
    this.host.addEventListener("click", this.onClick, { capture: true });
  }

  detach() {
    this.cancel();
    this.host.removeEventListener("pointerdown", this.onPointerDown);
    this.host.removeEventListener("pointermove", this.onPointerMove);
    this.host.removeEventListener("pointerup", this.onPointerUp);
    this.host.removeEventListener("pointercancel", this.onPointerCancel);
    this.host.removeEventListener("contextmenu", this.onContextMenu);
    this.host.removeEventListener("touchmove", this.onTouchMove);
    this.host.removeEventListener("click", this.onClick, { capture: true });
  }

  /** Outlines the measures being dragged across again, as after the measure boxes are rebuilt. */
  paint() {
    const press = this.press?.isDragging ? this.press : undefined;
    for (const element of this.measureBoxes())
      element.classList.toggle(
        "dragged",
        press !== undefined &&
          isMeasureBetween(
            Number(element.dataset.measure),
            press.pressed,
            press.reached,
          ),
      );
  }

  /** Ends any press at once without reporting it, as when the measure boxes are rebuilt or the score is removed. */
  cancel() {
    this.end();
  }

  private onPointerDown = (event: PointerEvent) => {
    this.isClickSuppressed = false;
    const box = (event.target as Element).closest<HTMLElement>(
      ".score-sheet-measure",
    );
    if (this.press?.isDragging || !box || event.button !== 0) return;
    this.end();
    const pressed = Number(box.dataset.measure);
    const start = { x: event.clientX, y: event.clientY };
    this.press = {
      pointerId: event.pointerId,
      start,
      last: start,
      pressed,
      reached: pressed,
      isDragging: false,
      isCancelled: false,
    };
    if (event.pointerType === "touch")
      this.holdTimer = window.setTimeout(this.startDrag, HOLD_MILLISECONDS);
  };

  private onPointerMove = (event: PointerEvent) => {
    const press = this.press;
    if (!press || event.pointerId !== press.pointerId) return;
    press.last = { x: event.clientX, y: event.clientY };
    if (press.isCancelled) return;
    if (press.isDragging) this.followPointer();
    else if (!hasMovedFarEnough(press.start, press.last)) return;
    else if (event.pointerType === "touch") this.end();
    else this.startDrag();
  };

  private onPointerUp = (event: PointerEvent) => {
    const press = this.press;
    if (!press || event.pointerId !== press.pointerId) return;
    if (press.isDragging || press.isCancelled) this.suppressNextClick();
    if (press.isDragging) {
      this.host.dispatchEvent(
        new CustomEvent("measures-dragged", {
          detail: {
            firstMeasureNumber: press.pressed,
            lastMeasureNumber: press.reached,
          },
        }),
      );
    }
    this.end();
  };

  private onPointerCancel = (event: PointerEvent) => {
    if (event.pointerId === this.press?.pointerId) this.end();
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    this.abandonDrag();
  };

  /** Keeps a long press from opening the browser's own menu. */
  private onContextMenu = (event: Event) => {
    if (this.press) event.preventDefault();
  };

  /** Keeps the page from scrolling under a finger that is dragging. */
  private onTouchMove = (event: TouchEvent) => {
    if (this.press?.isDragging) event.preventDefault();
  };

  private onClick = (event: MouseEvent) => {
    if (!this.isClickSuppressed) return;
    this.isClickSuppressed = false;
    event.stopPropagation();
    event.preventDefault();
  };

  private startDrag = () => {
    const press = this.press;
    window.clearTimeout(this.holdTimer);
    if (!press || press.isDragging) return;
    press.isDragging = true;
    this.host.setPointerCapture(press.pointerId);
    document.addEventListener("keydown", this.onKeyDown);
    this.host.dispatchEvent(
      new CustomEvent("measure-drag-started", {
        detail: { measureNumber: press.pressed },
      }),
    );
    this.followPointer();
    this.scrollFrame = window.requestAnimationFrame(this.scrollNearEdge);
  };

  /** Takes the measure under the pointer as the last one reached, keeping the previous one when the pointer is over no measure. */
  private followPointer() {
    const press = this.press;
    if (!press) return;
    const { x, y } = press.last;
    const box = this.measureBoxes().find((element) => {
      const rect = element.getBoundingClientRect();
      return (
        x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
      );
    });
    if (box) press.reached = Number(box.dataset.measure);
    this.paint();
  }

  private scrollNearEdge = () => {
    const press = this.press;
    if (!press?.isDragging) return;
    const speed = autoScrollSpeed(press.last.y, this.visibleArea());
    if (speed !== 0) {
      window.scrollBy({ top: speed, behavior: "instant" });
      this.followPointer();
    }
    this.scrollFrame = window.requestAnimationFrame(this.scrollNearEdge);
  };

  /** Stops dragging and clears the outline, but keeps the press until it is let go, so that letting go selects nothing. */
  private abandonDrag() {
    const press = this.press;
    if (!press) return;
    press.isDragging = false;
    press.isCancelled = true;
    this.stopFollowing();
    this.paint();
  }

  private stopFollowing() {
    window.clearTimeout(this.holdTimer);
    window.cancelAnimationFrame(this.scrollFrame);
    document.removeEventListener("keydown", this.onKeyDown);
  }

  private end() {
    const press = this.press;
    this.press = undefined;
    this.stopFollowing();
    if (press && this.host.hasPointerCapture(press.pointerId))
      this.host.releasePointerCapture(press.pointerId);
    this.paint();
  }

  /** Ignores the click that browsers send after a press is let go, which would otherwise select the measure under it. */
  private suppressNextClick() {
    this.isClickSuppressed = true;
    window.setTimeout(() => {
      this.isClickSuppressed = false;
    }, CLICK_WAIT_MILLISECONDS);
  }

  private measureBoxes(): HTMLElement[] {
    return [
      ...this.overlay.querySelectorAll<HTMLElement>(".score-sheet-measure"),
    ];
  }
}
