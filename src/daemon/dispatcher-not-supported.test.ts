import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vitest";
import { fixtureTest as test } from "../__testHelpers__/helpers.js";
import { dispatchRequest, pathParamsFor } from "./dispatcher.js";

const APP_VUE = "src/App.vue";
const UTILS_TS = "src/utils.ts";
const BROKEN_TS = "src/broken.ts";

const TSCONFIG = JSON.stringify({ compilerOptions: { strict: true }, include: ["src"] });
const TSCONFIG_MATCHING_SFC = JSON.stringify({
  compilerOptions: { strict: true },
  include: ["src/**/*.ts", "src/**/*.vue"],
});

const UTILS_CONTENT =
  // biome-ignore lint/suspicious/noTemplateCurlyInString: file content intentionally contains a template literal
  "export function greetUser(name: string): string {\n  return `Hello, ${name}`;\n}\n";
const APP_VUE_CONTENT = `<script setup lang="ts">
import { greetUser } from "./utils";

const message = greetUser("world");
</script>

<template>
  <div>{{ message }}</div>
</template>
`;
const BROKEN_CONTENT = 'export const value: number = "not a number";\n';

/** The non-path params each compiler-backed command needs to get past schema validation. */
const EXTRA_PARAMS: Record<string, Record<string, unknown>> = {
  rename: { line: 1, col: 17, newName: "salute" },
  moveFile: {},
  moveSymbol: { symbolName: "greetUser" },
  extractFunction: { startLine: 1, startCol: 1, endLine: 3, endCol: 2, functionName: "extracted" },
  setExport: { symbolName: "greetUser", exported: false },
  findImporters: {},
  findReferences: { line: 1, col: 17 },
  getDefinition: { line: 1, col: 17 },
  getTypeErrors: {},
  deleteFile: {},
};

/** Path params that name a destination rather than an existing source file. */
const DESTINATION_PARAMS = new Set(["newPath", "destFile"]);

function analysableParams(method: string): string[] {
  return pathParamsFor(method).filter((p) => p !== "tsconfig" && p !== "edits[].file");
}

function paramsWithVue(method: string, vueParam: string, dir: string): Record<string, unknown> {
  const params: Record<string, unknown> = { ...EXTRA_PARAMS[method] };
  for (const p of analysableParams(method)) {
    if (p === vueParam) {
      params[p] = path.join(dir, DESTINATION_PARAMS.has(p) ? "src/Target.vue" : APP_VUE);
    } else {
      params[p] = path.join(dir, DESTINATION_PARAMS.has(p) ? "src/Target.ts" : UTILS_TS);
    }
  }
  return params;
}

function snapshot(root: string): Record<string, string> {
  const tree: Record<string, string> = {};
  for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const abs = path.join(entry.parentPath, entry.name);
    tree[path.relative(root, abs)] = fs.readFileSync(abs, "utf8");
  }
  return tree;
}

describe("compiler-backed commands reject a .vue path", () => {
  for (const method of Object.keys(EXTRA_PARAMS)) {
    for (const param of analysableParams(method)) {
      test(`${method}.${param} answers NOT_SUPPORTED and writes nothing`, async ({
        seedInlineFixture,
      }) => {
        const dir = await seedInlineFixture({
          "tsconfig.json": TSCONFIG,
          [UTILS_TS]: UTILS_CONTENT,
          [APP_VUE]: APP_VUE_CONTENT,
        });
        const before = snapshot(dir);
        const vuePath = path.join(dir, DESTINATION_PARAMS.has(param) ? "src/Target.vue" : APP_VUE);

        const result = await dispatchRequest(
          { method, params: paramsWithVue(method, param, dir) },
          dir,
        );

        expect(result).toMatchObject({
          status: "error",
          error: "NOT_SUPPORTED",
          message: expect.stringContaining(vuePath),
        });
        expect(result).not.toHaveProperty("stack");
        expect(snapshot(dir)).toEqual(before);
      });
    }
  }
});

describe("the rule does not depend on the tsconfig's include set", () => {
  test("a getTypeErrors file check rejects a .vue path the include set reaches", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG_MATCHING_SFC,
      [UTILS_TS]: UTILS_CONTENT,
      [APP_VUE]: APP_VUE_CONTENT,
    });
    const vuePath = path.join(dir, APP_VUE);

    const result = await dispatchRequest(
      { method: "getTypeErrors", params: { file: vuePath } },
      dir,
    );

    expect(result).toMatchObject({
      status: "error",
      error: "NOT_SUPPORTED",
      message: expect.stringContaining(vuePath),
    });
  });

  test("a missing .vue path answers FILE_NOT_FOUND, not NOT_SUPPORTED", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({ "tsconfig.json": TSCONFIG, [UTILS_TS]: UTILS_CONTENT });
    const missing = path.join(dir, "src/Missing.vue");

    const result = await dispatchRequest(
      { method: "getTypeErrors", params: { file: missing } },
      dir,
    );

    expect(result).toMatchObject({
      status: "error",
      error: "FILE_NOT_FOUND",
      message: expect.stringContaining(missing),
    });
  });
});

describe(".vue files are invisible where the include set reaches them", () => {
  function files(withSfc: boolean): Record<string, string> {
    return {
      "tsconfig.json": withSfc ? TSCONFIG_MATCHING_SFC : TSCONFIG,
      [UTILS_TS]: UTILS_CONTENT,
      [BROKEN_TS]: BROKEN_CONTENT,
      ...(withSfc ? { [APP_VUE]: APP_VUE_CONTENT } : {}),
    };
  }

  test("rename touches only .ts files, matching the project without SFCs", async ({
    seedInlineFixture,
  }) => {
    const withSfc = await seedInlineFixture(files(true));
    const withoutSfc = await seedInlineFixture(files(false));
    const renameParams = (dir: string) => ({
      file: path.join(dir, UTILS_TS),
      line: 1,
      col: 17,
      newName: "salute",
    });

    const withSfcResult = await dispatchRequest(
      { method: "rename", params: renameParams(withSfc) },
      withSfc,
    );
    const withoutSfcResult = await dispatchRequest(
      { method: "rename", params: renameParams(withoutSfc) },
      withoutSfc,
    );

    expect(withSfcResult).toMatchObject({
      status: "success",
      filesModified: [path.join(withSfc, UTILS_TS)],
    });
    expect(withoutSfcResult).toMatchObject({
      status: "success",
      filesModified: [path.join(withoutSfc, UTILS_TS)],
    });
  });

  test("moveFile lists no .vue path and leaves the SFC untouched", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture(files(true));
    const before = fs.readFileSync(path.join(dir, APP_VUE), "utf8");

    const result = await dispatchRequest(
      {
        method: "moveFile",
        params: { oldPath: path.join(dir, UTILS_TS), newPath: path.join(dir, "src/lib.ts") },
      },
      dir,
    );

    expect(result).toMatchObject({
      status: "success",
      filesModified: [path.join(dir, "src/lib.ts")],
    });
    expect(JSON.stringify(result)).not.toContain(".vue");
    expect(fs.readFileSync(path.join(dir, APP_VUE), "utf8")).toBe(before);
  });

  test("findImporters lists no .vue path", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture(files(true));

    const result = await dispatchRequest(
      { method: "findImporters", params: { file: path.join(dir, UTILS_TS) } },
      dir,
    );

    expect(result).toMatchObject({ status: "success", fileName: "utils.ts" });
    expect(JSON.stringify(result)).not.toContain(".vue");
  });

  test("deleteFile reports no .vue path", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture(files(true));

    const result = await dispatchRequest(
      { method: "deleteFile", params: { file: path.join(dir, UTILS_TS) } },
      dir,
    );

    expect(JSON.stringify(result)).not.toContain(".vue");
  });

  test("getTypeErrors answers the same diagnostics as the project without SFCs", async ({
    seedInlineFixture,
  }) => {
    const withSfc = await seedInlineFixture(files(true));
    const withoutSfc = await seedInlineFixture(files(false));

    const withSfcResult = await dispatchRequest({ method: "getTypeErrors", params: {} }, withSfc);
    const withoutSfcResult = await dispatchRequest(
      { method: "getTypeErrors", params: {} },
      withoutSfc,
    );

    const brokenDiagnostic = {
      file: expect.stringContaining("broken.ts"),
      line: 1,
      col: 14,
      code: 2322,
    };
    expect(withSfcResult).toMatchObject({
      status: "success",
      errorCount: 1,
      diagnostics: [brokenDiagnostic],
    });
    expect(withoutSfcResult).toMatchObject({
      status: "success",
      errorCount: 1,
      diagnostics: [brokenDiagnostic],
    });
  });
});

describe("text operations and non-file params are unaffected", () => {
  test("replaceText edits a .vue path", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      [APP_VUE]: "MARKER\n<template><div/></template>\n",
    });
    const vuePath = path.join(dir, APP_VUE);

    const result = await dispatchRequest(
      {
        method: "replaceText",
        params: {
          edits: [{ file: vuePath, line: 1, col: 1, oldText: "MARKER", newText: "REPLACED" }],
        },
      },
      dir,
    );

    expect(result).toMatchObject({ status: "success", filesModified: [vuePath] });
    expect(fs.readFileSync(vuePath, "utf8")).toContain("REPLACED");
  });

  test("searchText finds a match in a .vue path", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      [APP_VUE]: "MARKER\n<template><div/></template>\n",
    });

    const result = await dispatchRequest(
      { method: "searchText", params: { pattern: "MARKER", glob: "**/*.vue" } },
      dir,
    );

    expect(result).toMatchObject({
      status: "success",
      matches: [expect.objectContaining({ file: path.join(dir, APP_VUE) })],
    });
  });

  test("moveDirectory moves a directory holding a .vue file", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/components/Button.vue": APP_VUE_CONTENT,
      "src/components/widget.ts": "export const widget = 1;\n",
    });

    const result = await dispatchRequest(
      {
        method: "moveDirectory",
        params: { oldPath: path.join(dir, "src/components"), newPath: path.join(dir, "src/ui") },
      },
      dir,
    );

    expect(result).toMatchObject({
      status: "success",
      filesMoved: expect.arrayContaining([path.join(dir, "src/ui/Button.vue")]),
    });
    expect(fs.existsSync(path.join(dir, "src/ui/Button.vue"))).toBe(true);
  });

  test("getTypeErrors answers for a named tsconfig in a workspace holding SFCs", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG_MATCHING_SFC,
      [UTILS_TS]: UTILS_CONTENT,
      [APP_VUE]: APP_VUE_CONTENT,
    });

    const result = await dispatchRequest(
      { method: "getTypeErrors", params: { tsconfig: path.join(dir, "tsconfig.json") } },
      dir,
    );

    expect(result).toMatchObject({ status: "success" });
  });
});
