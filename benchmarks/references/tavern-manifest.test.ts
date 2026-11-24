import { describe, expect, it } from "vitest";
import { themesNotUsable } from "./tavern-manifest";

const MANIFEST = [
  "piece\tsource_url\tusable_for_theme\tremarks",
  "K025\thttps://example.org\tyes\t",
  "K353\thttps://example.org\tno\tdid not convert",
].join("\n");

describe("themesNotUsable", () => {
  it("names the sets whose scores the manifest says not to use for the theme", () => {
    expect([...themesNotUsable(MANIFEST)]).toEqual(["K353"]);
  });
});
