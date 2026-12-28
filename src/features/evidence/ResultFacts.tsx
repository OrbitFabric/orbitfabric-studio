import { useState } from "react";
import type { IntegrationResult, IntegrationCoreRef } from "../../integrations/contracts";
import type { ResultOrigin } from "../../convergence/resultReference";

function Sources({items}:{items: IntegrationCoreRef[]}) {
  return items.length ? <p>Sources · {items.map(s => s.domain + " / " + s.id).join(", ")}</p> : null;
}

function Entries<T>({title, items, render}:{title:string; items:T[]; render:(item:T)=>React.ReactNode}) {
  const [limit, setLimit] = useState(8);
  return <details>
    <summary>{title} · {items.length}</summary>
    {items.slice(0,limit).map((item,i)=><div className="replay-stage" key={i}>{render(item)}</div>)}
    {items.length>limit && <button className="secondary-action" onClick={()=>setLimit(limit+8)}>Show more {title}</button>}
  </details>;
}

export function ResultFacts({result,origin}:{result:IntegrationResult;origin:ResultOrigin}) {
  return <div className="result-facts">
    <strong>{result.integration.id} · {result.adapter.id}@{result.adapter.version} · {result.operation.id}</strong>
    <p>{origin.kind} · Producer {result.result} · {result.mappings.length} explicit mappings · {result.artifacts.length} artifacts</p>
    {"attempt" in origin && <p>Original preparation · {origin.attempt} {"instanceId" in origin && <> · Instance {origin.instanceId}</>}</p>}
    <ProducerDetails result={result}/>
    <Entries title="Mappings" items={result.mappings} render={m=><>
      <code>{m.id}</code><Sources items={m.sources}/>
      {m.targets.map((t,i)=><span key={i}>{t.namespace} / {t.kind} / {t.id}</span>)}
    </>}/>
    <Entries title="Artifacts" items={result.artifacts} render={a=><>
      <strong>{a.id} · {a.status}</strong><code>{a.path} · {a.sha256}</code>
      <span>Derived from · {a.derivedFromMappings.join(", ") || "no explicit mapping"}</span>
    </>}/>
  </div>;
}

export function ProducerDetails({result}:{result:Pick<IntegrationResult,"diagnostics"|"resolutions">}) {
  const counts = new Map<string, number>();
  for (const d of result.diagnostics) counts.set(d.severity, (counts.get(d.severity) ?? 0) + 1);
  return <div className="producer-details">
    {counts.size > 0 && <strong className="eng-severity">
      {Array.from(counts, ([severity,n]) => severity + " · " + n).join(" / ")}
    </strong>}
    <Entries title="Diagnostics" items={result.diagnostics} render={d=><>
      <strong>{d.severity} · {d.code}</strong><span>{d.message}</span>
      <small>Owner {d.owner} · Producer {d.producer} · Phase {d.phase}</small>
      <Sources items={d.sources}/>
      {d.profileBindings.length>0 && <span>Profile · {d.profileBindings.join(", ")}</span>}
      {d.targets.map((t,i)=><code key={i}>{t.namespace} / {t.kind} / {t.id}</code>)}
    </>}/>
    <Entries title="Resolutions" items={result.resolutions} render={r=><>
      <strong>{r.id} · {r.property}</strong><span>Origin · {r.origin}</span><code>Value · {JSON.stringify(r.value) ?? "Unavailable"}</code>
      {r.mapping && <code>Mapping · {r.mapping}</code>}{r.binding && <code>Profile · {r.binding}</code>}
      <Sources items={r.sources}/>
    </>}/>
  </div>;
}
