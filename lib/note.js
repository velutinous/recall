/**
 * A memory is a plain Markdown file. A little front matter at the top carries the
 * id, when it was written and its tags; everything below is the memory itself. The
 * point of this format is that a person can open the notes folder and read, edit or
 * delete the files by hand — nothing is locked inside a database. This module turns
 * a note object into that text and back, with a front-matter parser small enough to
 * run anywhere and forgiving enough not to lose a memory over a stray character.
 */

const TAG = /^[a-z0-9][a-z0-9_-]*$/i;

/** A sortable, collision-resistant id: a compact timestamp plus a short random tail. */
export function makeId(date = new Date(), rand = Math.random) {
  const stamp = date.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const tail = Math.floor(rand() * 36 ** 4).toString(36).padStart(4, "0");
  return `${stamp}-${tail}`;
}

/** Keep only well-formed, de-duplicated, lower-cased tags. */
export function cleanTags(tags) {
  const seen = new Set();
  for (const raw of tags || []) {
    if (typeof raw !== "string") continue;
    const tag = raw.trim().toLowerCase();
    if (TAG.test(tag)) seen.add(tag);
  }
  return [...seen];
}

/**
 * Render a note to Markdown.
 * @param {{id:string, created:string, tags?:string[], text:string}} note
 */
export function formatNote({ id, created, tags = [], text }) {
  const lines = ["---", `id: ${id}`, `created: ${created}`];
  if (tags.length) lines.push(`tags: [${tags.join(", ")}]`);
  lines.push("---", "", text.replace(/\s+$/, ""), "");
  return lines.join("\n");
}

/**
 * Parse a note from Markdown. Missing front matter is tolerated: the whole file
 * becomes the text, and the id falls back to the file's own name.
 * @param {string} markdown
 * @param {string} [fallbackId] used when the file has no id of its own
 */
export function parseNote(markdown, fallbackId = "") {
  const text = markdown.replace(/^﻿/, "");
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!match) return { id: fallbackId, created: "", tags: [], text: text.trim() };

  const meta = {};
  for (const line of match[1].split("\n")) {
    const kv = /^([a-z][a-z0-9_]*)\s*:\s*(.*)$/i.exec(line);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim();
  }
  return {
    id: meta.id || fallbackId,
    created: meta.created || "",
    tags: cleanTags(parseTagList(meta.tags)),
    text: text.slice(match[0].length).trim(),
  };
}

/** Accept tags as "[a, b]" or "a, b" or a single value. */
function parseTagList(value) {
  if (!value) return [];
  const inner = value.replace(/^\[/, "").replace(/\]$/, "");
  return inner.split(",").map((t) => t.trim()).filter(Boolean);
}
