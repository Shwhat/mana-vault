export type GuidePage = { slug: string; title: string; body: string };
export type GuideResult = { slug: string; title: string; section: string; anchor: string; excerpt: string };

const plain = (text: string) => text.replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
  .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*_`]/g, "").replace(/[|#]/g, " ").replace(/\s+/g, " ").trim();

export function searchGuide(pages: GuidePage[], query: string): GuideResult[] {
  const phrase = query.toLocaleLowerCase().trim().replace(/\s+/g, " ");
  const terms = phrase.split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const results: Array<GuideResult & { rank: number }> = [];
  for (const page of pages) {
    let heading = page.title;
    let index = -1;
    let lines: string[] = [];
    const add = () => {
      if (index < 0) return;
      const text = plain(lines.join(" "));
      const searchable = `${page.title} ${heading} ${text}`.toLocaleLowerCase();
      if (!terms.every((term) => searchable.includes(term))) return;
      const at = text.toLocaleLowerCase().indexOf(terms[0]!);
      const start = Math.max(0, at - 45);
      const rank = `${page.title} ${plain(heading)}`.toLocaleLowerCase().includes(phrase) ? 0
        : text.toLocaleLowerCase().includes(phrase) ? 1 : 2;
      results.push({ slug: page.slug, title: page.title, section: plain(heading), anchor: `guide-section-${index}`, rank,
        excerpt: `${start ? "..." : ""}${text.slice(start, start + 150)}${text.length > start + 150 ? "..." : ""}` });
    };
    for (const line of page.body.replace(/\r/g, "").split("\n")) {
      const match = /^(#{1,4}) (.+)$/.exec(line);
      if (match) {
        add();
        heading = match[2]!;
        index += 1;
        lines = [];
      } else lines.push(line);
    }
    add();
  }
  return results.sort((a, b) => a.rank - b.rank).map(({ rank: _rank, ...result }) => result);
}
