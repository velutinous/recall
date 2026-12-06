#!/usr/bin/env node
/**
 * recall on the command line, and as an MCP server.
 *
 *   recall                       start the MCP server (for Claude Desktop, Claude Code, …)
 *   recall remember <text...>    save a memory (repeat --tag to file it)
 *   recall find <query...>       search memories (ranked); --tag, --limit
 *   recall list                  list memories, newest first; --tag
 *   recall get <id>              print one memory in full
 *   recall forget <id>           delete one memory
 *
 * Memories live in $RECALL_DIR (default ~/.recall), one Markdown file each. --dir overrides.
 */
import { homedir } from "node:os";
import { join } from "node:path";
import { openStore, StoreError } from "../lib/store.js";
import { recall as recallNotes, tagCounts } from "../lib/search.js";

const HELP = `recall — a memory for Claude, on the command line and as an MCP server.

  recall                       start the MCP server (for Claude Desktop, Claude Code, …)
  recall remember <text...>    save a memory;   --tag NAME (repeatable)
  recall find <query...>       search memories; --tag NAME, --limit N
  recall list                  list memories, newest first; --tag NAME
  recall get <id>              print one memory in full
  recall forget <id>           delete one memory

Memories are Markdown files in $RECALL_DIR (default ~/.recall); --dir DIR overrides.
Add to Claude Code:  claude mcp add recall -- npx -y github:velutinous/recall`;

function parse(argv) {
  const o = { _: [], tag: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--tag") o.tag.push(argv[++i]);
    else if (a === "--limit") o.limit = Number(argv[++i]);
    else if (a === "--dir") o.dir = argv[++i];
    else if (a === "--json") o.json = true;
    else o._.push(a);
  }
  return o;
}

async function main() {
  const command = process.argv[2];
  const commands = new Set(["remember", "find", "list", "get", "forget"]);
  if (process.argv.includes("--help") || process.argv.includes("-h")) return void console.log(HELP);

  if (!command || !commands.has(command)) {
    if (command) return fail(`Unknown command "${command}". Run recall --help.`);
    const { recall } = await import("../lib/server.js");
    const { serve } = await import("../lib/stdio.js");
    console.log = console.error; // stdout carries protocol messages only
    await serve(recall(), { input: process.stdin, output: process.stdout });
    return;
  }

  const o = parse(process.argv.slice(3));
  let store;
  try {
    store = openStore(o.dir || process.env.RECALL_DIR || join(homedir(), ".recall"));
  } catch (error) {
    return fail(error instanceof StoreError ? error.message : String(error));
  }

  try {
    if (command === "remember") {
      const text = o._.join(" ").trim();
      if (!text) return fail("Give something to remember: recall remember <text>");
      const note = store.remember({ text, tags: o.tag });
      console.log(o.json ? JSON.stringify(note) : `Saved as ${note.id}${note.tags.length ? " (#" + note.tags.join(" #") + ")" : ""}.`);
    } else if (command === "find") {
      const query = o._.join(" ").trim();
      const results = recallNotes(store.all(), query, { limit: o.limit || 10, tags: o.tag });
      if (o.json) return void console.log(JSON.stringify(results, null, 2));
      if (!results.length) return void console.log("No memories matched.");
      for (const r of results) {
        console.log(`${bold("[" + r.id + "]")}${r.tags.length ? dim(" #" + r.tags.join(" #")) : ""}${r.score ? dim("  score " + r.score) : ""}`);
        for (const line of r.snippet.split("\n")) console.log(`  ${line}`);
        console.log("");
      }
    } else if (command === "list") {
      const notes = store.all();
      const results = recallNotes(notes, "", { limit: o.limit || 20, tags: o.tag });
      if (o.json) return void console.log(JSON.stringify({ memories: results, tags: tagCounts(notes) }, null, 2));
      for (const r of results) console.log(`${bold("[" + r.id + "]")}${r.tags.length ? dim(" #" + r.tags.join(" #")) : ""}  ${r.snippet.split("\n")[0]}`);
      const tags = tagCounts(notes);
      if (tags.length) console.error(dim(`\ntags: ${tags.map((t) => `#${t.tag} (${t.count})`).join("  ")}`));
      if (!results.length) console.log("No memories saved yet.");
    } else if (command === "get") {
      const note = store.get(o._[0]);
      if (!note) return fail(`No memory with id "${o._[0] || ""}".`);
      console.log(note.text);
    } else if (command === "forget") {
      const gone = store.forget(o._[0]);
      console.log(gone ? `Forgot ${o._[0]}.` : `No memory with id "${o._[0] || ""}" to forget.`);
    }
  } catch (error) {
    return fail(error instanceof StoreError ? error.message : String(error));
  }
}

const isTTY = process.stdout.isTTY;
const bold = (s) => (isTTY ? `\x1b[1m${s}\x1b[0m` : s);
const dim = (s) => (isTTY ? `\x1b[2m${s}\x1b[0m` : s);
function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

main().catch((error) => {
  console.error(error?.stack || String(error));
  process.exitCode = 1;
});
