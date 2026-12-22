import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import standalone from "ajv/dist/standalone/index.js";

// Reviewed build inputs only. Never compile an installed package in the WebView.
const pins = {
  fprime: "18758f80ce24a5a4777452daa21d8dbb28acc2c0ff16dffb745a4a01b87f01fa",
  cosmos: "7bb1cc44bf3188be1361a22d6d021f614f27716c9af9044de596709be6b6a3a0",
  openobsw: "7ac79dee05750502a6634271d8c31284d781f73198d9270a31c50a50be545e25",
};
const out = new URL("../../src/integrations/generated/", import.meta.url);
mkdirSync(out, { recursive: true });
const imports = ['import type { ValidateFunction } from "ajv";'];
const entries = [];
for (const [name, digest] of Object.entries(pins)) {
  const bytes = readFileSync(new URL(name + ".json", import.meta.url));
  if (createHash("sha256").update(bytes).digest("hex") !== digest) throw Error(name + " schema drift");
  const schema = JSON.parse(bytes.toString("utf8"));
  if (schema.$schema !== "https://json-schema.org/draft/2020-12/schema") throw Error(name + " dialect");
  const ajv = new Ajv2020({
    allErrors: true, strict: true, strictTypes: false, strictRequired: false,
    ownProperties: true, code: { source: true, esm: true, lines: true },
  });
  // Ajv emits CommonJS helper references even with ESM exports.
  let code = standalone(ajv, ajv.compile(schema));
  const helper = 'require("ajv/dist/runtime/ucs2length").default';
  if (code.includes(helper)) {
    code = 'import ucs2 from "ajv/dist/runtime/ucs2length.js";\n' + code.replaceAll(helper, "ucs2");
  }
  if (/\brequire\(|\beval\(|new Function\(/.test(code)) throw Error(name + " unreviewed runtime");
  writeFileSync(new URL(name + ".ts", out), "// @ts-nocheck\n" + code);
  imports.push('import ' + name + ' from "./' + name + '";');
  entries.push('  ["' + digest + '", ' + name + ' as unknown as ValidateFunction],');
}
writeFileSync(new URL("index.ts", out), [
  ...imports, "export const validators: ReadonlyMap<string, ValidateFunction> = new Map([", ...entries, "]);", "",
].join("\n"));
