/**
 * The tools recall offers an assistant: write a memory, search memories, list them,
 * read one, change one, and forget one. Writing and forgetting change the notes
 * folder; everything else only reads it. Each tool returns readable text for the
 * model plus the same result as structured data.
 */
import { homedir } from "node:os";
import { join } from "node:path";
import { ToolError } from "./protocol.js";
import { openStore, StoreError } from "./store.js";
import { recall as recallNotes, tagCounts } from "./search.js";

const refuse = (error) => {
  if (error instanceof StoreError) throw new ToolError(error.message);
  throw error;
};

const tagSchema = { type: "array", maxItems: 20, items: { type: "string", maxLength: 40 }, description: "Labels to file this under, e.g. [\"work\", \"preferences\"]. Lower-cased; letters, digits, - and _." };
const brief = (note) => `[${note.id}]${note.tags.length ? " #" + note.tags.join(" #") : ""}\n  ${note.snippet.split("\n").join("\n  ")}`;

/**
 * @param {object} [options]
 * @param {string} [options.dir] notes folder (default $RECALL_DIR or ~/.recall)
 * @param {NodeJS.ProcessEnv} [options.env]
 */
export function createTools({ dir, env = process.env } = {}) {
  const folder = dir || env.RECALL_DIR || join(homedir(), ".recall");
  let store;
  const open = () => (store ||= openStore(folder));

  return [
    {
      name: "remember",
      title: "Save a memory",
      description:
        "Write something down so it can be recalled in a later conversation — a fact, a preference, a decision, a piece of context. Returns the new memory's id. Each memory is stored as a plain Markdown file the person can read or edit themselves. Use it when the person says to remember something, or when a durable fact would help you later.",
      inputSchema: {
        type: "object",
        properties: {
          text: { type: "string", minLength: 1, maxLength: 100000, description: "The memory, in plain words." },
          tags: tagSchema,
        },
        required: ["text"],
        additionalProperties: false,
      },
      outputSchema: { type: "object", properties: { id: { type: "string" }, created: { type: "string" }, tags: { type: "array", items: { type: "string" } } }, required: ["id", "created", "tags"] },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      async run({ text, tags = [] }) {
        let note;
        try {
          note = open().remember({ text, tags });
        } catch (error) {
          refuse(error);
        }
        return { text: `Saved as ${note.id}${note.tags.length ? " (#" + note.tags.join(" #") + ")" : ""}.`, data: { id: note.id, created: note.created, tags: note.tags } };
      },
    },

    {
      name: "recall",
      title: "Search memories",
      description:
        "Find saved memories relevant to a query, ranked best first with BM25. Searches the memory text and its tags. Narrow to memories carrying every given tag with `tags`. With no query, returns the most recent memories (filtered by tag if given). Use it at the start of a task to see what you already know about it.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", maxLength: 1000, description: "What to look for, in words. Omit to browse the most recent." },
          tags: { ...tagSchema, description: "Only memories carrying every one of these tags." },
          limit: { type: "integer", minimum: 1, maximum: 50, description: "How many to return (default 10)." },
          context: { type: "integer", minimum: 0, maximum: 10, description: "Lines of surrounding text to include with the matching line (default 0)." },
        },
        additionalProperties: false,
      },
      outputSchema: {
        type: "object",
        properties: {
          query: { type: "string" },
          results: { type: "array", items: { type: "object", properties: { id: { type: "string" }, created: { type: "string" }, tags: { type: "array", items: { type: "string" } }, score: { type: "number" }, snippet: { type: "string" }, text: { type: "string" } }, required: ["id", "created", "tags", "score", "snippet", "text"] } },
          total: { type: "integer" },
        },
        required: ["query", "results", "total"],
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      async run({ query = "", tags = [], limit = 10, context = 0 }) {
        const notes = open().all();
        const results = recallNotes(notes, query, { limit, tags, context });
        const data = { query, results, total: notes.length };
        const text = results.length
          ? results.map(brief).join("\n\n")
          : `No memories${query ? ` match "${query}"` : ""}${tags.length ? ` with #${tags.join(" #")}` : ""} among ${notes.length} saved.`;
        return { text, data };
      },
    },

    {
      name: "list_memories",
      title: "List memories and tags",
      description: "List saved memories, newest first, optionally only those with a given tag, and show which tags are in use with their counts. A quick way to see what has been remembered.",
      inputSchema: {
        type: "object",
        properties: { tag: { type: "string", maxLength: 40, description: "Only memories carrying this tag." }, limit: { type: "integer", minimum: 1, maximum: 100, description: "How many to list (default 20)." } },
        additionalProperties: false,
      },
      outputSchema: {
        type: "object",
        properties: {
          memories: { type: "array", items: { type: "object", properties: { id: { type: "string" }, created: { type: "string" }, tags: { type: "array", items: { type: "string" } }, snippet: { type: "string" } }, required: ["id", "created", "tags", "snippet"] } },
          tags: { type: "array", items: { type: "object", properties: { tag: { type: "string" }, count: { type: "integer" } }, required: ["tag", "count"] } },
          total: { type: "integer" },
        },
        required: ["memories", "tags", "total"],
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      async run({ tag, limit = 20 }) {
        const notes = open().all();
        const results = recallNotes(notes, "", { limit, tags: tag ? [tag] : [] });
        const data = {
          memories: results.map((r) => ({ id: r.id, created: r.created, tags: r.tags, snippet: r.snippet })),
          tags: tagCounts(notes),
          total: notes.length,
        };
        const text = results.length ? results.map(brief).join("\n\n") : `No memories${tag ? ` with #${tag}` : ""} saved yet.`;
        return { text, data };
      },
    },

    {
      name: "get_memory",
      title: "Read one memory",
      description: "Read a single memory in full by its id, including its tags and when it was written.",
      inputSchema: { type: "object", properties: { id: { type: "string", maxLength: 60, description: "The memory's id, as remember or recall returned it." } }, required: ["id"], additionalProperties: false },
      outputSchema: { type: "object", properties: { id: { type: "string" }, created: { type: "string" }, tags: { type: "array", items: { type: "string" } }, text: { type: "string" } }, required: ["id", "created", "tags", "text"] },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      async run({ id }) {
        let note;
        try {
          note = open().get(id);
        } catch (error) {
          refuse(error);
        }
        if (!note) throw new ToolError(`No memory with id "${id}".`);
        return { text: note.text, data: { id: note.id, created: note.created, tags: note.tags, text: note.text } };
      },
    },

    {
      name: "update_memory",
      title: "Change a memory",
      description: "Replace the text and/or the tags of an existing memory, keeping its id and original date. Use it to correct or refine something already saved rather than adding a near-duplicate.",
      inputSchema: {
        type: "object",
        properties: { id: { type: "string", maxLength: 60, description: "The memory to change." }, text: { type: "string", minLength: 1, maxLength: 100000, description: "New text (leave out to keep it)." }, tags: { ...tagSchema, description: "New complete set of tags (leave out to keep them)." } },
        required: ["id"],
        additionalProperties: false,
      },
      outputSchema: { type: "object", properties: { id: { type: "string" }, created: { type: "string" }, tags: { type: "array", items: { type: "string" } }, text: { type: "string" } }, required: ["id", "created", "tags", "text"] },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      async run({ id, text, tags }) {
        let note;
        try {
          note = open().update(id, { text, tags });
        } catch (error) {
          refuse(error);
        }
        return { text: `Updated ${note.id}.`, data: { id: note.id, created: note.created, tags: note.tags, text: note.text } };
      },
    },

    {
      name: "forget",
      title: "Delete a memory",
      description: "Permanently delete one memory by its id. This removes its file and cannot be undone. Use it only when asked to forget something specific.",
      inputSchema: { type: "object", properties: { id: { type: "string", maxLength: 60, description: "The memory to delete." } }, required: ["id"], additionalProperties: false },
      outputSchema: { type: "object", properties: { id: { type: "string" }, forgotten: { type: "boolean" } }, required: ["id", "forgotten"] },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
      async run({ id }) {
        let gone;
        try {
          gone = open().forget(id);
        } catch (error) {
          refuse(error);
        }
        return { text: gone ? `Forgot ${id}.` : `No memory with id "${id}" to forget.`, data: { id, forgotten: gone } };
      },
    },
  ];
}
