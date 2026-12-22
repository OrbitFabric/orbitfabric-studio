import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const {
  assessProfileFreshness,
  parseProjectionProfile,
  selectProfileSchema,
  validateProjectionProfile,
} = require("../../.test-dist/integrations/profile.js");
const { parseIntegrationPackageManifest } = require("../../.test-dist/integrations/manifest.js");
const { parseIntegrationResult } = require("../../.test-dist/integrations/result.js");
const { sha256Utf8 } = require("../../.test-dist/integrations/sha256.js");

const PACKAGE = {
  kind: "orbitfabric.integration_package",
  manifest_version: "0.1-candidate",
  integration: { id: "example-integration" },
  adapter: { id: "example-adapter", version: "0.1.0" },
  core_input_compatibility: { input_set_versions: ["0.1-candidate"], surfaces: [], relationship_families: [] },
  profile_compatibility: { profile_versions: ["0.1-candidate"] },
  result_compatibility: { result_versions: ["0.1-candidate"], default_result_version: "0.1-candidate" },
  capabilities: ["profile_validation"],
  operations: [{ id: "project", capabilities: ["profile_validation"] }],
  profile_schemas: [{
    schema_version: "0.1-candidate",
    format: "json-schema-2020-12",
    path: "schemas/profile.json",
    sha256: "schema-sha",
  }],
  execution: { protocol: "orbitfabric.adapter_cli.v0", argv_prefix: ["example-adapter"] },
};

const SCHEMA_OBJECT = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  type: "object",
  required: ["kind", "profile_version", "profile", "integration", "settings", "bindings"],
  properties: {
    kind: { const: "orbitfabric.projection_profile" },
    profile_version: { const: "0.1-candidate" },
    profile: {
      type: "object",
      required: ["id", "version"],
      properties: { id: { type: "string" }, version: { type: "string" } },
      additionalProperties: true,
    },
    integration: {
      type: "object",
      required: ["id", "schema_version"],
      properties: {
        id: { const: "example-integration" },
        schema_version: { const: "0.1-candidate" },
      },
      additionalProperties: false,
    },
    settings: { type: "object" },
    bindings: { type: "array" },
  },
  additionalProperties: false,
};

const SCHEMA = JSON.stringify(SCHEMA_OBJECT);
const COMPOSED_SCHEMA = JSON.stringify({
  ...SCHEMA_OBJECT,
  allOf: [
    {
      properties: {
        settings: { type: "object" },
      },
    },
  ],
});

const PROFILE = `kind: orbitfabric.projection_profile
profile_version: 0.1-candidate
profile:
  id: demo-profile
  version: 1.0.0
integration:
  id: example-integration
  schema_version: 0.1-candidate
settings: {}
bindings: []
`;

const FPRIME_FIXTURE_ROOT = new URL("../fixtures/h1-fprime-profile-0.1.1/", import.meta.url);
const FPRIME_PACKAGE = readFileSync(new URL("integration_package.json", FPRIME_FIXTURE_ROOT), "utf8");
const FPRIME_SCHEMA = readFileSync(new URL("schemas/profile-0.1.schema.json", FPRIME_FIXTURE_ROOT), "utf8");
const FPRIME_PROFILE = readFileSync(new URL("profile.yaml", FPRIME_FIXTURE_ROOT), "utf8");

function descriptor() {
  return parseIntegrationPackageManifest("/tmp/package/integration_package.json", JSON.stringify(PACKAGE));
}

function resultWithProfileSha(sha256) {
  return parseIntegrationResult(JSON.stringify({
    kind: "orbitfabric.integration_result",
    result_version: "0.1-candidate",
    result: "succeeded",
    integration: { id: "example-integration", schema_version: "0.1-candidate" },
    adapter: { id: "example-adapter", version: "0.1.0" },
    operation: { id: "project" },
    mission: { status: "available" },
    inputs: {
      core_input_set: { status: "available" },
      profile: { status: "available", sha256 },
    },
    capabilities: [], artifacts: [], mappings: [], resolutions: [], diagnostics: [],
    coverage: { status: "complete", scope: { domains: [] }, reason: null, summary: {}, records: [] },
    evidence: [], external_tools: [],
  }));
}

async function validateWithSchema(schemaText) {
  const sha = await sha256Utf8(PROFILE);
  const profile = parseProjectionProfile("/tmp/profile.yaml", sha, PROFILE);
  const pkg = descriptor();
  pkg.profileSchemas[0].sha256 = await sha256Utf8(schemaText);
  return validateProjectionProfile(pkg, {
    path: "/tmp/package/schemas/profile.json",
    text: schemaText,
    sha256: await sha256Utf8(schemaText),
    contained: true,
    sha256Matches: true,
  }, profile);
}

async function validateRealFprimeProfile(profileText = FPRIME_PROFILE) {
  const packagePath = "/pinned/fprime-0.1.1/integration_package.json";
  const descriptor = parseIntegrationPackageManifest(packagePath, FPRIME_PACKAGE);
  const profile = parseProjectionProfile(
    "/pinned/reference-mission/profiles/fprime.yaml",
    await sha256Utf8(profileText),
    profileText,
  );
  return validateProjectionProfile(descriptor, {
    path: "/pinned/fprime-0.1.1/schemas/profile-0.1.schema.json",
    text: FPRIME_SCHEMA,
    sha256: await sha256Utf8(FPRIME_SCHEMA),
    contained: true,
    sha256Matches: true,
  }, profile);
}

test("parses YAML 1.2 Profile and validates it with the package JSON Schema", async () => {
  const validation = await validateRealFprimeProfile();
  assert.equal(validation.valid, true, validation.errors.join("\n"));

  const sha = await sha256Utf8(PROFILE);
  const profile = parseProjectionProfile("/tmp/profile.yaml", sha, PROFILE);
  assert.equal(profile.identity.integrationId, "example-integration");
});

test("unregistered Draft 2020-12 schemas fail closed even with matching digests", async () => {
  for (const schema of [SCHEMA, COMPOSED_SCHEMA, JSON.stringify({ $ref: "https://example.invalid/" })]) {
    const validation = await validateWithSchema(schema);
    assert.equal(validation.valid, false);
    assert.equal(validation.status, "unsupported schema");
  }
});

test("accepts the exact published F Prime 0.1.1 schema and Reference Mission Profile", async () => {
  const validation = await validateRealFprimeProfile();
  assert.equal(validation.valid, true, validation.errors.join("\n"));
});

test("the real F Prime schema still rejects independent Profile contract violations", async (t) => {
  const cases = [
    {
      name: "missing required telemetry limit",
      profile: FPRIME_PROFILE.replace("    warning: yellow\n", ""),
      error: /required property 'warning'/,
    },
    {
      name: "forbidden additional property",
      profile: `${FPRIME_PROFILE}unexpected: true\n`,
      error: /additional properties/,
    },
    {
      name: "invalid constrained telemetry limit",
      profile: FPRIME_PROFILE.replace("    critical: red\n", "    critical: purple\n"),
      error: /equal to one of the allowed values/,
    },
    {
      name: "source domain does not match command binding kind",
      profile: FPRIME_PROFILE.replace("      - domain: commands\n", "      - domain: telemetry\n"),
      error: /equal to constant|exactly one schema in oneOf/,
    },
  ];

  for (const item of cases) {
    await t.test(item.name, async () => {
      assert.notEqual(item.profile, FPRIME_PROFILE);
      const validation = await validateRealFprimeProfile(item.profile);
      assert.equal(validation.valid, false);
      assert.match(validation.errors.join("\n"), item.error);
    });
  }
});

test("rejects duplicate YAML keys instead of silently accepting authored ambiguity", async () => {
  const duplicate = `${PROFILE}\nsettings: {}\n`;
  const sha = await sha256Utf8(duplicate);
  assert.throws(() => parseProjectionProfile("/tmp/profile.yaml", sha, duplicate), /Map keys must be unique|unique/i);
});

test("rejects untrusted or digest-mismatched published schemas", async () => {
  const profile = parseProjectionProfile("/tmp/profile.yaml", await sha256Utf8(PROFILE), PROFILE);
  const validation = validateProjectionProfile(descriptor(), {
    path: "/outside/profile.json",
    text: SCHEMA,
    sha256: await sha256Utf8(SCHEMA),
    contained: false,
    sha256Matches: false,
  }, profile);
  assert.equal(validation.valid, false);
  assert.ok(validation.errors.some((item) => /package root/i.test(item)));
  assert.ok(validation.errors.some((item) => item.includes("SHA-256")));
});

test("selects Profile schemas by exact integration schema identity", () => {
  assert.equal(selectProfileSchema(descriptor(), "0.1-candidate").path, "schemas/profile.json");
  assert.throws(() => selectProfileSchema(descriptor(), "future"), /exactly one/);
});

test("freshness compares exact Profile digests and never timestamps", async () => {
  const sha = await sha256Utf8(PROFILE);
  const profile = parseProjectionProfile("/tmp/profile.yaml", sha, PROFILE);
  assert.equal(assessProfileFreshness(resultWithProfileSha(sha), profile).state, "fresh");
  assert.equal(assessProfileFreshness(resultWithProfileSha("different"), profile).state, "stale");
  assert.equal(assessProfileFreshness(null, profile).state, "unknown");
});

test("an offline validator exception or missing verdict cannot become INVALID or VALID", async () => {
  const { validators } = require("../../.test-dist/integrations/generated/index.js");
  const key = await sha256Utf8(FPRIME_SCHEMA);
  const original = validators.get(key);
  try {
    for (const faulty of [() => { throw Error("offline engine unavailable"); }, () => undefined, () => false]) {
      validators.set(key, faulty);
      const result = await validateRealFprimeProfile();
      assert.equal(result.status, "validator error");
      assert.equal(result.valid, false);
    }
  } finally {
    validators.set(key, original);
  }
});

test("COSMOS 0.2.2 validates bindings and rejects digest substitution", async () => {
  const bytes = readFileSync(new URL("../../tools/profile-schemas/cosmos.json", import.meta.url), "utf8");
  const sha256 = await sha256Utf8(bytes);
  const pkg = descriptor();
  pkg.integrationId = "orbitfabric-openc3-cosmos";
  pkg.profileSchemas[0].sha256 = sha256;
  const read = { sha256, contained: true, sha256Matches: true };
  const doc = parseProjectionProfile("profile.yaml", "test", PROFILE.replace("example-integration", pkg.integrationId));
  delete doc.value.bindings;
  const result = validateProjectionProfile(pkg, read, doc);
  assert.equal(result.status, "invalid");
  assert.match(result.errors.join(" "), /bindings/);
  const other = { ...read, sha256: await sha256Utf8(FPRIME_SCHEMA) };
  assert.equal(validateProjectionProfile(pkg, other, doc).status, "integrity error");
  pkg.profileSchemas = [];
  assert.equal(validateProjectionProfile(pkg, read, doc).status, "schema unavailable");
});
