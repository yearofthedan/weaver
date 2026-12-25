import * as path from "node:path";
import { describe, expect } from "vitest";
import { fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { ProjectHost } from "./project-host.js";

describe("ProjectHost.getDiagnosticServiceForFile", () => {
  test("returns a service for a file the config lists", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true },
        include: ["src/**/*.ts"],
      }),
      "src/a.ts": "export const x: number = 1;\n",
    });
    const p = new ProjectHost();

    expect(p.getDiagnosticServiceForFile(path.join(dir, "src/a.ts"))).not.toBeNull();
  });

  test("returns a service for a file the config reaches only through an import", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true },
        files: ["src/a.ts"],
      }),
      "src/a.ts": 'import { helper } from "./helper";\nexport const x: number = helper();\n',
      "src/helper.ts": "export function helper(): number {\n  return 1;\n}\n",
    });
    const p = new ProjectHost();

    expect(p.getDiagnosticServiceForFile(path.join(dir, "src/helper.ts"))).not.toBeNull();
  });

  test("returns null for a file no config covers", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true },
        include: ["src/**/*.ts"],
      }),
      "src/a.ts": "export const x: number = 1;\n",
      "loose.ts": "export const y: number = 2;\n",
    });
    const p = new ProjectHost();

    expect(p.getDiagnosticServiceForFile(path.join(dir, "loose.ts"))).toBeNull();
  });

  test("a config naming the file beats an earlier config that only reaches it", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { strict: false },
        include: ["src/**/*.ts"],
      }),
      "src/tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true },
        files: ["a.ts"],
      }),
      "src/a.ts": 'import { helper } from "./helper";\nexport const x: number = helper("a");\n',
      "src/helper.ts": "export function helper(label) {\n  return label;\n}\n",
    });
    const p = new ProjectHost();
    const helper = path.join(dir, "src/helper.ts");

    const service = p.getDiagnosticServiceForFile(helper);

    expect(service).not.toBeNull();
    expect(service?.getSemanticDiagnostics(helper).map((d) => d.code)).toEqual([]);
  });

  test("a reference that names a folder resolves to that folder's tsconfig.json", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({ references: [{ path: "./app" }] }),
      "app/tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true },
        include: ["../src/**/*.ts"],
      }),
      "src/f.ts": "export const x: number = 1;\n",
    });
    const p = new ProjectHost();

    expect(p.getDiagnosticServiceForFile(path.join(dir, "src/f.ts"))).not.toBeNull();
  });
});
