import type { IntegrationPackageOperation } from "./contracts";
import type { ScenarioDeclaration } from "../convergence/consumer-contracts";

export type ScenarioSource = {
  role: "scenario";
  id: string;
  path: string;
  sha256: string;
};

export function scenarioSource(path: string, declaration: ScenarioDeclaration,
  mission: { id: string; model_version: string } | null, digest: string): ScenarioSource {
  if (!path || declaration.result !== "loaded" || !mission ||
      declaration.mission.id !== mission.id || declaration.mission.modelVersion !== mission.model_version ||
      declaration.source.scenarioSha256 !== digest) {
    throw new Error("Scenario declaration, Mission or source bytes disagree. Select the source again.");
  }
  return { role: "scenario", id: declaration.scenario.id, path, sha256: digest };
}

export function acceptsBindings(operation: IntegrationPackageOperation | undefined, sources: ScenarioSource[]) {
  if (!operation || operation.inputRequirements.length !== sources.length) return false;
  return sources.length === 0 || (sources.length === 1 &&
    operation.inputRequirements[0].role === "scenario" && sources[0].role === "scenario" &&
    !!sources[0].id && !!sources[0].path && /^[a-f0-9]{64}$/.test(sources[0].sha256));
}
