import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AttentionGate, type AttentionEvent, type AttentionResponse } from "./attentionGate";

export function useAttention(context: object, enabled: boolean) {
  const gate = useRef(new AttentionGate());
  const [response, setResponse] = useState<AttentionResponse | null>(null);
  const [moving, setMoving] = useState(false);
  const ticket = useMemo(() => gate.current.enter(context, enabled), [context, enabled]);
  useLayoutEffect(() => { setResponse(null); setMoving(false); }, [ticket]);
  const present = useCallback((event: AttentionEvent) => {
    const next = gate.current.present(ticket, event);
    if (next) { setResponse(next); setMoving(true); }
  }, [ticket]);
  const replayReveal = useCallback((prior: AttentionResponse) => {
    const next = gate.current.replayReveal(ticket, prior);
    if (next) { setResponse(next); setMoving(true); }
  }, [ticket]);
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(() => setMoving(false), response?.kind === "suggestion" ? 2200 : 4900);
    return () => clearTimeout(timer);
  }, [response, moving]);
  const cancel = useCallback(() => { gate.current.dismiss(); setResponse(null); setMoving(false); }, []);
  const current = enabled && response?.revision === ticket.revision ? response : null;
  return useMemo(() => ({ response: current, moving: !!current && moving, present, cancel, replayReveal }), [current, moving, present, cancel, replayReveal]);
}
export type AttentionControls = ReturnType<typeof useAttention>;
export const AttentionContext = createContext<AttentionControls | null>(null);
export function useAttentionMark(identity: string | undefined, surface: "result" | "graph" | "inspector" | "suggestion" | "scope" | "bar" | "dock") {
  const attention = useContext(AttentionContext);
  const response = attention?.response;
  const confirmation = surface === "scope" || surface === "bar" || surface === "dock";
  const matches = !!identity && identity === response?.identity &&
    (surface === "suggestion" ? response.kind === "suggestion" : response.kind === (confirmation ? "confirmation" : "inspection"));
  return {
    "data-attention": matches ? response.kind : undefined,
    "data-reveal-wave": matches && response.trigger === "explicit-reveal" ? "true" : undefined,
    "data-attention-moving": matches && attention?.moving ? "true" : undefined,
    "data-attention-surface": surface,
  };
}
