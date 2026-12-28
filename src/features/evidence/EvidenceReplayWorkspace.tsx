import { Identity, Inspector, Rail, Mark, jump, abbreviated } from "../presentation/Engineering";
import { familyForScenarioAtom } from "../presentation/familyMarkers";
import { ResultFacts } from "./ResultFacts";
import { FamilyLabel } from "../presentation/FamilyLabel";
import { useEffect, useState, useRef } from "react";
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

  const [picked, setPicked] = useState<{ manifest: string; id: string } | null>(null);
  const projection = selected?.projections.find((item) => item.resultSha256 === exact?.sha256);
  // Group only the subject matches already resolved by the read model, within this manifest.
  const groups = groupAssertions(selected?.directEvidence ?? [], projection?.evidence ?? [], model.scenarioEvidence);
  const inspected =
    (picked?.manifest === manifest?.sha256 && model.records.find((r) => r.id === picked?.id)) ||
    groups[0]?.record || exact?.evidence[0] || (!selected && !exact ? model.records[0] : undefined);
  const historical = model.pending.evidence || model.failedReads.evidence;
  const previous = useRef<HTMLElement | null>(null);
  function inspect(record: ReplayEvidenceRecord, source: HTMLElement) {
    previous.current = source;
    if (manifest) setPicked({ manifest: manifest.sha256, id: record.id });
    requestAnimationFrame(() => jump(document.querySelector<HTMLElement>(".eng-evidence .eng-inspector")));
  }
  function browse() {
    jump(document.getElementById("record-browser"));
  }

  return (
    <section className="evidence-workspace" aria-label="Evidence Replay">
      {failure && (
        <p role="alert" className="evidence-notice evidence-failure">
          {failure}
        </p>
      )}
      {manifest && historical && (
        <p className="eng-caution">
          Historical Evidence · refresh {model.pending.evidence ? "pending" : "failed"}. Reference states reflect
          the previous read.
        </p>
      )}
      <div className="eng-grid eng-evidence">
        <Rail title={scenario ? "Scenario atoms" : "Records"} current={selected?.atomId ?? inspected?.id ?? "Choose"}>
          {scenario && (model.failedReads.scenario || model.pending.scenario) &&
            <strong className="eng-caution">Prior Scenario · refresh {model.pending.scenario ? "pending" : "failed"}</strong>}
          {scenario ? (
            <>
              <details>
                <summary>
                  {scenario.id.replaceAll("_", " ")} · {abbreviated(scenario.sha256)}
                </summary>
                <code>
                  {scenario.id} · {scenario.sha256}
                </code>
              </details>
              <ol className="evidence-atoms">
                {model.atoms.map((atom) => {
                  const disposition = atom.projections.find(
                    (item) => item.resultSha256 === exact?.sha256,
                  )?.disposition;
                  return (
                    <li key={atom.atomId}>
                      <button
                        type="button"
                        aria-pressed={atom === selected}
                        className={atom === selected ? "is-active" : ""}
                        onClick={() => {
                          setSelectedAtomId(atom.atomId);
                          setPicked(null);
                        }}
                      >
                        <b>{atom.declarationPosition}</b>
                        <FamilyLabel family={familyForScenarioAtom(atom.kind)}>
                          {atom.kind.replaceAll("_", " ")}
                        </FamilyLabel>
                        <code>
                          {atom.atomId} · <span data-disposition={disposition}>{disposition ?? "unavailable"}</span>
                        </code>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </>
          ) : (
            <>
              <p>Scenario atoms unavailable. Results and records remain independently selectable.</p>
              {model.records.map(r => <button key={r.id} className="eng-choice"
                onClick={e => inspect(r,e.currentTarget)}>
                <strong className="eng-object"><Mark name="file"/>{r.id}</strong>
                <small>{r.reference?.status ?? "unavailable"}</small>
              </button>)}
            </>
          )}
        </Rail>
        <section className="eng-panel eng-stack evidence-layout">
          <header className="eng-line">
            <h1 id="evidence-title" tabIndex={-1}>Evidence investigation</h1>
            <strong>{exact?.origin.kind ?? "Independent browse"}</strong>
          </header>
          <div className="evidence-actions">
            <div className="eng-context">
              <strong>Result</strong>
              <div className="eng-stack">
                {!exact && <span>{selectedSha ? "Requested identity unavailable" : "No Result selected"}</span>}
                {model.results.map(r => (
                  <button type="button" className="secondary-action result-choice" key={r.sha256}
                    title={r.sha256} aria-pressed={r === exact} aria-disabled={!!busy}
                    onClick={() => { if (!busy) { setPicked(null); onSelect?.(r.sha256); } }}>
                    {r.adapterId}@{r.adapterVersion} · {r.operationId} · {abbreviated(r.sha256)}
                    {r.source.startsWith("Historical") && <span> · Historical</span>}
                  </button>
                ))}
              </div>
              <button type="button" className="secondary-action" disabled={busy !== null} onClick={onChooseResult}>
                {busy === "result" ? "Reading Result…" : "Load Integration Result"}
              </button>
            </div>
            <div className="eng-context">
              <strong>Evidence Set</strong>
              <span>{manifest ? manifest.id + " · SHA " + abbreviated(manifest.sha256) : "No manifest selected"}</span>
              <button type="button" className="primary-action" disabled={busy !== null} onClick={onChooseEvidence}>
                {busy === "evidence" ? "Reading Evidence…" : "Load Evidence Set"}
              </button>
            </div>
          </div>
          <div className="eng-line">
            {exact && <button className="eng-follow" onClick={()=>jump(document.getElementById("exact-observation"))}>
              <Mark name="inspect"/> Producer {exact.operationResult} · {exact.source}
            </button>}
            {manifest && <button className="secondary-action" onClick={browse}>Browse records ({manifest.recordCount})</button>}
          </div>
          {manifest && <small>{model.records.filter(r => r.reference?.status === "verified").length} references verified at last read
            {exact && <> · Explicit Result subjects · {subjectCount(exact.evidence)} · Mapping or artifact subjects · {subjectCount(exact.scopedEvidence)}</>}
          </small>}
          {!selected && (
            <div className="eng-stack">
              {exact ? <>
                <h2>Result without selected Scenario</h2>
                <p>{exact.mappings.length} explicit mappings · {exact.artifacts.length} artifacts · Scenario accounting · {exact.accounting}</p>
                <p>{exact.result.diagnostics.length} diagnostics · {exact.result.resolutions.length} resolutions</p>
                <button className="secondary-action" onClick={()=>jump(document.getElementById("exact-observation"))}>
                  Inspect producer details and explicit subjects
                </button>
              </> : <h2>Independent record browser</h2>}
              {!manifest && <p>Load an Evidence Set to inspect curator assertions independently of Results and Scenarios.</p>}
              {manifest && !model.records.length && <p>No records declared.</p>}
              {manifest && <button className="eng-follow" onClick={browse}>Review all authored subjects</button>}
            </div>
          )}
          {selected && scenario && (
            <>
              <h2>
                {selected.atomId} · {selected.kind.replaceAll("_", " ")}
              </h2>
              <div className="eng-cards">
                <section className="eng-receipt">
                  <strong className="eng-object"><Mark name="layers"/> DECLARED</strong>
                  {selected.references.map(({ entity }, i) => (
                    <div key={i} className="eng-identity">
                      <span>{entity.domain}</span><b className="eng-entity">{entity.id}</b>
                    </div>
                  ))}
                  {Object.entries(selected.declaration ?? {})
                    .filter(([, value]) => value === null || typeof value !== "object")
                    .map(([key, value]) => (
                      <span key={key}>
                        {key} · {JSON.stringify(value)}
                      </span>
                    ))}
                  <details>
                    <summary>Core declaration</summary>
                    <pre>{JSON.stringify(selected.declaration, null, 2)}</pre>
                  </details>
                </section>
                <div className="eng-receipt eng-projected">
                  <strong className="eng-object"><Mark name="link"/> PROJECTION</strong>
                  {projection ? (
                    <>
                      <strong data-disposition={projection.disposition}>
                        {projection.disposition} · {projection.availability}
                      </strong>
                      {projection.mappings.map((m) => (
                        <div key={m.id}>
                          <strong>{m.id}</strong>
                          {m.targets.map((t, i) => (
                            <div key={i} className="eng-target">
                              <small>{t.namespace} · {t.kind}</small><b>{t.id}</b>
                            </div>
                          ))}
                          {!m.targets.length && <span>No targets</span>}
                        </div>
                      ))}
                      {!projection.mappings.length && (
                        <span>
                          {projection.availability === "current" ? "0 explicit mappings" : "Mappings unavailable"}
                        </span>
                      )}
                      <details key={selected.atomId + projection.resultSha256} open={projection.disposition !== "projected"}>
                        <summary>Disposition reason</summary>
                        {projection.reason}
                      </details>
                    </>
                  ) : (
                    <span>Unavailable · select an exact Result</span>
                  )}
                </div>
              </div>
              {projection && (
                <article className="replay-lane">
                  <div className="eng-line">
                    <strong className="eng-object"><Mark name="file"/> {projection.artifacts.length > 0 && projection.artifacts.every(a=>a.status==="generated")
                      ? "Generated artifacts" : "Artifact relations"}</strong>
                    <ExactProjectionProvenance projection={projection} scenarioSha256={scenario.sha256} atomId={selected.atomId} />
                  </div>
                  {projection.mappings.length > 0 && <span>Explicit mapping IDs · {projection.mappings.map(m => m.id).join(", ")}</span>}
                  <div className="eng-cards">
                    {projection.artifacts.map((a) => (
                      <details key={a.id}>
                        <summary>
                          {a.id} · {a.status}
                        </summary>
                        Derived from · {a.derivedFromMappings.join(", ")}
                      </details>
                    ))}
                  </div>
                  {!projection.artifacts.length && (
                    <span>
                      {projection.availability === "current"
                        ? "0 explicit artifact relations"
                        : "Artifact relations unavailable"}
                    </span>
                  )}
                </article>
              )}
              <section className="direct-evidence">
                <strong className="eng-object"><Mark name="layers"/> Associated · independent curator assertions</strong>
                {!manifest ? <p>Load an Evidence Set to inspect associations.</p> :
                  !groups.length ? <p>No explicit subject for this atom, Scenario or projection.</p> :
                  groups.map(({record,direct,scoped,scenario:scenarioClaims}) => (
                    <button key={record.id} className="eng-choice eng-assertion"
                      aria-pressed={inspected?.id === record.id} onClick={e => inspect(record,e.currentTarget)}>
                      <strong>{record.id}</strong>
                      <span className={scoped.length ? "eng-scoped" : undefined}>
                        {historical ? "Historical" : "Reference"} · {record.reference?.status ?? "unavailable"}
                      </span>
                      <span className="eng-subjects">
                        {direct.map(({state},i) => <span key={i}>Direct atom · {selected.atomId} · {state}</span>)}
                        {scoped.map(({subject,state},i) => <span key={i} data-scope="projection">
                          {subject.type === "integration_mapping" ? "Scoped mapping · " + subject.mappingId :
                            subject.type === "integration_artifact" ? "Scoped artifact · " + subject.artifactId :
                            subject.type} · {state}
                        </span>)}
                        {scenarioClaims.map(({state},i) => <span key={i}>Scenario · {state}</span>)}
                      </span>
                    </button>
                  ))}
                {manifest && !selected.directEvidence.length && <small>No direct atom subject in loaded records</small>}
                {manifest && !projection?.evidence.length && <small>No explicit mapping or artifact subject for this selection</small>}
              </section>
            </>
          )}
          <small>Runtime observation unavailable · Verification verdict unavailable</small>
        </section>
        <Inspector title={inspected?.id ?? "No record selected"}>
          {manifest && inspected ? (
            <>
              <div className="eng-line">
                <button className="eng-follow" onClick={() => {
                  const from = previous.current;
                  jump(from?.isConnected && from.offsetWidth ? from : document.getElementById("evidence-title"));
                }}><Mark name="back"/> Return to selection</button>
                <small>{groups.some(g => g.record.id === inspected.id) ? "Matched subject" : "Independent record"}</small>
              </div>
              <Identity label="Curator" value={manifest.curator} />
              <Identity label="Manifest SHA-256" value={manifest.sha256} />
              <Identity label="Reference SHA-256" value={inspected.sha256} />
              <strong>
                {historical ? "Historical" : "Last read"} · {inspected.reference?.status ?? "unavailable"}
              </strong>
              {inspected.subjects.map(({ subject, state }, i) =>
                subject.type === "integration_result" ? (
                  <Identity key={i} label={"Explicit Result subject · " + state} value={subject.resultSha256} />
                ) : null,
              )}
              <strong>{inspected.subjects.length} authored subjects</strong>
              {summarizeSubjects(inspected.subjects).map((item) => (
                <div className="eng-subject-count" key={item.key}>
                  <b>{item.count}</b><span>{item.type.replaceAll("_"," ")}</span><small>{item.state}</small>
                </div>
              ))}
              <EvidenceRecord key={manifest.sha256 + ":" + inspected.id} record={inspected} />
              <small>Digest checks establish byte integrity only. Subjects are independent.</small>
            </>
          ) : (
            <>
              {exact && <><Identity label={exact.origin.kind} value={exact.sha256} />
                <Identity label="Operation" value={exact.operationId}/>
                <Identity label="Producer outcome" value={exact.operationResult}/></>}
              <p>{manifest ? "Browse records to inspect independent assertions." : "Load a curator manifest to inspect its records."}</p>
              {manifest && <button className="secondary-action" onClick={browse}>Browse all records</button>}
            </>
          )}
        </Inspector>
      </div>
      <p className="evidence-boundary">
        Load or select a file to establish a new identity. Retry and relocation preserve the original SHA-256.
        Replay does not execute the target.
      </p>
      {model.results.length > 0 && (
        <section className="direct-evidence">
          <h2>
            <FamilyLabel family="result">Independent Result identities</FamilyLabel>
          </h2>
          <p>Retained observations · integrity at read time only. Operation status is not a runtime verdict.</p>
          {exact ? (
            <article className="exact-result" id="exact-observation" tabIndex={-1} key={exact.sha256}>
              <p>
                {exact.source} · {exact.locator}
              </p>
              <code>Observed SHA-256 · {exact.sha256}</code>
              <ResultFacts result={exact.result} origin={exact.origin} />
              <p>
                Scenario accounting · {exact.accounting} {exact.accountingReason} · Dispositions do not measure
                coverage.
              </p>
              {!manifest && <p>No manifest loaded. Counts reflect loaded records only.</p>}
              <h3>Explicit Result subjects · {subjectCount(exact.evidence)}</h3>
              {exact.evidence.map((r) => (
                <EvidenceRecord key={r.id} record={r} />
              ))}
              <h3>Mapping or artifact subjects · {subjectCount(exact.scopedEvidence)}</h3>
              {exact.scopedEvidence.map((r) => (
                <EvidenceRecord key={r.id} record={r} />
              ))}
              <details>
                <summary>Producer statements</summary>
                <pre>{JSON.stringify(exact.producerStatements, null, 2)}</pre>
              </details>
            </article>
          ) : (
            <p>Select an exact retained identity to inspect it.</p>
          )}
        </section>
      )}
      {manifest && (
        <section className="direct-evidence">
          <h2>
            <FamilyLabel family="evidence">Retained Evidence Set</FamilyLabel> · {manifest.id}
          </h2>
          <p>
            {model.pending.evidence
              ? "Historical · refresh pending"
              : model.failedReads.evidence
                ? "Historical · refresh failed"
                : "Manifest checked at last read"}{" "}
            · Curator {manifest.curator}
          </p>
          <code>
            {manifest.locator} · SHA-256 {manifest.sha256}
          </code>
          <p>
            OBSERVED meaning and verdicts remain producer-owned. Co-membership does not establish pairwise
            relations.
          </p>
          <h3 id="record-browser" tabIndex={-1}>
            Browse records · all authored subjects
          </h3>
          {model.records.map((r) => (
            <div key={r.id}>
              <button
                className="secondary-action"
                aria-pressed={r.id === inspected?.id}
                onClick={e => inspect(r,e.currentTarget)}
              >
                Inspect {r.id}
              </button>
              <EvidenceRecord record={r} />
            </div>
          ))}
        </section>
      )}
    </section>
  );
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



// Record IDs are local to the single loaded Evidence Set. Never compare reference digests.
export function groupAssertions(direct: ReplayEvidenceRecord[], scoped: ReplayEvidenceRecord[], scenario: ReplayEvidenceRecord[]) {
  type Claims = ReplayEvidenceRecord["matchedSubjects"];
  const groups = new Map<string,{record:ReplayEvidenceRecord; direct:Claims; scoped:Claims; scenario:Claims}>();
  for (const [kind, records] of [["direct",direct],["scoped",scoped],["scenario",scenario]] as const) {
    for (const record of records) {
      const group = groups.get(record.id) ?? {record, direct:[], scoped:[], scenario:[]};
      group[kind] = record.matchedSubjects;
      groups.set(record.id,group);
    }
  }
  return [...groups.values()];
}

function subjectCount(records: ReplayEvidenceRecord[]) {
  return records.reduce((sum, record) => sum + record.matchedSubjects.length, 0);
}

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
