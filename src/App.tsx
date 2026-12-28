import studioIconUrl from "../assets/app-icon.png";
import { AttentionContext, useAttention } from "./features/attention/Attention";
import { RepresentationFocus } from "./features/intelligence/representationFocus";
import { useSignals } from "./features/intelligence/useSignals";
import { ToolGlyph } from "./features/presentation/ToolGlyph";
import { SourceInventoryProvider, SourceBrowser } from "./features/experience/SourceInventory";
import type { SelectionOrigin, StudioSelection } from "./mission/selection";
import { entityKey, type EntityRef } from "./mission/entityRef";
import { PresentationMemory } from "./features/experience/presentationMemory";
import { InvestigationPanel } from "./features/investigation/InvestigationPanel";
import { MissionPerspective } from "./features/experience/MissionPerspective";
import { InspectorFrame } from "./features/experience/InspectorFrame";
import { InspectionContent } from "./features/experience/InspectionContent";
import { advanceInspection, inspectionIdentity, type Inspection } from "./features/experience/inspection";
import { familyForDomain, familyForScenarioAtom } from "./features/presentation/familyMarkers";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";

import {
  initialStudioState,
  studioReducer,
  type MissionOpenFailure,
  type MissionWorkspaceView,
} from "./app/studioState";
import { TauriCoreGateway } from "./core/TauriCoreGateway";
import {
  CORE_EXECUTABLE_STORAGE_KEY,
  CoreCompatibilityError,
  normalizeCoreExecutable,
} from "./core/coreCompatibility";
import { SurfaceCaptureButton } from "./features/capture/SurfaceCaptureButton";
import { EntityExplorer } from "./features/explorer/EntityExplorer";
import type { Attempt } from "./integrations/prepared";
import { IntegrationsWorkspace } from "./features/integrations/IntegrationsWorkspace";
import { CoreProvenance } from "./features/core/CoreProvenance";
import { MissionLauncher } from "./features/launcher/MissionLauncher";
import { OperationsWorkspace } from "./features/operations/OperationsWorkspace";
import { RelationsWorkspace } from "./features/relationships/RelationsWorkspace";
import { ValidationFindingsDrawer } from "./features/validation/ValidationFindingsDrawer";
import { EntityXRay } from "./features/xray/EntityXRay";
import { MissionHydrator, MissionStructuralInvalidError } from "./mission/MissionHydrator";
import { ScenarioHydrator } from "./convergence/ScenarioHydrator";
import { requestScenario } from "./convergence/requestScenario";
import { buildScenarioUnderstanding } from "./convergence/scenarioUnderstanding";
import { ScenarioWorkspace, ScenarioSources } from "./features/scenarios/ScenarioWorkspace";
import { buildEvidenceUnderstanding } from "./convergence/evidenceUnderstanding";
import { IntegrationResultHydrator, IntegrationResultConsistencyError, IntegrationResultProtocolError } from "./convergence/IntegrationResultHydrator";
import { TauriIntegrationGateway } from "./integrations/TauriIntegrationGateway";
import { exactRequest, freshResult, resultReference, type ExactResult } from "./convergence/resultReference";
import { EvidenceManifestHydrator, EvidenceManifestProtocolError } from "./convergence/EvidenceManifestHydrator";
import { TauriEvidenceGateway } from "./convergence/TauriEvidenceGateway";

import { ReplayRequestGuard } from "./convergence/replayRequestGuard";
import { EvidenceReplayWorkspace } from "./features/evidence/EvidenceReplayWorkspace";
import {
  AdapterLifecycleConsistencyError,
  AdapterLifecycleHydrator,
  AdapterLifecycleProtocolError,
} from "./convergence/AdapterLifecycleHydrator";
import { TauriAdapterLifecycleGateway } from "./convergence/TauriAdapterLifecycleGateway";
import { buildAdapterLifecycleReadModel } from "./convergence/adapterLifecycleReadModel";
import type {
  CatalogLifecycleRequest,
  LifecycleHydrationFailure,
  LifecycleRequest,
  PackageBindingRequest,
  TargetedLifecycleRequest,
} from "./convergence/adapterLifecycleSlot";

const RECENT_MISSIONS_KEY = "orbitfabric-studio.recent-missions";
const MAX_RECENTS = 8;

interface InspectionReturnCheckpoint {
  membership: string;
  view: MissionWorkspaceView;
  selection: StudioSelection;
  primaryTop: number;
  surfaceTop: number;
}

function App() {
  const [state, dispatch] = useReducer(studioReducer, initialStudioState);
  const [coreExecutable, setCoreExecutableState] = useState(() =>
    localStorage.getItem(CORE_EXECUTABLE_STORAGE_KEY) ?? "orbitfabric",
  );
  const [recentMissions, setRecentMissions] = useState<string[]>(loadRecentMissions);
  const [validationOpen, setValidationOpen] = useState(false);
  const generationRef = useRef(0);
  const workspacePrimaryRef = useRef<HTMLDivElement>(null);
  const [returnContext,setReturnContext] = useState<{view:MissionWorkspaceView;inspection:Inspection|null;top:number;primaryTop:number;result?:boolean;selection?:StudioSelection}|null>(null);
  const presentationMemory = useMemo(() => new Map<string,unknown>(), [state.activeSession?.sessionId,state.activeSession?.generation]);
  const membershipKey = `${state.activeSession?.sessionId}:${state.activeSession?.generation}`;
  const projectionAttempts = useMemo(() => new Map<string, Attempt>(), [membershipKey]);
  const intelligence = useSignals(membershipKey, !!state.opening);
  const [inspectionState, setInspectionState] = useState<{membership:string;current: Inspection | null; history: Inspection[]}>({membership:membershipKey,current:null,history:[]});
  // A Return checkpoint restores the original reading, not only the Inspector.
  // Entries are ephemeral and invalidated by a new Mission generation.
  const inspectionReturnFrames = useRef<InspectionReturnCheckpoint[]>([]);
  const [representation,setRepresentation]=useState<{context:string;identities:string[]}>({context:"",identities:[]});
  const representationContext=`${membershipKey}:${state.view}`;
  const reportRepresentation=useCallback((identities:string[])=>setRepresentation({context:representationContext,identities}),[representationContext]);
  const inspection = inspectionState.membership === membershipKey ? inspectionState.current : null;
  const inspectionHistory = inspectionState.membership === membershipKey ? inspectionState.history : [];
  const setInspection = (current: Inspection | null) => setInspectionState(s => ({...s,current}));
  const setInspectionHistory = (history: Inspection[] | ((h:Inspection[])=>Inspection[])) => setInspectionState(s => ({...s,history:typeof history === 'function' ? history(s.history) : history}));
  function inspect(next: Inspection) {
    const prior = inspectionState.membership === membershipKey ? inspectionState.current : null;
    if (prior && inspectionIdentity(prior) !== inspectionIdentity(next)) {
      inspectionReturnFrames.current = [...inspectionReturnFrames.current, {
        membership: membershipKey,
        view: state.view,
        selection: { ...state.selection, contextPath: [...state.selection.contextPath] },
        primaryTop: workspacePrimaryRef.current?.scrollTop ?? 0,
        surfaceTop: document.querySelector(".studio-main-surface")?.scrollTop ?? 0,
      }].slice(-20);
    }
    setInspectionState(s => advanceInspection(s,membershipKey,next));
  }
  function inspectUser(next: Inspection) {
    intelligence.inspect(next);
    inspect(next);
  }
  function selectEntity(subject:EntityRef,origin:SelectionOrigin) {
    inspectUser({kind:"entity",entity:subject});
    dispatch({type:"SELECTION_CHANGED",subject,origin});
  }
  useEffect(() => {
    setInspection(null);
    setInspectionHistory([]);
    inspectionReturnFrames.current = [];
    setReturnContext(null);
  }, [state.activeSession?.sessionId, state.activeSession?.generation]);
  useEffect(() => {
    // A native selection may hydrate after a Mission refresh. Do not let this
    // synchronization overwrite a consciously retained relation/atom Inspector.
    if (state.selection.subject && (!inspection || (
      inspection.kind === "entity" &&
      entityKey(inspection.entity) !== entityKey(state.selection.subject)
    ))) {
      inspect({kind: "entity", entity: state.selection.subject});
    }
  }, [state.selection.subject]);
  const [scenarioPickerFailure, setScenarioPickerFailure] = useState<string | null>(null);
  const scenarioHydrator = useMemo(() => new ScenarioHydrator(new TauriCoreGateway()), []);
  const scenarioModel = useMemo(() => buildScenarioUnderstanding(state.scenario), [state.scenario]);
  const evidenceModel = useMemo(() => buildEvidenceUnderstanding(state.scenario, state.integration, state.evidence), [state.scenario, state.integration, state.evidence]);
  const [resultHost, setResultHost] = useState<HTMLDivElement | null>(null);
  const [responseRequest, setResponseRequest] = useState<{target: Inspection; membership: string} | null>(null);
  const [adviceHost, setAdviceHost] = useState<HTMLDivElement | null>(null);
  const attentionContext = useMemo(() => ({}), [membershipKey, state.view, inspection ? inspectionIdentity(inspection) : "", state.scenario, state.opening, evidenceModel]);
  const attention = useAttention(attentionContext, intelligence.active && state.view === "scenarios" && !scenarioModel.pending && !scenarioModel.hydrationFailure && !evidenceModel.failures.length && !Object.values(evidenceModel.pending).some(Boolean));
  useEffect(() => {
    if (!responseRequest) return;
    if (responseRequest.membership === membershipKey && inspection &&
      inspectionIdentity(inspection) === inspectionIdentity(responseRequest.target)) {
      attention.present({kind:"inspection",identity:inspectionIdentity(inspection),meaning:"Inspect declared participation",origin:"user",trigger:"explicit-inspect"});
      // Reveal the Inspector's outer container only. Graph camera and native selection are not involved.
      document.querySelector<HTMLElement>(".experience-inspector")?.scrollIntoView({block:"nearest",behavior:"instant"});
    }
    setResponseRequest(null);
  }, [responseRequest, membershipKey, inspection, attention.present]);
  useEffect(() => {
    if (attention.response?.kind !== "inspection") return;
    const container = document.querySelector<HTMLElement>(".scenario-primary > .scenario-layout");
    const node = container?.querySelector<HTMLElement>('.engineering-node[data-attention="inspection"]');
    if (!container || !node) return;
    const viewport = container.getBoundingClientRect();
    const camera = node.closest(".react-flow")?.getBoundingClientRect();
    if (!camera) return;
    const rect = node.getBoundingClientRect();
    const insideCamera = rect.bottom > camera.top && rect.top < camera.bottom &&
      rect.right > camera.left && rect.left < camera.right;
    const target = insideCamera ? {top: Math.max(rect.top, camera.top), bottom: Math.min(rect.bottom, camera.bottom)} : camera;
    // Reveal the explicitly inspected native node by scrolling the Scenario reader.
    // Never pan, zoom, fit or reconstruct the graph camera.
    if (target.bottom > viewport.bottom - 20) container.scrollTop += target.bottom - viewport.bottom + 20;
    else if (target.top < viewport.top + 20) container.scrollTop += target.top - viewport.top - 20;
  }, [attention.response?.serial]);
  const lastSignal = intelligence.events[intelligence.events.length - 1];
  const focusIdentity = intelligence.active && inspection && !evidenceModel.failures.length &&
    !Object.values(evidenceModel.pending).some(Boolean) && lastSignal?.identity === inspectionIdentity(inspection)
    ? lastSignal.identity : null;
  const integrationGateway = useMemo(() => new TauriIntegrationGateway(), []);
  const integrationHydrator = useMemo(() => new IntegrationResultHydrator(integrationGateway), [integrationGateway]);
  const evidenceHydrator = useMemo(() => new EvidenceManifestHydrator(new TauriEvidenceGateway()), []);
  const [selectedResult, setSelectedResult] = useState<ExactResult | null>(null);
  const [resultFailure, setResultFailure] = useState<string | null>(null);
  const [evidenceBusy, setEvidenceBusy] = useState<string | null>(null);
  const [evidenceFailure, setEvidenceFailure] = useState<string | null>(null);
  const adviceNavigation = useMemo(() => ({ inspection, view: state.view, selection: state.selection }),
    [inspection, state.view, state.selection, evidenceBusy, evidenceFailure, resultFailure, scenarioPickerFailure]);
  // Picker and preview failures can precede a slot request. Quarantine retained
  // associations for advice while preserving the original native replay model.
  const advisoryEvidence = useMemo(() => {
    if (!evidenceBusy && !resultFailure && !evidenceFailure && !scenarioPickerFailure) return evidenceModel;
    return { ...evidenceModel, failedReads: {
      scenario: !!scenarioPickerFailure || evidenceModel.failedReads.scenario,
      results: evidenceBusy === "result" || !!resultFailure || evidenceModel.failedReads.results,
      evidence: evidenceBusy === "evidence" || !!evidenceFailure || evidenceModel.failedReads.evidence,
    }};
  }, [evidenceModel, evidenceBusy, evidenceFailure, resultFailure, scenarioPickerFailure]);
  const replayRevision = useRef(0);
  const cancelReplay = useRef<(() => void) | null>(null);
  const replayGuard = useRef(new ReplayRequestGuard());
  const replayMembership = useRef(state.activeSession);
  replayMembership.current = state.opening ? null : state.activeSession;
  const lifecycleHydrator = useMemo(
    () => new AdapterLifecycleHydrator(new TauriAdapterLifecycleGateway()),
    [],
  );
  const lifecycleModel = useMemo(
    () => buildAdapterLifecycleReadModel(state.lifecycle),
    [state.lifecycle],
  );
  const autoLifecycleMembership = useRef<string | null>(null);
  const hydratedInventories = useRef(new WeakSet<object>());

  useEffect(() => {
    const session = state.activeSession;
    if (!session || state.opening) return;
    const key = `${session.sessionId}\u0000${session.generation}`;
    if (autoLifecycleMembership.current === key) return;
    autoLifecycleMembership.current = key;
    void hydrateInstalledLifecycle(session, "replace");
    // The membership key is the deliberate automatic hydration boundary.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.activeSession?.sessionId, state.activeSession?.generation, state.opening]);

  useEffect(() => {
    const session = state.activeSession;
    const records = state.lifecycle.installed.accepted;
    if (!session || state.opening || !records || hydratedInventories.current.has(records)) return;
    hydratedInventories.current.add(records);
    for (const record of records) {
      void hydrateInstalledVerification(session, record.instanceId);
      void hydrateInstalledPackage(session, {
        instanceId: record.instanceId,
        manifestPath: record.manifestPath,
        expectedManifestSha256: record.manifestSha256,
      });
    }
    // Accepted inventory object identity ensures stale inventory completions cannot start children.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.lifecycle.installed.accepted, state.activeSession?.sessionId, state.activeSession?.generation, state.opening]);

  async function hydrateInstalledLifecycle(
    session: NonNullable<typeof state.activeSession>,
    mode: "replace" | "refresh",
  ) {
    const request: LifecycleRequest = {
      membership: lifecycleMembership(session),
      requestToken: createRequestId(session.generation),
      mode,
    };
    dispatch({ type: "ADAPTER_LIFECYCLE_INSTALLED_REQUESTED", request });
    try {
      const records = await lifecycleHydrator.hydrateInstalled(
        session.core.resolvedExecutable,
        request,
      );
      dispatch({ type: "ADAPTER_LIFECYCLE_INSTALLED_READY", request, records });
    } catch (error) {
      dispatch({
        type: "ADAPTER_LIFECYCLE_INSTALLED_FAILED",
        request,
        failure: lifecycleFailure(error),
      });
    }
  }

  async function hydrateInstalledVerification(
    session: NonNullable<typeof state.activeSession>,
    instanceId: string,
  ) {
    const request: TargetedLifecycleRequest = {
      membership: lifecycleMembership(session),
      requestToken: createRequestId(session.generation),
      mode: "replace",
      target: instanceId,
    };
    dispatch({ type: "ADAPTER_LIFECYCLE_VERIFY_REQUESTED", request });
    try {
      const report = await lifecycleHydrator.hydrateVerify(
        session.core.resolvedExecutable,
        request,
      );
      dispatch({ type: "ADAPTER_LIFECYCLE_VERIFY_READY", request, report });
    } catch (error) {
      dispatch({
        type: "ADAPTER_LIFECYCLE_VERIFY_FAILED",
        request,
        failure: lifecycleFailure(error),
      });
    }
  }

  async function hydrateInstalledPackage(
    session: NonNullable<typeof state.activeSession>,
    binding: Pick<PackageBindingRequest, "instanceId" | "manifestPath" | "expectedManifestSha256">,
  ) {
    const request: PackageBindingRequest = {
      membership: lifecycleMembership(session),
      requestToken: createRequestId(session.generation),
      mode: "replace",
      ...binding,
    };
    dispatch({ type: "ADAPTER_LIFECYCLE_PACKAGE_BINDING_REQUESTED", request });
    try {
      const observation = await lifecycleHydrator.hydratePackageBinding(request);
      dispatch({ type: "ADAPTER_LIFECYCLE_PACKAGE_BINDING_READY", request, observation });
    } catch (error) {
      dispatch({
        type: "ADAPTER_LIFECYCLE_PACKAGE_BINDING_FAILED",
        request,
        failure: lifecycleFailure(error),
      });
    }
  }

  async function checkAdapterProjectLock(lockPath: string) {
    const session = state.activeSession;
    if (!session || state.opening) return;
    const request: TargetedLifecycleRequest = {
      membership: lifecycleMembership(session),
      requestToken: createRequestId(session.generation),
      mode: state.lifecycle.projectLock.accepted?.lockPath === lockPath ? "refresh" : "replace",
      target: lockPath,
    };
    dispatch({ type: "ADAPTER_LIFECYCLE_PROJECT_LOCK_REQUESTED", request });
    try {
      const report = await lifecycleHydrator.hydrateProjectLock(
        session.core.resolvedExecutable,
        request,
      );
      dispatch({ type: "ADAPTER_LIFECYCLE_PROJECT_LOCK_READY", request, report });
    } catch (error) {
      dispatch({
        type: "ADAPTER_LIFECYCLE_PROJECT_LOCK_FAILED",
        request,
        failure: lifecycleFailure(error),
      });
    }
  }

  async function selectAdapterCatalogRelease(
    catalogPath: string,
    sourceCoordinate: string,
    releaseVersion: string,
  ) {
    const session = state.activeSession;
    if (!session || state.opening) return;
    const request: CatalogLifecycleRequest = {
      membership: lifecycleMembership(session),
      requestToken: createRequestId(session.generation),
      mode: "replace",
      catalogPath,
      sourceCoordinate,
      releaseVersion,
    };
    dispatch({ type: "ADAPTER_LIFECYCLE_CATALOG_REQUESTED", request });
    try {
      const selection = await lifecycleHydrator.hydrateCatalogRelease(
        session.core.resolvedExecutable,
        request,
      );
      dispatch({ type: "ADAPTER_LIFECYCLE_CATALOG_READY", request, selection });
    } catch (error) {
      dispatch({
        type: "ADAPTER_LIFECYCLE_CATALOG_FAILED",
        request,
        failure: lifecycleFailure(error),
      });
    }
  }

  async function chooseReplayResult(sourcePath?:string, exact?: ExactResult, relocate = false) {
    if (!state.activeSession || state.opening) return;
    const ticket = { membership: { sessionId: state.activeSession.sessionId, generation: state.activeSession.generation }, requestToken: createRequestId(state.activeSession.generation) };
    replayRevision.current++;
    cancelReplay.current?.();
    cancelReplay.current = null;
    replayGuard.current.begin(ticket);
    const current = () => replayGuard.current.accepts(ticket, replayMembership.current);
    setEvidenceBusy("result");
    let locator = sourcePath;
    try {
      const selected = sourcePath ?? await open({ multiple: false, directory: false,
        title: relocate ? "Locate identical Result" : "Load exact Integration Result",
        filters: [{ name: "Integration Result", extensions: ["json"] }] });
      if (!current() || typeof selected !== "string") return;
      locator = selected;
      setResultFailure(null);
      setSelectedResult(exact ?? null);
      const reference = exact ?? await freshResult(ticket.membership, selected,
        (await integrationGateway.readResultBundle(selected)).resultText);
      if (!current()) return;
      const request = exactRequest(ticket, reference, selected);
      setSelectedResult(reference);
      cancelReplay.current = () => dispatch({type:"INTEGRATION_RESULT_HYDRATION_FAILED", request,
        failure:{class:"consistency",message:"Read superseded before verification."}});
      dispatch({ type: "INTEGRATION_RESULT_REQUESTED", request });
      try {
        const observation = await integrationHydrator.hydrate(request);
        if (!current()) return;
        setSelectedResult({...reference, resultPath:selected});
        dispatch({ type: "INTEGRATION_RESULT_READY", request, observation });
      } catch (error) {
        if (!current()) return;
        const failure = { class: error instanceof IntegrationResultProtocolError ? "protocol" as const : error instanceof IntegrationResultConsistencyError ? "consistency" as const : "transport" as const, message: errorMessage(error) };
        dispatch({ type: "INTEGRATION_RESULT_HYDRATION_FAILED", request, failure });
        throw error;
      }
    } catch (error) { if (current()) setResultFailure(`${locator ?? "Picker"} · ${errorMessage(error)}`); } finally { if (current()) { cancelReplay.current = null; setEvidenceBusy(null); } }
  }

  async function chooseEvidenceSet(sourcePath?:string, expectedManifestSha256?:string) {
    if (!state.activeSession || state.opening) return;
    const ticket = { membership: { sessionId: state.activeSession.sessionId, generation: state.activeSession.generation }, requestToken: createRequestId(state.activeSession.generation) };
    replayRevision.current++;
    cancelReplay.current?.();
    cancelReplay.current = null;
    replayGuard.current.begin(ticket);
    const current = () => replayGuard.current.accepts(ticket, replayMembership.current);
    let selected: string | null = null;
    setEvidenceBusy("evidence");
    try {
      selected = sourcePath ?? await open({ multiple: false, directory: false, title: expectedManifestSha256 ? "Locate identical manifest" : "Load retained Evidence Set", filters: [{ name: "Evidence Set", extensions: ["json"] }] });
      if (!current() || typeof selected !== "string") return;
      setEvidenceFailure(null);
      const request = { ...ticket, targetPath: selected, expectedManifestSha256, mode: expectedManifestSha256 ? "refresh" as const : "replace" as const };
      cancelReplay.current = () => dispatch({type:"EVIDENCE_SET_HYDRATION_FAILED", request,
        failure:{class:"transport",message:"Read superseded before verification."}});
      dispatch({ type: "EVIDENCE_SET_REQUESTED", request });
      try {
      const observation = await evidenceHydrator.hydrate(request);
      if (!current()) return;
      dispatch({ type: "EVIDENCE_SET_READY", request, observation });
      } catch (error) {
        if (!current()) return;
        dispatch({ type: "EVIDENCE_SET_HYDRATION_FAILED", request, failure: { class: error instanceof EvidenceManifestProtocolError ? "protocol" : "transport", message: errorMessage(error) } });
        throw error;
      }
    } catch (error) { if (current()) setEvidenceFailure(`${selected} · ${errorMessage(error)}`); }
    finally { if (current()) { cancelReplay.current = null; setEvidenceBusy(null); } }
  }

  async function chooseScenario(sourcePath?:string) {
    const capturedSession = state.activeSession;
    if (!capturedSession) return;
    setScenarioPickerFailure(null);
    try {
      const selected = sourcePath ?? await open({ multiple: false, directory: false, title: "Choose OrbitFabric Scenario",
        filters: [{ name: "Scenario", extensions: ["yaml", "yml"] }] });
      if (typeof selected !== "string") return;
      await requestScenario(scenarioHydrator, dispatch, capturedSession, selected, "replace", createRequestId(capturedSession.generation));
    } catch (error) {
      setScenarioPickerFailure(errorMessage(error));
    }
  }

  async function refreshScenario() {
    if (!state.activeSession || !state.scenario.accepted) return;
    await requestScenario(scenarioHydrator, dispatch, state.activeSession,
      state.scenario.accepted.targetPath, "refresh", createRequestId(state.activeSession.generation));
  }

  const hydrator = useMemo(
    () => new MissionHydrator(new TauriCoreGateway()),
    [],
  );

  function setCoreExecutable(value: string) {
    setCoreExecutableState(value);
    localStorage.setItem(CORE_EXECUTABLE_STORAGE_KEY, value);
  }

  async function chooseAndOpenMission() {
    const selected = await open({
      directory: true,
      multiple: false,
      title: "Open OrbitFabric mission",
    });

    if (typeof selected !== "string") {
      return;
    }

    await beginOpen(selected, false);
  }

  async function beginOpen(selectedPath: string, isRefresh: boolean) {
    replayRevision.current++;
    cancelReplay.current?.();
    cancelReplay.current = null;
    setSelectedResult(null);
    setResultFailure(null);
    replayGuard.current.invalidate();
    setEvidenceBusy(null);
    setEvidenceFailure(null);
    setValidationOpen(false);
    setScenarioPickerFailure(null);
    const generation = ++generationRef.current;
    const requestId = createRequestId(generation);

    dispatch({
      type: "MISSION_OPEN_REQUESTED",
      opening: {
        requestId,
        generation,
        selectedPath,
        isRefresh,
      },
    });

    try {
      const primary = await hydrator.openPrimary({
        selectedPath,
        configuredExecutable: normalizeCoreExecutable(coreExecutable),
        requestId,
        generation,
      });

      dispatch({ type: "MISSION_PRIMARY_COMMITTED", session: primary });
      rememberRecent(primary.source.selectedPath);

      const lintTask = hydrator
        .hydrateLint(primary)
        .then((lint) => {
          dispatch({ type: "MISSION_LINT_READY", sessionId: requestId, lint });
        })
        .catch((error) => {
          dispatch({
            type: "MISSION_SECONDARY_FAILED",
            sessionId: requestId,
            surface: "lint",
            message: errorMessage(error),
          });
        });

      const relationshipsTask = hydrator
        .hydrateEntityIndex(primary)
        .then(async (entityIndex) => {
          dispatch({
            type: "MISSION_ENTITY_INDEX_READY",
            sessionId: requestId,
            entityIndex,
          });

          try {
            const relationships = await hydrator.hydrateRelationships(primary, entityIndex);
            dispatch({
              type: "MISSION_RELATIONSHIPS_READY",
              sessionId: requestId,
              relationships,
            });
          } catch (error) {
            dispatch({
              type: "MISSION_SECONDARY_FAILED",
              sessionId: requestId,
              surface: "relationships",
              message: errorMessage(error),
            });
          }
        })
        .catch((error) => {
          dispatch({
            type: "MISSION_SECONDARY_FAILED",
            sessionId: requestId,
            surface: "entities",
            message: errorMessage(error),
          });
          dispatch({
            type: "MISSION_SECONDARY_FAILED",
            sessionId: requestId,
            surface: "relationships",
            message: "Relationship hydration requires a compatible Entity Index.",
          });
        });

      await Promise.allSettled([lintTask, relationshipsTask]);
      await hydrator.clearRequestTempBestEffort(requestId);
    } catch (error) {
      dispatch({
        type: "MISSION_OPEN_FAILED",
        requestId,
        failure: openFailure(error),
      });
    }
  }

  function rememberRecent(path: string) {
    setRecentMissions((current) => {
      const next = [path, ...current.filter((item) => item !== path)].slice(0, MAX_RECENTS);
      localStorage.setItem(RECENT_MISSIONS_KEY, JSON.stringify(next));
      return next;
    });
  }

  const session = state.activeSession;

  if (session === null) {
    return (
      <MissionLauncher
        isOpening={state.opening !== null}
        coreExecutable={coreExecutable}
        recentMissions={recentMissions}
        failure={state.openFailure}
        onCoreExecutableChange={setCoreExecutable}
        onOpenMission={chooseAndOpenMission}
        onOpenRecent={(path) => beginOpen(path, false)}
      />
    );
  }

  const mission = session.snapshot.mission;
  const isOpeningReplacement = state.opening !== null;
  const selectedEntity = state.selection.subject;
  function inventoryLoad(load: (path:string)=>Promise<void>) {
    const revision = replayRevision.current;
    return async (path:string) => {
      if (revision === replayRevision.current) await load(path);
    };
  }
  function returnToContext() {
    if (!returnContext) return;
    replayRevision.current++;
    intelligence.reset();
    if (returnContext.selection) dispatch({type:"INSPECTION_RETURNED",membership:membershipKey,
      view:returnContext.view,selection:returnContext.selection});
    else dispatch({type:"WORKSPACE_VIEW_CHANGED",view:returnContext.view});
    setInspection(returnContext.inspection);
    const primary = workspacePrimaryRef.current;
    requestAnimationFrame(()=>{
      if (!primary || primary !== workspacePrimaryRef.current || !primary.isConnected) return;
      document.querySelector(".studio-main-surface")?.scrollTo(0,returnContext.top);
      primary.scrollTo(0,returnContext.primaryTop);
      if (returnContext.result) primary.querySelector<HTMLButtonElement>("#open-exact-result")?.focus({preventScroll:true});
    });
    setReturnContext(null);
  }
  const changeWorkspaceView = (view: MissionWorkspaceView) => {
    if (returnContext?.result && view !== "evidence") setReturnContext(null);
    replayRevision.current++;
    workspacePrimaryRef.current?.scrollTo({ top: 0, left: 0 });
    dispatch({ type: "WORKSPACE_VIEW_CHANGED", view });
  };


  return (
    <AttentionContext.Provider value={attention}><RepresentationFocus.Provider value={state.view === "scenarios" ? null : focusIdentity}><PresentationMemory.Provider value={presentationMemory}><SourceInventoryProvider key={membershipKey} session={session}><main className="studio-shell">
      <header className="studio-topbar">
        <div className="mission-title-block">
          <span className="studio-wordmark"><img src={studioIconUrl} width={32} height={32} alt=""/>OrbitFabric Studio</span>
          <div className="mission-title">
            <strong>{mission?.name ?? "Mission"}</strong>
            <span>
              <code>{mission?.id}</code>
              {mission ? ` · model ${mission.model_version}` : ""}
            </span>
          </div>
        </div>

        <nav className="workspace-nav" aria-label="Mission workspace">
          <button
            type="button"
            aria-current={state.view === "overview" ? "page" : undefined}
            className={state.view === "overview" ? "is-active" : ""}
            onClick={() => changeWorkspaceView("overview")}
          >
            Overview
          </button>
          {session.snapshot.model ? (
            <button
              type="button"
              aria-current={state.view === "operations" ? "page" : undefined}
            className={state.view === "operations" ? "is-active" : ""}
              onClick={() => changeWorkspaceView("operations")}
            >
              Operations
            </button>
          ) : null}
          {session.readiness.entities === "ready" ? (
            <button
              type="button"
              aria-current={state.view === "explore" ? "page" : undefined}
            className={state.view === "explore" ? "is-active" : ""}
              onClick={() => changeWorkspaceView("explore")}
            >
              Explore
            </button>
          ) : null}
          {session.readiness.relationships === "ready" ? (
            <button
              type="button"
              aria-current={state.view === "relations" ? "page" : undefined}
            className={state.view === "relations" ? "is-active" : ""}
              onClick={() => changeWorkspaceView("relations")}
            >
              Relations
            </button>
          ) : null}
          <button
            type="button"
            aria-current={state.view === "scenarios" ? "page" : undefined}
            className={state.view === "scenarios" ? "is-active" : ""}
            onClick={() => changeWorkspaceView("scenarios")}
          >
            Scenarios
          </button>
          <button
            type="button"
            aria-current={state.view === "integrations" ? "page" : undefined}
            className={state.view === "integrations" ? "is-active" : ""}
            onClick={() => changeWorkspaceView("integrations")}
          >
            Integrations
          </button>
          <button type="button" aria-current={state.view === "evidence" ? "page" : undefined}
            className={state.view === "evidence" ? "is-active" : ""}
            onClick={() => changeWorkspaceView("evidence")}>
            Evidence
          </button>
        </nav>

        <div className="topbar-actions">
          <CoreProvenance
            session={session}
            configuredExecutable={coreExecutable}
            onConfiguredExecutableChange={setCoreExecutable}
          />
          <SurfaceCaptureButton
            missionId={mission?.id ?? "mission"}
            view={state.view}
            selection={selectedEntity}
            disabled={isOpeningReplacement}
          />
          <button
            className="secondary-action"
            type="button"
            disabled={isOpeningReplacement}
            onClick={() => beginOpen(session.source.selectedPath, true)}
          >
            <ToolGlyph action="refresh" />{state.opening?.isRefresh ? "Refreshing…" : "Refresh"}
          </button>
          <button
            className="secondary-action"
            type="button"
            disabled={isOpeningReplacement}
            onClick={chooseAndOpenMission}
          >
            <ToolGlyph action="open" />Open Mission
          </button>
        </div>
      </header>

      {state.openFailure ? <ReplacementFailure failure={state.openFailure} /> : null}

      {isOpeningReplacement ? (
        <div className="opening-overlay-status" role="status">
          Reading mission through Core…
        </div>
      ) : null}

      {session.lint && session.lint.findings.length > 0 ? (
        <button
          className="diagnostic-summary"
          type="button"
          aria-haspopup="dialog"
          aria-expanded={validationOpen}
          aria-controls="validation-findings-dialog"
          onClick={() => setValidationOpen(true)}
        >
          <strong>Validation findings</strong>
          <span>
            {session.lint.summary.errors} errors · {session.lint.summary.warnings} warnings ·{" "}
            {session.lint.summary.info} info
          </span>
          <small>Review findings</small>
        </button>
      ) : null}

      <section className="studio-main-surface">
        <div className="studio-capture-surface">
      <InvestigationPanel key={`${session.sessionId}:${session.generation}`} session={session} slot={state.scenario} evidence={evidenceModel}
        scenarioSlice={state.view === "scenarios"} contextualHost={adviceHost} resultHost={resultHost} advisoryEvidence={advisoryEvidence} intelligence={intelligence} navigation={adviceNavigation} selection={selectedEntity} inspection={inspection} onInspect={target => {
          inspectUser(target);
          if (state.view === "scenarios") setResponseRequest({target,membership:membershipKey});
        }}
        onScenarios={()=>{setReturnContext({view:state.view,inspection,primaryTop:workspacePrimaryRef.current?.scrollTop??0,top:document.querySelector(".studio-main-surface")?.scrollTop??0});changeWorkspaceView("scenarios");}}
        onEvidence={()=>{setReturnContext({view:state.view,inspection,primaryTop:workspacePrimaryRef.current?.scrollTop??0,top:document.querySelector(".studio-main-surface")?.scrollTop??0});changeWorkspaceView("evidence");}}
        canReturn={!!returnContext} onReturnContext={returnToContext}
        disabled={isOpeningReplacement}/>

        <div
          className={`workspace-layout${inspection ? " has-experience-inspector" : ""}`}
        >
          <div className={`workspace-primary${state.view === "scenarios" ? " scenario-primary" : ""}`} ref={workspacePrimaryRef}>
            <div className="investigation-result-slot" ref={setResultHost}/>
            {(state.view === "integrations" || (state.view === "evidence" && returnContext?.result)) &&
              <div style={{display:state.view === "integrations" ? "contents" : "none"}}>
              <div className="experience-tools"><button className="secondary-action" onClick={()=>changeWorkspaceView("evidence")}>Browse retained Results and Evidence</button><button className="secondary-action" onClick={()=>changeWorkspaceView("scenarios")}>Browse Scenario sources</button></div><IntegrationsWorkspace key={membershipKey} attempts={projectionAttempts} onOpenResult={reference=>{
                  setReturnContext({view:state.view, inspection, result:true,selection:state.selection,primaryTop:workspacePrimaryRef.current?.scrollTop??0,
                    top:document.querySelector(".studio-main-surface")?.scrollTop??0});
                  changeWorkspaceView("evidence");
                  requestAnimationFrame(()=>workspacePrimaryRef.current?.querySelector<HTMLButtonElement>(".replay-controls button")?.focus());
                  void chooseReplayResult(reference.resultPath, reference);
                }}
                session={session}
                lifecycle={lifecycleModel}
                lifecycleDisabled={isOpeningReplacement}
                selectedEntity={selectedEntity}
                onRefreshLifecycle={() => hydrateInstalledLifecycle(session, "refresh")}
                onCheckProjectLock={checkAdapterProjectLock}
                onSelectCatalogRelease={selectAdapterCatalogRelease}
                onInspectEntity={(subject) => {
                  changeWorkspaceView("explore");
                  selectEntity(subject,"integrations");
                }}
              />
              </div>}
            {state.view === "evidence" ? (
              <><div className="experience-tools"><button className="secondary-action" onClick={()=>changeWorkspaceView("scenarios")}>Browse Scenario sources</button><button className="secondary-action" onClick={()=>changeWorkspaceView("integrations")}>Installed, desired and registered resources</button></div>
              <details className="eng-panel"><summary>Result and Evidence source folders</summary>
              <SourceBrowser kind="result" onLoad={inventoryLoad(chooseReplayResult)} disabled={isOpeningReplacement||!!evidenceBusy}/>
              <SourceBrowser kind="evidence" onLoad={inventoryLoad(chooseEvidenceSet)} disabled={isOpeningReplacement||!!evidenceBusy}/>
              </details>
              {(returnContext?.result || resultFailure || selectedResult || state.evidence.accepted) &&
              <section className="direct-evidence replay-controls" aria-live="polite">
                {returnContext?.result && <button className="secondary-action" onClick={returnToContext}>Return to Integration Result</button>}
                {resultFailure && <p role="alert" className="evidence-failure">{resultFailure}</p>}
                {selectedResult && <>
                  <details open={!!resultFailure}><summary>Exact Result request · generation {selectedResult.membership.generation}</summary><strong>{selectedResult.origin.kind} · {Object.values(selectedResult.context).join(" / ")}</strong>
                  <p>Expected SHA-256 · {selectedResult.expectedResultSha256} · {selectedResult.resultPath}</p></details>
                  <button className="secondary-action" aria-disabled={!!evidenceBusy || isOpeningReplacement} onClick={()=>!evidenceBusy && void chooseReplayResult(selectedResult.resultPath, selectedResult)}>Retry exact Result</button>
                  <button className="secondary-action" aria-disabled={!!evidenceBusy || isOpeningReplacement} onClick={()=>!evidenceBusy && void chooseReplayResult(undefined, selectedResult, true)}>Locate identical Result</button>
                </>}
                {state.evidence.accepted && <button className="secondary-action" aria-disabled={!!evidenceBusy || isOpeningReplacement}
                  onClick={()=>!evidenceBusy && void chooseEvidenceSet(state.evidence.accepted!.targetPath,state.evidence.accepted!.manifestSha256)}>Refresh exact manifest and references</button>}
                {state.evidence.accepted && <button className="secondary-action" disabled={!!evidenceBusy || isOpeningReplacement}
                  onClick={()=>void chooseEvidenceSet(undefined,state.evidence.accepted!.manifestSha256)}>Locate identical manifest</button>}
              </section>}
              <EvidenceReplayWorkspace selectedSha={selectedResult?.expectedResultSha256}
                onSelect={sha=>{
                  const r = evidenceModel.results.find(item=>item.sha256===sha);
                  if (r) void chooseReplayResult(r.locator, resultReference(session,r.result,r.locator,r.sha256,r.origin));
                }} key={`${session.sessionId}:${session.generation}:${evidenceModel.scenario?.sha256 ?? "none"}`} model={evidenceModel} busy={state.opening ? "mission" : evidenceBusy} failure={evidenceFailure}
                onChooseResult={()=>void chooseReplayResult()} onChooseEvidence={()=>void chooseEvidenceSet()} /></>
            ) : state.view === "scenarios" ? (
              <div className="scenario-layout"><div className="scenario-surface"><ScenarioSources><SourceBrowser kind="scenario" onLoad={chooseScenario} disabled={isOpeningReplacement||!!scenarioModel.pending} selectedPath={scenarioModel.sourcePath}/></ScenarioSources>
              <ScenarioWorkspace onRepresented={reportRepresentation} selectedRelation={inspection?.kind === "relation" ? inspection.id : null} onInspectRelation={id=>inspectUser({kind:"relation",id})} selectedAtom={inspection?.kind === "atom" && inspection.scenario.sourceSha256 === scenarioModel.sourceSha256 ? inspection.atom.id : null}
                onInspectAtom={atom => inspectUser({kind:"atom",atom,scenario:scenarioModel})} model={scenarioModel} session={session} selectedEntity={inspection?.kind === "entity" ? inspection.entity : null}
                disabled={isOpeningReplacement} pickerFailure={scenarioPickerFailure}
                onChoose={()=>void chooseScenario()} onRefresh={refreshScenario}
                onInspectEntity={(subject) => selectEntity(subject,"scenarios")}
              /></div></div>
            ) : state.view === "operations" ? (
              <OperationsWorkspace
                session={session}
                selectedEntity={selectedEntity}
                focusedMode={state.operationsMode}
                onSelectMode={(subject) =>
                  selectEntity(subject,"operations")
                }
                onInspectEntity={(subject) => {
                  changeWorkspaceView("explore");
                  selectEntity(subject,"operations");
                }}
              />
            ) : state.view === "explore" ? (
              <EntityExplorer
                key={membershipKey}
                session={session}
                selectedEntity={selectedEntity}
                onSelectEntity={(subject) =>
                  selectEntity(subject,"explorer")
                }
              />
            ) : state.view === "relations" ? (
              <RelationsWorkspace
                session={session}
                subject={selectedEntity}
                contextPath={state.selection.contextPath}
                onFollow={(step) => {
                  inspectUser({ kind: "entity", entity: step.to });
                  dispatch({ type: "CONTEXT_EDGE_FOLLOWED", step, origin: "context-map" });
                }}
                onNavigateMap={(subject, path) =>
                  (inspectUser({kind:"entity",entity:subject}),dispatch({
                    type: "CONTEXT_PATH_REPLACED",
                    subject,
                    path,
                    origin: "context-map",
                  }))
                }
                onOpenExplore={() => changeWorkspaceView("explore")}
              />
            ) : state.view === "integrations" ? null : (
              <>
              <MissionPerspective onNavigate={changeWorkspaceView} onRepresented={reportRepresentation} key={`${session.sessionId}:${session.generation}`} session={session} selected={inspection?.kind === "entity" ? inspection.entity : null} selectedRelation={inspection?.kind === "relation" ? inspection.id : null}
                onInspect={entity => { inspectUser({kind:"entity",entity}); dispatch({type:"SELECTION_CHANGED",subject:entity,origin:"atlas"}); }}
                onRelation={id => inspectUser({kind:"relation",id})}/>
              </>
            )}
          </div>

          {inspection ? <InspectorFrame family={inspection.kind==="entity"?familyForDomain(inspection.entity.domain):inspection.kind==="atom"?familyForScenarioAtom(inspection.atom.kind):"relation"}
            notice={representation.context===representationContext && (state.view==="scenarios"||(state.view==="overview"&&presentationMemory.get("overview:perspective")==="model")) && !representation.identities.includes(inspectionIdentity(inspection)) ? "Outside the graphical representation · inspection retained. Reveal context explicitly or Return to previous subject." : undefined}
            identity={inspectionIdentity(inspection)} title={inspection.kind === "entity" ? session.readModel.entityRecordsByKey.get(entityKey(inspection.entity))?.display_name ?? inspection.entity.id : inspection.kind === "relation" ? session.readModel.relationshipsById.get(inspection.id)?.relationship_type ?? inspection.id : inspection.atom.id}
            onClear={() => {
              setInspection(null);
              setInspectionHistory([]);
              inspectionReturnFrames.current = [];
              dispatch({type:"SELECTION_CHANGED",subject:null,origin:null});
            }}
            onReturn={inspectionHistory.length ? () => {
              intelligence.reset();
              const previous = inspectionHistory[inspectionHistory.length - 1];
              const checkpoint = inspectionReturnFrames.current.pop();
              setInspection(previous);
              setInspectionHistory(h => h.slice(0, -1));
              if (checkpoint?.membership === membershipKey) {
                dispatch({
                  type: "INSPECTION_RETURNED",
                  membership: membershipKey,
                  view: checkpoint.view,
                  selection: checkpoint.selection,
                });
                requestAnimationFrame(() => {
                  document.querySelector(".studio-main-surface")?.scrollTo(0, checkpoint.surfaceTop);
                  workspacePrimaryRef.current?.scrollTo(0, checkpoint.primaryTop);
                });
              }
            } : undefined}>
            <div className="intelligence-context-slot" ref={setAdviceHost}/>
            <p className="experience-boundary">Inspection does not change the investigation anchor or Scope. Source generation {session.generation}.</p>
            {inspection.kind === "atom" && inspection.scenario.sourceSha256 !== scenarioModel.sourceSha256 && <p role="status">Retained exact declaration · not represented in the current Scenario view.</p>}
            {inspection.kind === "entity" ? <EntityXRay
              session={session}
              subject={inspection.entity}
              contextPath={selectedEntity?.id === inspection.entity.id && selectedEntity.domain === inspection.entity.domain ? state.selection.contextPath : []}
              onClose={() => {
                setInspection(null);
                setInspectionHistory([]);
                inspectionReturnFrames.current = [];
                dispatch({ type: "SELECTION_CHANGED", subject: null, origin: null });
              }}
              onFollowRelationship={(step) =>
                (inspectUser({kind:"entity",entity:step.to}),dispatch({ type: "CONTEXT_PATH_REPLACED", subject: step.to,
                  path: [...(selectedEntity?.id === step.from.id && selectedEntity.domain === step.from.domain ? state.selection.contextPath : []), step], origin: "xray" }))
              }
              onTruncateContextPath={(subject, length) =>
                (inspectUser({kind:"entity",entity:subject}),dispatch({
                  type: "CONTEXT_PATH_TRUNCATED",
                  subject,
                  length,
                  origin: "xray",
                }))
              }
            /> : <InspectionContent target={inspection} session={session} onEntity={entity => inspectUser({kind:"entity",entity})}/>}
          </InspectorFrame> : null}
        </div>
        </div>
      </section>

      {validationOpen && session.lint ? (
        <ValidationFindingsDrawer
          report={session.lint}
          readModel={session.readModel}
          onClose={() => setValidationOpen(false)}
          onInspectEntity={(subject) => {
            setValidationOpen(false);
            changeWorkspaceView("explore");
            selectEntity(subject,"validation");
          }}
        />
      ) : null}
    </main></SourceInventoryProvider></PresentationMemory.Provider></RepresentationFocus.Provider></AttentionContext.Provider>
  );
}

function ReplacementFailure({ failure }: { failure: MissionOpenFailure }) {
  return (
    <aside className="replacement-failure" role="alert">
      <strong>New mission was not opened.</strong>
      <span>{failure.message}</span>
      <small>The previously loaded mission is still active.</small>
    </aside>
  );
}

function openFailure(error: unknown): MissionOpenFailure {
  if (error instanceof MissionStructuralInvalidError) {
    return {
      message:
        error.diagnostics[0]?.message ??
        "OrbitFabric Core could not construct the Mission Model.",
      diagnostics: error.diagnostics,
    };
  }

  return {
    message: errorMessage(error),
    diagnostics: [],
    coreState: error instanceof CoreCompatibilityError ? error.state : undefined,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function lifecycleMembership(session: { sessionId: string; generation: number }) {
  return { sessionId: session.sessionId, generation: session.generation };
}

function lifecycleFailure(error: unknown): LifecycleHydrationFailure {
  return {
    class:
      error instanceof AdapterLifecycleProtocolError
        ? "protocol"
        : error instanceof AdapterLifecycleConsistencyError
          ? "consistency"
          : "transport",
    message: errorMessage(error),
  };
}

function createRequestId(generation: number): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `mission-${generation}-${random}`;
}

function loadRecentMissions(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_MISSIONS_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(0, MAX_RECENTS)
      : [];
  } catch {
    return [];
  }
}

export default App;
