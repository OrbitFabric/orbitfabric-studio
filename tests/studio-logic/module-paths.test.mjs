import assert from "node:assert/strict";
import test from "node:test";
import { ambiguousPaths, studioPaths } from "../../tools/test/module-paths.mjs";

test("case-insensitive resolution rejects competing implementation stems", () => {
  assert.deepEqual(ambiguousPaths(["a/attention.ts", "a/Attention.tsx"]),
    ["a/Attention.tsx <> a/attention.ts"]);
  assert.deepEqual(ambiguousPaths(["a/b.ts", "a/b.tsx"]), ["a/b.ts <> a/b.tsx"]);
});

test("paths retain a single spelling including directories and declarations", () => {
  assert.deepEqual(ambiguousPaths(["UI/a.ts", "ui/b.ts"]), ["UI <> ui"]);
  assert.deepEqual(ambiguousPaths(["A.d.ts", "a.d.ts"]), ["A.d.ts <> a.d.ts"]);
});

test("distinct modules, sibling declarations and independent folders are valid", () => {
  assert.deepEqual(ambiguousPaths(["a/Attention.tsx", "a/attentionGate.ts",
    "a/attentionGate.d.ts", "b/Attention.ts"]), []);
});

test("Studio source paths are unambiguous across filesystems", () => {
  assert.deepEqual(ambiguousPaths(studioPaths()), []);
});
