/**
 * The notes folder on disk. Every memory is one Markdown file named by its id. This
 * module is the only thing that reads or writes those files, so every path check and
 * every size limit lives here. An id is validated against a strict pattern before it
 * ever becomes a file name, so a crafted id cannot escape the folder, and the folder
 * is resolved once so a symbolic link cannot redirect a write.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync, rmSync, realpathSync, statSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { makeId, cleanTags, formatNote, parseNote } from "./note.js";

const ID = /^[0-9a-z]{8,40}T?[0-9a-z]*Z?-[0-9a-z]{2,8}$/i; // what makeId produces; strict, no "." or "/"
const MAX_TEXT = 100_000;

export class StoreError extends Error {}

/**
 * Open (creating if needed) a notes folder.
 * @param {string} dir where memories live
 * @param {{create?:boolean, fs?:object}} [options]
 */
export function openStore(dir, { create = true, fs = {} } = {}) {
  const mkdir = fs.mkdirSync || mkdirSync;
  const real = fs.realpathSync || realpathSync;
  const base = resolve(dir);
  if (create) mkdir(base, { recursive: true });
  let root;
  try {
    root = real(base);
  } catch {
    throw new StoreError(`The notes folder ${dir} does not exist and could not be created.`);
  }

  const io = {
    readdir: fs.readdirSync || readdirSync,
    read: fs.readFileSync || readFileSync,
    write: fs.writeFileSync || writeFileSync,
    rm: fs.rmSync || rmSync,
    stat: fs.statSync || statSync,
  };

  const pathFor = (id) => {
    if (!ID.test(id)) throw new StoreError(`"${id}" is not a valid memory id.`);
    const file = join(root, `${id}.md`);
    // Defence in depth: the resolved path must still be a direct child of the folder.
    if (!file.startsWith(root + sep) || file.slice(root.length + 1).includes(sep)) throw new StoreError(`"${id}" is not a valid memory id.`);
    return file;
  };

  const store = {
    root,

    /** Write a new memory and return it. */
    remember({ text, tags = [], now = new Date(), rand = Math.random } = {}) {
      const body = typeof text === "string" ? text.trim() : "";
      if (!body) throw new StoreError("A memory needs some text.");
      if (body.length > MAX_TEXT) throw new StoreError(`A memory can be at most ${MAX_TEXT} characters.`);
      const note = { id: makeId(now, rand), created: now.toISOString(), tags: cleanTags(tags), text: body };
      io.write(pathFor(note.id), formatNote(note));
      return note;
    },

    /** Read one memory by id, or null when it is gone. A malformed id throws. */
    get(id) {
      const file = pathFor(id); // a bad id is a usage error, not a miss
      let raw;
      try {
        raw = io.read(file, "utf8");
      } catch {
        return null;
      }
      return parseNote(raw, id);
    },

    /** Every memory, newest first (ids sort by time). */
    all() {
      let names;
      try {
        names = io.readdir(root);
      } catch {
        return [];
      }
      const notes = [];
      for (const name of names) {
        if (!name.endsWith(".md")) continue;
        const id = name.slice(0, -3);
        if (!ID.test(id)) continue;
        try {
          notes.push(parseNote(io.read(join(root, name), "utf8"), id));
        } catch {
          /* skip an unreadable file rather than fail the whole listing */
        }
      }
      notes.sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0)); // newest first
      return notes;
    },

    /** Delete a memory. Returns true if it existed. */
    forget(id) {
      const file = pathFor(id);
      try {
        io.stat(file);
      } catch {
        return false;
      }
      io.rm(file);
      return true;
    },

    /** Replace the text and/or tags of an existing memory. Keeps its id and created time. */
    update(id, { text, tags } = {}) {
      const note = store.get(id);
      if (!note) throw new StoreError(`No memory with id "${id}".`);
      if (text !== undefined) {
        const body = String(text).trim();
        if (!body) throw new StoreError("A memory needs some text.");
        if (body.length > MAX_TEXT) throw new StoreError(`A memory can be at most ${MAX_TEXT} characters.`);
        note.text = body;
      }
      if (tags !== undefined) note.tags = cleanTags(tags);
      io.write(pathFor(id), formatNote(note));
      return note;
    },
  };
  return store;
}
