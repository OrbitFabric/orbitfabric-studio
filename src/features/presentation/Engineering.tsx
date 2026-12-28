import type { ReactNode } from "react";

export function abbreviated(value: string) {
  return value.length > 18 ? value.slice(0, 8) + "…" + value.slice(-4) : value;
}

export function Inspector({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside tabIndex={-1} className="eng-panel eng-inspector" aria-label="Exact subject">
      <small className="eng-kicker">Inspect · exact subject</small>
      <h2>{title}</h2>
      {children}
    </aside>
  );
}

export function Identity({ label, value }: { label: string; value: string }) {
  return (
    <div className="eng-identity">
      <span>{label}</span>
      <code>{value}</code>
    </div>
  );
}
