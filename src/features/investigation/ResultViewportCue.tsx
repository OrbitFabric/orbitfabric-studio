import { useContext, useLayoutEffect, useRef, useState } from "react";
import { AttentionContext } from "../attention/Attention";
import { cameraVisibility, type AttentionResponse } from "../attention/attentionGate";

// The persistent result remains reachable when the graph or its reader is clipped.
export function ResultViewportCue({ identity, atom }: { identity: string; atom: string }) {
  const attention = useContext(AttentionContext);
  const response = attention?.response;
  const [visibility, setVisibility] = useState<ReturnType<typeof cameraVisibility>>("visible");
  const pending = useRef<AttentionResponse | null>(null);
  const revealButton = () => document.querySelector<HTMLButtonElement>(
    `.scenario-representation button[data-reveal-identity="${CSS.escape(identity)}"]`);
  useLayoutEffect(() => {
    const reader = document.querySelector(".scenario-primary > .scenario-layout");
    if (!reader || !response || response.kind !== "inspection" || response.identity !== identity) return;
    const measure = () => {
      const node = reader.querySelector(`.engineering-node[data-inspection-identity="${CSS.escape(identity)}"]`);
      const state = cameraVisibility(node?.getBoundingClientRect(), node?.closest(".react-flow")?.getBoundingClientRect());
      setVisibility(state);
      if (state === "visible" && pending.current === response) {
        pending.current = null;
        attention?.replayReveal(response);
      }
    };
    let frame = 0;
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    let expiry = 0;
    const authorize = (event: Event) => {
      if (!(event.target instanceof Element) || event.target.closest("button") !== revealButton() ||
          response.trigger === "explicit-reveal") return;
      const node = reader.querySelector(`.engineering-node[data-inspection-identity="${CSS.escape(identity)}"]`);
      const state = cameraVisibility(node?.getBoundingClientRect(), node?.closest(".react-flow")?.getBoundingClientRect());
      if (state !== "partial" && state !== "outside") return;
      pending.current = response;
      schedule();
      // The native Show action sets a synchronous viewport. A later manual pan
      // or resize must never satisfy an unsuccessful reveal request.
      window.clearTimeout(expiry);
      expiry = window.setTimeout(() => { pending.current = null; }, 250);
    };
    reader.addEventListener("click", authorize, true);
    const observer = new MutationObserver(schedule);
    observer.observe(reader, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "data-inspection-identity"] });
    const resize = new ResizeObserver(schedule);
    resize.observe(reader);
    const canvas = reader.querySelector(".react-flow");
    if (canvas) resize.observe(canvas);
    measure();
    return () => { reader.removeEventListener("click", authorize, true); window.clearTimeout(expiry); observer.disconnect(); resize.disconnect(); cancelAnimationFrame(frame); pending.current = null; };
  }, [response, identity, attention?.replayReveal]);
  if (visibility === "visible" || !response || response.identity !== identity) return null;
  return <div className="viewport-cue">
    <span role="status">{atom} {visibility === "absent" ? "is outside this representation" :
      visibility === "partial" ? "is partly outside the graph camera" : "is outside the graph camera"}.</span>
    {visibility !== "absent" && <button className="secondary-action" onClick={() => {
      const control = revealButton();
      if (control && !control.disabled) control.click();
    }}>Show {atom} in graph</button>}
  </div>;
}
