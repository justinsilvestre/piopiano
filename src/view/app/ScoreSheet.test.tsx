// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";

/** Records every value set as the `ghosts` property, as the real element's setter would receive it. */
class RecordingSheet extends HTMLElement {
  received: unknown[] = [];
  set ghosts(value: unknown) {
    this.received.push(value);
  }
}
customElements.define("score-sheet", RecordingSheet);

function ghostsReceivedAfter(...renders: readonly unknown[][]): unknown[] {
  const [first = [], ...rest] = renders;
  const { container, rerender } = render(
    <ScoreSheet properties={{ ghosts: first }} />,
  );
  for (const ghosts of rest) rerender(<ScoreSheet properties={{ ghosts }} />);
  return (container.querySelector("score-sheet") as RecordingSheet).received;
}

describe("ScoreSheet", () => {
  it("sets a property once while its contents stay the same", () => {
    expect(
      ghostsReceivedAfter([{ index: 1 }], [{ index: 1 }], [{ index: 1 }]),
    ).toHaveLength(1);
  });

  it("sets a property again when its contents change", () => {
    expect(ghostsReceivedAfter([{ index: 1 }], [{ index: 2 }])).toEqual([
      [{ index: 1 }],
      [{ index: 2 }],
    ]);
  });
});
