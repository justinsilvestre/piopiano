import type { Result } from "#core/result.ts";
import type { Context, Proposals } from "#state/assistant/reply.ts";
import * as Reply from "#state/assistant/reply.ts";

const context = {
  title: "score.musicxml",
  fileTitle: "",
  rights: [],
} satisfies Context;

const detailNames = ["title", "composer", "arranger", "genre", "period"];

/** A reply in which only the given details have a value. */
function reply(details: readonly (readonly [string, string, string])[]) {
  const detail = (name: string) => {
    const found = details.find(([candidate]) => candidate === name);
    return found === undefined
      ? { value: null, source: null }
      : { value: found[1], source: found[2] };
  };
  return JSON.stringify(
    Object.fromEntries(detailNames.map((name) => [name, detail(name)])),
  );
}

function read(
  readContext: Context,
  details: readonly (readonly [string, string, string])[],
): Result<string, Proposals> {
  const result = Reply.read(readContext, reply(details));
  return result.ok ? result : { ok: false, error: "not read" };
}

const value = <T>(proposal: { value: T } | undefined) => proposal?.value;

describe("Assistant.Reply.read", () => {
  it("reads each detail with where it came from", () => {
    const result = read(context, [["composer", "Frédéric Chopin", "file"]]);
    expect(result.ok && result.value.composer).toEqual({
      value: "Frédéric Chopin",
      source: "FromFile",
    });
  });

  it("reads a genre from the app's list", () => {
    const result = read(context, [["genre", "Film and game", "known work"]]);
    expect(result.ok && value(result.value.genre)).toEqual("FilmAndGame");
  });

  it("drops a genre outside the app's list", () => {
    const result = read(context, [["genre", "Sacred", "known work"]]);
    expect(result.ok && result.value.genre).toEqual(undefined);
  });

  it("keeps the period of a classical piece", () => {
    const result = read(context, [
      ["genre", "Classical", "known work"],
      ["period", "Romantic", "known work"],
    ]);
    expect(result.ok && value(result.value.period)).toEqual("Romantic");
  });

  it("drops the period of a piece in another genre", () => {
    const result = read(context, [
      ["genre", "Jazz", "known work"],
      ["period", "Modern", "known work"],
    ]);
    expect(result.ok && result.value.period).toEqual(undefined);
  });

  it("joins the spaces in a name, including narrow no-break spaces", () => {
    const result = read(context, [["composer", "C. L.  Hanon", "file"]]);
    expect(result.ok && value(result.value.composer)).toEqual("C. L. Hanon");
  });

  it("drops text that is not a plain name", () => {
    const result = read(context, [["composer", "<b>Bach</b>", "file"]]);
    expect(result.ok && result.value.composer).toEqual(undefined);
  });

  it("drops text that is too long", () => {
    const result = read(context, [["title", "a".repeat(200), "file name"]]);
    expect(result.ok && result.value.title).toEqual(undefined);
  });

  it("drops a placeholder", () => {
    const result = read(context, [["composer", "Composer / arranger", "file"]]);
    expect(result.ok && result.value.composer).toEqual(undefined);
  });

  it("drops a composer who is the rights holder", () => {
    const result = read({ ...context, rights: ["(c) 2019 Ruth Okafor"] }, [
      ["composer", "Ruth Okafor", "file"],
    ]);
    expect(result.ok && result.value.composer).toEqual(undefined);
  });

  it("drops a composer known only from a generic title", () => {
    const result = read({ ...context, title: "Impromptu in A-flat, Op. 12" }, [
      ["composer", "Frédéric Chopin", "known work"],
    ]);
    expect(result.ok && result.value.composer).toEqual(undefined);
  });

  it("keeps a composer of a generic title when the file names them", () => {
    const result = read({ ...context, title: "Prelude in E minor" }, [
      ["composer", "Frédéric Chopin", "file name"],
    ]);
    expect(result.ok && value(result.value.composer)).toEqual(
      "Frédéric Chopin",
    );
  });

  it("drops a composer known only from a generic title the assistant proposed", () => {
    const result = read(context, [
      ["title", "Fugue in G minor", "file name"],
      ["composer", "Johann Sebastian Bach", "known work"],
    ]);
    expect(result.ok && result.value.composer).toEqual(undefined);
  });

  it("drops a title that loses the file's catalogue number", () => {
    const result = read({ ...context, fileTitle: "Träumerei, Op. 15 No. 7" }, [
      ["title", "Träumerei", "file"],
    ]);
    expect(result.ok && result.value.title).toEqual(undefined);
  });

  it("keeps a title that keeps the file's catalogue number", () => {
    const result = read({ ...context, fileTitle: "Prelude Op.28 No. 20" }, [
      ["title", "Prelude in C minor, Op. 28 No. 20", "file"],
    ]);
    expect(result.ok && value(result.value.title)).toEqual(
      "Prelude in C minor, Op. 28 No. 20",
    );
  });

  it("fails on a reply that is not JSON", () => {
    expect(Reply.read(context, '{"title": ').ok).toEqual(false);
  });
});
