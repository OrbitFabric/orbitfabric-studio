import { execFileSync } from "node:child_process";

// Git preserves both spellings even on a case-insensitive checkout. Restrict
// inventory to source roots, including untracked work but not ignored output.
export function studioPaths() {
  return execFileSync("git", [
    "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--",
    "src", "tests", "tools", "vite.config.ts",
  ], { encoding: "utf8" }).split("\0").filter(Boolean);
}

export function ambiguousPaths(paths) {
  const spellings = new Map();
  const stems = new Map();
  const errors = new Set();
  function record(index, key, path) {
    const folded = key.toLowerCase();
    const previous = index.get(folded);
    if (previous && previous !== path) errors.add(previous + " <> " + path);
    else index.set(folded, path);
  }

  for (const path of [...paths].sort()) {
    // Check directory names too, even when their children differ.
    const parts = path.split("/");
    for (let i = 1; i <= parts.length; i++) {
      const prefix = parts.slice(0, i).join("/");
      record(spellings, prefix, prefix);
    }
    // A companion declaration is not another runtime implementation.
    if (/\.d\.[cm]?ts$/i.test(path)) continue;
    const stem = path.replace(/\.(?:[jt]sx?|[cm][jt]s)$/i, "");
    if (stem !== path) record(stems, stem, path);
  }
  return [...errors];
}
