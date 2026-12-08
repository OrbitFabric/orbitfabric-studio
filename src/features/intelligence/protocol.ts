import { bm25, candidates, intentContext, intents, passages, signals, weightedHistory, type Event, type Ranked } from "./ranking";
import type { EngineeringQuestion, Investigation } from "../investigation/investigationModel";

import { propose, type Authority } from "./planner";

export interface Ticket { version: 1; sessionId: string; generation: number; revision: number; requestId: string }
export interface Request {
  ticket: Ticket;
  events: Event[];
  explicit: EngineeringQuestion | null;
  qualifiers: Investigation;
  questions: typeof candidates;
  authority: Authority;
}
export interface Reply {
  ticket: Ticket;
  backend: "BM25";
  weights: number[];
  intent: typeof intents[number] | null;
  questions: Ranked[];
  scopes: Ranked[];
  diagnostic: "ordered" | "no distinct signal";
}
export class RevisionGuard {
  private revision = 0;
  current: Ticket | null = null;
  begin(sessionId: string, generation: number): Ticket {
    this.current = { version: 1, sessionId, generation, revision: ++this.revision, requestId: crypto.randomUUID() };
    return this.current;
  }
  reset() { this.current = null; }
  accepts(t: Ticket | null | undefined) {
    const c = this.current;
    return !!c && !!t && c.version === t.version && c.requestId === t.requestId && c.sessionId === t.sessionId &&
      c.generation === t.generation && c.revision === t.revision;
  }
}
export function score(request: Request): Reply {
  const { weights, intent } = weightedHistory(request.events);
  const event = request.events[request.events.length - 1];
  const query = event && intent ? signals[event.signal][1] + " " + intentContext[intent] : "";
  const questions = bm25(query, request.questions.map(id => ({ id, text: passages[id] })));
  const distinct = !!intent && questions.length > 0 && questions[0].score > (questions[1]?.score ?? 0);
  return { ticket: request.ticket, weights, intent, backend: "BM25", questions,
    scopes: bm25(query, request.explicit ? propose(request.authority, request.qualifiers) : []), diagnostic: distinct ? "ordered" : "no distinct signal" };
}
export function completeScores(value: unknown, ids: string[]): value is Ranked[] {
  if (!Array.isArray(value) || value.length !== ids.length) return false;
  const expected = new Set(ids);
  return value.every(row => row && Number.isFinite(row.score) && expected.delete(row.id)) && expected.size === 0;
}
export function validReply(guard: RevisionGuard, request: Request, value: unknown): value is Reply {
  const r = value as Partial<Reply> | null;
  return !!r && guard.accepts(request.ticket) && guard.accepts(r.ticket) && r.backend === "BM25" &&
    Array.isArray(r.weights) && r.weights.length === intents.length &&
    r.weights.every(w => Number.isFinite(w) && w >= 0 && w <= 1) &&
    (r.intent === null || intents.some(i => i === r.intent)) &&
    (r.diagnostic === "ordered" || r.diagnostic === "no distinct signal") &&
    completeScores(r.questions, request.questions) && completeScores(r.scopes, (request.explicit ? propose(request.authority, request.qualifiers) : []).map(s => s.id));
}
