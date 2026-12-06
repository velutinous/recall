import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenize, stem } from "../lib/tokenize.js";

test("verb and noun forms converge to one stem", () => {
  // The whole point of stemming here: a query word finds a memory that spelled it differently.
  for (const group of [
    ["write", "writing", "writes"],
    ["run", "running", "runs"],
    ["hope", "hoping", "hopes"],
    ["deploy", "deploys", "deploying"],
  ]) {
    const stems = new Set(group.map(stem));
    assert.equal(stems.size, 1, `${group.join("/")} should share a stem, got ${[...stems].join("/")}`);
  }
});

test("stemming does not over-collapse unrelated or short words", () => {
  assert.equal(stem("class"), "class"); // not "clas"
  assert.equal(stem("sing"), "sing"); // not "singe"
  assert.notEqual(stem("write"), stem("right"));
});

test("tokenize drops stop words and folds accents", () => {
  assert.deepEqual(tokenize("The naïve CAFÉ owners"), ["naive", "cafe", "owner"]);
});
