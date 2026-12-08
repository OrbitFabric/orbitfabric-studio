import type { Investigation } from "../investigation/investigationModel";
export interface Declaration {
  key: string;
  source: string;
  matches: number;
  results: { sha256: string; associated: boolean }[];
}
export interface Authority {
  declarations: Declaration[];
  reason: string | null;
  anchorKnown: boolean;
  resultIssue?: string;
  evidenceIssue?: string;
}
export interface Proposal {
  id: string;
  scope: string[];
  resultSha256: string;
  left: string;
  right: string;
  text: string;
}
export function propose(authority: Authority, q: Investigation): Proposal[] {
  if (authority.reason || q.question === "execution") return [];
  if ((q.question === "projection" || q.question === "association") && authority.resultIssue) return [];
  if (q.question === "association" && authority.evidenceIssue) return [];
  const pool = authority.declarations.filter(d => !q.scope.length || q.scope.includes(d.key));
  if (q.scope.some(k => !pool.some(d => d.key === k))) return [];
  const out: Proposal[] = [];
  function add(scope: string[], text: string, result = q.resultSha256, left = q.left, right = q.right) {
    const id = JSON.stringify([q.question, scope, result, left, right]);
    out.push({ id, scope, text, resultSha256: result, left, right });
  }
  if (q.question === "participation" && authority.anchorKnown) {
    for (const d of pool) add([d.key], d.matches ? "exact selected entity subject participate" : "declared scope zero matches");
    if (pool.length > 1) add(pool.map(d => d.key), "all eligible selected scenario declarations");
  }
  if (q.question === "compare") {
    for (const a of pool) for (const b of pool) {
      if (a.source === b.source || (q.left && q.left !== a.key) || (q.right && q.right !== b.key)) continue;
      if (!q.left && !q.right && a.key >= b.key) continue;
      add([a.key, b.key], "compare two distinct selected scenario declarations", q.resultSha256, a.key, b.key);
    }
  }
  if (q.question === "projection" || q.question === "association") {
    for (const d of pool) for (const r of d.results) {
      if (q.resultSha256 && r.sha256 !== q.resultSha256) continue;
      if (q.question === "association" && !r.associated) continue;
      add([d.key], q.question === "projection" ? "integration result projection" : "evidence set association", r.sha256);
    }
  }
  return out;
}
