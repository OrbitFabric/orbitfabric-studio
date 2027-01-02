import { bindsLocator } from "./pathIdentity";
import type { CoreInvocationResult } from "../core/contracts";
import {
  parseInstalledAdapterRecords, parseAdapterVerificationReport,
  type InstalledAdapterRecord, type AdapterVerificationReport,
} from "../convergence/adapterLifecycleContracts";
import type { AdapterLifecycleGateway } from "../convergence/AdapterLifecycleGateway";
import type { IntegrationAdapterRunRequest, IntegrationBundleRead, IntegrationPackageDescriptor } from "./contracts";
import { sha256Utf8 } from "./sha256";
import { assessAdapterInvocation } from "./execution";

export function verified(report: AdapterVerificationReport | null, id: string) {
  return report?.instanceId === id && [
    report.releaseDescriptorIntegrity, report.manifestIntegrity, report.manifestConformance,
    report.executionBinding, report.backendMaterialization,
  ].every(check => check.status === "PASS");
}

function successful(call: CoreInvocationResult, core: string) {
  if (call.executable !== core || !call.processCompleted || call.timedOut || call.exitCode !== 0) {
    throw new Error(call.stderr || "Session Core unavailable or instance not verified.");
  }
  return call.stdout;
}

export async function verifySelected(gateway: AdapterLifecycleGateway, core: string,
  record: InstalledAdapterRecord, descriptor: IntegrationPackageDescriptor) {
  if (!absolute(core) || !absolute(record.executionArgvPrefix[0])) throw new Error("Absolute endpoints required.");
  const inventory = parseInstalledAdapterRecords(successful(await gateway.listInstalled(core), core));
  const matches = inventory.filter(item => item.instanceId === record.instanceId);
  if (matches.length !== 1 || JSON.stringify(matches[0]) !== JSON.stringify(record)) {
    throw new Error("Installed instance missing, ambiguous or changed. Refresh installed state.");
  }
  const check = await gateway.verifyInstalled(core, record.instanceId);
  if (!verified(parseAdapterVerificationReport(successful(check, core)), record.instanceId)) {
    throw new Error("Installed instance did not pass Core verification.");
  }
  const manifest = await gateway.readTextFile(record.manifestPath);
  if (manifest.path !== descriptor.manifestPath || !bindsLocator(record.manifestPath, manifest) ||
      await sha256Utf8(manifest.text) !== record.manifestSha256 ||
      descriptor.adapterVersion !== record.releaseVersion) {
    throw new Error("Installed manifest identity mismatch.");
  }
}

function absolute(path: string) {
  return /^(?:\/|[A-Za-z]:[\\/]|\\\\)/.test(path);
}

export function child(root: string, name: string) {
  const windows = /^(?:[A-Za-z]:\\|\\\\)/.test(root);
  const separator = windows ? "\\" : "/";
  const suffix = windows ? name.replaceAll("/", "\\") : name;
  return (root.endsWith(separator) ? root : root + separator) + suffix;
}

// Receipt and disk are independent observations. Compare JSON structurally, retain
// the original disk bytes separately for the Result envelope digest.
function ordered(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(ordered);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([k,v]) => [k, ordered(v)]));
}

export function reconcileReceipt(core: string, record: InstalledAdapterRecord,
  descriptor: IntegrationPackageDescriptor, request: IntegrationAdapterRunRequest,
  call: CoreInvocationResult, bundle: IntegrationBundleRead) {
  const receipt = JSON.parse(call.stdout);
  const argv = [...record.executionArgvPrefix, "run", "--operation", request.operation,
    "--input-set-manifest", request.inputSetManifestPath, "--profile", request.profilePath,
    ...(request.operationInputs ?? []).flatMap(b => ["--operation-input", b.role, b.path]),
    "--output-dir", request.outputDir];
  const coreArgs = ["adapter", "execute", record.instanceId, "--operation", request.operation,
    "--input-set-manifest", request.inputSetManifestPath, "--profile", request.profilePath,
    ...(request.operationInputs ?? []).flatMap(b => ["--operation-input", b.role + "=" + b.path]),
    "--output-dir", request.outputDir, "--json"];
  const resultPath = child(request.outputDir, "integration_result.json");
  if (call.executable !== core || call.operation !== "adapter-execute" || !call.processCompleted || call.timedOut ||
      JSON.stringify(call.args) !== JSON.stringify(coreArgs) || receipt.instance_id !== record.instanceId || receipt.operation !== request.operation ||
      JSON.stringify(receipt.argv) !== JSON.stringify(argv) || receipt.result_path !== resultPath ||
      !bindsLocator(resultPath, bundle) || !Number.isInteger(receipt.returncode) ||
      typeof receipt.stdout !== "string" || typeof receipt.stderr !== "string" ||
      call.exitCode !== (receipt.returncode === 0 && receipt.result?.result === "succeeded" ? 0 : 1) ||
      JSON.stringify(ordered(receipt.result)) !== JSON.stringify(ordered(JSON.parse(bundle.resultText)))) {
    throw new Error("Core receipt disagrees with instance, request, exit status or Result on disk.");
  }
  return assessAdapterInvocation(descriptor, request, {
    executable: argv[0], args: argv.slice(1), operation: request.operation,
    stdout: receipt.stdout, stderr: receipt.stderr, exitCode: receipt.returncode,
    timedOut: false, processCompleted: true, outputDir: request.outputDir,
    resultPath, resultText: bundle.resultText,
  }, bundle);
}
