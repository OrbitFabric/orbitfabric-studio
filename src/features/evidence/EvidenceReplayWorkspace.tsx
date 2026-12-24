import { ResultFacts } from "./ResultFacts";
import { FamilyLabel } from "../presentation/FamilyLabel";
import { useEffect, useState } from "react";
import type { EvidenceUnderstandingModel, ReplayEvidenceRecord, ReplayProjection } from "../../convergence/evidenceUnderstanding";

export function EvidenceReplayWorkspace({
  model,
  busy,
  failure,
  selectedSha,
  onSelect,
  onChooseResult,
  onChooseEvidence,
}: {
  model: EvidenceUnderstandingModel;
  busy: string | null;
  failure: string | null;
  selectedSha?: string;
  onSelect?: (sha:string)=>void;
  onChooseResult: () => void;
  onChooseEvidence: () => void;
}) {
  const [selectedAtomId, setSelectedAtomId] = useState<string | null>(null);
  useEffect(() => {
    if (!selectedAtomId || !model.atoms.some((atom) => atom.atomId === selectedAtomId)) {
      setSelectedAtomId(model.atoms[0]?.atomId ?? null);
    }
  }, [model.atoms, selectedAtomId]);
  const selected = model.atoms.find((atom) => atom.atomId === selectedAtomId) ?? null;
  const scenario = model.scenario;
  const exact = model.results.find(r=>r.sha256===selectedSha);
  const manifest = model.evidenceSet;

  return <section className="evidence-workspace" aria-label="Evidence Replay">
    <header className="evidence-toolbar">
      <div><p className="eyebrow">Evidence</p><h1>Deterministic replay</h1></div>
      <div className="evidence-actions">
        <button type="button" className="secondary-action" disabled={busy !== null} onClick={onChooseResult}>{busy === "result" ? "Reading Result…" : "Load Integration Result"}</button>
        <button type="button" className="primary-action" disabled={busy !== null} onClick={onChooseEvidence}>{busy === "evidence" ? "Reading Evidence…" : "Load Evidence Set"}</button>
      </div>
    </header>
    <p className="evidence-boundary">Load or select a file to establish a new identity. Retry and relocation preserve the original SHA-256. It does not re-execute, simulate, infer timing or invent causality.</p>
    {failure ? <p role="alert" className="evidence-notice evidence-failure">{failure}</p> : null}
    {manifest && (model.pending.evidence || model.failedReads.evidence) &&
      <p className="evidence-boundary">Historical Evidence · all record and reference states below reflect the previous read.</p>}
    {model.results.length>0 && <section className="direct-evidence">
      <h2><FamilyLabel family="result">Independent Result identities</FamilyLabel></h2>
      <p>Retained observations · integrity at read time only. Operation status is not a runtime verdict.</p>
      {model.results.map(r=><button type="button" className="secondary-action result-choice" key={r.sha256}
        aria-pressed={r===exact} aria-disabled={!!busy} onClick={()=>{if (!busy) onSelect?.(r.sha256);}}>
        {r.adapterId}@{r.adapterVersion} · {r.operationId} · {r.sha256}
        {r.source.startsWith("Historical") && <span> · Historical</span>}
      </button>)}
      {exact ? <article className="exact-result" key={exact.sha256}>
        <p>{exact.source} · {exact.locator}</p>
        <code>Observed SHA-256 · {exact.sha256}</code>
        <ResultFacts result={exact.result} origin={exact.origin}/>
        <p>Scenario accounting · {exact.accounting} {exact.accountingReason} · Dispositions do not measure coverage.</p>
        <h3>Explicit Result subjects · {exact.evidence.length}</h3>
        {exact.evidence.map(r=><EvidenceRecord key={r.id} record={r}/>)}
        <h3>Mapping or artifact subjects · {exact.scopedEvidence.length}</h3>
        {exact.scopedEvidence.map(r=><EvidenceRecord key={r.id} record={r}/>)}
        <details><summary>Producer statements</summary><pre>{JSON.stringify(exact.producerStatements,null,2)}</pre></details>
      </article> : <p>Select an exact retained identity to inspect it.</p>}
    </section>}
    {manifest && <section className="direct-evidence">
      <h2><FamilyLabel family="evidence">Retained Evidence Set</FamilyLabel> · {manifest.id}</h2>
      <p>{model.pending.evidence ? "Historical · refresh pending" : model.failedReads.evidence ? "Historical · refresh failed" : "Manifest checked at last read"} · Curator {manifest.curator}</p>
      <code>{manifest.locator} · SHA-256 {manifest.sha256}</code>
      <p>OBSERVED meaning and verdicts remain producer-owned. Co-membership does not establish pairwise relations.</p>
      {model.records.map(r=><EvidenceRecord key={r.id} record={r}/>)}
    </section>}
    {!scenario ? <div className="evidence-empty"><h2>Scenario atoms unavailable</h2><p>Load a Scenario to examine atom dispositions. Independent Results remain inspectable.</p></div> : <>
      <section className="evidence-summary">
        <div><small>DECLARED</small><strong>{scenario.id}</strong><code title={scenario.sha256}>{shortSha(scenario.sha256)}</code></div>
        <div><small>RESULTS</small><strong>{model.results.length}</strong><span>{model.results.length ? "exact identities loaded" : "unavailable"}</span></div>
        <div><small>EVIDENCE SET</small><strong>{model.evidenceSet?.id ?? "unavailable"}</strong><span>{model.evidenceSet ? `${model.evidenceSet.recordCount} retained records` : "no curator manifest loaded"}</span></div>
      </section>
      <div className="evidence-layout">
        <aside><h2>Scenario atoms</h2><ol className="evidence-atoms">{model.atoms.map((atom) => <li key={atom.atomId}><button type="button" className={atom.atomId === selectedAtomId ? "is-active" : ""} onClick={() => setSelectedAtomId(atom.atomId)}><span>{atom.declarationPosition}</span><strong>{atom.kind}</strong><code>{atom.atomId}</code></button></li>)}</ol></aside>
        <section>{selected ? <>
          <header className="replay-heading"><span>DECLARED</span><h2>{selected.kind}</h2><code>{selected.atomId}</code></header>
          <details><summary>Core declaration · expected intent, not observation</summary><pre>{JSON.stringify(selected.declaration, null, 2)}</pre></details>
          {!selected.projections.length ? <p className="evidence-empty">Projection disposition unavailable: no Integration Result is loaded.</p> : null}
          {selected.projections.map((projection) => <article className="replay-lane" key={projection.resultSha256}>
            <div className="replay-stage"><small>PROJECTED</small><strong>{projection.disposition}</strong><span className={`evidence-state ${projection.availability}`}>{projection.availability}</span><p>{projection.reason}</p><code>{projection.integrationId} · {projection.operationId}</code></div>
            <div className="replay-stage"><small>PRODUCER MAPPING IDS</small>{projection.mappings.length ? projection.mappings.map((mapping) => <div key={mapping.id}><code>{mapping.id}</code><p>{mapping.targets.length} explicit downstream path{mapping.targets.length === 1 ? "" : "s"}</p>{mapping.targets.map((target, index) => <code key={`${mapping.id}:${index}`}>{target.namespace} · {target.kind} · {target.id}</code>)}</div>) : <strong>{projection.availability === "current" ? "Producer declared [] · 0 downstream paths" : "unavailable"}</strong>}</div>
            <div className="replay-stage"><small>RESULT ARTIFACT RELATIONS</small>{projection.artifacts.length ? projection.artifacts.map((artifact) => <code key={artifact.id}>{artifact.id} · {artifact.status}</code>) : <strong>{projection.availability === "current" ? "0 explicit artifact relations" : "unavailable"}</strong>}</div>
            <div className="replay-stage"><small>CURATOR-LINKED EVIDENCE</small>{projection.evidence.length ? projection.evidence.map((record) => <EvidenceRecord key={record.id} record={record} />) : <strong>No explicit mapping or artifact subject</strong>}</div>
            <ExactProjectionProvenance projection={projection} scenarioSha256={scenario.sha256} atomId={selected.atomId} />
          </article>)}
          {selected.directEvidence.length ? <section className="direct-evidence"><h3>Curator-linked atom evidence</h3><p>These subjects identify this exact atom. They do not assert an edge to any Result, mapping or artifact.</p>{selected.directEvidence.map((record) => <EvidenceRecord key={record.id} record={record} />)}</section> : null}
        </> : null}</section>
      </div>
    </>}
  </section>;
}

export function ExactProjectionProvenance({
  projection,
  scenarioSha256,
  atomId,
}: {
  projection: ReplayProjection;
  scenarioSha256: string;
  atomId: string;
}) {
  const hasExactAtomAccounting = projection.accountingArtifact !== null && projection.disposition !== "unavailable";

  return <details><summary>Exact provenance</summary><dl>
    <div><dt>Result SHA-256</dt><dd><code>{projection.resultSha256}</code></dd></div>
    {hasExactAtomAccounting ? <>
      <div><dt>Scenario SHA-256</dt><dd><code>{scenarioSha256}</code></dd></div>
      <div><dt>Atom id</dt><dd><code>{atomId}</code></dd></div>
    </> : null}
    {projection.accountingArtifact ? <>
      <div><dt>Accounting artifact id</dt><dd><code>{projection.accountingArtifact.id}</code></dd></div>
      <div><dt>Accounting SHA-256</dt><dd><code>{projection.accountingArtifact.sha256}</code></dd></div>
    </> : null}
    <div><dt>Adapter</dt><dd>{projection.adapterId}@{projection.adapterVersion}</dd></div>
  </dl></details>;
}

function shortSha(value: string): string { return `${value.slice(0, 12)}…`; }

function EvidenceRecord({ record }: { record: ReplayEvidenceRecord }) {
  const matchedSubjectSummary = summarizeSubjects(record.matchedSubjects);
  const subjectSummary = summarizeSubjects(record.subjects);
  return <details className="evidence-record"><summary>{record.id} · {record.reference?.status ?? "unavailable"}</summary>
    <p>{record.producerId} · {record.kind}</p>
    <dl className="evidence-reference"><div><dt>SHA-256</dt><dd><code>{record.sha256}</code></dd></div><div><dt>Path</dt><dd><code>{record.path}</code></dd></div></dl>
    <p>Generic observation / verdict interpretation: unavailable.</p>
    {record.reference?.sha256 && <code>Observed SHA-256 · {record.reference.sha256}</code>}
    <h4>Explicit subjects matching this view</h4>
    <div className="evidence-subject-summary" aria-label="Matching subject summary">{matchedSubjectSummary.map((item) => <span key={item.key}><code>{item.type}</code><span className={`evidence-state ${item.state}`}>{item.state}</span><strong>{item.count}</strong></span>)}</div>
    <details><summary>Full exact matching subject details · {record.matchedSubjects.length}</summary>
      {record.matchedSubjects.map((subject, index) => <div key={index}><span className={`evidence-state ${subject.state}`}>{subject.state}</span><pre>{JSON.stringify(subject.subject, null, 2)}</pre><p>{subject.reason}</p></div>)}
    </details>
    <h4>All curator-authored subjects (independent assertions)</h4>
    <div className="evidence-subject-summary" aria-label="Curator-authored subject summary">{subjectSummary.map((item) => <span key={item.key}><code>{item.type}</code><span className={`evidence-state ${item.state}`}>{item.state}</span><strong>{item.count}</strong></span>)}</div>
    {record.subjects.map(({subject,state,reason},i)=><div className="replay-stage" key={i}>
      <strong>{subject.type} · {state}</strong>
      {Object.entries(subject).filter(([key])=>key!=="type").map(([key,value])=><code key={key}>{key} · {value}</code>)}
      <span>{reason}</span></div>)}
    <details><summary>Full exact curator-authored subject JSON · {record.subjects.length}</summary>
      <pre>{JSON.stringify(record.subjects, null, 2)}</pre>
    </details>
    {record.reference?.reason ? <p>{record.reference.reason}</p> : null}
    {record.reference?.status === "verified" && record.reference.text !== null ? <details><summary>Digest-verified producer bytes · unclassified content</summary><pre>{record.reference.text}</pre></details> : <p>Text preview unavailable; byte availability is independent of subject correlation.</p>}
  </details>;
}

function summarizeSubjects(subjects: ReplayEvidenceRecord["subjects"]) {
  const counts = new Map<string, { key: string; type: string; state: string; count: number }>();
  for (const item of subjects) {
    const type = item.subject.type;
    const key = `${type}:${item.state}`;
    const current = counts.get(key);
    counts.set(key, { key, type, state: item.state, count: (current?.count ?? 0) + 1 });
  }
  return [...counts.values()].sort((left, right) => left.type.localeCompare(right.type) || left.state.localeCompare(right.state));
}
