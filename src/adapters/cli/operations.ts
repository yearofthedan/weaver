import * as path from "node:path";
import type { Command, CommanderError } from "commander";
import { z } from "zod";
import { OPERATION_SPECS } from "../../daemon/operation-specs.js";
import { callDaemon } from "../../daemon-lifecycle/call-daemon.js";
import { ensureDaemon } from "../../daemon-lifecycle/ensure-daemon.js";
import { daemonFiles } from "../../daemon-lifecycle/paths.js";
import type { FileSystem } from "../../ports/filesystem.js";
import { resolveRelativePaths } from "../../utils/resolve-path-params.js";
import { classifyDaemonError } from "./classify-error.js";

export function writeJsonError(error: string, message: string): void {
  process.stdout.write(`${JSON.stringify({ status: "error", error, message })}\n`);
}

function renderParamsHelp(schema: z.ZodType): string {
  const json = z.toJSONSchema(schema);
  const required = new Set(json.required ?? []);
  const rows: { name: string; desc: string }[] = [];
  for (const [name, prop] of Object.entries(json.properties ?? {})) {
    if (typeof prop === "boolean") continue;
    const optional = required.has(name) ? "" : "(optional) ";
    rows.push({ name, desc: `${optional}${prop.description ?? ""}` });
  }
  if (rows.length === 0) return "";

  const nameWidth = Math.max(...rows.map((r) => r.name.length));
  const lines = ["\nJSON parameters:"];
  for (const r of rows) {
    lines.push(`  ${r.name.padEnd(nameWidth)}  ${r.desc}`);
  }
  return lines.join("\n");
}

export function registerOperationSubcommands(
  program: Command,
  exitOverride: (err: CommanderError) => never,
  fs: FileSystem,
): void {
  for (const [method, { cliName: subcommand, schema, pathParams: declared }] of Object.entries(
    OPERATION_SPECS,
  )) {
    const pathParams = declared.map(([key]) => key);
    const cmd = program
      .command(`${subcommand} [json]`)
      .description(`Invoke the ${method} operation`)
      .option("--workspace <path>", "Root directory of the project", process.cwd())
      .option("--verbose", "If this call starts the daemon, have it log each request")
      .exitOverride(exitOverride);

    cmd.addHelpText("after", () => renderParamsHelp(schema));

    cmd.action(
      async (jsonArg: string | undefined, opts: { workspace: string; verbose?: boolean }) => {
        const workspace = path.resolve(opts.workspace);

        const raw = await resolveInput(jsonArg, subcommand);
        if (raw === null) return;

        let params: Record<string, unknown>;
        try {
          params = JSON.parse(raw) as Record<string, unknown>;
        } catch {
          writeJsonError("VALIDATION_ERROR", `Invalid JSON: ${raw}`);
          process.exit(1);
        }

        resolveRelativePaths(params, pathParams, workspace);

        try {
          await ensureDaemon(workspace, { fs, verbose: opts.verbose });
          const response = await callDaemon(daemonFiles(workspace).socket, { method, params });
          process.stdout.write(`${JSON.stringify(response)}\n`);

          if ((response as Record<string, unknown>).status === "error") {
            process.exit(1);
          }
        } catch (err: unknown) {
          const errorCode = classifyDaemonError(err);
          const message = err instanceof Error ? err.message : String(err);
          writeJsonError(errorCode, message);
          process.exit(1);
        }
      },
    );
  }
}

async function resolveInput(
  jsonArg: string | undefined,
  subcommand: string,
): Promise<string | null> {
  if (jsonArg !== undefined) return jsonArg;
  if (!process.stdin.isTTY) return readStdin();
  writeJsonError(
    "VALIDATION_ERROR",
    `No JSON argument provided. Usage: weaver ${subcommand} '<json>'`,
  );
  process.exit(1);
}

function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    let buf = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk: string) => {
      buf += chunk;
    });
    process.stdin.on("end", () => resolve(buf.trim()));
  });
}
