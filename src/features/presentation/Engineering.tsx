import { Fragment, useId, useState, type ReactNode } from "react";

export function abbreviated(value: string) {
  return value.length > 18 ? value.slice(0, 8) + "…" + value.slice(-4) : value;
}

// Prefer producer separators to arbitrary breaks. Keep text and clipboard bytes intact.
export function Identifier({ value }: { value: string }) {
  return <>{value.split(/(?<=[._/])/).map((part,i) =>
    <Fragment key={i}>{i > 0 && <wbr/>}{part}</Fragment>)}</>;
}

const symbols = {
  layers: "M2 7 12 2l10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5",
  file: "M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6 M9 16h6",
  link: "M10 14a5 5 0 0 1 0-7l3-3a5 5 0 0 1 7 7l-2 2 M14 10a5 5 0 0 1 0 7l-3 3a5 5 0 0 1-7-7l2-2",
  folder: "M2 19V5h7l3 3h10v11z M2 10h20",
  back: "M10 5l-7 7 7 7 M3 12h18",
  open: "M13 4h7v7 M20 4 9 15 M9 5H4v15h15v-5",
  check: "M3 12l6 6L21 5",
  pulse: "M2 12h5l3-9 4 18 3-9h5",
  inspect: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3",
};

export function Mark({ name }: { name: keyof typeof symbols }) {
  return <svg className="eng-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={symbols[name]} />
  </svg>;
}

export function jump(target: HTMLElement | null | undefined) {
  if (!target) return;
  for (let p = target.parentElement; p; p = p.parentElement) {
    if (p instanceof HTMLDetailsElement) p.open = true;
  }
  target.focus({preventScroll: true});
  target.scrollIntoView({block: "start"});
}

function move(button: HTMLElement, selector: string) {
  jump(button.closest(".eng-grid")?.querySelector<HTMLElement>(selector));
}

export function Rail({ title, current, children }: { title: string; current: string; children: ReactNode }) {
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  return <aside className="eng-panel eng-stack eng-rail">
    <h2>{title}</h2>
    <div className="eng-compact">
      <button className="secondary-action" aria-controls={id} aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>
        <Mark name="layers" /> {title} · {current} {expanded ? "▴" : "▾"}
      </button>
      <button className="secondary-action" onClick={e => move(e.currentTarget, ".eng-inspector")}>
        <Mark name="inspect" /> Inspect
      </button>
    </div>
    <div id={id} className="eng-stack eng-options" data-expanded={expanded}
      onClick={e => {
        if (!expanded || !(e.target as Element).closest("button") || (e.target as Element).closest(".eng-value")) return;
        const rail = e.currentTarget;
        setExpanded(false);
        if ((e.target as Element).closest("[aria-pressed], .evidence-atoms button")) {
          requestAnimationFrame(() => { if (!rail.offsetWidth) move(rail, "h1"); });
        }
      }}>{children}</div>
  </aside>;
}

export function Inspector({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside tabIndex={-1} className="eng-panel eng-inspector" aria-label="Exact subject">
      <div className="eng-line">
        <small className="eng-kicker">Inspect · exact subject</small>
        <button className="eng-compact secondary-action" onClick={e => move(e.currentTarget, "h1")}>
          <Mark name="back" /> Back
        </button>
      </div>
      <h2>{title}</h2>
      {children}
    </aside>
  );
}

function ExactValue({ label, value }: { label: string; value: string }) {
  const [feedback, show] = useState("");
  return <details className="eng-value" onToggle={() => show("")}>
    <summary aria-label={label + " · " + abbreviated(value) + " · show full value"}>{abbreviated(value)}</summary>
    <code>{value}</code>
    <button className="secondary-action" aria-label={"Copy " + label}
      onClick={async e => {
        const node = e.currentTarget.previousElementSibling;
        try {
          await navigator.clipboard.writeText(value);
          show("Copied");
        } catch {
          if (node) window.getSelection()?.selectAllChildren(node);
          show("Use system copy");
        }
      }}>Copy</button> <small role="status">{feedback}</small>
  </details>;
}

export function Identity({ label, value }: { label: string; value: string }) {
  return (
    <div className="eng-identity">
      <span>{label}</span>
      {(value.length > 58 || /^[a-f0-9-]{32,}$/i.test(value)) ? <ExactValue key={value} label={label} value={value}/> : <code>{value}</code>}
    </div>
  );
}
