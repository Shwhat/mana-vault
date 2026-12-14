import { describe, expect, it } from "vitest";
import { searchGuide } from "./guide-search";

const pages = [
  { slug: "notes", title: "Notes", body: "# Notes\n\nGeneral notes.\n\n## Web pages\n\nImport [articles](https://example.test) with **pictures**.\n\n## Sharing\n\nShared pages." },
  { slug: "decks", title: "Decks", body: "# Decks\n\n## Sharing\n\nShare decks." },
];

describe("guide search", () => {
  it("finds guide text and opens the correct section", () => {
    expect(searchGuide(pages, "article pictures")).toEqual([{
      slug: "notes", title: "Notes", section: "Web pages", anchor: "guide-section-1", excerpt: "Import articles with pictures.",
    }]);
  });

  it("matches titles and headings without returning empty searches", () => {
    expect(searchGuide(pages, "  ")).toEqual([]);
    expect(searchGuide(pages, "decks sharing")).toMatchObject([{ slug: "decks", anchor: "guide-section-1" }]);
    expect(searchGuide(pages, "unrelated")).toEqual([]);
  });

  it("ranks an exact phrase before terms scattered across a section", () => {
    const results = searchGuide([
      { slug: "first", title: "First", body: "# First\n\nA source and a later line." },
      { slug: "second", title: "Second", body: "# Second\n\nThe source line is here." },
    ], "source line");
    expect(results.map((result) => result.slug)).toEqual(["second", "first"]);
  });
});
