import { useMemo, useState } from "react";
import type { MissionSession } from "../../mission/MissionSession";
import type { EvidenceUnderstandingModel } from "../../convergence/evidenceUnderstanding";
import type { Investigation, Population, EngineeringQuestion } from "../investigation/investigationModel";
import { readAuthority, reviewedTransition } from "./authority";
import { candidates } from "./ranking";
import { propose } from "./planner";
import { useRanking } from "./useRanking";
import type { SignalControls } from "./useSignals";

export function QuestionAdvice({ session, population, q, evidence, controls, explicit, labels, choose, apply, navigation }: {
  session: MissionSession; population: Population; q: Investigation; evidence: EvidenceUnderstandingModel;
  controls: SignalControls; explicit: EngineeringQuestion | null;
  labels: Record<EngineeringQuestion, string>; choose: (id: EngineeringQuestion) => void; apply: (q: Investigation) => void;
  navigation: unknown;
}) {
  const authority = useMemo(() => readAuthority(session, population, q, evidence), [session, population, q, evidence]);
  const input = useMemo(() => authority.reason ? null : ({
    sessionId: session.sessionId, generation: session.generation, events: controls.events, explicit,
    qualifiers: q, authority, questions: candidates,
  }), [session, controls.events, explicit, q, authority, navigation]);
  const ranking = useRanking(input);
  const reply = ranking?.reply;
  const [review, setReview] = useState<{ requestId: string; id: string } | null>(null);
  const current = review && review.requestId === reply?.ticket.requestId ? review : null;
  const proposals = useMemo(() => explicit ? propose(authority, q) : [], [authority, explicit, q]);
  const preview = current && proposals.find(p => p.id === current.id);
  const reason = authority.reason ?? ranking?.error;
  const ordered = reply?.diagnostic === "ordered";
  const questionIds = ordered ? reply.questions.map(r => r.id as EngineeringQuestion) : candidates;
  return <section className="question-advice" aria-label="Investigation assistance">
    <strong>Question suggestions</strong>
    <p>{reason ?? (ordered ? "Ordered by local relevance" : "No distinct suggestion")}</p>
    <div className="advice-questions">{[...questionIds,"execution" as const].map(id =>
      <button key={id} type="button" className="secondary-action" aria-pressed={explicit === id}
        onClick={() => choose(id)}>{labels[id]}</button>)}</div>
    <h3>Scope proposals</h3>
    <p>{!explicit ? "Choose a question explicitly to review a Scope." : explicit === "execution" ? "Unsupported execution query." :
      reason ?? (!reply ? "Reading current context..." : !reply.scopes.length ? "No valid Scope. Check the Anchor, declarations, operands and exact producer bindings." :
      "Review a proposal before applying it.")} Coverage UNKNOWN · assessment UNAVAILABLE.</p>
    {!!reply?.scopes.length && <label>Review Scope proposal <select value={current?.id ?? ""} onChange={event =>
      setReview({ requestId: reply.ticket.requestId, id: event.target.value })}>
      <option value="">Choose candidate</option>{reply.scopes.map(({ id }, index) => {
        const p = proposals.find(candidate => candidate.id === id)!;
        return <option key={id} value={id}>{index + 1}. {p.scope.map(k => population.get(k)?.declaration.scenario?.name).join(" + ")}
          {p.resultSha256 && " · " + p.resultSha256.slice(0,12)}</option>;
      })}</select></label>}
    {preview && <div className="scope-preview">
      <strong>Reviewed Scope · {q.scope.length} currently selected → {preview.scope.length} proposed</strong>
      {preview.scope.map((key,i) => <p key={key}>{q.question === "compare" ? (i ? "Right · " : "Left · ") : ""}
        {population.get(key)?.declaration.scenario?.name}<code>{key}</code></p>)}
      {preview.resultSha256 && <p>Exact Result <code>{preview.resultSha256}</code></p>}
      {q.question === "association" && <p>Evidence Set <code>{evidence.evidenceSet?.sha256}</code></p>}
      <button type="button" className="secondary-action" onClick={() => {
        const next = reviewedTransition(session, population, q, evidence, preview.id);
        if (next && current?.requestId === reply?.ticket.requestId) { apply(next); setReview(null); }
      }}>Apply reviewed Scope</button>
    </div>}
  </section>;
}
