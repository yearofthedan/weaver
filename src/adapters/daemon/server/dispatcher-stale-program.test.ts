import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vitest";
import { fixtureTest as test } from "../../../__testHelpers__/helpers.js";
import { dispatchRequest } from "./dispatcher.js";

const STRICT_CONFIG = JSON.stringify({
  compilerOptions: { strict: true, noEmit: true },
  include: ["src"],
});
const LOOSE_TEST_CONFIG = JSON.stringify({
  compilerOptions: { strict: false, noEmit: true },
  include: ["test"],
});
const TOUCH = {
  pattern: "const out",
  replacement: "const result",
};

describe("a check after a write", () => {
  test("reports a moved-in file's error when an import named its folder with a trailing slash", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": STRICT_CONFIG,
      "tsconfig.test.json": LOOSE_TEST_CONFIG,
      "helpers/h.ts": "export function h(x) { return x; }\n",
      "src/a.test.ts": 'import { h } from "../testing/";\nconst out = h(1);\n',
      "test/b.test.ts": 'import { h } from "../testing/index";\nconst out = h(1);\n',
    });
    const movedTo = path.join(dir, "testing", "index.ts");

    const warm = await dispatchRequest(
      { method: "replaceText", params: { ...TOUCH, glob: "src/a.test.ts" } },
      dir,
    );
    expect(warm.status).toBe("warn");

    const moved = await dispatchRequest(
      {
        method: "moveFile",
        params: { oldPath: path.join(dir, "helpers/h.ts"), newPath: movedTo },
      },
      dir,
    );

    expect(moved).toMatchObject({
      status: "warn",
      typeErrors: expect.arrayContaining([expect.objectContaining({ file: movedTo, code: 7006 })]),
      filesNotTypeChecked: [],
    });
  });

  test("reports a moved-in file's error when its import reached the package through a symlink", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": STRICT_CONFIG,
      "tsconfig.test.json": LOOSE_TEST_CONFIG,
      "helpers/h.ts": "export function h(x) { return x; }\n",
      "packages/lib/keep.ts": "export const keep = 1;\n",
      "src/a.ts": 'import { h } from "@s/lib/h";\nconst out = h(1);\n',
      "test/b.test.ts": 'import { h } from "@s/lib/h";\nconst out = h(1);\n',
    });
    fs.mkdirSync(path.join(dir, "node_modules", "@s"), { recursive: true });
    fs.symlinkSync(
      path.join(dir, "packages", "lib"),
      path.join(dir, "node_modules", "@s", "lib"),
      "dir",
    );
    const movedTo = path.join(dir, "packages", "lib", "h.ts");

    const warm = await dispatchRequest(
      { method: "replaceText", params: { ...TOUCH, glob: "src/a.ts" } },
      dir,
    );
    expect(warm.status).toBe("warn");

    const moved = await dispatchRequest(
      {
        method: "moveFile",
        params: { oldPath: path.join(dir, "helpers/h.ts"), newPath: movedTo },
      },
      dir,
    );

    expect(moved).toMatchObject({
      status: "warn",
      typeErrors: expect.arrayContaining([expect.objectContaining({ file: movedTo, code: 7006 })]),
      filesNotTypeChecked: [],
    });
  });

  test("reports an error in a module whose package.json types entry was rewritten", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": STRICT_CONFIG,
      "src/a.ts": 'import { h } from "../lib";\nconst out = h(1);\n',
      "lib/package.json": JSON.stringify({ name: "lib", types: "./one.ts" }),
      "lib/one.ts": "export function h(x: number) { return x; }\n",
      "lib/two.ts": "export function h(x: number) { return x; }\n",
    });
    const edited = path.join(dir, "lib", "two.ts");

    const warm = await dispatchRequest(
      { method: "replaceText", params: { ...TOUCH, glob: "src/a.ts" } },
      dir,
    );
    expect(warm.status).toBe("success");

    const flipped = await dispatchRequest(
      {
        method: "replaceText",
        params: { pattern: "one", replacement: "two", glob: "lib/package.json" },
      },
      dir,
    );
    expect(flipped.status).toBe("success");

    const written = await dispatchRequest(
      {
        method: "replaceText",
        params: { pattern: "x: number", replacement: "x", glob: "lib/two.ts" },
      },
      dir,
    );

    expect(written).toMatchObject({
      status: "warn",
      typeErrors: expect.arrayContaining([expect.objectContaining({ file: edited, code: 7006 })]),
      filesNotTypeChecked: [],
    });
  });

  test("reports an error in a declaration file moved into a wildcard type root", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true, noEmit: true, typeRoots: ["./types"], types: ["*"] },
        include: ["src"],
      }),
      "src/a.ts": "export const a: number = 1;\n",
      "types/f/index.d.ts": "declare const known: number;\n",
      "helpers/g/index.d.ts": "declare const missing: Missing;\n",
    });
    const movedTo = path.join(dir, "types", "g", "index.d.ts");

    const warm = await dispatchRequest(
      {
        method: "replaceText",
        params: {
          pattern: "= 1;",
          replacement: "= 2;",
          glob: "src/a.ts",
        },
      },
      dir,
    );
    expect(warm.status).toBe("success");

    const moved = await dispatchRequest(
      {
        method: "moveFile",
        params: { oldPath: path.join(dir, "helpers/g/index.d.ts"), newPath: movedTo },
      },
      dir,
    );

    expect(moved).toMatchObject({
      status: "warn",
      typeErrors: expect.arrayContaining([expect.objectContaining({ file: movedTo, code: 2304 })]),
      filesNotTypeChecked: [],
    });
  });
});
