export type IntegrationCompatibilityState = "compatible" | "incompatible" | "unknown";

export type IntegrationSurfaceCompatibility = {
  role: string;
  kind: string;
  formatVersions: string[];
};

export type IntegrationOperationInputRequirement = {
  role: string;
};

export type IntegrationOperationInputBinding = {
  role: string;
  path: string;
};

export type IntegrationConsumedOperationInput = {
  role: string;
  status: "available" | "unavailable";
  id: string | null;
  sha256: string | null;
  reason: string | null;
};

export type IntegrationCurrentOperationInput = {
  role: string;
  sha256: string | null;
};

export type IntegrationPackageOperation = {
  id: string;
  capabilities: string[];
  inputRequirements: IntegrationOperationInputRequirement[];
};

export type IntegrationProfileSchema = {
  schemaVersion: string;
  format: string;
  path: string;
  sha256: string;
};

export type IntegrationExecutionDescriptor = {
  protocol: string;
  argvPrefix: string[];
};

export type IntegrationPackageDescriptor = {
  manifestPath: string;
  kind: string;
  manifestVersion: string;
  integrationId: string;
  adapterId: string;
  adapterVersion: string;
  coreInputCompatibility: {
    inputSetVersions: string[];
    surfaces: IntegrationSurfaceCompatibility[];
    relationshipFamilies: string[];
  };
  profileCompatibility: {
    profileVersions: string[];
  };
  resultCompatibility: {
    resultVersions: string[];
    defaultResultVersion: string;
  };
  advertisedCapabilities: string[];
  operations: IntegrationPackageOperation[];
  profileSchemas: IntegrationProfileSchema[];
  execution: IntegrationExecutionDescriptor;
};

export type IntegrationTextDigestRead = {
  path: string;
  sha256: string;
  contained: boolean | null;
  sha256Matches: boolean | null;
};

export type IntegrationProfileIdentity = {
  kind: string;
  profileVersion: string;
  id: string;
  version: string;
  integrationId: string;
  schemaVersion: string;
};

export type IntegrationProfileDocument = {
  path: string;
  sha256: string;
  identity: IntegrationProfileIdentity;
  value: Record<string, unknown>;
};

export type IntegrationProfileValidation = {
  status: "valid" | "invalid" | "integrity error" | "unsupported schema" | "schema unavailable" | "validator error";
  valid: boolean;
  errors: string[];
};

export type IntegrationProfileFreshness = "fresh" | "stale" | "unknown";

export type IntegrationProfileFreshnessAssessment = {
  state: IntegrationProfileFreshness;
  reason: string;
};

export type CoreIntegrationInputSurface = {
  role: string;
  requirement: string;
  status: string;
  kind: string | null;
  formatVersion: string | null;
  path: string | null;
  sha256: string | null;
  unavailableReason: string | null;
};

export type CoreIntegrationInputSet = {
  kind: string;
  inputSetVersion: string;
  inputSetSha256: string | null;
  orbitfabricVersion: string | null;
  mission: {
    id: string | null;
    modelVersion: string | null;
  } | null;
  loadResult: string | null;
  lintResult: string | null;
  surfaces: CoreIntegrationInputSurface[];
  relationshipFamilies: string[];
};

export type CompatibilityReason = {
  code: string;
  message: string;
};

export type IntegrationCompatibility = {
  state: IntegrationCompatibilityState;
  reasons: CompatibilityReason[];
};

export type IntegrationAvailability = "available" | "unavailable";

export type IntegrationTargetRef = {
  namespace: string;
  kind: string;
  id: string;
};

export type IntegrationCoreRef = {
  domain: string;
  id: string;
};

export type IntegrationArtifact = {
  id: string;
  kind: string;
  requirement: string;
  status: string;
  path: string | null;
  mediaType: string | null;
  sha256: string | null;
  reason: string | null;
  retainedPartial: boolean;
  derivedFromMappings: string[];
};

export type IntegrationMapping = {
  id: string;
  sources: IntegrationCoreRef[];
  profileBindings: string[];
  targets: IntegrationTargetRef[];
};

export type IntegrationResolution = {
  id: string;
  mapping: string | null;
  binding: string | null;
  sources: IntegrationCoreRef[];
  property: string;
  value: unknown;
  origin: string;
};

export type IntegrationDiagnostic = {
  id: string;
  owner: string;
  producer: string;
  phase: string;
  severity: string;
  code: string;
  message: string;
  sources: IntegrationCoreRef[];
  profileBindings: string[];
  targets: IntegrationTargetRef[];
};

export type IntegrationCoverageRecord = {
  source: IntegrationCoreRef;
  state: string;
  mappings: string[];
  profileBindings: string[];
  diagnostics: string[];
  reason: string | null;
};

export type IntegrationGenericCoverage = {
  mode: "generic-v0";
  status: string;
  scope: {
    domains: string[];
  };
  reason: string | null;
  summary: Record<string, number>;
  records: IntegrationCoverageRecord[];
};

export type IntegrationProducerCoverage = {
  mode: "producer-owned-v1";
  genericInterpretation: "unavailable";
  content: Record<string, unknown>;
  sourceJson: string;
};

export type IntegrationCoverage = IntegrationGenericCoverage | IntegrationProducerCoverage;

export type IntegrationResult = {
  kind: string;
  resultVersion: string;
  result: string;
  integration: {
    id: string;
    schemaVersion: string | null;
  };
  adapter: {
    id: string;
    version: string;
  };
  operation: {
    id: string;
  };
  mission: Record<string, unknown>;
  inputs: {
    coreInputSet: Record<string, unknown>;
    profile: Record<string, unknown>;
    operationInputs: IntegrationConsumedOperationInput[];
  };
  capabilities: string[];
  artifacts: IntegrationArtifact[];
  mappings: IntegrationMapping[];
  resolutions: IntegrationResolution[];
  diagnostics: IntegrationDiagnostic[];
  coverage: IntegrationCoverage;
  evidence: Record<string, unknown>[];
  externalTools: Record<string, unknown>[];
};

export type IntegrationIntegrityIssue = {
  code: string;
  message: string;
};

export type IntegrationBundleFileCheck = {
  artifactId: string;
  path: string | null;
  exists: boolean | null;
  sha256Matches: boolean | null;
  contained: boolean | null;
};

export type IntegrationBundleRead = {
  boundPath?: string | null;
  resultPath: string;
  resultText: string;
  artifactChecks: IntegrationBundleFileCheck[];
};

export type IntegrationResultValidation = {
  usable: boolean;
  issues: IntegrationIntegrityIssue[];
};

export type IntegrationExecutionAuthorization = {
  integrationId: string;
  adapterId: string;
  adapterVersion: string;
  protocol: string;
  argvPrefix: string[];
};

export type IntegrationAdapterRunRequest = {
  operation: string;
  inputSetManifestPath: string;
  profilePath: string;
  operationInputs?: IntegrationOperationInputBinding[];
  outputDir: string;
};

export type IntegrationAdapterInvocation = {
  operation: string;
  executable: string;
  args: string[];
  exitCode: number | null;
  processCompleted: boolean;
  timedOut: boolean;
  stdout: string;
  stderr: string;
  outputDir: string;
  resultPath: string;
  resultText: string | null;
};

export type IntegrationExecutionIssue = {
  code: string;
  message: string;
};

export type IntegrationExecutionAssessment = {
  valid: boolean;
  issues: IntegrationExecutionIssue[];
  result: IntegrationResult | null;
};
