import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, writeFileSync } from "node:fs";
import { openStore, StoreError } from "../lib/store.js";
import { tempDir, cleanup, seeded } from "./helper.js";

test("remember writes one Markdown file and returns the note", () => {
  const dir = tempDir();
  try {
    const store = openStore(dir);
    const note = store.remember({ text: "hello world", tags: ["Greeting", "greeting"] });
    assert.match(note.id, /-[0-9a-z]{4}$/);
    assert.deepEqual(note.tags, ["greeting"]);
    const files = readdirSync(dir).filter((f) => f.endsWith(".md"));
    assert.equal(files.length, 1);
    assert.equal(files[0], `${note.id}.md`);
  } finally {
    cleanup(dir);
  }
});

test("get reads a saved note back; all lists newest first", () => {
  const dir = tempDir();
  try {
    const store = openStore(dir);
    const a = store.remember({ text: "first", now: new Date("2026-01-01T00:00:00Z"), rand: seeded(1) });
    const b = store.remember({ text: "second", now: new Date("2026-02-01T00:00:00Z"), rand: seeded(2) });
    assert.equal(store.get(a.id).text, "first");
    assert.deepEqual(store.all().map((n) => n.id), [b.id, a.id]); // newest first
  } finally {
    cleanup(dir);
  }
});

test("forget deletes a note and reports whether it existed", () => {
  const dir = tempDir();
  try {
    const store = openStore(dir);
    const note = store.remember({ text: "temporary" });
    assert.equal(store.forget(note.id), true);
    assert.equal(store.get(note.id), null);
    assert.equal(store.forget(note.id), false); // already gone
  } finally {
    cleanup(dir);
  }
});

test("update changes text and tags but keeps id and created", () => {
  const dir = tempDir();
  try {
    const store = openStore(dir);
    const note = store.remember({ text: "old", tags: ["a"] });
    const up = store.update(note.id, { text: "new", tags: ["b", "c"] });
    assert.equal(up.id, note.id);
    assert.equal(up.created, note.created);
    assert.equal(up.text, "new");
    assert.deepEqual(up.tags, ["b", "c"]);
    assert.equal(store.get(note.id).text, "new");
  } finally {
    cleanup(dir);
  }
});

test("empty and oversized memories are refused", () => {
  const dir = tempDir();
  try {
    const store = openStore(dir);
    assert.throws(() => store.remember({ text: "   " }), StoreError);
    assert.throws(() => store.remember({ text: "x".repeat(100_001) }), StoreError);
  } finally {
    cleanup(dir);
  }
});

test("a crafted id cannot escape the folder", () => {
  const dir = tempDir();
  try {
    const store = openStore(dir);
    for (const bad of ["../evil", "a/b", "..", "a.b", "./x"]) {
      assert.throws(() => store.get(bad), StoreError, `expected ${bad} to be rejected`);
      assert.throws(() => store.forget(bad), StoreError);
    }
  } finally {
    cleanup(dir);
  }
});

test("all() ignores files that are not valid note names", () => {
  const dir = tempDir();
  try {
    const store = openStore(dir);
    store.remember({ text: "keep" });
    writeFileSync(`${dir}/README.md`, "not a note");
    writeFileSync(`${dir}/notes.txt`, "nope");
    assert.equal(store.all().length, 1);
  } finally {
    cleanup(dir);
  }
});
