import { useEffect, useState, type ReactNode } from "react";
import type {
  IntegrationBundleRead,
  IntegrationProfileFreshnessAssessment,
  IntegrationResult,
} from "../../integrations/contracts";
import type { IntegrationGateway } from "../../integrations/IntegrationGateway";
import type { ResultOrigin } from "../../convergence/resultReference";
import {
  parseAndValidateScenarioAccounting,
  SCENARIO_ACCOUNTING_KIND,
} from "../../convergence/scenarioProjectionAccounting";
import { abbreviated, Identity, Inspector } from "../presentation/Engineering";
import { FamilyLabel } from "../presentation/FamilyLabel";
import { ProducerDetails } from "../evidence/ResultFacts";

interface Props {
  result: IntegrationResult;
  bundle: IntegrationBundleRead;
  sha256: string;
  origin: ResultOrigin;
  gateway: IntegrationGateway;
  freshness: IntegrationProfileFreshnessAssessment;
  handoff: ReactNode;
}

async function accountingSummary({ result, bundle, sha256, gateway }: Props) {
  const candidates = result.artifacts.filter((a) => a.kind === SCENARIO_ACCOUNTING_KIND);
  if (!candidates.length) return "Unavailable · no accounting artifact";
  if (candidates.length !== 1) return "Unresolved · ambiguous accounting";
  const [a] = candidates;
  if (!a.path || !a.sha256 || !gateway.readRetainedReference) return "Unavailable · incomplete reference";
  const read = await gateway.readRetainedReference({
    parentPath: bundle.resultPath,
    parentSha256: sha256,
    relativePath: a.path,
    expectedSha256: a.sha256,
  });
  if (read.status !== "verified") return read.status + " · " + (read.reason ?? "unavailable");
  if (!read.path || read.text === null) return "Unavailable · unreadable accounting";
  const { accounting } = await parseAndValidateScenarioAccounting(read.text, a, result, read.path, sha256);
  const counts = new Map<string, number>();
  for (const { disposition } of accounting.records) counts.set(disposition, (counts.get(disposition) ?? 0) + 1);
  return [
    accounting.completeness,
    accounting.records.length + " records",
    ...Array.from(counts, ([k, n]) => n + " " + k),
  ].join(" · ");
}

export function ResultInspection(props: Props) {
  const { result, bundle, sha256, origin, freshness, gateway, handoff } = props;
  const [accounting, setAccounting] = useState("Pending");
  useEffect(() => {
    let current = true;
    setAccounting("Pending");
    accountingSummary(props).then(
      (value) => {
        if (current) setAccounting(value);
      },
      (error) => {
        if (current) setAccounting("Failed · " + String(error));
      },
    );
    return () => {
      current = false;
    };
  }, [bundle, sha256, result, gateway]);

  const { mappings, artifacts } = result;
  const [selection, select] = useState({ facet: mappings.length ? "mapping" : "artifact", index: 0 });
  const mapping = selection.facet === "mapping" ? mappings[selection.index] : undefined;
  const artifact = selection.facet === "artifact" ? artifacts[selection.index] : undefined;
  const checks = new Map(bundle.artifactChecks.map((c) => [c.artifactId, c]));
  const check = artifact && checks.get(artifact.id);
  function reveal(id: string) {
    const target = document.getElementById(id);
    if (target instanceof HTMLDetailsElement) target.open = true;
    target?.focus();
    target?.scrollIntoView({ block: "start" });
  }
  return (
    <section className="eng-grid eng-result" aria-label="Result inspection">
      <aside className="eng-panel eng-stack">
        <h2>Result</h2>
        <div className="eng-receipt">
          <FamilyLabel family="result">{origin.kind}</FamilyLabel>
          <strong>
            {result.adapter.id} · {result.adapter.version}
          </strong>
          <code>{abbreviated(sha256)}</code>
        </div>
        <Identity label="Operation" value={result.operation.id} />
        <Identity label="Instance" value={"instanceId" in origin ? origin.instanceId : "Unknown"} />
        <button className="eng-choice" onClick={() => reveal("declared-mappings")}>
          Mappings · {mappings.length}
        </button>
        <button className="eng-choice" onClick={() => reveal("artifact-list")}>
          Artifacts · {artifacts.length}
        </button>
        <button className="eng-choice" onClick={() => reveal("result-diagnostics")}>
          Diagnostics · {result.diagnostics.length} / Resolutions · {result.resolutions.length}
        </button>
        <button className="secondary-action" onClick={() => reveal("projection")}>
          Return to projection
        </button>
      </aside>
      <div className="eng-panel eng-stack">
        <header className="eng-line">
          <h1 tabIndex={-1} id="inspection-title">
            Result inspection
          </h1>
          {handoff}
        </header>
        <div className="result-summary eng-cards">
          <Identity label="Producer outcome" value={result.result} />
          <Identity label="Current inputs" value={freshness.state} />
          <Identity label="Result SHA-256" value={abbreviated(sha256)} />
        </div>
        <small>{freshness.reason}</small>
        <h2 tabIndex={-1} id="declared-mappings">
          Producer-declared mappings
        </h2>
        <small>Core sources · mapping · target references. Each row is one producer statement.</small>
        {!mappings.length && <p>No explicit mappings.</p>}
        {mappings.map((m, index) => (
          <button
            key={m.id}
            className="eng-choice eng-mapping"
            aria-pressed={m === mapping}
            onClick={() => select({ facet: "mapping", index })}
          >
            <span>
              {m.sources.map((s, i) => (
                <span key={i}>
                  {s.id}
                  <small>{s.domain}</small>
                </span>
              ))}
              {!m.sources.length && "No sources"}
            </span>
            <strong>{m.id}</strong>
            <span>
              {m.targets.map((t, i) => (
                <span key={i}>
                  {t.id}
                  <small>
                    {t.namespace} · {t.kind}
                  </small>
                </span>
              ))}
              {!m.targets.length && "No targets"}
            </span>
          </button>
        ))}
        <p className="eng-band">Scenario accounting · {accounting} · dispositions only</p>
        <h2 tabIndex={-1} id="artifact-list">
          Result artifacts
        </h2>
        {!artifacts.length && <p>No declared artifacts.</p>}
        <div className="eng-cards">
          {artifacts.map((a, index) => {
            const c = checks.get(a.id);
            return (
              <button
                className="eng-choice"
                key={a.id}
                aria-pressed={artifact === a}
                onClick={() => select({ facet: "artifact", index })}
              >
                <FamilyLabel family="result">{a.id}</FamilyLabel>
                <small>
                  {a.status} ·{" "}
                  {c?.exists === false
                    ? "Missing"
                    : c?.sha256Matches === true
                      ? "Digest verified at read"
                      : c?.sha256Matches === false
                        ? "Digest mismatch"
                        : "Integrity unknown"}
                </small>
                <small>From · {a.derivedFromMappings.join(", ") || "no explicit mappings"}</small>
              </button>
            );
          })}
        </div>
        <div id="result-diagnostics" tabIndex={-1}>
          <ProducerDetails result={result} />
        </div>
      </div>
      <Inspector title={mapping?.id ?? artifact?.id ?? result.integration.id}>
        <Identity label="Parent Result SHA-256" value={sha256} />
        {mapping && (
          <>
            <strong>Projected · mapping</strong>
            {mapping.sources.map((s, i) => (
              <Identity key={i} label={s.domain} value={s.id} />
            ))}
            <Identity label="Profile bindings" value={mapping.profileBindings.join(", ") || "None"} />
            {mapping.targets.map((t, i) => (
              <Identity key={i} label={t.namespace + " · " + t.kind} value={t.id} />
            ))}
          </>
        )}
        {artifact && (
          <>
            <Identity label={artifact.kind} value={artifact.mediaType ?? "Unclassified"} />
            <Identity label="Locator" value={artifact.path ?? "Unavailable"} />
            <Identity label="Expected SHA-256" value={artifact.sha256 ?? "Unavailable"} />
            <Identity
              label="Read SHA-256"
              value={
                check?.sha256Matches === true && artifact.sha256
                  ? artifact.sha256
                  : check?.sha256Matches === false
                    ? "Mismatch · read digest unavailable"
                    : "Unavailable"
              }
            />
            <span>Presence · {check?.exists == null ? "unknown" : check.exists ? "present" : "missing"}</span>
            <p>Derived from · {artifact.derivedFromMappings.join(", ") || "no explicit mappings"}</p>
            {artifact.reason && <p>{artifact.reason}</p>}
          </>
        )}
        <details>
          <summary>Exact receipt</summary>
          <Identity label="Result locator" value={bundle.resultPath} />
          {"attempt" in origin && <Identity label="Preparation" value={origin.attempt} />}
          <Identity label="Integration" value={result.integration.id} />
          <Identity label="Result version" value={result.resultVersion} />
        </details>
        <p className="eng-caution">Target runtime · NOT_RUN. Producer outcome is not a verification verdict.</p>
      </Inspector>
    </section>
  );
}
