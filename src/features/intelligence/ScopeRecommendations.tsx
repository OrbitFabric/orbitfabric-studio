import type { Investigation, Population } from "../investigation/investigationModel";
import type { Authority, Proposal } from "./planner";

export function ScopeRecommendations({ ordered, proposals, authority, current, population, references, review }: {
  ordered: ReadonlyArray<{id: string}>; proposals: Proposal[]; authority: Authority;
  references: ReadonlyArray<{sourceKey: string; atom: {id: string}; role: string}>;
  current: Investigation; population: Population; review: (id: string) => void;
}) {
  return <section aria-label="Scope recommendations">
    <p>Ordered by relative relevance. Review a Scope to check its bindings.</p>
    <ol className="scope-recommendations">
      {ordered.map(({id}) => {
        const proposal = proposals.find(p => p.id === id);
        if (!proposal) return null;
        const keys = proposal.scope;
        const removed = current.scope.filter(k => !keys.includes(k)).length;
        const added = keys.filter(k => !current.scope.includes(k)).length;
        const matches = authority.declarations.filter(d => keys.includes(d.key)).reduce((sum,d) => sum + d.matches,0);
        const exact = references.filter(row => keys.includes(row.sourceKey));
        return <li key={id}><button type="button" className="scope-recommendation" data-proposal-id={id}
          aria-haspopup="dialog" onClick={() => review(id)}>
          <strong>{keys.map(k => population.get(k)?.declaration.scenario?.name).join(" + ")}</strong>
          <span>{keys.length} {keys.length === 1 ? "declaration" : "declarations"} · {added} added · {removed} removed</span>
          {current.question === "participation" && <span>{matches} matching {matches === 1 ? "atom" : "atoms"} for this Anchor</span>}
          {exact.length > 0 && <span>{exact.slice(0, 3).map(row => row.atom.id + " · " + row.role).join(", ")}{exact.length > 3 && " …"}</span>}
          {proposal.resultSha256 && <code>{proposal.resultSha256.slice(0,12)}</code>}
          <span className="scope-review-link">Review Scope ›</span>
        </button></li>;
      })}
    </ol>
  </section>;
}
