import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURES, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../../domain/workspace-scope.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { ProjectHost } from "../project/project-host.js";
import { tsRemoveImportersOf } from "./remove-importers.js";

function makeScope(workspace: string): WorkspaceScope {
  return new WorkspaceScope(workspace, new NodeFileSystem());
}

function makeWorkspace(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ns-remove-importers-"));
  fs.mkdirSync(path.join(dir, "src"), { recursive: true });

  if (!files["tsconfig.json"]) {
    fs.writeFileSync(
      path.join(dir, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { strict: true }, include: ["src/**/*.ts"] }),
      "utf8",
    );
  }

  for (const [rel, content] of Object.entries(files)) {
    const filePath = path.join(dir, rel);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content, "utf8");
  }

  return dir;
}

describe("tsRemoveImportersOf", () => {
  describe("adding source file not yet in project", () => {
    it("handles target file that is not covered by the tsconfig include pattern", async () => {
      const dir = makeWorkspace({
        "tsconfig.json": JSON.stringify({
          compilerOptions: { strict: true },
          include: ["src/**/*.ts"],
        }),
        "src/importer.ts":
          'import { targetFn } from "../tests/target";\nexport const y = targetFn();\n',
        "tests/target.ts": "export function targetFn(): string { return 'target'; }\n",
      });
      try {
        const targetFile = path.join(dir, "tests", "target.ts");
        const scope = makeScope(dir);
        const engine = new ProjectHost();

        const removed = await tsRemoveImportersOf(engine, targetFile, scope);

        expect(removed).toBeGreaterThan(0);
        expect(scope.modified).toContain(path.join(dir, "src", "importer.ts"));
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });
  });

  describe("skipping the target file itself", () => {
    it("does not process the target file even when it has a self-referential re-export", async () => {
      const dir = makeWorkspace({
        "src/target.ts": "export * from './target';\nexport const x = 1;\n",
        "src/importer.ts": 'import { x } from "./target";\nexport const y = x;\n',
      });
      try {
        const targetFile = path.join(dir, "src", "target.ts");
        const scope = makeScope(dir);
        const engine = new ProjectHost();

        const removed = await tsRemoveImportersOf(engine, targetFile, scope);

        expect(scope.modified).toContain(path.join(dir, "src", "importer.ts"));
        expect(scope.modified).not.toContain(targetFile);
        expect(removed).toBe(1);
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });
  });

  describe("optional chaining on unresolvable module specifiers", () => {
    it("does not throw when a file imports from an external package that cannot be resolved", async () => {
      const dir = makeWorkspace({
        "src/target.ts": "export const x = 1;\n",
        "src/consumer.ts": [
          'import { x } from "./target";',
          'import { something } from "some-external-package-that-does-not-exist";',
          "export const y = x;\n",
        ].join("\n"),
      });
      try {
        const targetFile = path.join(dir, "src", "target.ts");
        const scope = makeScope(dir);
        const engine = new ProjectHost();

        const removed = await tsRemoveImportersOf(engine, targetFile, scope);

        const consumerContent = fs.readFileSync(path.join(dir, "src", "consumer.ts"), "utf8");
        expect(consumerContent).not.toMatch(/from ['"]\.\/target['"]/);
        expect(consumerContent).toMatch(/some-external-package-that-does-not-exist/);
        expect(removed).toBe(1);
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });
  });

  describe("predicate filters only target-file declarations", () => {
    test("removes only the import referencing the target file, leaving unrelated imports intact", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.multiImporter.name);
      const bothImporter = path.join(dir, "src", "combined.ts");
      fs.writeFileSync(
        bothImporter,
        'import { add } from "./utils";\nimport { sumA } from "./featureA";\nexport const result = add(sumA, 1);\n',
        "utf8",
      );

      const targetFile = path.join(dir, "src", "utils.ts");
      const scope = makeScope(dir);
      const engine = new ProjectHost();

      const removed = await tsRemoveImportersOf(engine, targetFile, scope);

      const content = fs.readFileSync(bothImporter, "utf8");
      expect(content).not.toMatch(/from ['"]\.\/utils['"]/);
      expect(content).toMatch(/from ['"]\.\/featureA['"]/);
      expect(removed).toBeGreaterThan(0);
    });

    test("counts each removed declaration individually when multiple files import the target", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.multiImporter.name);
      const targetFile = path.join(dir, "src", "utils.ts");
      const scope = makeScope(dir);
      const engine = new ProjectHost();

      const removed = await tsRemoveImportersOf(engine, targetFile, scope);

      expect(removed).toBe(2);
      expect(scope.modified).toContain(path.join(dir, "src", "featureA.ts"));
      expect(scope.modified).toContain(path.join(dir, "src", "featureB.ts"));
    });
  });

  describe("scope boundary enforcement during save", () => {
    test("does not save files outside the workspace scope boundary", async ({
      seedNamedFixture,
    }) => {
      const root = await seedNamedFixture(FIXTURES.crossBoundary.name);
      const workspace = path.join(root, "workspace");
      const targetFile = path.join(workspace, "src", "utils.ts");
      const consumerFile = path.join(root, "consumer", "main.ts");

      const consumerBefore = fs.readFileSync(consumerFile, "utf8");

      const scope = makeScope(workspace);
      await tsRemoveImportersOf(new ProjectHost(), targetFile, scope);

      expect(fs.readFileSync(consumerFile, "utf8")).toBe(consumerBefore);
      expect(scope.skipped).toContain(consumerFile);
      expect(scope.modified).not.toContain(consumerFile);
    });
    test("saves only in-scope dirty files, not out-of-scope ones", async ({ seedNamedFixture }) => {
      const dir = await seedNamedFixture(FIXTURES.deleteFileTs.name);
      const extraFile = path.join(dir, "src", "extra.ts");
      fs.writeFileSync(
        extraFile,
        'import { targetFn } from "./target";\nexport const z = targetFn();\n',
        "utf8",
      );

      const targetFile = path.join(dir, "src", "target.ts");
      const scope = makeScope(dir);
      const engine = new ProjectHost();

      await tsRemoveImportersOf(engine, targetFile, scope);

      const extraContent = fs.readFileSync(extraFile, "utf8");
      expect(extraContent).not.toMatch(/from ['"]\.\/target['"]/);
      expect(scope.modified).toContain(extraFile);
    });
  });

  describe("export declarations that reference the target", () => {
    test("removes export declarations (re-exports) that reference the deleted file", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.deleteFileTs.name);
      const targetFile = path.join(dir, "src", "target.ts");
      const scope = makeScope(dir);
      const engine = new ProjectHost();

      await tsRemoveImportersOf(engine, targetFile, scope);

      const barrelContent = fs.readFileSync(path.join(dir, "src", "barrel.ts"), "utf8");
      expect(barrelContent).not.toMatch(/from ['"]\.\/target['"]/);
      expect(scope.modified).toContain(path.join(dir, "src", "barrel.ts"));
    });
  });

  describe("return value", () => {
    it("returns 0 when no files import the target", async () => {
      const dir = makeWorkspace({
        "src/isolated.ts": "export const x = 1;\n",
      });
      try {
        const targetFile = path.join(dir, "src", "isolated.ts");
        const scope = makeScope(dir);
        const engine = new ProjectHost();

        const removed = await tsRemoveImportersOf(engine, targetFile, scope);

        expect(removed).toBe(0);
        expect(scope.modified).toHaveLength(0);
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });
  });
});

describe("tsRemoveImportersOf through a workspace-rooted host", () => {
  test("reaches files outside tsconfig.include through the workspace-expanded project graph", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.deleteFileTs.name);
    const host = new ProjectHost(dir);
    const target = path.join(dir, "src/target.ts");
    const scope = makeScope(dir);

    const count = await tsRemoveImportersOf(host, target, scope);

    expect(count).toBe(5);
    expect(scope.modified).toContain(path.join(dir, "tests/out-of-project.ts"));
  });
});
