import { test } from "node:test";
import assert from "node:assert/strict";
import { makeId, cleanTags, formatNote, parseNote } from "../lib/note.js";
import { seeded } from "./helper.js";

test("makeId is time-sortable and unique-ish", () => {
  const rand = seeded(1);
  const early = makeId(new Date("2026-01-01T00:00:00Z"), rand);
  const late = makeId(new Date("2026-12-31T23:59:59Z"), rand);
  assert.ok(early < late, "a later memory sorts after an earlier one");
  assert.match(early, /^[0-9]{8}T[0-9]{6}Z-[0-9a-z]{4}$/);
});

test("cleanTags lower-cases, dedupes and drops invalid tags", () => {
  assert.deepEqual(cleanTags(["Work", "work", "a b", "ok_1", "", 5]), ["work", "ok_1"]);
});

test("formatNote then parseNote round-trips", () => {
  const note = { id: "20260101T000000Z-abcd", created: "2026-01-01T00:00:00.000Z", tags: ["work", "refunds"], text: "A refund takes\ntwo lines." };
  const back = parseNote(formatNote(note));
  assert.deepEqual(back, note);
});

test("parseNote tolerates a file with no front matter", () => {
  const n = parseNote("just some loose text", "fallback-id");
  assert.equal(n.id, "fallback-id");
  assert.equal(n.text, "just some loose text");
  assert.deepEqual(n.tags, []);
});

test("a note with no tags omits the tags line", () => {
  const md = formatNote({ id: "x", created: "t", tags: [], text: "hi" });
  assert.ok(!md.includes("tags:"));
  assert.deepEqual(parseNote(md).tags, []);
});

test("parseNote reads tags written as a bare list", () => {
  const n = parseNote("---\nid: z\ncreated: t\ntags: a, b\n---\nbody");
  assert.deepEqual(n.tags, ["a", "b"]);
});
