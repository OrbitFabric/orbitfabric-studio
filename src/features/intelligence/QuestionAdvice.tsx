import { ScopeRecommendations } from "./ScopeRecommendations";
import { ScopeReview } from "./ScopeReview";
import { createPortal } from "react-dom";
import { useContext, useRef } from "react";
import type { EntityRef } from "../../mission/entityRef";
import { inspectionIdentity } from "../experience/inspection";
import { AttentionContext, useAttentionMark } from "../attention/Attention";
import { rankLocal, type NeuralResult } from "./neuralGateway";
import { intents } from "./ranking";
import { useEffect, useMemo, useState } from "react";
import type { MissionSession } from "../../mission/MissionSession";
import type { EvidenceUnderstandingModel } from "../../convergence/evidenceUnderstanding";
import type { Investigation, Population, EngineeringQuestion } from "../investigation/investigationModel";
import { readAuthority, reviewedTransition } from "./authority";
import { candidates } from "./ranking";
import { propose } from "./planner";
import { useRanking } from "./useRanking";
import type { SignalControls } from "./useSignals";

export function QuestionAdvice({ session, population, q, evidence, controls, explicit, labels, choose, apply, navigation, host, contextualHost, subject, onCatalogue, scenarioSlice, references }: {
  session: MissionSession; population: Population; q: Investigation; evidence: EvidenceUnderstandingModel;
  controls: SignalControls; explicit: EngineeringQuestion | null;
  labels: Record<EngineeringQuestion, string>; choose: (id: EngineeringQuestion) => void; apply: (q: Investigation) => void;
  references: ReadonlyArray<{sourceKey: string; atom: {id: string}; role: string}>;
  scenarioSlice: boolean; navigation: unknown; host: HTMLElement | null; contextualHost: HTMLElement | null; subject: EntityRef | null; onCatalogue: () => void;
}) {
  const authority = useMemo(() => readAuthority(session, population, q, evidence), [session, population, q, evidence]);
  const [localModel, setLocalModel] = useState(false);
  const [monitor, setMonitor] = useState(false);
  const input = useMemo(() => authority.reason ? null : ({
    sessionId: session.sessionId, generation: session.generation, events: controls.events, explicit,
    qualifiers: q, authority, questions: candidates,
  }), [session, controls.events, explicit, q, authority, navigation, localModel]);
  const ranking = useRanking(input, controls.guard);
  const reply = ranking?.reply;
  const [neural, setNeural] = useState<{ id: string; value: NeuralResult } | null>(null);
  useEffect(() => {
    const event = input?.events[input.events.length - 1];
    if (!reply?.intent || !event || !localModel) return;
    const abort = new AbortController();
    const id = reply.ticket.requestId;
    void rankLocal(id, event.signal, reply.intent, abort.signal).then(value => {
      if (!abort.signal.aborted) setNeural({ id, value });
    });
    return () => abort.abort();
  }, [reply, input, localModel]);
  const result = localModel && neural?.id === reply?.ticket.requestId ? neural?.value : undefined;
  const rankingRows = result?.rows ?? reply?.questions ?? [];
  const backend = result?.rows ? "Local MiniLM ONNX" : "BM25";
  const [review, setReview] = useState<{ requestId: string; id: string } | null>(null);
  const [reviewStatus, setReviewStatus] = useState("");
  const current = review && review.requestId === reply?.ticket.requestId ? review : null;
  const proposals = useMemo(() => explicit ? propose(authority, q) : [], [authority, explicit, q]);
  const preview = current && proposals.find(p => p.id === current.id);
  const reason = authority.reason ?? ranking?.error;
  const scopeIssue = (q.question === "projection" || q.question === "association" ? authority.resultIssue : undefined) ??
    (q.question === "association" ? authority.evidenceIssue : undefined);
  const ordered = result?.rows ? !!reply?.intent && rankingRows[0]?.score > rankingRows[1]?.score : reply?.diagnostic === "ordered";
  const questionIds = ordered ? rankingRows.map(r => r.id as EngineeringQuestion) : candidates;
  const attention = useContext(AttentionContext);
  const subjectIdentity = subject ? inspectionIdentity({kind:"entity", entity:subject}) : "";
  const lastEvent = controls.events[controls.events.length - 1];
  const suggested = contextualHost && subject && !reason && ordered && lastEvent?.identity === subjectIdentity ? questionIds[0] : null;
  const meaningful = suggested ? `${subjectIdentity}:${suggested}` : "";
  const consumedEvent = useRef<typeof lastEvent>(undefined);
  const previousMeaning = useRef("");
  useEffect(() => {
    if (!meaningful || !lastEvent || consumedEvent.current === lastEvent) return;
    consumedEvent.current = lastEvent;
    if (previousMeaning.current === meaningful) return;
    previousMeaning.current = meaningful;
    attention?.present({kind:"suggestion", identity:subjectIdentity, meaning:meaningful, origin:"user", trigger:String(lastEvent.sequence)});
  }, [meaningful, lastEvent, attention?.present]);
  const mark = useAttentionMark(subjectIdentity, "suggestion");
  return <>
    {contextualHost && suggested && createPortal(<div className="intelligent-context" {...mark}>
      <span className="intelligent-signature">✦ Suggested question</span>
      <p>{subject!.domain}:{subject!.id}</p>
      <button className="secondary-action" onClick={() => choose(suggested)}>{labels[suggested]}</button>
      <small>Local relevance, not readiness. Choosing a question retains Anchor and Scope.</small>
      <button className="secondary-action" onClick={onCatalogue}>All engineering questions</button>
    </div>, contextualHost)}
    {host && createPortal(<section className="question-advice" aria-label="Investigation assistance">
    <strong>Question suggestions</strong>
    <p>{reason ?? (ordered ? "Ordered by local relevance" : "No distinct suggestion")}</p>
    <div className="advice-questions">{[...questionIds,"execution" as const].map(id =>
      <button key={id} type="button" className="secondary-action" aria-pressed={explicit === id}
        onClick={() => choose(id)}>{labels[id]}<small>{id === "execution" ? "Unsupported" : authority.reason ? "Unavailable" :
          propose(authority, {...q, question:id}).some(p => p.scope.length === q.scope.length &&
            p.scope.every(k => q.scope.includes(k)) && p.resultSha256 === q.resultSha256 &&
            p.left === q.left && p.right === q.right) ? "Current bindings ready" : "Needs binding"}</small></button>)}</div>
    <details open={monitor} onToggle={event => setMonitor(event.currentTarget.open)}>
      <summary>Intelligence Monitor</summary>
      {monitor && <div className="intelligence-monitor">
        <label><input type="checkbox" checked={localModel} onChange={e => setLocalModel(e.target.checked)}/> Try configured local MiniLM</label>
        <p role="status">Backend · {reason ? "Unavailable" : backend}{localModel && !result?.rows &&
          ` · ${result?.status ?? (input?.events.length ? "waiting for local model" : "awaiting user signal")}`}</p>
        <p>Explicit choice · {explicit ?? "none"} · {ordered ? "suggestion available" : "abstaining"}</p>
        <p>Context · {controls.events.length} of 64 signals · {controls.events.slice(-4).map(e => e.signal).join(" / ") || "none"}</p>
        {reply && <><p>Relative intent scores</p>
          <dl>{intents.map((intent,i) => <div key={intent}><dt>{intent}</dt><dd>{reply.weights[i].toFixed(3)}</dd></div>)}</dl>
          <p>Raw question relevance · {backend}</p>
          <dl>{rankingRows.map(r => <div key={r.id}><dt>{r.id}</dt><dd>{r.score.toFixed(3)}</dd></div>)}</dl>
          <small>Generation {reply.ticket.generation} · revision {reply.ticket.revision} · {reply.scopes.length} eligible Scope proposals</small>
        </>}
      </div>}
    </details>
    <h3>Scope proposals</h3>
    <p>{!explicit ? "Choose a question explicitly to review a Scope." : explicit === "execution" ? "Unsupported execution query." :
      reason ?? scopeIssue ?? (!reply ? "Reading current context..." : !reply.scopes.length ? "No valid Scope. Check the Anchor, declarations, operands and exact producer bindings." :
      "Review a proposal before applying it.")} Coverage UNKNOWN · assessment UNAVAILABLE.</p>
    {!!reply?.scopes.length && scenarioSlice && <ScopeRecommendations ordered={reply.scopes} proposals={proposals}
      authority={authority} current={q} population={population} references={references} review={id => {
        setReviewStatus(""); setReview({requestId: reply.ticket.requestId, id});
      }}/>}
    {!!reply?.scopes.length && !scenarioSlice && <label>Review Scope proposal <select value={current?.id ?? ""} onChange={event =>
      (setReviewStatus(""), setReview({ requestId: reply.ticket.requestId, id: event.target.value }))}>
      <option value="">Choose candidate</option>{reply.scopes.map(({ id }, index) => {
        const p = proposals.find(candidate => candidate.id === id)!;
        return <option key={id} value={id}>{index + 1}. {p.scope.map(k => population.get(k)?.declaration.scenario?.name).join(" + ")}
          {p.resultSha256 && " · " + p.resultSha256.slice(0,12)}</option>;
      })}</select></label>}
    {review && !current && <p role="status">Scope review invalidated: the context changed. Review a current proposal again.</p>}
    {reviewStatus && <p role="status">{reviewStatus}</p>}
    {preview && !scenarioSlice && <div className="scope-preview">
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
    {preview && scenarioSlice && <ScopeReview session={session} population={population} current={q} proposal={preview} evidence={evidence} authority={authority}
      onCancel={() => {setReview(null);setReviewStatus("Review cancelled. Scope unchanged.");}}
      onApply={() => {
        const next = reviewedTransition(session, population, q, evidence, preview.id);
        if (next && current?.requestId === reply?.ticket.requestId && reply && controls.guard.current.accepts(reply.ticket)) {
          apply(next); setReviewStatus(`Scope applied by you: ${q.scope.length} to ${next.scope.length} selected ${next.scope.length === 1 ? "declaration" : "declarations"}. Admitted population unchanged.`);
        } else setReviewStatus("Scope review rejected: the bindings changed. Review a current proposal again.");
        setReview(null);
      }}/>}
  </section>, host)}
  </>;
}
