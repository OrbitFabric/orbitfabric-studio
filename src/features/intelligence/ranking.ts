import vocabulary from "./vocabulary.json";
import type { EngineeringQuestion } from "../investigation/investigationModel";

export const intents = ["system", "operations", "verification", "integration", "data_product"] as const;
export type Intent = typeof intents[number];
export type QuestionId = Exclude<EngineeringQuestion, "execution">;
export const passages: Record<QuestionId, string> = vocabulary.questions;
export const candidates = Object.keys(passages) as QuestionId[];
// The lexical vocabulary is fixed. Mission text and filesystem paths never enter a model query.
export const signals = {
  entity: ["system", vocabulary.signals.entity],
  operation: ["operations", vocabulary.signals.operation],
  data: ["data_product", vocabulary.signals.data],
  relation: ["system", vocabulary.signals.relation],
  atom: ["verification", vocabulary.signals.atom],
  declaration: ["verification", vocabulary.signals.declaration],
  result: ["integration", vocabulary.signals.result],
  evidence: ["verification", vocabulary.signals.evidence],
  compare: ["verification", vocabulary.signals.compare],
} as const satisfies Record<string, readonly [Intent, string]>;
export const intentContext: Record<Intent,string> = vocabulary.intents;
export type Signal = keyof typeof signals;
export type Event = { sequence: number; origin: "user"; signal: Signal; identity: string };
export function appendEvent(events: Event[], origin: string, signal: Signal, identity: string): Event[] {
  if (origin !== "user" || !identity || identity.length > 4096) return events;
  const last = events[events.length - 1];
  if (last?.signal === signal && last.identity === identity) return events;
  return [...events.slice(-63), { sequence: (last?.sequence ?? 0) + 1, origin: "user", signal, identity }];
}
export function weightedHistory(events: Event[]) {
  const weights = intents.map(() => 1 / intents.length);
  for (const event of events) {
    const active = signals[event.signal][0];
    intents.forEach((intent, i) => { weights[i] = .25 * weights[i] + (intent === active ? .75 : 0); });
  }
  const order = intents.map((_, i) => i).sort((a, b) => weights[b] - weights[a]);
  const intent = weights[order[0]] - weights[order[1]] >= .05 ? intents[order[0]] : null;
  return { weights, intent };
}
export type Ranked = { id: string; score: number };
export function bm25(query: string, docs: { id: string; text: string }[]): Ranked[] {
  const tokens = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const corpus = docs.map(d => tokens(d.text));
  const terms = new Set(tokens(query));
  const mean = corpus.reduce((sum, d) => sum + d.length, 0) / corpus.length || 1;
  const rows = docs.map(d => ({ id: d.id, score: 0 }));
  for (const term of terms) {
    const counts = corpus.map(doc => doc.filter(word => word === term).length);
    const df = counts.filter(Boolean).length;
    const idf = Math.log1p((docs.length - df + .5) / (df + .5));
    counts.forEach((tf, i) => {
      rows[i].score += idf * tf * 2.2 / (tf + 1.2 * (.25 + .75 * corpus[i].length / mean));
    });
  }
  return rows.sort(compareScore);
}
export function compareScore(a: Ranked, b: Ranked) {
  return b.score - a.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
