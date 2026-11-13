import { progress } from "#state/page/preparing.ts";

const waiting = [
  { id: "a", title: "Air" },
  { id: "b", title: "Bourrée" },
];

describe("Page.Preparing.progress", () => {
  it("names the piece being analysed and counts every waiting piece", () => {
    expect(progress("b", waiting)).toEqual({ current: "Bourrée", left: 2 });
  });

  it("names the first waiting piece while none is being analysed yet", () => {
    expect(progress(undefined, waiting)).toEqual({ current: "Air", left: 2 });
  });

  it("gives nothing when no piece is waiting", () => {
    expect(progress(undefined, [])).toEqual(undefined);
  });
});
