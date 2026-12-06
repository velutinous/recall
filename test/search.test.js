import { test } from "node:test";
import assert from "node:assert/strict";
import { recall, tagCounts } from "../lib/search.js";

const notes = [
  { id: "n3", created: "2026-03-01T00:00:00Z", tags: ["work", "refunds"], text: "A refund is issued within thirty days of delivery." },
  { id: "n2", created: "2026-02-01T00:00:00Z", tags: ["preferences"], text: "Luca prefers TypeScript and deploys on Cloudflare Pages." },
  { id: "n1", created: "2026-01-01T00:00:00Z", tags: ["work"], text: "Standup is at nine on Mondays." },
];

test("recall ranks the most relevant memory first", () => {
  const hits = recall(notes, "refund delivery window");
  assert.equal(hits[0].id, "n3");
  assert.ok(hits[0].snippet.toLowerCase().includes("refund"));
  assert.ok(hits[0].score > 0);
});

test("tags are searchable alongside the text", () => {
  const hits = recall(notes, "preferences");
  assert.equal(hits[0].id, "n2");
});

test("a tag filter narrows the field before ranking", () => {
  const hits = recall(notes, "", { tags: ["work"] });
  assert.deepEqual(hits.map((n) => n.id).sort(), ["n1", "n3"]);
  const refundOnly = recall(notes, "refund", { tags: ["refunds"] });
  assert.deepEqual(refundOnly.map((n) => n.id), ["n3"]);
});

test("no query returns the newest memories first", () => {
  const hits = recall(notes, "", { limit: 2 });
  assert.deepEqual(hits.map((n) => n.id), ["n3", "n2"]);
});

test("the limit is respected", () => {
  assert.equal(recall(notes, "work the mondays refund", { limit: 1 }).length, 1);
});

test("tagCounts totals each tag, most used first", () => {
  assert.deepEqual(tagCounts(notes), [
    { tag: "work", count: 2 },
    { tag: "preferences", count: 1 },
    { tag: "refunds", count: 1 },
  ]);
});
