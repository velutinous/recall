# recall

**A memory for Claude that lasts past the conversation.** A zero-dependency [MCP](https://modelcontextprotocol.io) server that lets Claude (or any MCP client) `remember` a fact, a preference or a decision and `recall` it later with ranked search. Every memory is a plain Markdown file in a folder you choose — so your memory is yours: readable, editable, greppable, and private to your machine. No database, no cloud, no account.

**[▶ Try it live](https://velutinous.github.io/recall/demo/)** — remember a note and search it back, running recall's real engine in your browser.

```bash
# Add to Claude Code:
claude mcp add recall -- npx -y github:velutinous/recall
```

```jsonc
// …or Claude Desktop (claude_desktop_config.json):
{
  "mcpServers": {
    "recall": {
      "command": "npx",
      "args": ["-y", "github:velutinous/recall"],
      "env": { "RECALL_DIR": "/Users/you/.recall" }
    }
  }
}
```

Then just talk to Claude: *"Remember that I deploy on Cloudflare Pages."* … and in a later chat: *"What do you know about how I deploy?"*

## The tools

| Tool | What it does |
| --- | --- |
| `remember` | Save a memory (optional tags). Returns its id. |
| `recall` | Search memories, ranked best-first with **BM25**, over their text and tags. Filter by tag. With no query, returns the most recent. |
| `list_memories` | List memories newest-first and show which tags are in use, with counts. |
| `get_memory` | Read one memory in full by id. |
| `update_memory` | Change a memory's text or tags, keeping its id and date. |
| `forget` | Permanently delete one memory. |

## Why Markdown files

Every memory is one file like this, in your `RECALL_DIR`:

```markdown
---
id: 20261115T113000Z-i9j0
created: 2026-11-15T11:30:00.000Z
tags: [ops]
---
The production deploy key rotates every ninety days.
```

That means you can open the folder, read exactly what Claude knows, edit a memory in any text editor, `grep` it, put it in a git repo, or delete a file to forget it — no opaque store in the way. The server reads and writes **only** that folder, validates every id before it becomes a file name so nothing can be read or written outside it, and never follows a symlink out.

## On the command line

The same engine runs as a CLI:

```bash
recall remember "I prefer TypeScript" --tag preferences
recall find "what language do I like"      # ranked search
recall list --tag preferences
recall get 20261115T113000Z-i9j0
recall forget 20261115T113000Z-i9j0
```

Memories live in `$RECALL_DIR` (default `~/.recall`); `--dir` overrides.

## How recall finds things

Search is **BM25** — the lexical scoring behind most search engines — over the memory text and its tags, so a memory surfaces even when your words aren't an exact match. Queries and memories pass through one tokenizer: accents folded, stop words dropped, and a light stemmer that makes `write`, `writing` and `writes` meet. A short query also matches by prefix. It's fast, explainable, and needs no model or embedding step.

## What it is not

- Not a cloud service — memories never leave your machine.
- Not a knowledge graph or vector store — just readable files plus lexical search.
- Not automatic — Claude remembers what it (or you) chooses to save, and you can read and prune the folder yourself.

## Install & test

Node ≥ 20, zero runtime dependencies.

```bash
npm test   # 29 tests: note format, the store (round-trip, path confinement),
           # ranking, the stemmer, and the MCP protocol end to end
```

## License

MIT © Luca ([velutinous](https://github.com/velutinous))
