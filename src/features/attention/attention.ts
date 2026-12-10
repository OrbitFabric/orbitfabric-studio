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
  enter(context: object, enabled: boolean): AttentionTicket {
    if (context !== this.context || enabled !== this.enabled) {
      this.context = context; this.enabled = enabled; this.revision++; this.last = "";
    }
    return { context, revision: this.revision };
  }
  present(ticket: AttentionTicket, event: AttentionEvent): AttentionResponse | null {
    if (!this.enabled || ticket.context !== this.context || ticket.revision !== this.revision ||
      event.origin !== "user" || !event.trigger || !event.identity || !event.meaning) return null;
    // Scores/request IDs are deliberately absent from the meaningful fingerprint.
    const fingerprint = JSON.stringify([event.kind, event.identity, event.meaning]);
    if (fingerprint === this.last) return null;
    this.last = fingerprint;
    return { ...event, serial: ++this.serial, revision: this.revision };
  }
}
