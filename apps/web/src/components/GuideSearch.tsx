import { useMemo, useState } from "react";
import { searchGuide } from "../guide-search";
import { useApp } from "../store";
import { aboutPages } from "./About";

export function GuideSearch({ close }: { close: () => void }) {
  const store = useApp();
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(12);
  const results = useMemo(() => searchGuide(aboutPages, query), [query]);
  return <div className="guide-search">
    <label htmlFor="guide-search-input">Search user guide</label>
    <input id="guide-search-input" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(12); }} />
    {query.trim() && <div className="guide-search-results" aria-label="Guide search results">
      {results.length === 0 && <p className="note">No guide sections found</p>}
      {results.slice(0, limit).map((result) => <button key={`${result.slug}:${result.anchor}`} type="button" className="guide-search-result"
        onClick={() => { store.openAbout(result.slug, result.anchor); close(); }}>
        <b>{result.title}: {result.section}</b>
        {result.excerpt && <span>{result.excerpt}</span>}
      </button>)}
      {results.length > limit && <button type="button" className="btn small" onClick={() => setLimit((current) => current + 12)}>Show more results</button>}
    </div>}
  </div>;
}
