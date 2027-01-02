// Presentation only. Never consumed by inference, native selection or the evaluator.
export type AttentionKind = "suggestion" | "inspection" | "confirmation";
export interface AttentionTicket { context: object; revision: number }
export interface AttentionEvent {
  kind: AttentionKind; identity: string; meaning: string;
  origin: "user" | "hydrate" | "render"; trigger: string;
}
export interface AttentionResponse extends AttentionEvent { serial: number; revision: number }
export class AttentionGate {
  private context: object | null = null;
  private enabled = false;
  private revision = 0;
  private serial = 0;
  private last = "";
  private lastKind: AttentionKind | null = null;
  dismiss() {
    this.serial++;
    if (this.lastKind === "confirmation") this.last = "";
  }
  enter(context: object, enabled: boolean): AttentionTicket {
    if (context !== this.context || enabled !== this.enabled) {
      this.context = context; this.enabled = enabled; this.revision++; this.last = "";
    }
    return { context, revision: this.revision };
  }
  replayReveal(ticket: AttentionTicket, prior: AttentionResponse) {
    if (!this.enabled || ticket.context !== this.context || ticket.revision !== this.revision ||
        prior.revision !== ticket.revision || prior.serial !== this.serial ||
        prior.kind !== "inspection" || prior.trigger === "explicit-reveal") return null;
    return { ...prior, trigger: "explicit-reveal", serial: ++this.serial };
  }
  present(ticket: AttentionTicket, event: AttentionEvent): AttentionResponse | null {
    if (!this.enabled || ticket.context !== this.context || ticket.revision !== this.revision ||
      event.origin !== "user" || !event.trigger || !event.identity || !event.meaning) return null;
    // Scores/request IDs are deliberately absent from the meaningful fingerprint.
    const fingerprint = JSON.stringify([event.kind, event.identity, event.meaning]);
    if (fingerprint === this.last) return null;
    this.last = fingerprint;
    this.lastKind = event.kind;
    return { ...event, serial: ++this.serial, revision: this.revision };
  }
}

export type Bounds = { top: number; bottom: number; left: number; right: number };
export function cameraVisibility(target: Bounds | undefined, camera: Bounds | undefined) {
  if (!target || !camera) return "absent";
  if (target.bottom <= camera.top || target.top >= camera.bottom ||
      target.right <= camera.left || target.left >= camera.right) return "outside";
  if (target.top < camera.top - 1 || target.bottom > camera.bottom + 1 ||
      target.left < camera.left - 1 || target.right > camera.right + 1) return "partial";
  return "visible";
}
