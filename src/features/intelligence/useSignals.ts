import { useLayoutEffect, useState, useRef } from "react";
import { appendEvent, type Event, type Signal } from "./ranking";
import type { Inspection } from "../experience/inspection";
import { RevisionGuard } from "./protocol";
import { inspectionIdentity } from "../experience/inspection";

export function useSignals(membership: string, blocked: boolean) {
  const guard = useRef(new RevisionGuard());
  const [enabled, setEnabled] = useState(false);
  const [events, setEvents] = useState<Event[]>([]);
  useLayoutEffect(() => { setEvents([]); }, [membership, blocked, enabled]);
  const active = enabled && !blocked;
  function record(signal: Signal, identity: string) {
    if (active) setEvents(previous => appendEvent(previous, "user", signal, identity));
  }
  function inspect(target: Inspection) {
    if (!active) return;
    if (target.kind !== "entity") return record(target.kind, inspectionIdentity(target));
    const domain = target.entity.domain;
    const signal = ["commands", "faults", "autonomous_actions", "modes"].includes(domain) ? "operation" :
      domain === "data_products" ? "data" : "entity";
    record(signal, inspectionIdentity(target));
  }
  return { guard, enabled, active, setEnabled, events, record, inspect, reset: () => setEvents([]) };
}
export type SignalControls = ReturnType<typeof useSignals>;
