import { invoke } from "@tauri-apps/api/core";
import type {
  IntegrationAdapterInvocation,
  IntegrationAdapterRunRequest,
  IntegrationBundleRead,
  IntegrationExecutionAuthorization,
  IntegrationTextDigestRead,
} from "./contracts";
import type { IntegrationGateway, IntegrationTextRead } from "./IntegrationGateway";
export class TauriIntegrationGateway implements IntegrationGateway {
  async readRetainedReference(request: RetainedReferenceRequest): Promise<RetainedReferenceRead> {
    return invoke<RetainedReferenceRead>("read_retained_reference", { ...request });
  }
  async readPackageManifest(path: string): Promise<IntegrationTextRead> {
    return invoke<IntegrationTextRead>("read_integration_package_manifest", { path });
  }

  async readTextFile(path: string): Promise<IntegrationTextRead> {
    return invoke<IntegrationTextRead>("read_integration_text_file", { path });
  }

  async readPackageProfileSchema(
    manifestPath: string,
    schemaPath: string,
    expectedSha256: string,
  ): Promise<IntegrationTextDigestRead> {
    const sha256 = await invoke<string>("profile_schema_digest", { manifestPath, schemaPath });
    return {
      path: schemaPath,
      sha256,
      contained: true, // Native command rejects before reading any out-of-root file.
      sha256Matches: sha256 === expectedSha256.toLowerCase(),
    };
  }

  async readResultBundle(path: string): Promise<IntegrationBundleRead> {
    return invoke<IntegrationBundleRead>("read_integration_result_bundle", { path });
  }

  async runAdapter(
    authorization: IntegrationExecutionAuthorization,
    request: IntegrationAdapterRunRequest,
  ): Promise<IntegrationAdapterInvocation> {
    return invoke<IntegrationAdapterInvocation>("run_integration_adapter", {
      authorizedArgvPrefix: authorization.argvPrefix,
      authorizedProtocol: authorization.protocol,
      operation: request.operation,
      inputSetManifest: request.inputSetManifestPath,
      profile: request.profilePath,
      operationInputs: request.operationInputs ?? [],
      outputDir: request.outputDir,
    });
  }
}
import type { RetainedReferenceRead, RetainedReferenceRequest } from "../convergence/retainedReference";
