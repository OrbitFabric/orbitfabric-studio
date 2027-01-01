// Native reads retain their canonical path and attest the precise requested
// spelling separately. Older exact-only gateways cannot establish aliases.
export function bindsLocator(expected: string, read: {
  boundPath?: string | null;
  path?: string;
  resultPath?: string;
}): boolean {
  const resolved = read.path ?? read.resultPath;
  if (!expected || !resolved) return false;
  if (read.boundPath === undefined) return resolved === expected;
  if (read.boundPath !== expected) return false;
  return resolved === expected ||
    (/^[A-Za-z]:\\/.test(expected) && resolved === "\\\\?\\" + expected);
}
