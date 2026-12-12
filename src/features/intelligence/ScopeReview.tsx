import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { MissionSession } from "../../mission/MissionSession";
import type { EvidenceUnderstandingModel } from "../../convergence/evidenceUnderstanding";
import { evaluateInvestigation, type Investigation, type Population } from "../investigation/investigationModel";
import type { Authority, Proposal } from "./planner";

// A projection of the native proposal and evaluator, never a second Scope owner.
export function ScopeReview({session, population, current, proposal, evidence, authority, onCancel, onApply}: {
  session: MissionSession; population: Population; current: Investigation; proposal: Proposal;
  evidence: EvidenceUnderstandingModel; authority: Authority; onCancel: () => void; onApply: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    return () => {
      dialog.current?.close();
      if (opener?.isConnected) opener.focus({preventScroll:true});
    };
  }, []);
  const answer = evaluateInvestigation(session, population, {...current, ...proposal}, evidence);
  const nativeReady = answer.disposition === "AVAILABLE";
  const count = (n: number) => n + (n === 1 ? " selected declaration" : " selected declarations");
  const disposition = (key: string) => !proposal.scope.includes(key) ? "Removed" :
    current.scope.includes(key) ? "Retained" : "Added";
  const declarationList = (keys: string[]) => <ul>{keys.map(key => <li key={key}>
    <span className="scope-membership" data-change={disposition(key)}>{disposition(key)}</span>
    <strong>{population.get(key)?.declaration.scenario?.name ?? "Unavailable declaration"}</strong>
    <small>{population.get(key)?.declaration.source.scenarioSha256?.slice(0,12)}</small>
  </li>)}</ul>;
  return createPortal(<dialog className="scope-preview scope-review-dialog" ref={dialog} aria-labelledby="scope-review-title"
    onCancel={event => {event.preventDefault();onCancel();}}>
    <header><div><span className="intelligent-signature">✦ Proposed by assistance · decided by you</span>
      <h2 id="scope-review-title">Review proposed Scope</h2></div>
      <button className="secondary-action" aria-label="Close Scope review" onClick={onCancel}>×</button></header>
    <p className="scope-review-summary">{current.scope.length} currently selected → {proposal.scope.length} proposed</p>
    <div className="scope-review-columns">
      <section><h3>Current Scope</h3><p>{count(current.scope.length)}</p>{declarationList(current.scope)}</section>
      <section className="scope-proposed"><h3>Proposed Scope</h3><p>{count(proposal.scope.length)}</p>{declarationList(proposal.scope)}</section>
    </div>
    <section className="scope-rationale"><h3>Why this is eligible</h3>
      <p>Eligibility uses the current Anchor, declarations and available bindings.</p>
      <p><strong>{answer.disposition}</strong> · {population.size} admitted {population.size === 1 ? "declaration" : "declarations"}, unchanged by this proposal.</p>
      {current.question === "participation" && <>
        <p>Exact Anchor: <strong>{current.anchor?.domain}:{current.anchor?.id}</strong></p>
        {answer.participation.length ? <ul>{answer.participation.map((row,i) => <li key={i}>
          {row.atom.id} · {row.role} · {row.model.scenario?.name}
        </li>)}</ul> : <p>No exact references in the proposed selected observations. This is not mission-wide absence.</p>}
      </>}
      {current.question === "compare" && <p>Two distinct declared sources, with explicit ordered operands. No semantic atom correspondence is inferred.</p>}
      {proposal.resultSha256 && <p>Exact Result <code>{proposal.resultSha256}</code></p>}
      {current.question === "association" && <p>Evidence Set <code>{evidence.evidenceSet?.sha256}</code>Association does not assess execution.</p>}
      <p>Coverage UNKNOWN · assessment UNAVAILABLE.</p>
    </section>
    <details className="scope-source-details"><summary>Source details and available bindings</summary>
      {[...new Set([...proposal.scope, ...current.scope])].map((key,i) => {
        const observation = population.get(key), admitted = authority.declarations.find(d=>d.key===key);
        return <section key={key}>
          <h3>{current.question === "compare" && i < proposal.scope.length ? (i ? "Right operand" : "Left operand") : "Declared source"} · {disposition(key)}</h3>
          <p>{observation?.declaration.scenario?.name}</p>
          <dl><dt>Source file</dt><dd><code>{observation?.targetPath}</code></dd>
            <dt>Scenario identity</dt><dd><code>{observation?.declaration.scenario?.id}</code></dd>
            <dt>Source SHA-256</dt><dd><code>{observation?.declaration.source.scenarioSha256}</code></dd>
            <dt>Session / generation</dt><dd>{observation?.membership.sessionId} / {observation?.membership.generation}</dd>
            <dt>Admitted observation key</dt><dd><code>{key}</code></dd>
          </dl>
          {admitted?.results.length ? admitted.results.map(result => <p key={result.sha256}>Available Result <code>{result.sha256}</code>Verified association: {result.associated ? "available" : "unavailable"}</p>) : <p>No eligible retained Result binding for this declaration.</p>}
        </section>;
      })}
    </details>
    <footer><p>The current Scope remains active until Apply. Anchor, question, admitted population and authored graph stay unchanged.</p>
      <div><button className="secondary-action" onClick={onCancel}>Cancel</button>
        <button className="primary-action" disabled={!nativeReady} onClick={onApply}>Apply reviewed Scope</button></div></footer>
  </dialog>, document.body);
}
