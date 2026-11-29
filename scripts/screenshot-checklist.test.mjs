import assert from "node:assert/strict";
import { test } from "node:test";
import { makeChecklist, embeddedScreenshots } from "./screenshot-checklist.mjs";
const path = "docs/assets/screenshots/example.png";
const manifest = {
  "schemaVersion": 1,
  "reviewedThrough": "1.0.0",
  "releaseReviews": {},
  "items": [
    {
      "id": "example",
      "title": "Example",
      "group": "App",
      "priority": "High",
      "capture": "Example capture",
      "file": "docs/assets/screenshots/example.png"
    }
  ]
};
const notes = "# Release notes\n\n## 1.1.0 (2026-11-28): New feature\n\n## 1.0.0 (2026-11-27): Base\n";
test("requires an actual file and rendered README embed, not a link", () => {
  const state = (readme, present) => makeChecklist(manifest, readme, notes, () => present);
  assert.equal(state(`[link](${path})`, true).missing.length, 1);
  assert.equal(state(`![example](${path})`, false).missing.length, 1);
  assert.equal(state(`![example](${path})`, true).completed.length, 1);
  assert.equal(state(`<img src="${path}" alt="Example">`, true).completed.length, 1);
  assert.equal(state("", true).missing.length, 1);
  assert.equal(state(`<!-- ![example](${path}) -->`, true).missing.length, 1);
  assert.equal(state("~~~md\n![example]("+path+")\n~~~", true).missing.length, 1);
});
test("new releases enter review queue; explicit review clears them", () => {
  assert.deepEqual(makeChecklist(manifest, "", notes, () => false).unreviewed.map(r => r.version), ["1.1.0"]);
  const reviewed = {...manifest, releaseReviews: {"1.1.0": {reason: "Existing coverage is sufficient", screenshots: ["example"]}}};
  assert.equal(makeChecklist(reviewed, "", notes, () => false).unreviewed.length, 0);
  assert.throws(() => makeChecklist({...manifest, releaseReviews: {"1.1.0": {reason: "New view", screenshots: ["unknown"]}}}, "", notes, () => false));
});
test("completed items are absent from pending list and return if removed", () => {
  const done = makeChecklist(manifest, `![example](${path})`, notes, () => true);
  assert.ok(!done.markdown.includes("**Example** (High)"));
  const missing = makeChecklist(manifest, "", notes, () => true);
  assert.ok(missing.markdown.includes("**Example** (High)"));
});
test("markdown and HTML embeds may use a relative dot prefix", () => {
  assert.ok(embeddedScreenshots(`![a](./${path} "caption")`).has(path));
  assert.ok(embeddedScreenshots(`<img src='./${path}' width='400'>`).has(path));
});
