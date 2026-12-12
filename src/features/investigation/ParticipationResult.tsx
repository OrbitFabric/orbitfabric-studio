import { ResultViewportCue } from "./ResultViewportCue";
import { useAttentionMark } from "../attention/Attention";
import { inspectionIdentity, type Inspection } from "../experience/inspection";
import type { evaluateInvestigation } from "./investigationModel";
import { presentScenarioAtom } from "../scenarios/scenarioPresentation";

type Row = ReturnType<typeof evaluateInvestigation>["participation"][number];
export function ParticipationResult({ row, onInspect, disabled }: {row: Row; onInspect: (target: Inspection) => void; disabled: boolean}) {
  const target: Inspection = {kind:"atom", scenario:row.model, atom:row.atom};
  const mark = useAttentionMark(inspectionIdentity(target), "result");
  return <article className="participation-result" {...mark}>
    <div><span className="intelligent-signature">{mark["data-attention"] ? "✓ Inspected by you" : "Declared match"}</span>
      <strong>{row.atom.id} · {row.atom.role}</strong><span>{row.model.scenario?.name}</span>
      {mark["data-attention"] && <ResultViewportCue identity={inspectionIdentity(target)} atom={row.atom.id}/>}
      <details><summary>Declared fields and exact source</summary>
        <p>Reference role: {row.role}</p>
        {presentScenarioAtom(row.atom).fields.map(field => <p key={field.name}>{field.name}: {field.value}</p>)}
        <code>{row.model.sourcePath}</code><code>{row.model.sourceSha256}</code>
      </details>
    </div>
    <button className="secondary-action" disabled={disabled} onClick={() => onInspect(target)}>Inspect atom</button>
  </article>;
}
