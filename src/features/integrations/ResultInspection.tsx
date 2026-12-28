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
import { abbreviated, Identity, Identifier, Inspector, Rail, Mark, jump } from "../presentation/Engineering";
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
  const shared = artifacts[0]?.derivedFromMappings;
  const common = shared?.length && artifacts.every(a => a.derivedFromMappings.length === shared.length &&
    a.derivedFromMappings.every((id, i) => shared[i] === id)) ? shared : null;

  function reveal(id: string) {
    jump(document.getElementById(id));
  }
  function showEntries(index: number) {
    const group = document.querySelectorAll<HTMLDetailsElement>("#result-diagnostics details")[index];
    if (group) {
      group.open = true;
      jump(group.querySelector("summary"));
    }
  }
  function follow(facet: string, index: number) {
    select({facet, index});
    requestAnimationFrame(() => jump(document.querySelector<HTMLElement>(".eng-result .eng-choice[aria-pressed=true]")));
  }
  return (
    <section className="eng-grid eng-result" aria-label="Result inspection">
      <Rail title="Result" current={result.adapter.id + " · " + abbreviated(sha256)}>
        <div className="eng-receipt">
          <FamilyLabel family="result">{origin.kind}</FamilyLabel>
          <strong>{result.adapter.id} · {result.adapter.version}</strong>
          <code>{abbreviated(sha256)}</code>
        </div>
        <Identity label="Operation" value={result.operation.id} />
        <Identity label="Instance" value={"instanceId" in origin ? origin.instanceId : "Unknown"} />
        <button className="eng-choice eng-facet" onClick={() => reveal("declared-mappings")}>
          <Mark name="layers"/> Mappings <b>{mappings.length}</b>
        </button>
        <button className="eng-choice eng-facet" onClick={() => reveal("artifact-list")}>
          <Mark name="file"/> Artifacts <b>{artifacts.length}</b>
        </button>
        <button className="eng-choice eng-facet" onClick={() => showEntries(0)}>
          <Mark name="pulse"/> Diagnostics <b>{result.diagnostics.length}</b>
        </button>
        <button className="eng-choice eng-facet" onClick={() => showEntries(1)}>
          <Mark name="link"/> Resolutions <b>{result.resolutions.length}</b>
        </button>
        <button className="eng-choice eng-facet" onClick={() => reveal("accounting-band")}>
          <Mark name="inspect"/> Scenario accounting
        </button>
      </Rail>
      <div className="eng-panel eng-stack">
        <header className="eng-line">
          <h1 tabIndex={-1} id="inspection-title">Result inspection</h1>
          <button className="secondary-action" onClick={() => reveal("projection")}>
            <Mark name="back"/> Return to projection
          </button>
          {handoff}
        </header>
        <div className="result-summary eng-cards">
          <Identity label="Producer outcome" value={result.result} />
          <Identity label="Current inputs" value={freshness.state} />
          <Identity label="Result SHA-256" value={sha256} />
        </div>
        <small>{origin.kind} · {freshness.reason}</small>
        <h2 tabIndex={-1} id="declared-mappings">Producer-declared mappings</h2>
        {!mappings.length ? <p>No explicit mappings.</p> :
          <div className="eng-map-key"><span>Core sources</span><span>Mapping</span><span>Target references</span></div>}
        {mappings.map((m, index) => (
          <button key={m.id} className="eng-choice eng-mapping"
            data-related={artifact?.derivedFromMappings.includes(m.id)}
            aria-pressed={m === mapping} onClick={() => select({ facet: "mapping", index })}>
            <span>
              {m.sources.map((s, i) => (
                <span key={i} className="eng-object">
                  <Mark name="layers"/><span><b><Identifier value={s.id}/></b><small>{s.domain}</small></span>
                </span>
              ))}
              {!m.sources.length && "No sources"}
            </span>
            <strong><Mark name="link"/> {m.id}</strong>
            <span>
              {m.targets.map((t, i) => (
                <span key={i} className="eng-object">
                  <Mark name="layers"/><span><b><Identifier value={t.id}/></b><small>{t.namespace} · {t.kind}</small></span>
                </span>
              ))}
              {!m.targets.length && "No targets"}
            </span>
          </button>
        ))}
        <p id="accounting-band" tabIndex={-1} className="eng-band eng-line">
          <strong>Scenario accounting</strong><span>{accounting}</span><small>Dispositions only</small>
        </p>
        <h2 tabIndex={-1} id="artifact-list">
          Result artifacts {common && <small>From · {common.join(", ")}</small>}
        </h2>
        <div className="eng-cards">
          {!artifacts.length && <p>No declared artifacts.</p>}
          {artifacts.map((a, index) => {
            const c = checks.get(a.id);
            const verified = c?.exists !== false && c?.sha256Matches === true;
            return (
              <button className="eng-choice eng-document" key={a.id}
                data-related={mapping && a.derivedFromMappings.includes(mapping.id)}
                aria-pressed={artifact === a} onClick={() => select({ facet: "artifact", index })}>
                <span className="eng-object"><Mark name="file"/>{a.mediaType ?? a.kind}</span>
                <strong><Identifier value={a.id}/></strong>
                <small>{a.status}</small>
                <small className={verified ? "eng-ok" : "eng-caution"}>
                  {verified && <Mark name="check"/>}
                  {c?.exists === false ? "Missing" : verified ? "Digest verified at read" :
                    c?.sha256Matches === false ? "Digest mismatch" : "Integrity unknown"}
                </small>
                {!common && <small>From · {a.derivedFromMappings.join(", ") || "no explicit mappings"}</small>}
              </button>
            );
          })}
        </div>
        <div id="result-diagnostics">
          <ProducerDetails result={result} />
        </div>
      </div>
      <Inspector title={mapping?.id ?? artifact?.id ?? result.integration.id}>
        <Identity label="Parent Result SHA-256" value={sha256} />
        {mapping && (
          <>
            <strong className="eng-domain"><Mark name="link"/> Projected · mapping</strong>
            {mapping.sources.map((s, i) => (
              <Identity key={i} label={"Core source · " + s.domain} value={s.id} />
            ))}
            <Identity label="Profile bindings" value={mapping.profileBindings.join(", ") || "None"} />
            {mapping.targets.map((t, i) => (
              <Identity key={i} label={"Target · " + t.namespace + " · " + t.kind} value={t.id} />
            ))}
            <strong>Derived artifacts</strong>
            {artifacts.map((a,i) => a.derivedFromMappings.includes(mapping.id) &&
              <button key={a.id} className="eng-follow" onClick={() => follow("artifact",i)}><Mark name="file"/> {a.id}</button>)}
            {!artifacts.some(a => a.derivedFromMappings.includes(mapping.id)) && <small>None declared</small>}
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
            <strong>Derived from</strong>
            {!artifact.derivedFromMappings.length && <small>No explicit mappings</small>}
            {artifact.derivedFromMappings.map((id,i) => {
              const index = mappings.findIndex(m => m.id === id);
              return index < 0 ? <code key={i}>{id} · unresolved</code> :
                <button key={i} className="eng-follow" onClick={() => follow("mapping",index)}><Mark name="link"/> {id}</button>;
            })}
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
