import { bindsLocator } from "./pathIdentity";
import type { CoreInvocationResult } from "../core/contracts";
import type { InstalledAdapterRecord } from "../convergence/adapterLifecycleContracts";
import type { CoreIntegrationInputSet, IntegrationAdapterInvocation, IntegrationBundleRead,
  IntegrationPackageDescriptor, IntegrationProfileDocument, IntegrationResult } from "./contracts";
import type { ScenarioSource } from "./operationBinding";
import { child } from "./installed";
import { sha256Utf8 } from "./sha256";

export interface ProjectionContext {
  coreSha256: string;
  endpointSha256: string | null;
  stateOverride: string | null;
  manifestSha256: string;
}

export interface Preparation {
  sessionId: string;
  generation: number;
  core: string;
  context: ProjectionContext;
  installed: InstalledAdapterRecord | null;
  descriptor: IntegrationPackageDescriptor;
  operation: string;
  input: CoreIntegrationInputSet;
  inputManifest: string;
  inputDigest: string;
  profile: Omit<IntegrationProfileDocument, "value">;
  sources: ScenarioSource[];
  outputRoot: string;
  attempt: string;
  outputDir: string;
}

export type Outcome = "Preparation rejected" | "Process failure" | "Producer failed" |
  "Invalid Result" | "Accepted Result";

export type Attempt = {
  producerFailure?: Pick<IntegrationResult,"diagnostics"|"resolutions">;
  outcome: Outcome;
  detail: string;
  preparation: Preparation;
  invocation: CoreInvocationResult | IntegrationAdapterInvocation | null;
  resultSha256: string | null;
};

// A local one-shot consent. The serialisation is internal, never a public identifier.
export function consentFor(preparation: Preparation) {
  return JSON.stringify(preparation);
}

export async function checkSources(p: Preparation, read: (path: string) => Promise<{path:string; boundPath?:string|null; text:string}>) {
  async function check(path: string, digest: string | null, label: string) {
    const file = await read(path);
    if (!digest || !bindsLocator(path, file) || await sha256Utf8(file.text) !== digest)
      throw new Error(label + " changed. Prepare again.");
  }
  await check(p.inputManifest, p.inputDigest, "Input manifest");
  const parent = p.inputManifest.slice(0, Math.max(p.inputManifest.lastIndexOf("/"), p.inputManifest.lastIndexOf("\\")));
  for (const surface of p.input.surfaces) {
    if (surface.status !== "available") continue;
    if (!surface.path || surface.path.split(/[\\/]/).some(s => !s || s === "." || s === ".." || s.includes(":")))
      throw new Error("Unusable Input Set surface path.");
    await check(child(parent, surface.path), surface.sha256, surface.role);
  }
  for (const source of p.sources) await check(source.path, source.sha256, "Scenario");
}

export function checkProvenance(p: Preparation, result: IntegrationResult, bundle: IntegrationBundleRead) {
  const {coreInputSet, profile, operationInputs} = result.inputs;
  const success = result.result !== "failed";
  const mission = result.mission;
  if (((success || coreInputSet.status === "available") &&
        (coreInputSet.status !== "available" || coreInputSet.sha256 !== p.input.inputSetSha256)) ||
      ((success || profile.status === "available") &&
        (profile.status !== "available" || profile.sha256 !== p.profile.sha256 ||
          profile.id !== p.profile.identity.id || profile.version !== p.profile.identity.version)) ||
      ((success || mission.status === "available") &&
        (mission.id !== p.input.mission?.id || mission.model_version !== p.input.mission?.modelVersion)) ||
      (success && operationInputs.length !== p.sources.length) ||
      operationInputs.some(i => !p.sources.some(s => s.role === i.role &&
        ((!success && i.status === "unavailable") || (s.id === i.id && s.sha256 === i.sha256))))) {
    throw new Error("Result input provenance disagrees with this attempt.");
  }
  const ids = new Set(result.artifacts.map(a => a.id));
  if (ids.size !== result.artifacts.length || result.artifacts.some(a => a.status === "generated" &&
    !bundle.artifactChecks.some(c => c.artifactId === a.id && c.path === a.path &&
      c.exists && c.contained && c.sha256Matches))) throw new Error("Artifact integrity unavailable.");
}

export function classifyTransport(call: CoreInvocationResult | IntegrationAdapterInvocation,
  managed: boolean, outputExists: boolean): Outcome | null {
  if (!call.processCompleted || call.timedOut || call.exitCode === null) return "Process failure";
  if (!outputExists) return call.exitCode === 0 ? "Invalid Result" : "Process failure";
  if (managed && !call.stdout.trim()) return "Invalid Result";
  return null;
}

// A picker can return after its originating operation has disappeared, even
// after A -> B -> A. Each new selection owns a distinct lifetime.
export function selectionLifetime() {
  let active = false;
  let revision = 0;
  return {
    mount() { active = true; },
    close() { active = false; revision++; },
    ticket() {
      const current = revision;
      return () => active && current === revision;
    },
  };
}
