import type { MissionSession } from "../../mission/MissionSession";
import { entityKey, sameEntity } from "../../mission/entityRef";
import type { EvidenceUnderstandingModel } from "../../convergence/evidenceUnderstanding";
import { sameScenarioMembership } from "../../convergence/scenarioSlot";
import { evaluateInvestigation, observationKey, type Investigation, type Population } from "../investigation/investigationModel";
import { propose, type Authority, type Declaration } from "./planner";

export function readAuthority(session: MissionSession, population: Population, q: Investigation, e: EvidenceUnderstandingModel): Authority {
  const unavailable = (reason: string): Authority => ({ reason, declarations: [], anchorKnown: false });
  if (population.size > 12 || e.results.length > 24 || e.records.length > 48)
    return unavailable("Advisory limit exceeded (12 declarations, 24 Results, 48 records)");
  if (e.pending.scenario || e.failedReads?.scenario || (!e.failedReads && e.failures.length))
    return unavailable("Producer read pending or failed");
  const declarations: Declaration[] = [];
  const anchorKnown = !!q.anchor && session.readModel.entityRecordsByKey.has(entityKey(q.anchor));
  if (new Set(e.results.map(r => r.sha256)).size !== e.results.length) return unavailable("Ambiguous Result identity");
  for (const [key, obs] of population) {
    const d = obs.declaration;
    if (d.result !== "loaded" || !sameScenarioMembership(obs.membership, session) || key !== observationKey(obs) ||
        d.mission.id !== session.snapshot.mission?.id || d.mission.modelVersion !== session.snapshot.mission?.model_version)
      return unavailable("Declaration membership unavailable");
    // Bound preprocessing on the UI thread, including nested producer arrays.
    if (key.length > 4096 || d.atoms.length > 256 || d.atoms.some(a => a.references.length > 64))
      return unavailable("Declaration exceeds bounded advisory context");
    const matches = anchorKnown ? d.atoms.filter(a => a.references.some(r => sameEntity(r.entity, q.anchor))).length : 0;
    const results: Declaration["results"] = [];
    if (e.scenario?.id === d.scenario.id && e.scenario.sha256 === d.source.scenarioSha256) {
      for (const r of e.results) {
        const current = e.atoms.some(a => a.projections.some(p => p.resultSha256 === r.sha256 && p.availability === "current"));
        if (!current) continue;
        const associated = !!e.evidenceSet && r.evidence.some(record => record.reference?.status === "verified" &&
          record.matchedSubjects.some(s => s.state === "current" && s.subject.type === "integration_result" && s.subject.resultSha256 === r.sha256));
        results.push({ sha256: r.sha256, associated });
      }
    }
    declarations.push({ key, source: JSON.stringify([d.scenario.id, d.source.scenarioSha256]), matches, results });
  }
  return {
    declarations, reason: null, anchorKnown,
    resultIssue: e.pending.results || e.failedReads?.results ? "Result read pending or failed" : undefined,
    evidenceIssue: e.pending.evidence || e.failedReads?.evidence ? "Evidence read pending or failed" : undefined,
  };
}
export function reviewedTransition(session: MissionSession, population: Population, q: Investigation, evidence: EvidenceUnderstandingModel, id: string) {
  const current = propose(readAuthority(session, population, q, evidence), q).find(p => p.id === id);
  if (!current) return null;
  const { scope, resultSha256, left, right } = current;
  const next = { ...q, scope, resultSha256, left, right };
  return evaluateInvestigation(session, population, next, evidence).disposition === "AVAILABLE" ? next : null;
}
