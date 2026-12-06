/**
 * Finding a memory again. The store holds the memories; this ranks them against a
 * query with BM25 — the same lexical scoring a search engine uses — so recall turns
 * up what matters even when the words are not an exact match. A tag filter narrows
 * the field first. With no query, memories come back newest first, which is what you
 * want when you are browsing by tag rather than searching.
 */
import { buildIndex, search as rank } from "./bm25.js";
import { tokenize } from "./tokenize.js";
import { snippet } from "./snippet.js";

/** A memory's tags are worth searching too, so they join the indexed text. */
const indexText = (note) => (note.tags.length ? `${note.text}\n${note.tags.join(" ")}` : note.text);

/**
 * @param {Array<{id,created,tags,text}>} notes usually store.all()
 * @param {string} query free text; may be empty
 * @param {{limit?:number, tags?:string[], context?:number}} [options]
 * @returns {Array<{id,created,tags,score,snippet,text}>}
 */
export function recall(notes, query = "", { limit = 10, tags = [], context = 0 } = {}) {
  const want = tags.map((t) => t.toLowerCase()).filter(Boolean);
  const pool = want.length ? notes.filter((n) => want.every((t) => n.tags.includes(t))) : notes;

  const q = (query || "").trim();
  if (!q) {
    // No query: the tag filter (or everything), newest first.
    return pool.slice(0, limit).map((n) => withSnippet(n, [], 0, context));
  }

  const index = buildIndex(pool.map((n) => ({ id: n.id, text: indexText(n) })));
  const hits = rank(index, q, { limit });
  const byId = new Map(pool.map((n) => [n.id, n]));
  const terms = tokenize(q);
  return hits.map((h) => withSnippet(byId.get(h.id), terms, h.score, context));
}

function withSnippet(note, terms, score, context) {
  const snip = terms.length ? snippet(note.text, terms, { context }) : firstLine(note.text);
  return {
    id: note.id,
    created: note.created,
    tags: note.tags,
    score: Number(score.toFixed(4)),
    line: snip ? snip.line : 0,
    snippet: snip ? [...(snip.before || []), snip.text, ...(snip.after || [])].join("\n") : note.text.slice(0, 160),
    text: note.text,
  };
}

const firstLine = (text) => {
  const i = text.split("\n").findIndex((l) => l.trim());
  return i === -1 ? null : { line: i + 1, text: text.split("\n")[i], before: [], after: [] };
};

/** Every tag in use, with how many memories carry each — handy for browsing. */
export function tagCounts(notes) {
  const counts = new Map();
  for (const note of notes) for (const tag of note.tags) counts.set(tag, (counts.get(tag) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([tag, count]) => ({ tag, count }));
}
