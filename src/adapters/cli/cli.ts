import { readFileSync } from "node:fs";
import * as nodePath from "node:path";
import { fileURLToPath } from "node:url";
import { Command, type CommanderError } from "commander";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import type { EngineFactory } from "../daemon/freshness/engine-factory.js";
import { runDaemon } from "../daemon/lifecycle/run-daemon.js";
import { runStop } from "../daemon/lifecycle/run-stop.js";
import { runInstallSkills } from "./install-skills.js";
import { registerOperationSubcommands } from "./operations.js";

function jsonError(message: string): void {
  process.stdout.write(`${JSON.stringify({ ok: false, error: "VALIDATION_ERROR", message })}\n`);
  process.exit(1);
}

function commanderExitOverride(err: CommanderError): never {
  if (err.code === "commander.helpDisplayed" || err.code === "commander.version") {
    process.exit(0);
  }
  jsonError(err.message);
  throw err;
}

const distCliDir = nodePath.dirname(fileURLToPath(import.meta.url));
const pkgRoot = nodePath.resolve(distCliDir, "../../..");

function readPackageVersion(root: string): string {
  const pkg = JSON.parse(readFileSync(nodePath.join(root, "package.json"), "utf-8")) as {
    version: string;
  };
  return pkg.version;
}

export function runCli(createEngine: EngineFactory): void {
  const fs = new NodeFileSystem();

  const program = new Command();

  program
    .name("weaver")
    .description("Headless CLI refactoring engine for AI agents")
    .version(readPackageVersion(pkgRoot))
    .configureOutput({ writeErr: () => {} })
    .exitOverride(commanderExitOverride);

  program
    .command("daemon")
    .description("Start a long-lived daemon process for a workspace")
    .option("--workspace <path>", "Root directory of the project to serve", process.cwd())
    .option("--verbose", "Write structured JSON log lines to the cache directory")
    .exitOverride(commanderExitOverride)
    .action(async (opts) => {
      await runDaemon({ ...opts, fs, createEngine });
    });

  program
    .command("stop")
    .description("Stop a running daemon process for a workspace")
    .option("--workspace <path>", "Root directory of the project to stop", process.cwd())
    .exitOverride(commanderExitOverride)
    .action(async (opts) => {
      await runStop({ ...opts, fs });
    });

  const skills = program.command("skills").description("Manage weaver skill files");

  skills
    .command("install")
    .description("Copy shipped skills from the installed package into a project skills directory")
    .option(
      "--dir <path>",
      "Destination skills directory",
      nodePath.join(process.cwd(), ".claude/skills"),
    )
    .option("--force", "Overwrite destination skills that have diverged from the shipped version")
    .exitOverride(commanderExitOverride)
    .action((opts: { dir: string; force?: boolean }) => {
      runInstallSkills(opts, {
        fs,
        pkgRoot,
        write: (line) => process.stdout.write(line),
      });
    });

  registerOperationSubcommands(program, commanderExitOverride, fs);

  program.parseAsync(process.argv).catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    process.stdout.write(`${JSON.stringify({ ok: false, error: "ENGINE_ERROR", message })}\n`);
    process.exit(1);
  });
}
