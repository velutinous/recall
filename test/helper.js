import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** A fresh empty temp folder for a notes store. */
export const tempDir = () => mkdtempSync(join(tmpdir(), "recall-"));
export const cleanup = (dir) => rmSync(dir, { recursive: true, force: true });

/** A deterministic pseudo-random source so ids are reproducible in a test. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
