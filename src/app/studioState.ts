import type { ScenarioDeclaration } from "../convergence/consumer-contracts";
import type {
  AdapterVerificationReport,
  ExactCatalogReleaseSelection,
  InstalledAdapterRecord,
  ProjectLockCheckReport,
} from "../convergence/adapterLifecycleContracts";
import {
  emptyAdapterLifecycleState,
  reduceCatalogFacet,
  reduceInstalledFacet,
  reducePackageBindingFacet,
  reduceProjectLockFacet,
  reduceVerifyFacet,
  type AdapterLifecycleState,
  type CatalogLifecycleRequest,
  type LifecycleHydrationFailure,
  type LifecycleRequest,
  type PackageBindingObservation,
  type PackageBindingRequest,
  type TargetedLifecycleRequest,
} from "../convergence/adapterLifecycleSlot";
import {
  emptyEvidenceSlot,
  recomputeEvidenceCorrelations,
  reduceEvidenceSlot,
  type EvidenceHydrationFailure,
  type EvidenceManifestObservation,
  type EvidenceSlotRequest,
  type EvidenceSlotState,
} from "../convergence/evidenceSlot";
import {
  emptyIntegrationSlot,
  reduceIntegrationSlot,
  type IntegrationContextRequest,
  type IntegrationHydrationFailure,
  type IntegrationResultObservation,
  type IntegrationSlotState,
} from "../convergence/integrationSlot";
import {
  emptyScenarioSlot,
  reduceScenarioSlot,
  type ScenarioHydrationFailure,
  type ScenarioSlotRequest,
  type ScenarioSlotState,
} from "../convergence/scenarioSlot";
import type {
  CoreCompatibilityState,
  CoreDiagnosticDto,
  EntityIndexDto,
  LintReportDto,
  RelationshipManifestDto,
} from "../core/contracts";
import { sameEntity, type EntityRef } from "../mission/entityRef";
import {
  type MissionSession,
  type SecondarySurfaceName,
  withEntityIndex,
  withLint,
  withRelationships,
  withSecondaryFailure,
} from "../mission/MissionSession";
import { resolveEntityContract } from "../mission/resolveEntityContract";
import {
  emptyStudioSelection,
  type ContextPathStep,
  type SelectionOrigin,
  type StudioSelection,
} from "../mission/selection";

export type MissionWorkspaceView = "overview" | "operations" | "explore" | "relations" | "integrations" | "scenarios" | "evidence";

export interface MissionOpeningState {
  requestId: string;
  generation: number;
  selectedPath: string;
  isRefresh: boolean;
}

export interface MissionOpenFailure {
  message: string;
  diagnostics: CoreDiagnosticDto[];
  coreState?: CoreCompatibilityState;
}

export interface StudioState {
  activeSession: MissionSession | null;
  opening: MissionOpeningState | null;
  openFailure: MissionOpenFailure | null;
  scenario: ScenarioSlotState;
  integration: IntegrationSlotState;
  evidence: EvidenceSlotState;
  lifecycle: AdapterLifecycleState;
  selection: StudioSelection;
  operationsMode: EntityRef | null;
  view: MissionWorkspaceView;
}

export type StudioAction =
  | {
      type: "MISSION_OPEN_REQUESTED";
      opening: MissionOpeningState;
    }
  | {
      type: "MISSION_PRIMARY_COMMITTED";
      session: MissionSession;
    }
  | {
      type: "MISSION_OPEN_FAILED";
      requestId: string;
      failure: MissionOpenFailure;
    }
  | {
      type: "MISSION_ENTITY_INDEX_READY";
      sessionId: string;
      entityIndex: EntityIndexDto;
    }
  | {
      type: "MISSION_RELATIONSHIPS_READY";
      sessionId: string;
      relationships: RelationshipManifestDto;
    }
  | {
      type: "MISSION_LINT_READY";
      sessionId: string;
      lint: LintReportDto;
    }
  | {
      type: "MISSION_SECONDARY_FAILED";
      sessionId: string;
      surface: SecondarySurfaceName;
      message: string;
    }
  | {
      type: "SCENARIO_REQUESTED";
      request: ScenarioSlotRequest;
    }
  | {
      type: "SCENARIO_DECLARATION_READY";
      request: ScenarioSlotRequest;
      declaration: ScenarioDeclaration;
    }
  | {
      type: "SCENARIO_HYDRATION_FAILED";
      request: ScenarioSlotRequest;
      failure: ScenarioHydrationFailure;
    }
  | {
      type: "INTEGRATION_RESULT_REQUESTED";
      request: IntegrationContextRequest;
    }
  | {
      type: "INTEGRATION_RESULT_READY";
      request: IntegrationContextRequest;
      observation: IntegrationResultObservation;
    }
  | {
      type: "INTEGRATION_RESULT_HYDRATION_FAILED";
      request: IntegrationContextRequest;
      failure: IntegrationHydrationFailure;
    }
  | {
      type: "EVIDENCE_SET_REQUESTED";
      request: EvidenceSlotRequest;
    }
  | {
      type: "EVIDENCE_SET_READY";
      request: EvidenceSlotRequest;
      observation: EvidenceManifestObservation;
    }
  | {
      type: "EVIDENCE_SET_HYDRATION_FAILED";
      request: EvidenceSlotRequest;
      failure: EvidenceHydrationFailure;
    }
  | {
      type: "ADAPTER_LIFECYCLE_INSTALLED_REQUESTED";
      request: LifecycleRequest;
    }
  | {
      type: "ADAPTER_LIFECYCLE_INSTALLED_READY";
      request: LifecycleRequest;
      records: InstalledAdapterRecord[];
    }
  | {
      type: "ADAPTER_LIFECYCLE_INSTALLED_FAILED";
      request: LifecycleRequest;
      failure: LifecycleHydrationFailure;
    }
  | {
      type: "ADAPTER_LIFECYCLE_VERIFY_REQUESTED";
      request: TargetedLifecycleRequest;
    }
  | {
      type: "ADAPTER_LIFECYCLE_VERIFY_READY";
      request: TargetedLifecycleRequest;
      report: AdapterVerificationReport;
    }
  | {
      type: "ADAPTER_LIFECYCLE_VERIFY_FAILED";
      request: TargetedLifecycleRequest;
      failure: LifecycleHydrationFailure;
    }
  | {
      type: "ADAPTER_LIFECYCLE_PROJECT_LOCK_REQUESTED";
      request: TargetedLifecycleRequest;
    }
  | {
      type: "ADAPTER_LIFECYCLE_PROJECT_LOCK_READY";
      request: TargetedLifecycleRequest;
      report: ProjectLockCheckReport;
    }
  | {
      type: "ADAPTER_LIFECYCLE_PROJECT_LOCK_FAILED";
      request: TargetedLifecycleRequest;
      failure: LifecycleHydrationFailure;
    }
  | {
      type: "ADAPTER_LIFECYCLE_CATALOG_REQUESTED";
      request: CatalogLifecycleRequest;
    }
  | {
      type: "ADAPTER_LIFECYCLE_CATALOG_READY";
      request: CatalogLifecycleRequest;
      selection: ExactCatalogReleaseSelection;
    }
  | {
      type: "ADAPTER_LIFECYCLE_CATALOG_FAILED";
      request: CatalogLifecycleRequest;
      failure: LifecycleHydrationFailure;
    }
  | {
      type: "ADAPTER_LIFECYCLE_PACKAGE_BINDING_REQUESTED";
      request: PackageBindingRequest;
    }
  | {
      type: "ADAPTER_LIFECYCLE_PACKAGE_BINDING_READY";
      request: PackageBindingRequest;
      observation: PackageBindingObservation;
    }
  | {
      type: "ADAPTER_LIFECYCLE_PACKAGE_BINDING_FAILED";
      request: PackageBindingRequest;
      failure: LifecycleHydrationFailure;
    }
  | {
      type: "SELECTION_CHANGED";
      subject: EntityRef | null;
      origin: SelectionOrigin | null;
    }
  | {
      type: "CONTEXT_EDGE_FOLLOWED";
      step: ContextPathStep;
      origin: SelectionOrigin;
    }
  | {
      type: "CONTEXT_PATH_REPLACED";
      subject: EntityRef;
      path: readonly ContextPathStep[];
      origin: SelectionOrigin;
    }
  | {
      type: "CONTEXT_PATH_TRUNCATED";
      subject: EntityRef;
      length: number;
      origin: SelectionOrigin;
    }
  | {
      type: "INSPECTION_RETURNED";
      membership: string;
      view: MissionWorkspaceView;
      selection: StudioSelection;
    }
  | {
      type: "WORKSPACE_VIEW_CHANGED";
      view: MissionWorkspaceView;
    };

export const initialStudioState: StudioState = {
  activeSession: null,
  opening: null,
  openFailure: null,
  scenario: emptyScenarioSlot(),
  integration: emptyIntegrationSlot(),
  evidence: emptyEvidenceSlot(),
  lifecycle: emptyAdapterLifecycleState(),
  selection: emptyStudioSelection(),
  operationsMode: null,
  view: "overview",
};

export function studioReducer(state: StudioState, action: StudioAction): StudioState {
  switch (action.type) {
    case "MISSION_OPEN_REQUESTED":
      return {
        ...state,
        opening: action.opening,
        openFailure: null,
      };

    case "MISSION_PRIMARY_COMMITTED": {
      if (state.opening?.requestId !== action.session.sessionId) {
        return state;
      }

      const replacingSameMission =
        state.activeSession?.snapshot.mission?.id === action.session.snapshot.mission?.id;

      return {
        ...state,
        activeSession: action.session,
        opening: null,
        openFailure: null,
        scenario: emptyScenarioSlot(),
        integration: emptyIntegrationSlot(),
        evidence: emptyEvidenceSlot(),
        lifecycle: emptyAdapterLifecycleState(),
        selection: replacingSameMission
          ? reconcileSelectionWithPrimary(state.selection, action.session)
          : emptyStudioSelection(),
        operationsMode: replacingSameMission
          ? reconcileOperationsMode(state.operationsMode, action.session)
          : null,
        view: replacingSameMission ? state.view : "overview",
      };
    }

    case "MISSION_OPEN_FAILED":
      if (state.opening?.requestId !== action.requestId) {
        return state;
      }
      return {
        ...state,
        opening: null,
        openFailure: action.failure,
      };

    case "MISSION_ENTITY_INDEX_READY":
      return updateActiveSession(state, action.sessionId, (session) =>
        withEntityIndex(session, action.entityIndex),
      );

    case "MISSION_RELATIONSHIPS_READY": {
      if (state.activeSession?.sessionId !== action.sessionId) {
        return state;
      }

      const session = withRelationships(state.activeSession, action.relationships);
      return {
        ...state,
        activeSession: session,
        selection: reconcileSelectionWithRelationships(state.selection, session),
      };
    }

    case "MISSION_LINT_READY":
      return updateActiveSession(state, action.sessionId, (session) =>
        withLint(session, action.lint),
      );

    case "MISSION_SECONDARY_FAILED":
      return updateActiveSession(state, action.sessionId, (session) =>
        withSecondaryFailure(session, action.surface, action.message),
      );

    case "SCENARIO_REQUESTED":
      return updateScenarioSlot(state, (active) =>
        reduceScenarioSlot(state.scenario, active, {
          type: "requested",
          request: action.request,
        }),
      );

    case "SCENARIO_DECLARATION_READY":
      return updateScenarioSlot(state, (active) =>
        reduceScenarioSlot(state.scenario, active, {
          type: "ready",
          request: action.request,
          declaration: action.declaration,
        }),
      );

    case "SCENARIO_HYDRATION_FAILED":
      return updateScenarioSlot(state, (active) =>
        reduceScenarioSlot(state.scenario, active, {
          type: "hydration_failed",
          request: action.request,
          failure: action.failure,
        }),
      );

    case "INTEGRATION_RESULT_REQUESTED":
      return updateIntegrationSlot(state, (active) =>
        reduceIntegrationSlot(state.integration, active, {
          type: "requested",
          request: action.request,
        }),
      );

    case "INTEGRATION_RESULT_READY":
      return updateIntegrationSlot(state, (active) =>
        reduceIntegrationSlot(state.integration, active, {
          type: "ready",
          request: action.request,
          observation: action.observation,
        }),
      );

    case "INTEGRATION_RESULT_HYDRATION_FAILED":
      return updateIntegrationSlot(state, (active) =>
        reduceIntegrationSlot(state.integration, active, {
          type: "hydration_failed",
          request: action.request,
          failure: action.failure,
        }),
      );

    case "EVIDENCE_SET_REQUESTED":
      return updateEvidenceSlot(state, (active) =>
        reduceEvidenceSlot(
          state.evidence ?? emptyEvidenceSlot(),
          active,
          state.scenario ?? emptyScenarioSlot(),
          state.integration ?? emptyIntegrationSlot(),
          { type: "requested", request: action.request },
        ),
      );

    case "EVIDENCE_SET_READY":
      return updateEvidenceSlot(state, (active) =>
        reduceEvidenceSlot(
          state.evidence ?? emptyEvidenceSlot(),
          active,
          state.scenario ?? emptyScenarioSlot(),
          state.integration ?? emptyIntegrationSlot(),
          { type: "ready", request: action.request, observation: action.observation },
        ),
      );

    case "EVIDENCE_SET_HYDRATION_FAILED":
      return updateEvidenceSlot(state, (active) =>
        reduceEvidenceSlot(
          state.evidence ?? emptyEvidenceSlot(),
          active,
          state.scenario ?? emptyScenarioSlot(),
          state.integration ?? emptyIntegrationSlot(),
          { type: "hydration_failed", request: action.request, failure: action.failure },
        ),
      );

    case "ADAPTER_LIFECYCLE_INSTALLED_REQUESTED":
      return updateLifecycleSlot(state, (active) =>
        reduceInstalledFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "requested",
          request: action.request,
        }),
      );

    case "ADAPTER_LIFECYCLE_INSTALLED_READY":
      return updateLifecycleSlot(state, (active) =>
        reduceInstalledFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "ready",
          request: action.request,
          records: action.records,
        }),
      );

    case "ADAPTER_LIFECYCLE_INSTALLED_FAILED":
      return updateLifecycleSlot(state, (active) =>
        reduceInstalledFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "failed",
          request: action.request,
          failure: action.failure,
        }),
      );

    case "ADAPTER_LIFECYCLE_VERIFY_REQUESTED":
      return updateLifecycleSlot(state, (active) =>
        reduceVerifyFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "requested",
          request: action.request,
        }),
      );

    case "ADAPTER_LIFECYCLE_VERIFY_READY":
      return updateLifecycleSlot(state, (active) =>
        reduceVerifyFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "ready",
          request: action.request,
          report: action.report,
        }),
      );

    case "ADAPTER_LIFECYCLE_VERIFY_FAILED":
      return updateLifecycleSlot(state, (active) =>
        reduceVerifyFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "failed",
          request: action.request,
          failure: action.failure,
        }),
      );

    case "ADAPTER_LIFECYCLE_PROJECT_LOCK_REQUESTED":
      return updateLifecycleSlot(state, (active) =>
        reduceProjectLockFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "requested",
          request: action.request,
        }),
      );

    case "ADAPTER_LIFECYCLE_PROJECT_LOCK_READY":
      return updateLifecycleSlot(state, (active) =>
        reduceProjectLockFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "ready",
          request: action.request,
          report: action.report,
        }),
      );

    case "ADAPTER_LIFECYCLE_PROJECT_LOCK_FAILED":
      return updateLifecycleSlot(state, (active) =>
        reduceProjectLockFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "failed",
          request: action.request,
          failure: action.failure,
        }),
      );

    case "ADAPTER_LIFECYCLE_CATALOG_REQUESTED":
      return updateLifecycleSlot(state, (active) =>
        reduceCatalogFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "requested",
          request: action.request,
        }),
      );

    case "ADAPTER_LIFECYCLE_CATALOG_READY":
      return updateLifecycleSlot(state, (active) =>
        reduceCatalogFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "ready",
          request: action.request,
          selection: action.selection,
        }),
      );

    case "ADAPTER_LIFECYCLE_CATALOG_FAILED":
      return updateLifecycleSlot(state, (active) =>
        reduceCatalogFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "failed",
          request: action.request,
          failure: action.failure,
        }),
      );

    case "ADAPTER_LIFECYCLE_PACKAGE_BINDING_REQUESTED":
      return updateLifecycleSlot(state, (active) =>
        reducePackageBindingFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "requested",
          request: action.request,
        }),
      );

    case "ADAPTER_LIFECYCLE_PACKAGE_BINDING_READY":
      return updateLifecycleSlot(state, (active) =>
        reducePackageBindingFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "ready",
          request: action.request,
          observation: action.observation,
        }),
      );

    case "ADAPTER_LIFECYCLE_PACKAGE_BINDING_FAILED":
      return updateLifecycleSlot(state, (active) =>
        reducePackageBindingFacet(state.lifecycle ?? emptyAdapterLifecycleState(), active, {
          type: "failed",
          request: action.request,
          failure: action.failure,
        }),
      );

    case "SELECTION_CHANGED":
      return {
        ...state,
        selection: {
          subject: action.subject,
          origin: action.origin,
          contextPath: [],
        },
        operationsMode:
          action.subject?.domain === "modes" ? action.subject : state.operationsMode,
      };

    case "CONTEXT_EDGE_FOLLOWED":
      return {
        ...state,
        selection: {
          subject: action.step.to,
          origin: action.origin,
          contextPath: [...state.selection.contextPath, action.step],
        },
        operationsMode:
          action.step.to.domain === "modes" ? action.step.to : state.operationsMode,
      };

    case "CONTEXT_PATH_REPLACED":
      return {
        ...state,
        selection: {
          subject: action.subject,
          origin: action.origin,
          contextPath: [...action.path],
        },
        operationsMode:
          action.subject.domain === "modes" ? action.subject : state.operationsMode,
      };

    case "CONTEXT_PATH_TRUNCATED":
      return {
        ...state,
        selection: {
          subject: action.subject,
          origin: action.origin,
          contextPath: state.selection.contextPath.slice(0, action.length),
        },
        operationsMode:
          action.subject.domain === "modes" ? action.subject : state.operationsMode,
      };

    case "INSPECTION_RETURNED":
      if (!state.activeSession || action.membership !==
        `${state.activeSession.sessionId}:${state.activeSession.generation}`) {
        return state;
      }
      return {
        ...state,
        view: action.view,
        selection: {
          ...action.selection,
          contextPath: [...action.selection.contextPath],
        },
        operationsMode: action.selection.subject?.domain === "modes"
          ? action.selection.subject : state.operationsMode,
      };

    case "WORKSPACE_VIEW_CHANGED":
      return {
        ...state,
        view: action.view,
      };
  }
}

function reconcileOperationsMode(
  operationsMode: EntityRef | null,
  session: MissionSession,
): EntityRef | null {
  if (operationsMode === null) {
    return null;
  }
  return resolveEntityContract(session.snapshot, operationsMode) === null
    ? null
    : operationsMode;
}

function reconcileSelectionWithPrimary(
  selection: StudioSelection,
  session: MissionSession,
): StudioSelection {
  if (selection.subject === null) {
    return selection;
  }

  if (resolveEntityContract(session.snapshot, selection.subject) === null) {
    return emptyStudioSelection();
  }

  if (selection.contextPath.length === 0) {
    return selection;
  }

  const root = selection.contextPath[0].from;
  if (resolveEntityContract(session.snapshot, root) === null) {
    return emptyStudioSelection();
  }

  const validPath: ContextPathStep[] = [];
  for (const step of selection.contextPath) {
    if (
      resolveEntityContract(session.snapshot, step.from) === null ||
      resolveEntityContract(session.snapshot, step.to) === null
    ) {
      break;
    }
    validPath.push(step);
  }

  return {
    subject: lastPathTarget(validPath, root),
    origin: selection.origin,
    contextPath: validPath,
  };
}

function reconcileSelectionWithRelationships(
  selection: StudioSelection,
  session: MissionSession,
): StudioSelection {
  if (selection.subject === null || selection.contextPath.length === 0) {
    return selection;
  }

  const root = selection.contextPath[0].from;
  const validPath: ContextPathStep[] = [];

  for (const step of selection.contextPath) {
    const relationship = session.readModel.relationshipsById.get(step.relationshipId);
    if (!relationship || !relationshipMatchesStep(relationship, step)) {
      break;
    }
    validPath.push(step);
  }

  return {
    subject: lastPathTarget(validPath, root),
    origin: selection.origin,
    contextPath: validPath,
  };
}

function lastPathTarget(path: readonly ContextPathStep[], fallback: EntityRef): EntityRef {
  return path.length > 0 ? path[path.length - 1].to : fallback;
}

function relationshipMatchesStep(
  relationship: RelationshipManifestDto["relationships"][number],
  step: ContextPathStep,
): boolean {
  if (step.direction === "forward") {
    return sameEntity(relationship.from, step.from) && sameEntity(relationship.to, step.to);
  }

  return sameEntity(relationship.to, step.from) && sameEntity(relationship.from, step.to);
}

function updateActiveSession(
  state: StudioState,
  sessionId: string,
  update: (session: MissionSession) => MissionSession,
): StudioState {
  if (state.activeSession?.sessionId !== sessionId) {
    return state;
  }

  return {
    ...state,
    activeSession: update(state.activeSession),
  };
}

function updateScenarioSlot(
  state: StudioState,
  update: (active: { sessionId: string; generation: number }) => ScenarioSlotState,
): StudioState {
  if (!state.activeSession) return state;

  const scenario = update({
    sessionId: state.activeSession.sessionId,
    generation: state.activeSession.generation,
  });
  if (scenario === state.scenario) return state;

  const evidence = recomputeEvidenceCorrelations(
    state.evidence ?? emptyEvidenceSlot(),
    scenario,
    state.integration ?? emptyIntegrationSlot(),
  );
  return { ...state, scenario, evidence };
}

function updateIntegrationSlot(
  state: StudioState,
  update: (active: { sessionId: string; generation: number }) => IntegrationSlotState,
): StudioState {
  if (!state.activeSession) return state;

  const integration = update({
    sessionId: state.activeSession.sessionId,
    generation: state.activeSession.generation,
  });
  if (integration === state.integration) return state;

  const evidence = recomputeEvidenceCorrelations(
    state.evidence ?? emptyEvidenceSlot(),
    state.scenario ?? emptyScenarioSlot(),
    integration,
  );
  return { ...state, integration, evidence };
}

function updateEvidenceSlot(
  state: StudioState,
  update: (active: { sessionId: string; generation: number }) => EvidenceSlotState,
): StudioState {
  if (!state.activeSession) return state;

  const evidence = update({
    sessionId: state.activeSession.sessionId,
    generation: state.activeSession.generation,
  });
  if (evidence === state.evidence) return state;

  return { ...state, evidence };
}

function updateLifecycleSlot(
  state: StudioState,
  update: (active: { sessionId: string; generation: number }) => AdapterLifecycleState,
): StudioState {
  if (!state.activeSession) return state;

  const lifecycle = update({
    sessionId: state.activeSession.sessionId,
    generation: state.activeSession.generation,
  });
  if (lifecycle === state.lifecycle) return state;

  return { ...state, lifecycle };
}
