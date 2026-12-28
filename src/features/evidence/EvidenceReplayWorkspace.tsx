import { Identity, Inspector, abbreviated } from "../presentation/Engineering";
import { familyForScenarioAtom } from "../presentation/familyMarkers";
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

  const [picked, setPicked] = useState<{ manifest: string; id: string } | null>(null);
  const projection = selected?.projections.find((item) => item.resultSha256 === exact?.sha256);
  const inspected =
    (picked?.manifest === manifest?.sha256 && model.records.find((r) => r.id === picked?.id)) ||
    selected?.directEvidence[0] ||
    projection?.evidence[0] ||
    exact?.evidence[0] ||
    model.records[0];
  const historical = model.pending.evidence || model.failedReads.evidence;
  function inspect(record: ReplayEvidenceRecord) {
    if (manifest) setPicked({ manifest: manifest.sha256, id: record.id });
  }
  function browse() {
    const panel = document.getElementById("record-browser");
    panel?.focus();
    panel?.scrollIntoView({ block: "start" });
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
        <aside className="eng-panel eng-stack">
          <h2>Scenario atoms</h2>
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
                        <span>{atom.declarationPosition}</span>
                        <FamilyLabel family={familyForScenarioAtom(atom.kind)}>
                          {atom.kind.replaceAll("_", " ")}
                        </FamilyLabel>
                        <code>
                          {atom.atomId} · {disposition ?? "unavailable"}
                        </code>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </>
          ) : (
            <p>Scenario atoms unavailable. Results and records remain independently selectable.</p>
          )}
        </aside>
        <section className="eng-panel eng-stack evidence-layout">
          <header className="eng-line">
            <h1>Evidence investigation</h1>
            <strong>{exact?.origin.kind ?? "Independent browse"}</strong>
          </header>
          <div className="evidence-actions">
            <div className="eng-line">
              <span>Result · {exact ? abbreviated(exact.sha256) : "not selected"}</span>
              <button type="button" className="secondary-action" disabled={busy !== null} onClick={onChooseResult}>
                {busy === "result" ? "Reading Result…" : "Load Integration Result"}
              </button>
            </div>
            <div className="eng-line">
              <span>Evidence Set · {manifest ? abbreviated(manifest.sha256) : "not selected"}</span>
              <button type="button" className="primary-action" disabled={busy !== null} onClick={onChooseEvidence}>
                {busy === "evidence" ? "Reading Evidence…" : "Load Evidence Set"}
              </button>
            </div>
          </div>
          {model.results.map((r) => (
            <button
              type="button"
              className="secondary-action result-choice"
              key={r.sha256}
              title={r.sha256}
              aria-pressed={r === exact}
              aria-disabled={!!busy}
              onClick={() => {
                if (!busy) onSelect?.(r.sha256);
              }}
            >
              {r.adapterId}@{r.adapterVersion} · {r.operationId} · {abbreviated(r.sha256)}
              {r.source.startsWith("Historical") && <span> · Historical</span>}
            </button>
          ))}
          {exact && (
            <small>
              {exact.source} · Producer {exact.operationResult} ·{" "}
              {manifest
                ? "Explicit Result subjects · " +
                  subjectCount(exact.evidence) +
                  " · Mapping or artifact subjects · " +
                  subjectCount(exact.scopedEvidence)
                : "Evidence Set unavailable"}
            </small>
          )}
          {manifest && (
            <div className="eng-line">
              <span>
                {manifest.id} · {model.records.filter((r) => r.reference?.status === "verified").length} references
                verified at last read
              </span>
              <button className="secondary-action" onClick={browse}>
                Browse records ({manifest.recordCount})
              </button>
            </div>
          )}
          {selected && scenario && (
            <>
              <h2>
                {selected.atomId} · {selected.kind.replaceAll("_", " ")}
              </h2>
              <div className="eng-cards">
                <section className="eng-receipt">
                  <strong>DECLARED</strong>
                  {selected.references.map(({ entity }, i) => (
                    <Identity key={i} label={entity.domain} value={entity.id} />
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
                  <strong>PROJECTED</strong>
                  {projection ? (
                    <>
                      <span>
                        {projection.disposition} · {projection.availability}
                      </span>
                      {projection.mappings.map((m) => (
                        <div key={m.id}>
                          <strong>{m.id}</strong>
                          {m.targets.map((t, i) => (
                            <div key={i}>
                              {t.namespace} · {t.kind} · {t.id}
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
                      <details>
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
                  <strong>Artifact relations · explicit mapping IDs</strong>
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
                  {projection.evidence.map((r) => (
                    <button key={r.id} className="eng-choice" onClick={() => inspect(r)}>
                      {r.id} · {r.reference?.status ?? "unavailable"}
                      {r.matchedSubjects.map(({ subject, state }, i) => (
                        <span key={i}>
                          {subject.type === "integration_mapping"
                            ? "Scoped mapping · " + subject.mappingId
                            : subject.type === "integration_artifact"
                              ? "Scoped artifact · " + subject.artifactId
                              : subject.type}{" "}
                          · {state}
                        </span>
                      ))}
                    </button>
                  ))}
                  {!projection.evidence.length && <small>No explicit mapping or artifact subject</small>}
                  <ExactProjectionProvenance
                    projection={projection}
                    scenarioSha256={scenario.sha256}
                    atomId={selected.atomId}
                  />
                </article>
              )}
              <div className="direct-evidence">
                <strong>Associated · independent curator assertions</strong>
                {selected.directEvidence.map((r) => (
                  <button key={r.id} className="eng-choice" onClick={() => inspect(r)}>
                    Direct atom · {selected.atomId} · {r.id} · {r.reference?.status ?? "unavailable"}
                  </button>
                ))}
                {!selected.directEvidence.length && <p>No direct atom subject in loaded records</p>}
                {model.scenarioEvidence.map((r) => (
                  <button key={r.id} className="eng-choice" onClick={() => inspect(r)}>
                    Scenario · {r.id}
                  </button>
                ))}
              </div>
            </>
          )}
          <small>Runtime observation unavailable · Verification verdict unavailable</small>
        </section>
        <Inspector title={inspected?.id ?? "No record selected"}>
          {manifest && inspected ? (
            <>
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
                <span key={item.key}>
                  {item.count} · {item.type} · {item.state}
                </span>
              ))}
              <EvidenceRecord key={manifest.sha256 + ":" + inspected.id} record={inspected} />
              <small>Digest checks establish byte integrity only. Subjects are independent.</small>
            </>
          ) : (
            <p>Load a curator manifest to inspect its records.</p>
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
            <article className="exact-result" key={exact.sha256}>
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
                onClick={() => {
                  inspect(r);
                  const inspector = document.querySelector<HTMLElement>(".eng-evidence .eng-inspector");
                  inspector?.focus();
                  inspector?.scrollIntoView({ block: "start" });
                }}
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
