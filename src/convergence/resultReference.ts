import type { IntegrationResult } from "../integrations/contracts";
import { parseSelectedIntegrationResult } from "../integrations/result";
import { sha256Utf8 } from "../integrations/sha256";
import { sameIntegrationMembership, type IntegrationContextRequest, type IntegrationGenerationMembership } from "./integrationSlot";
import type { ReplayRequestTicket } from "./replayRequestGuard";

export type ResultOrigin =
  | { kind: "Retained replay" }
  | { kind: "Accepted local Run"; attempt: string }
  | { kind: "Accepted managed Run"; attempt: string; instanceId: string };

export type ExactResult = Omit<IntegrationContextRequest, "requestToken"> & {
  expectedResultSha256: string;
  origin: ResultOrigin;
};

export function resultReference(membership: IntegrationGenerationMembership, result: IntegrationResult,
  resultPath: string, expectedResultSha256: string, origin: ResultOrigin): ExactResult {
  return {
    membership: { sessionId: membership.sessionId, generation: membership.generation },
    resultPath, expectedResultSha256, origin,
    context: { integrationId: result.integration.id, adapterId: result.adapter.id,
      adapterVersion: result.adapter.version, operationId: result.operation.id },
  };
}

// Only a deliberate new selection establishes an expectation from a preview.
export async function freshResult(membership: IntegrationGenerationMembership, path: string, text: string) {
  const sha = await sha256Utf8(text);
  try {
    return resultReference(membership, parseSelectedIntegrationResult(text), path, sha, {kind:"Retained replay"});
  } catch (error) {
    throw new Error(`Invalid Result · observed SHA-256 ${sha} · ${error}`);
  }
}

export function exactRequest(ticket: ReplayRequestTicket, selected: ExactResult, locator = selected.resultPath) {
  if (!sameIntegrationMembership(ticket.membership, selected.membership)) throw new Error("Result belongs to another Mission generation.");
  return { ...selected, requestToken: ticket.requestToken, resultPath: locator };
}
