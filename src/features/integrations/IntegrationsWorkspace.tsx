import { bindsLocator } from "../../integrations/pathIdentity";
import { ResultInspection } from "./ResultInspection";
import { Inspector, Identity, Rail, Mark, abbreviated } from "../presentation/Engineering";
import { ResultFacts, ProducerDetails } from "../evidence/ResultFacts";
import { checkProvenance, checkSources, classifyTransport, consentFor, selectionLifetime,
  type Attempt, type Preparation, type ProjectionContext } from "../../integrations/prepared";
import { SourceBrowser } from "../experience/SourceInventory";
import { acceptsBindings, scenarioSource, type ScenarioSource } from "../../integrations/operationBinding";
import { invoke } from "@tauri-apps/api/core";
import type { CoreInvocationResult } from "../../core/contracts";
import { TauriAdapterLifecycleGateway } from "../../convergence/TauriAdapterLifecycleGateway";
import { verified, verifySelected, child, reconcileReceipt } from "../../integrations/installed";
import { readLocalReference } from '../experience/sourceRequests';
import { FamilyLabel } from "../presentation/FamilyLabel";
import type { DisplayFamily } from "../presentation/familyMarkers";
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";

import { TauriCoreGateway } from "../../core/TauriCoreGateway";
import { requireCoreDomain } from "../../core/coreCompatibility";
import type { MissionSession } from "../../mission/MissionSession";
import type { EntityRef } from "../../mission/entityRef";
import { createBundledIntegrationPluginRegistry } from "../../integrations/bundled-plugin-registry";
import { evaluateIntegrationCompatibility, parseCoreIntegrationInputManifest } from "../../integrations/compatibility";
import type {
  CoreIntegrationInputSet,
  IntegrationBundleRead,
  IntegrationCompatibility,
  IntegrationExecutionAssessment,
  IntegrationPackageDescriptor,
  IntegrationProfileDocument,
  IntegrationProfileValidation,
  IntegrationResult,
} from "../../integrations/contracts";
import {
  createExecutionAuthorization,
  assessAdapterInvocation, validateAdapterRunPreflight,
} from "../../integrations/execution";
import type { IntegrationPluginContext } from "../../integrations/plugin-api";
import type { IntegrationPluginRegistry } from "../../integrations/plugin-registry";
import { TauriIntegrationGateway } from "../../integrations/TauriIntegrationGateway";
import { parseIntegrationPackageManifest } from "../../integrations/manifest";
import {
  parseProjectionProfile,
  selectProfileSchema,
  validateProjectionProfile,
} from "../../integrations/profile";
import { parseIntegrationResult, validateIntegrationResult } from "../../integrations/result";
import { sha256Utf8 } from "../../integrations/sha256";
import { assessIntegrationFreshness } from "../../integrations/staleness";
import { IntegrationTargetInspectorHost } from "./IntegrationTargetInspectorHost";
import { AdapterLifecyclePanel } from "./AdapterLifecyclePanel";
import type { AdapterLifecycleReadModel } from "../../convergence/adapterLifecycleReadModel";

const REGISTERED_PACKAGES_KEY = "orbitfabric-studio.integration-packages";
const PROFILE_ASSOCIATIONS_KEY = "orbitfabric-studio.integration-profiles";
const RESULT_ASSOCIATIONS_KEY = "orbitfabric-studio.integration-results";
const OUTPUT_ASSOCIATIONS_KEY = "orbitfabric-studio.integration-output-dirs";

interface PackageEntry {
  manifestPath: string;
  descriptor: IntegrationPackageDescriptor | null;
  error: string | null;
  health: "available" | "unavailable" | "invalid content";
}

interface ProfileState {
  document: IntegrationProfileDocument;
  validation: IntegrationProfileValidation;
}

import { resultReference, type ResultOrigin, type ExactResult } from "../../convergence/resultReference";

interface ResultState {
  origin: ResultOrigin;
  sha256: string;
  result: IntegrationResult;
  bundle: IntegrationBundleRead;
  assessment: IntegrationExecutionAssessment | null;
}

export function IntegrationsWorkspace({
  session,
  attempts,
  lifecycle,
  lifecycleDisabled,
  selectedEntity,
  onRefreshLifecycle,
  onCheckProjectLock,
  onSelectCatalogRelease,
  onInspectEntity,
  onOpenResult,
}: {
  onOpenResult: (reference: ExactResult)=>void;
  session: MissionSession;
  attempts: Map<string, Attempt>;
  lifecycle: AdapterLifecycleReadModel;
  lifecycleDisabled: boolean;
  selectedEntity: EntityRef | null;
  onRefreshLifecycle: () => Promise<void>;
  onCheckProjectLock: (path: string) => Promise<void>;
  onSelectCatalogRelease: (
    catalogPath: string,
    sourceCoordinate: string,
    releaseVersion: string,
  ) => Promise<void>;
  onInspectEntity: (subject: EntityRef) => void;
}) {
  const integrationGateway = useMemo(() => new TauriIntegrationGateway(), []);
  const coreGateway = useMemo(() => new TauriCoreGateway(), []);
  const pluginRegistry = useMemo(() => createBundledIntegrationPluginRegistry(), []);
  const [registryPending, setRegistryPending] = useState(true);
  const [entries, setEntries] = useState<PackageEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [inputSet, setInputSet] = useState<CoreIntegrationInputSet | null>(null);
  const [inputManifestPath, setInputManifestPath] = useState<string | null>(null);
  const [compatibility, setCompatibility] = useState<IntegrationCompatibility | null>(null);
  const profileRequest = useRef(0);
  const [profile, setProfile] = useState<ProfileState | null>(null);
  const [approval, setApproval] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [exportFacts, setExportFacts] = useState<{context: ProjectionContext; digest: string; id: string} | null>(null);
  const inFlight = useRef(false);
  const selection = useRef(0);
  const [operationId, setOperationId] = useState<string>("");
  const [candidate, setCandidate] = useState<ScenarioSource | null>(null);
  const [bound, setBound] = useState<ScenarioSource | null>(null);
  const [outputDir, setOutputDir] = useState<string>("");
  const [resultState, setResultState] = useState<ResultState | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [instanceId, setInstanceId] = useState("");
  const managed = lifecycle.installed.find(item => item.installed.instanceId === instanceId);
  const binding = managed?.packageBinding.value;
  const installed = managed?.installed;
  const eligible = installed && binding && binding.instanceId === instanceId &&
    binding.manifestSha256 === installed.manifestSha256 && binding.manifestPath === installed.manifestPath &&
    verified(managed.verification.value, instanceId) &&
    [lifecycle.inventory, managed.verification, managed.packageBinding].every(
      item => item.availability === "available" && !item.refreshing && !item.failure);
  const selected = entries.find((entry) => entry.manifestPath === selectedPath) ?? null;
  const descriptor = instanceId ? (eligible ? binding.descriptor : null) : selected?.descriptor ?? null;

  const operation = descriptor?.operations.find(item => item.id === operationId);
  const sources = bound ? [bound] : [];
  const rolesReady = acceptsBindings(operation, sources);

  const historyKey = JSON.stringify([session.source.missionDir, session.core.resolvedExecutable,
    instanceId, descriptor?.manifestPath, descriptor?.adapterVersion]);
  const preparation: Preparation | null = descriptor && exportFacts && inputSet && inputManifestPath &&
    outputDir && operation && rolesReady && profile?.validation.valid && compatibility?.state === "compatible" &&
    !lifecycleDisabled ? {
      sessionId: session.sessionId, generation: session.generation, core: session.core.resolvedExecutable,
      context: exportFacts.context, installed: installed ?? null, descriptor, operation: operation.id,
      input: inputSet, inputManifest: inputManifestPath, inputDigest: exportFacts.digest,
      profile: { path: profile.document.path, sha256: profile.document.sha256, identity: profile.document.identity },
      sources, outputRoot: outputDir, attempt: exportFacts.id, outputDir: child(outputDir, exportFacts.id),
    } : null;
  const revision = preparation && consentFor(preparation);
  const authorization = revision && revision === approval && descriptor ? createExecutionAuthorization(descriptor) : null;

  function contextFor(pkg: IntegrationPackageDescriptor) {
    return invoke<ProjectionContext>("projection_context", { executable: session.core.resolvedExecutable,
      endpoint: installed?.executionArgvPrefix[0] ?? null, manifest: pkg.manifestPath });
  }

  function resetBinding() {
    setCandidate(null);
    setBound(null);
    setApproval(null);
  }

  const picker = useMemo(selectionLifetime, [descriptor, instanceId, operationId, lifecycleDisabled]);
  useLayoutEffect(() => {
    picker.mount();
    return () => picker.close();
  }, [picker]);
  const currentPicker = picker.ticket();
  async function selectScenario(path: string) {
    if (!currentPicker() || inFlight.current) return;
    const ticket = profileRequest.current;
    resetBinding();
    setBusy("scenario");
    setError(null);
    try {
      const read = await integrationGateway.readTextFile(path);
      const declaration = await coreGateway.exportScenarioDeclaration(
        session.core.resolvedExecutable, read.path, createRequestId("binding"));
      const source = scenarioSource(read.path, declaration.surface, session.snapshot.mission, await sha256Utf8(read.text));
      if (currentPicker() && ticket === profileRequest.current) setCandidate(source);
    } catch (error) {
      if (currentPicker() && ticket === profileRequest.current) setError(errorMessage(error));
    } finally {
      if (currentPicker() && ticket === profileRequest.current) setBusy(null);
    }
  }

  useLayoutEffect(() => () => { selection.current++; profileRequest.current++; }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadRegistry() {
      const paths = readStringList(REGISTERED_PACKAGES_KEY);
      const loaded = await Promise.all(paths.map((path) => loadPackageEntry(integrationGateway, path)));
      if (!cancelled) {
        setRegistryPending(false);
        setEntries(loaded);
        setSelectedPath((current) => current && paths.includes(current) ? current : null);
      }
    }
    void loadRegistry();
    return () => {
      cancelled = true;
    };
  }, [integrationGateway]);

  useLayoutEffect(() => {
    selection.current++;
    inFlight.current = false;
    setExportFacts(null);
    setAttempt(attempts.get(historyKey) ?? null);
    setError(null);
    setApproval(null);
    setInputSet(null);
    setInputManifestPath(null);
    setCompatibility(null);
    profileRequest.current++;
    resetBinding();
    setBusy(null);
    setProfile(null);
    setResultState(null);
    if (!descriptor || lifecycleDisabled) {
      setOperationId("");
      setOutputDir("");
      return;
    }
    setOperationId(descriptor.operations[0]?.id ?? "");
    setOutputDir(readAssociation(OUTPUT_ASSOCIATIONS_KEY, descriptor.integrationId) ?? "");
    void loadAssociatedProfile(descriptor);
    if (!attempts.has(historyKey) || attempts.get(historyKey)?.outcome === "Accepted Result")
      void loadAssociatedResult(descriptor);
    return () => { profileRequest.current++; selection.current++; };
    // Descriptor identity is the state-reset boundary; package loading is explicit and finite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPath, instanceId, descriptor, session.sessionId, session.generation, lifecycleDisabled]);

  async function loadAssociatedProfile(packageDescriptor: IntegrationPackageDescriptor) {
    const path = readAssociation(PROFILE_ASSOCIATIONS_KEY, packageDescriptor.integrationId);
    if (!path) {
      return;
    }
    const request = profileRequest.current;
    try {
      const loaded = await readAndValidateProfile(packageDescriptor, path);
      if (request === profileRequest.current) setProfile(loaded);
    } catch (loadError) {
      if (request !== profileRequest.current) return;
      setError(`Associated Profile could not be loaded: ${errorMessage(loadError)}`);
    }
  }

  async function loadAssociatedResult(packageDescriptor: IntegrationPackageDescriptor) {
    const ticket = selection.current;
    const path = readAssociation(RESULT_ASSOCIATIONS_KEY, historyKey);
    const expected = readAssociation(RESULT_ASSOCIATIONS_KEY + ".sha256", historyKey);
    if (!path) {
      return;
    }
    try {
      const bundle = await integrationGateway.readResultBundle(path);
      const result = parseIntegrationResult(bundle.resultText);
      const validation = validateIntegrationResult(result, bundle);
      const sha256 = await sha256Utf8(bundle.resultText);
      if (ticket !== selection.current) return;
      if (!bindsLocator(path, bundle) || expected !== sha256 || result.adapter.id !== packageDescriptor.adapterId ||
          result.adapter.version !== packageDescriptor.adapterVersion || result.result === "failed" ||
          result.integration.id !== packageDescriptor.integrationId) throw new Error("Historical Result identity changed.");
      if (!validation.usable) {
        throw new Error(validation.issues.map((item) => item.message).join("\n"));
      }
      setResultState({ result, bundle, assessment: null, origin: {kind:"Retained replay"}, sha256 });
    } catch (loadError) {
      if (ticket !== selection.current) return;
      setError(`Last Integration Result could not be loaded: ${errorMessage(loadError)}`);
    }
  }

  async function registerPackage() {
    const ticket = selection.current;
    const path = await open({
      multiple: false,
      directory: false,
      title: "Register Integration Package",
      filters: [{ name: "Integration Package", extensions: ["json"] }],
    });
    if (typeof path !== "string") {
      return;
    }
    if (ticket !== selection.current) return;
    setBusy("package");
    setError(null);
    try {
      const entry = await loadPackageEntry(integrationGateway, path);
      if (ticket !== selection.current) return;
      setEntries((current) => {
        const next = [...current.filter((item) => item.manifestPath !== entry.manifestPath), entry]
          .sort((a, b) => a.manifestPath.localeCompare(b.manifestPath));
        writeStringList(REGISTERED_PACKAGES_KEY, next.map((item) => item.manifestPath));
        return next;
      });
      setInstanceId("");
      setSelectedPath(entry.manifestPath);
    } finally {
      if (ticket === selection.current) setBusy(null);
    }
  }

  function unregisterSelected() {
    if (!selectedPath) {
      return;
    }
    setEntries((current) => {
      const next = current.filter((item) => item.manifestPath !== selectedPath);
      writeStringList(REGISTERED_PACKAGES_KEY, next.map((item) => item.manifestPath));
      setSelectedPath(next[0]?.manifestPath ?? null);
      return next;
    });
  }

  async function prepareCoreInput() {
    if (!descriptor) {
      return;
    }
    const ticket = selection.current;
    setApproval(null);
    setExportFacts(null);
    setBusy("input");
    setError(null);
    try {
      requireCoreDomain(session.core.compatibility, "integrations");
      const context = await contextFor(descriptor);
      const manifest = await integrationGateway.readPackageManifest(descriptor.manifestPath);
      if (await sha256Utf8(manifest.text) !== context.manifestSha256 ||
          (installed && context.manifestSha256 !== installed.manifestSha256) ||
          JSON.stringify(parseIntegrationPackageManifest(manifest.path, manifest.text)) !== JSON.stringify(descriptor))
        throw new Error("Package changed. Select it again.");
      const requestId = createRequestId("integration-input");
      const exported = await coreGateway.exportIntegrationInputSet(
        session.core.resolvedExecutable,
        session.source,
        requestId,
      );
      const parsed = parseCoreIntegrationInputManifest(exported.manifestText);
      const digest = await sha256Utf8(exported.manifestText);
      if (ticket !== selection.current) return;
      if (exported.invocation.exitCode !== 0 || !parsed.inputSetSha256 || !parsed.mission || parsed.mission.id !== session.snapshot.mission?.id ||
          parsed.mission.modelVersion !== session.snapshot.mission?.model_version ||
          parsed.orbitfabricVersion !== session.core.orbitfabricVersion)
        throw new Error("Input Set does not identify this Session Mission and Core.");
      setExportFacts({context, digest, id: createRequestId("projection")});
      setInputSet(parsed);
      setInputManifestPath(exported.manifestPath);
      setCompatibility(evaluateIntegrationCompatibility(descriptor, parsed));
    } catch (prepareError) {
      if (ticket !== selection.current) return;
      setError(`Core Integration Input Set could not be prepared: ${errorMessage(prepareError)}`);
      setInputSet(null);
      setInputManifestPath(null);
      setCompatibility(null);
    } finally {
      if (ticket === selection.current) setBusy(null);
    }
  }

  async function chooseProfile() {
    if (!descriptor) {
      return;
    }
    const profileTicket = profileRequest.current;
    const path = await open({
      multiple: false,
      directory: false,
      title: "Associate Projection Profile",
      filters: [{ name: "Projection Profile", extensions: ["yaml", "yml"] }],
    });
    if (typeof path !== "string") {
      return;
    }
    if (profileTicket !== profileRequest.current) return;
    const request = ++profileRequest.current;
    setProfile(null);
    setApproval(null);
    setBusy("profile");
    setError(null);
    try {
      const loaded = await readAndValidateProfile(descriptor, path);
      if (request !== profileRequest.current) return;
      setProfile(loaded);
      writeAssociation(PROFILE_ASSOCIATIONS_KEY, descriptor.integrationId, loaded.document.path);
    } catch (profileError) {
      if (request !== profileRequest.current) return;
      setProfile(null);
      setError(`Projection Profile could not be associated: ${errorMessage(profileError)}`);
    } finally {
      if (request === profileRequest.current) setBusy(null);
    }
  }

  async function chooseOutputDirectory() {
    const ticket = selection.current;
    if (!descriptor) {
      return;
    }
    const path = await open({
      multiple: false,
      directory: true,
      title: "Choose Integration Output Directory",
    });
    if (typeof path !== "string") {
      return;
    }
    if (ticket !== selection.current) return;
    setApproval(null);
    setOutputDir(path);
    writeAssociation(OUTPUT_ASSOCIATIONS_KEY, descriptor.integrationId, path);
  }

  async function runOperation() {
    if (!canRun || !preparation || !authorization || !descriptor || inFlight.current) return;
    const ticket = ++selection.current;
    const live = () => ticket === selection.current;
    const p = preparation;
    const run = { operation: p.operation, inputSetManifestPath: p.inputManifest,
      profilePath: p.profile.path, outputDir: p.outputDir,
      operationInputs: p.sources.map(({role, path}) => ({role, path})) };
    const outcome: Attempt = { preparation: p, outcome: "Preparation rejected", detail: "",
      invocation: null, resultSha256: null };
    inFlight.current = true;
    setBusy("execution");
    setApproval(null);
    setExportFacts(null);
    setAttempt(null);
    setResultState(null);
    setError(null);
    try {
      const issues = validateAdapterRunPreflight(descriptor, authorization, run);
      if (issues.length) throw new Error(issues.join("\n"));
      if (installed) await verifySelected(new TauriAdapterLifecycleGateway(), p.core, installed, descriptor);
      if (!live()) return;
      if (JSON.stringify(await contextFor(descriptor)) !== JSON.stringify(p.context))
        throw new Error("Core, state, endpoint or manifest changed.");
      await checkSources(p, path => integrationGateway.readTextFile(path));
      if (!live()) return;
      const current = await readAndValidateProfile(descriptor, p.profile.path);
      if (!live()) return;
      if (!current.validation.valid || current.document.sha256 !== p.profile.sha256 ||
          current.document.path !== p.profile.path) {
        setProfile(current);
        throw new Error("Profile or schema changed. Review validation before authorizing again.");
      }
      const reserved = await invoke<string>("reserve_projection_output", { root: p.outputRoot, attempt: p.attempt });
      if (!live()) return;
      if (reserved !== p.outputDir) throw new Error("Output path changed.");
      outcome.outcome = "Process failure";
      const call = installed
        ? await invoke<CoreInvocationResult>("execute_installed", { executable: p.core, instanceId, request: run })
        : await integrationGateway.runAdapter(authorization, run);
      if (!live()) return;
      outcome.invocation = call;
      const exists = await invoke<boolean>("projection_result_exists", { outputDir: p.outputDir });
      const failure = classifyTransport(call, !!installed, exists);
      if (failure) {
        outcome.outcome = failure;
        throw new Error(call.stderr || "Incomplete process or missing Result.");
      }
      outcome.outcome = "Invalid Result";
      const path = child(p.outputDir, "integration_result.json");
      const bundle = await integrationGateway.readResultBundle(path);
      if (!bindsLocator(path, bundle) || ("resultText" in call && call.resultText !== bundle.resultText))
        throw new Error("Result location or contents changed.");
      outcome.resultSha256 = await sha256Utf8(bundle.resultText);
      const assessment = "resultText" in call ? assessAdapterInvocation(descriptor, run, call, bundle)
        : reconcileReceipt(p.core, installed!, descriptor, run, call, bundle);
      if (!live()) return;
      const result = assessment.result;
      if (!assessment.valid || !result) throw new Error(assessment.issues.map(i => i.message).join("\n"));
      checkProvenance(p, result, bundle);
      outcome.detail = result.diagnostics.map(d => d.code + " · " + d.message).join("\n");
      if (result.result === "failed") {
        outcome.outcome = "Producer failed";
        outcome.producerFailure = {diagnostics:result.diagnostics,resolutions:result.resolutions};
      } else {
        outcome.outcome = "Accepted Result";
        setResultState({ result, bundle, assessment, sha256: outcome.resultSha256,
          origin: installed ? {kind:"Accepted managed Run", attempt:p.attempt, instanceId}
            : {kind:"Accepted local Run", attempt:p.attempt} });
        writeAssociation(RESULT_ASSOCIATIONS_KEY + ".sha256", historyKey, outcome.resultSha256);
        writeAssociation(RESULT_ASSOCIATIONS_KEY, historyKey, path);
      }
    } catch (error) {
      outcome.detail = errorMessage(error);
      if (live()) setError(outcome.detail);
    } finally {
      if (live()) {
        attempts.set(historyKey, outcome);
        setAttempt(outcome);
        inFlight.current = false;
        setBusy(null);
      }
    }
  }

  async function readAndValidateProfile(
    packageDescriptor: IntegrationPackageDescriptor,
    path: string,
  ): Promise<ProfileState> {
    const read = await integrationGateway.readTextFile(path);
    const sha256 = await sha256Utf8(read.text);
    const document = parseProjectionProfile(read.path, sha256, read.text);
    let schema;
    try {
      schema = selectProfileSchema(packageDescriptor, document.identity.schemaVersion);
    } catch (error) {
      return { document, validation: { valid: false, status: "schema unavailable", errors: [errorMessage(error)] } };
    }
    try {
      const schemaRead = await integrationGateway.readPackageProfileSchema(
        packageDescriptor.manifestPath, schema.path, schema.sha256,
      );
      return { document, validation: validateProjectionProfile(packageDescriptor, schemaRead, document) };
    } catch (error) {
      const failure = error as { status?: string; message?: string } | null;
      const status = failure?.status === "Integrity" ? "integrity error"
        : failure?.status === "Missing" ? "schema unavailable" : "validator error";
      const message = failure?.message ?? errorMessage(error);
      return { document, validation: { valid: false, status, errors: [message] } };
    }
  }

  const result = resultState?.result ?? null;
  const freshness = assessIntegrationFreshness(result, inputSet, profile?.document ?? null, sources);
  const pluginContext: IntegrationPluginContext | null = descriptor && result
    ? {
        integration: {
          id: descriptor.integrationId,
          result,
        },
        actions: {
          async openCoreEntity(ref) {
            onInspectEntity(ref);
          },
          async revealResultArtifact(artifactId) {
            const element = document.getElementById(artifactElementId(artifactId));
            if (!element) {
              throw new Error(`Result artifact ${artifactId} is not currently rendered.`);
            }
            element.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
            element.focus({ preventScroll: true });
          },
        },
      }
    : null;
  useEffect(() => {
    if (attempt?.outcome === "Accepted Result" && resultState?.assessment && attempt.resultSha256 === resultState.sha256) {
      const title = document.getElementById("inspection-title");
      title?.focus();
      title?.closest(".eng-result")?.scrollIntoView({block:"start"});
    }
  }, [attempt,resultState]);

  const canRun = Boolean(
    preparation && descriptor &&
      authorization &&
      inputManifestPath &&
      compatibility?.state === "compatible" &&
      profile?.validation.valid &&
      rolesReady && operationId &&
      outputDir &&
      busy === null,
  );

  // Explanatory only. The revision and canRun remain the execution gates.
  const next = busy === "execution" ? "Projection pending"
    : busy ? "Preparing · " + busy
    : lifecycleDisabled ? "Wait for lifecycle refresh"
    : !operation ? "Choose an operation"
    : !inputManifestPath ? "Prepare Core Input Set"
    : compatibility?.state !== "compatible" ? "Check Core compatibility"
    : !profile ? "Associate a Profile"
    : !profile.validation.valid ? "Check Profile validation"
    : !rolesReady ? "Bind required inputs"
    : !outputDir ? "Choose output root"
    : !revision ? "Refresh preparation"
    : !authorization ? "Consent required" : "Execution authorized";

  return (
    <div className="integrations-workspace">
      {error && (
        <pre className="integration-error" role="alert">
          {error}
        </pre>
      )}
      <div className="eng-grid">
        <Rail title="Installed instances" current={instanceId ? abbreviated(instanceId) : descriptor?.integrationId ?? "Choose"}>
          {lifecycle.installed.map(({ installed: item, verification }) => (
            <button
              className="eng-choice"
              key={item.instanceId}
              aria-label={item.sourceCoordinate.name + " " + item.releaseVersion + " · " + item.instanceId}
              aria-pressed={item.instanceId === instanceId}
              title={item.instanceId}
              onClick={() => {
                setSelectedPath(null);
                setInstanceId(item.instanceId);
              }}
            >
              <strong className="eng-object"><Mark name="layers" />{item.sourceCoordinate.name} · {item.releaseVersion}</strong>
              <code>
                {lifecycle.installed.some(
                  (other) =>
                    other.installed !== item &&
                    abbreviated(other.installed.instanceId) === abbreviated(item.instanceId),
                )
                  ? item.instanceId
                  : abbreviated(item.instanceId)}
              </code>
              <small className={verified(verification.value, item.instanceId) ? "eng-ok" : "eng-caution"}>
                {verified(verification.value, item.instanceId)
                  ? <><Mark name="check" /> Verified at read</>
                  : "Verification " + verification.availability}
              </small>
            </button>
          ))}
          <details>
            <summary>All instance IDs</summary>
            <select
              aria-label="Installed instance"
              value={instanceId}
              onChange={(event) => {
                setSelectedPath(null);
                setInstanceId(event.target.value);
              }}
            >
              <option value="">Choose instance</option>
              {lifecycle.installed.map(({ installed: item }, index) => (
                <option key={item.instanceId} value={item.instanceId}>
                  {index + 1} · {abbreviated(item.instanceId)}
                </option>
              ))}
            </select>
            {lifecycle.installed.map(({ installed: item }, index) => (
              <Identity
                key={item.instanceId}
                label={String(index + 1) + " · " + item.sourceCoordinate.name}
                value={item.instanceId}
              />
            ))}
          </details>
          <h2>Lifecycle</h2>
          <span className="eng-object"><Mark name="layers" />Inventory · {lifecycle.inventory.availability}</span>
          <span className="eng-object"><Mark name="lock" />Project lock · {lifecycle.projectLock.availability}</span>
          <span className="eng-object"><Mark name="file" />Desired · {lifecycle.projectLock.value ? lifecycle.desired.length : "unknown"}</span>
          <span className="eng-object"><Mark name="folder" />Catalog · {lifecycle.catalog.availability}</span>
          <button className="secondary-action" onClick={() => disclose("lifecycle")}>
            Review lifecycle
          </button>
          <button className="secondary-action" onClick={() => disclose("local-packages")}>
            Local references · {entries.length}
          </button>
        </Rail>
        <section className="eng-panel eng-stack eng-prep">
          <h1 id="projection" tabIndex={-1}>
            Integration &amp; Projection
          </h1>
          {instanceId && !eligible && (
            <p role="alert">Instance unavailable or verification incomplete. Refresh installed state.</p>
          )}
          {descriptor ? (
            <>
              <label className="eng-inline">
                Advertised operation
                <select
                  value={operationId}
                  disabled={!!busy}
                  onChange={(event) => {
                    resetBinding();
                    setOperationId(event.target.value);
                  }}
                >
                  {descriptor.operations.map((operation) => (
                    <option key={operation.id} value={operation.id}>
                      {operation.id}
                    </option>
                  ))}
                </select>
              </label>

              <div className="eng-line eng-section">
                <h2>Preparation inputs</h2>
                <small>Required roles · {operation?.inputRequirements.map(item => item.role).join(", ") || "none"}</small>
              </div>
              <div className="eng-inputs">
                <section className="integration-card" data-ready={Boolean(inputManifestPath && compatibility?.state === "compatible")}>
                  <CardTitle
                    family="payload"
                    title="Core Input Set"
                    status={compatibility?.state ?? "not prepared"}
                  />
                  <small>{inputManifestPath ? "Prepared" : "Use Mission Session Core"}</small>
                  <button
                    className="secondary-action"
                    type="button"
                    onClick={prepareCoreInput}
                    disabled={busy !== null}
                  >
                    {busy === "input"
                      ? "Preparing…"
                      : inputSet
                        ? "Regenerate Core Input Set"
                        : "Prepare Core Input Set"}
                  </button>
                  {inputSet ? (
                    <details>
                      <summary>Input identity</summary>
                      <code>{inputSet.inputSetSha256}</code>
                      <CoreInputFacts inputSet={inputSet} compatibility={compatibility} />
                    </details>
                  ) : null}
                </section>

                <section className="integration-card" data-ready={Boolean(profile?.validation.valid)}>
                  <CardTitle
                    family="result"
                    title="Projection Profile"
                    status={
                      profile
                        ? profile.validation.valid
                          ? "schema valid"
                          : profile.validation.status
                        : "not associated"
                    }
                  />
                  <div className="integration-row">
                    {!profile && <small>Select a local document</small>}
                    <button
                      className="secondary-action"
                      type="button"
                      onClick={chooseProfile}
                      disabled={busy !== null}
                    >
                      {busy === "profile" ? "Reading…" : profile ? "Change Profile" : "Associate Profile"}
                    </button>
                    {profile ? (
                      <code className="integration-path" title={profile.document.path}>
                        {profile.document.path.split(/[\\/]/).pop()}
                      </code>
                    ) : null}
                  </div>
                  {profile ? (
                    <details open={!profile.validation.valid}>
                      <summary>Profile identity</summary>
                      <code>{profile.document.sha256}</code>
                      <ProfileFacts profile={profile} />
                    </details>
                  ) : null}
                </section>

                {operation?.inputRequirements.length ? (
                  <div
                    className="integration-card projection-binding" data-ready={Boolean(bound && rolesReady)}
                    onClickCapture={(event) => {
                      if ((event.target as Element).closest(".source-candidate")) resetBinding();
                    }}
                  >
                    <CardTitle family="scenario" title="Scenario" status={bound && rolesReady ? "role bound" : "required"} />
                    <details open={!candidate}>
                      <summary>Scenario sources</summary>
                      <SourceBrowser
                        kind="scenario"
                        onLoad={selectScenario}
                        disabled={!!busy}
                        selectedPath={candidate?.path}
                      />
                    </details>
                    {candidate && (
                      <>
                        <details>
                          <summary>{candidate.id.replaceAll("_", " ")}</summary>
                          <code>{candidate.id}</code>
                          <code>{candidate.path}</code>
                          <code className="integration-path">{candidate.sha256}</code>
                        </details>
                        <button
                          className="secondary-action"
                          disabled={!!busy}
                          onClick={() => {
                            setBound(bound ? null : candidate);
                            setApproval(null);
                          }}
                        >
                          {bound ? "Unbind Scenario" : "Bind Scenario"}
                        </button>
                      </>
                    )}
                    {!bound && <p role="status">No execution input bound</p>}
                  </div>
                ) : null}
              </div>
              <div className="eng-operation">
                <FamilyLabel family="relation">{operationId}</FamilyLabel>
              </div>
              <div className="eng-output" data-ready={!!outputDir}>
                <label className="eng-inline">
                  <strong className="eng-object"><Mark name="folder"/> Output root</strong>
                  <div className="integration-row compact">
                    <input
                      readOnly
                      value={outputDir}
                      title={outputDir || undefined}
                      placeholder="Choose an explicit output directory"
                    />
                    <button
                      className="secondary-action"
                      type="button"
                      disabled={!!busy}
                      onClick={chooseOutputDirectory}
                    >
                      Choose
                    </button>
                  </div>
                </label>
              </div>
              <div className="eng-line">
                <strong>Target runtime · NOT_RUN</strong>
                {preparation && (
                  <details className="projection-review">
                    <summary>Review exact preparation</summary>
                    <Identity label="Attempt" value={preparation.attempt} />
                    <Identity label="Destination" value={preparation.outputDir} />
                    <Identity label="Profile" value={preparation.profile.path} />
                    <Identity label="Input manifest" value={preparation.inputManifest} />
                    <pre>{JSON.stringify(preparation, null, 2)}</pre>
                  </details>
                )}
              </div>
              <div className="eng-consent">
                <small>{installed
                  ? "Core-managed endpoint · authorization applies only to this instance and preparation."
                  : "Legacy local execution · unverified command. PATH can resolve it. Registration does not verify it."}</small>
                <div className="integration-run-row">
                  <strong className={canRun ? "run-readiness eng-ok" : "run-readiness eng-caution"} role="status">
                    {canRun && <Mark name="check" />}{next}
                  </strong>
                  <div className="execution-trust">
                    <button
                      className={authorization ? "secondary-action" : "primary-action"}
                      type="button"
                      disabled={!revision || busy !== null}
                      onClick={() => setApproval(authorization ? null : revision)}
                    >
                      {authorization ? "Revoke authorization" : "Authorize adapter execution"}
                    </button>
                  </div>
                  <button className="primary-action" type="button" disabled={!canRun} onClick={runOperation}>
                    {busy === "execution" ? "Running…" : `Run ${operationId || "operation"}`}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <p>
              Select an exact verified installation or review a separate local reference to prepare a projection.
            </p>
          )}
        </section>
        <Inspector title={installed?.sourceCoordinate.name ?? descriptor?.integrationId ?? "No selection"}>
          <Identity label="Session Core" value={session.core.orbitfabricVersion} />
          <details>
            <summary>Core executable</summary>
            <code>{session.core.resolvedExecutable}</code>
          </details>
          {installed && managed && (
            <>
              <Identity label="Release" value={installed.releaseVersion} />
              <Identity label="Instance" value={installed.instanceId} />
              <Identity label="Manifest SHA-256" value={installed.manifestSha256} />
              <details>
                <summary>Managed endpoint</summary>
                <code>{installed.executionArgvPrefix.join(" ")}</code>
              </details>
              <strong>{eligible ? "Verified instance" : "Not eligible"}</strong>
              <p>Catalog selection · {managed.catalogSelection ? "exact release" : "none for this release"}</p>
              <p className="eng-caution">Integrity is not authentication.</p>
              <span>{installed.acceptancePolicy}</span>
              <details>
                <summary>Acceptance warnings · {installed.acceptanceWarnings.length}</summary>
                {installed.acceptanceWarnings.map((warning, i) => (
                  <p key={i}>{warning}</p>
                ))}
              </details>
            </>
          )}
          {!instanceId && descriptor && (
            <Identity label="Unverified local command" value={descriptor.execution.argvPrefix.join(" ")} />
          )}
          {descriptor && (
            <details>
              <summary>Read exact details</summary>
              <PackageFacts descriptor={descriptor} />
            </details>
          )}
        </Inspector>
      </div>
      {descriptor ? (
        <>
          <section className="integration-card result-card">
            {attempt && (
              <div className="projection-attempt" role="status">
                <h3 className={attempt.outcome === "Accepted Result" ? "eng-ok" : "eng-caution"}>Last attempt · {attempt.outcome}</h3>
                <p>
                  {attempt.preparation.operation} · {attempt.preparation.attempt} · Target NOT_RUN
                </p>

                {attempt.outcome !== "Accepted Result" && <pre>{attempt.detail}</pre>}
                <details>
                  <summary>Preparation, invocation and diagnostics</summary>
                  {attempt.resultSha256 && <code>Result SHA-256 · {attempt.resultSha256}</code>}
                  <pre>{JSON.stringify(attempt, null, 2)}</pre>
                </details>
                {attempt.producerFailure && <ProducerDetails result={attempt.producerFailure} />}
                <p>Regenerate Core Input Set to prepare a new attempt.</p>
              </div>
            )}
            {attempt &&
              attempt.outcome !== "Accepted Result" &&
              !result &&
              readAssociation(RESULT_ASSOCIATIONS_KEY, historyKey) && (
                <button
                  className="secondary-action"
                  disabled={!!busy || lifecycleDisabled}
                  onClick={() => void loadAssociatedResult(descriptor)}
                >
                  Inspect previous accepted Result · retained history
                </button>
              )}
            {result && resultState ? (
              <>
                <ResultInspection
                  key={resultState.sha256}
                  {...resultState}
                  gateway={integrationGateway}
                  freshness={freshness}
                  handoff={
                    <button
                      className="primary-action"
                      id="open-exact-result"
                      disabled={!!busy || lifecycleDisabled}
                      onClick={() => {
                        setApproval(null);
                        onOpenResult(
                          resultReference(
                            session,
                            result,
                            resultState.bundle.resultPath,
                            resultState.sha256,
                            resultState.origin,
                          ),
                        );
                      }}
                    >
                      <Mark name="open" /> {resultState.origin.kind === "Retained replay" ? "Open retained Result in Evidence" : "Open in Evidence"}
                    </button>
                  }
                />
                <details className="eng-panel">
                  <summary>Result locator and full SHA-256</summary>
                  <code className="integration-path">{resultState.bundle.resultPath} · {resultState.sha256}</code>
                </details>
                {resultState?.assessment && !resultState.assessment.valid ? (
                  <div className="integration-bad">Protocol / integrity issues are present for this run.</div>
                ) : null}
                <ResultFacts key={resultState!.sha256} result={result} origin={resultState!.origin} />
                <CapabilityComparison descriptor={descriptor} operationId={result.operation.id} result={result} />
                <Artifacts result={result} bundle={resultState!.bundle} />
                <Coverage result={result} />
                <Continuity
                  result={result}
                  selectedEntity={selectedEntity}
                  onInspectEntity={onInspectEntity}
                  pluginRegistry={pluginRegistry}
                  pluginContext={pluginContext}
                />
              </>
            ) : (
              <p className="integration-empty">
                Retained history · No Integration Result has been loaded for this package.
              </p>
            )}
          </section>
        </>
      ) : null}
      <details className="eng-panel">
        <summary id="lifecycle">Installed, desired, project lock and Catalog</summary>
        <AdapterLifecyclePanel
          model={lifecycle}
          disabled={lifecycleDisabled}
          onRefresh={onRefreshLifecycle}
          onCheckProjectLock={onCheckProjectLock}
          onSelectCatalogRelease={onSelectCatalogRelease}
        />
      </details>
      <details className="eng-panel">
        <summary id="local-packages">Local references · separate unverified path</summary>
        <button
          className="primary-action"
          type="button"
          onClick={registerPackage}
          disabled={registryPending || lifecycleDisabled || busy !== null}
        >
          {busy === "package" ? "Registering…" : "Register package"}
        </button>
        <section className="integration-card">
          <CardTitle title="Locally registered references" status={selected?.health ?? "not selected"} />
          {entries.length === 0 ? (
            <p className="integration-empty">No Integration Package is registered for this Studio installation.</p>
          ) : (
            <>
              <div className="integration-row">
                <label>
                  Local reference (select explicitly for this Mission session)
                  <select
                    value={selectedPath ?? ""}
                    title={selectedPath ?? undefined}
                    onChange={(event) => {
                      setInstanceId("");
                      setSelectedPath(event.target.value);
                    }}
                  >
                    <option value="">Choose a local reference</option>
                    {entries.map((entry) => (
                      <option key={entry.manifestPath} value={entry.manifestPath}>
                        {entry.health} · {entry.manifestPath}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="secondary-action" type="button" onClick={unregisterSelected}>
                  Unregister
                </button>
              </div>
              <p className="integration-muted">
                Persistent-local origin. These paths are not automatically linked to this Mission. Unavailable
                means the file could not be read; invalid content means bytes were read and rejected by the
                manifest parser. No reference is deleted automatically.
              </p>
              {selected?.error ? <p className="integration-bad">{selected.error}</p> : null}
              {selected?.descriptor ? <PackageFacts descriptor={selected.descriptor} /> : null}
            </>
          )}
        </section>
      </details>
    </div>
  );
}

function PackageFacts({ descriptor }: { descriptor: IntegrationPackageDescriptor }) {
  return (
    <div className="integration-grid">
      <Fact label="Integration" value={descriptor.integrationId} />
      <Fact label="Adapter" value={`${descriptor.adapterId} · ${descriptor.adapterVersion}`} />
      <Fact label="Protocol" value={descriptor.execution.protocol} />
      <Fact label="Manifest" value={descriptor.manifestVersion} />
      <Fact label="Package capabilities" value={descriptor.advertisedCapabilities.join(", ") || "none"} />
      <Fact label="Operations" value={descriptor.operations.map((item) => item.id).join(", ") || "none"} />
    </div>
  );
}

function CoreInputFacts({
  inputSet,
  compatibility,
}: {
  inputSet: CoreIntegrationInputSet;
  compatibility: IntegrationCompatibility | null;
}) {
  return (
    <div className="integration-grid">
      <Fact label="Input Set" value={inputSet.inputSetVersion} />
      <Fact label="Load" value={inputSet.loadResult ?? "unknown"} />
      <Fact label="Lint" value={inputSet.lintResult ?? "unknown"} />
      <Fact label="Fingerprint" value={shortSha(inputSet.inputSetSha256)} />
      <Fact label="Compatibility" value={compatibility?.state ?? "unknown"} />
      <Fact label="Surfaces" value={`${inputSet.surfaces.filter((item) => item.status === "available").length}/${inputSet.surfaces.length} available`} />
      {compatibility?.reasons.map((reason) => (
        <div className="integration-reason" key={`${reason.code}-${reason.message}`}>
          <code>{reason.code}</code><span>{reason.message}</span>
        </div>
      ))}
    </div>
  );
}

function ProfileFacts({ profile }: { profile: ProfileState }) {
  return (
    <div className="integration-grid">
      <Fact label="Profile" value={`${profile.document.identity.id} · ${profile.document.identity.version}`} />
      <Fact label="Envelope" value={profile.document.identity.profileVersion} />
      <Fact label="Schema" value={profile.document.identity.schemaVersion} />
      <Fact label="Fingerprint" value={shortSha(profile.document.sha256)} />
      <Fact label="Validation" value={profile.validation.status} />
      {!profile.validation.valid ? (
        <div className="integration-reason wide">
          {profile.validation.errors.map((item, index) => <span key={index}>{item}</span>)}
        </div>
      ) : null}
    </div>
  );
}

function CapabilityComparison({
  descriptor,
  operationId,
  result,
}: {
  descriptor: IntegrationPackageDescriptor;
  operationId: string;
  result: IntegrationResult;
}) {
  const operation = descriptor.operations.find((item) => item.id === operationId);
  return (
    <section className="integration-subsection">
      <h2>Capabilities</h2>
      <div className="capability-columns">
        <CapabilityList label="Package advertised" values={descriptor.advertisedCapabilities} />
        <CapabilityList label="Operation advertised" values={operation?.capabilities ?? []} />
        <CapabilityList label="Result exercised" values={result.capabilities} />
      </div>
    </section>
  );
}

function CapabilityList({ label, values }: { label: string; values: string[] }) {
  return (
    <div className="capability-list">
      <strong>{label}</strong>
      {values.length ? values.map((value) => <code key={value}>{value}</code>) : <span>none</span>}
    </div>
  );
}

function Artifacts({ result, bundle }: { result: IntegrationResult; bundle: IntegrationBundleRead }) {
  const checks = new Map(bundle.artifactChecks.map((item) => [item.artifactId, item]));
  return (
    <section className="integration-subsection">
      <h2>Artifacts</h2>
      {result.artifacts.length === 0 ? <p className="integration-empty">No artifacts declared.</p> : (
        <div className="artifact-list">
          {result.artifacts.map((artifact) => {
            const check = checks.get(artifact.id);
            return (
              <article
                key={artifact.id}
                id={artifactElementId(artifact.id)}
                className="artifact-row"
                tabIndex={-1}
              >
                <div><strong>{artifact.id}</strong><code>{artifact.kind}</code></div>
                <span>{artifact.status}</span>
                <code>{artifact.path ?? "—"}</code>
                <span>{check?.sha256Matches === true ? "digest verified" : check?.sha256Matches === false ? "digest mismatch" : "digest n/a"}</span>
                <small>{artifact.derivedFromMappings.length ? `Mappings: ${artifact.derivedFromMappings.join(", ")}` : "No mapping references"}</small>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function Coverage({ result }: { result: IntegrationResult }) {
  if (result.coverage.mode === "producer-owned-v1") {
    return (
      <section className="integration-subsection">
        <div className="subsection-heading">
          <h2>Producer Coverage</h2>
          <span className="status-pill">producer owned</span>
        </div>
        <p className="integration-muted">
          Generic coverage interpretation is unavailable for this Result version.
          The structured producer content is retained without conversion.
        </p>
        <pre className="integration-json">{result.coverage.sourceJson}</pre>
      </section>
    );
  }
  const states = new Map<string, number>();
  for (const record of result.coverage.records) {
    states.set(record.state, (states.get(record.state) ?? 0) + 1);
  }
  return (
    <section className="integration-subsection">
      <div className="subsection-heading">
        <h2>Projection Coverage</h2>
        <span className="status-pill">{result.coverage.status}</span>
      </div>
      <p className="integration-muted">
        Complete coverage means complete accounting of the declared scope; it does not mean that every entity was projected.
      </p>
      <div className="coverage-grid">
        {["projected", "partially_projected", "intentionally_not_projected", "not_projected", "unsupported", "blocked", "not_applicable"].map((state) => (
          <div key={state}><strong>{states.get(state) ?? 0}</strong><span>{state.replaceAll("_", " ")}</span></div>
        ))}
      </div>
    </section>
  );
}

function Continuity({
  result,
  selectedEntity,
  onInspectEntity,
  pluginRegistry,
  pluginContext,
}: {
  result: IntegrationResult;
  selectedEntity: EntityRef | null;
  onInspectEntity: (subject: EntityRef) => void;
  pluginRegistry: IntegrationPluginRegistry;
  pluginContext: IntegrationPluginContext | null;
}) {
  const mappings = selectedEntity
    ? result.mappings.filter((mapping) => mapping.sources.some((source) => sameRef(source, selectedEntity)))
    : result.mappings;
  return (
    <section className="integration-subsection">
      <div className="subsection-heading">
        <h2>Contract Continuity</h2>
        {selectedEntity ? <code>{selectedEntity.domain}/{selectedEntity.id}</code> : <span>All explicit mappings</span>}
      </div>
      {mappings.length === 0 ? <p className="integration-empty">No explicit Result mapping matches this context.</p> : (
        <div className="mapping-list">
          {mappings.map((mapping) => (
            <article key={mapping.id} className="mapping-row">
              <strong>{mapping.id}</strong>
              <div className="mapping-sides">
                <div>
                  <small>Core sources</small>
                  {mapping.sources.map((source) => (
                    <button key={`${source.domain}/${source.id}`} type="button" onClick={() => onInspectEntity(source)}>
                      {source.domain}/{source.id}
                    </button>
                  ))}
                </div>
                <span aria-hidden="true">→</span>
                <div>
                  <small>Target refs</small>
                  {mapping.targets.map((target) => (
                    pluginContext ? (
                      <IntegrationTargetInspectorHost
                        key={`${target.namespace}/${target.kind}/${target.id}`}
                        registry={pluginRegistry}
                        input={{ mapping, target }}
                        context={pluginContext}
                      />
                    ) : (
                      <code key={`${target.namespace}/${target.kind}/${target.id}`}>
                        {target.namespace} · {target.kind} · {target.id}
                      </code>
                    )
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function CardTitle({ title, status, family = null }: { title: string; status: string; family?: DisplayFamily | null }) {
  return <div className="integration-card-title"><h2><FamilyLabel family={family}>{title}</FamilyLabel></h2><span className="status-pill">{status}</span></div>;
}

function Fact({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return <div className="integration-fact"><small>{label}</small><strong>{value}</strong>{detail ? <span>{detail}</span> : null}</div>;
}

async function loadPackageEntry(
  gateway: TauriIntegrationGateway,
  path: string,
): Promise<PackageEntry> {
  return readLocalReference(path, path=>gateway.readPackageManifest(path), parseIntegrationPackageManifest);
}

function sameRef(left: EntityRef, right: EntityRef): boolean {
  return left.domain === right.domain && left.id === right.id;
}

function artifactElementId(artifactId: string): string {
  return `integration-artifact-${encodeURIComponent(artifactId)}`;
}

function shortSha(value: string | null): string {
  return value ? `${value.slice(0, 12)}…` : "unavailable";
}

function createRequestId(prefix: string): string {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}-${id}`;
}

function readStringList(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function writeStringList(key: string, value: string[]) {
  localStorage.setItem(key, JSON.stringify(value));
}

function readAssociation(key: string, id: string): string | null {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return null;
    }
    const candidate = (value as Record<string, unknown>)[id];
    return typeof candidate === "string" ? candidate : null;
  } catch {
    return null;
  }
}

function writeAssociation(key: string, id: string, path: string) {
  let current: Record<string, unknown> = {};
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      current = { ...(parsed as Record<string, unknown>) };
    }
  } catch {
    current = {};
  }
  current[id] = path;
  localStorage.setItem(key, JSON.stringify(current));
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}


function disclose(id: string) {
  const summary = document.getElementById(id);
  const panel = summary?.closest("details");
  if (panel) panel.open = true;
  summary?.focus();
  summary?.scrollIntoView({block:"start"});
}
