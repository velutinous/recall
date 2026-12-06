import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "../lib/protocol.js";
import { createTools } from "../lib/tools.js";
import { tempDir, cleanup } from "./helper.js";

function serverOn() {
  const dir = tempDir();
  const server = createServer({ info: { name: "recall", version: "test" }, tools: createTools({ dir }) });
  return { server, dir, done: () => cleanup(dir) };
}

const call = (server, name, args) => server.handle({ jsonrpc: "2.0", id: Math.floor(Math.random() * 1e9), method: "tools/call", params: { name, arguments: args } });
const init = (server) => server.handle({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {} } });

test("tools/list advertises the six memory tools", async () => {
  const { server, done } = serverOn();
  try {
    await init(server);
    const r = await server.handle({ jsonrpc: "2.0", id: 2, method: "tools/list" });
    assert.deepEqual(r.result.tools.map((t) => t.name), ["remember", "recall", "list_memories", "get_memory", "update_memory", "forget"]);
  } finally {
    done();
  }
});

test("remember then recall round-trips through the server", async () => {
  const { server, done } = serverOn();
  try {
    await init(server);
    const saved = await call(server, "remember", { text: "The API key rotates every 90 days", tags: ["ops"] });
    assert.equal(saved.result.isError, false);
    const id = saved.result.structuredContent.id;

    const found = await call(server, "recall", { query: "key rotation schedule" });
    assert.equal(found.result.structuredContent.results[0].id, id);
    assert.equal(found.result.structuredContent.results[0].tags[0], "ops");
  } finally {
    done();
  }
});

test("get, update and forget work over the server", async () => {
  const { server, done } = serverOn();
  try {
    await init(server);
    const id = (await call(server, "remember", { text: "draft" })).result.structuredContent.id;

    await call(server, "update_memory", { id, text: "final", tags: ["done"] });
    const got = await call(server, "get_memory", { id });
    assert.equal(got.result.structuredContent.text, "final");
    assert.deepEqual(got.result.structuredContent.tags, ["done"]);

    const forgotten = await call(server, "forget", { id });
    assert.equal(forgotten.result.structuredContent.forgotten, true);
    const gone = await call(server, "get_memory", { id });
    assert.equal(gone.result.isError, true);
  } finally {
    done();
  }
});

test("list_memories returns memories and tag counts", async () => {
  const { server, done } = serverOn();
  try {
    await init(server);
    await call(server, "remember", { text: "one", tags: ["a"] });
    await call(server, "remember", { text: "two", tags: ["a", "b"] });
    const list = await call(server, "list_memories", {});
    assert.equal(list.result.structuredContent.total, 2);
    assert.deepEqual(list.result.structuredContent.tags, [{ tag: "a", count: 2 }, { tag: "b", count: 1 }]);
  } finally {
    done();
  }
});

test("a bad id and an empty memory are reported, not thrown", async () => {
  const { server, done } = serverOn();
  try {
    await init(server);
    const badId = await call(server, "get_memory", { id: "../escape" });
    assert.equal(badId.result.isError, true);
    const empty = await call(server, "remember", { text: "   " });
    assert.equal(empty.result.isError, true);
  } finally {
    done();
  }
});

test("the modern stateless era needs no handshake", async () => {
  const { server, done } = serverOn();
  try {
    const meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} };
    const r = await server.handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_memories", arguments: {}, _meta: meta } });
    assert.equal(r.result.isError, false);
    assert.equal(r.result.structuredContent.total, 0);
  } finally {
    done();
  }
});
