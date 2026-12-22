import { extractBashCommands, weaverSubcommand } from "./assertions.js";
import type { ToolCall } from "./call-model.js";

export type SubcommandMutability = "mutating" | "read-only";

export const SUBCOMMAND_MUTABILITY: Record<string, SubcommandMutability> = {
  rename: "mutating",
  "move-file": "mutating",
  "move-directory": "mutating",
  "move-symbol": "mutating",
  "extract-function": "mutating",
  "replace-text": "mutating",
  "delete-file": "mutating",
  "set-export": "mutating",
  "find-references": "read-only",
  "find-importers": "read-only",
  "get-definition": "read-only",
  "get-type-errors": "read-only",
  "search-text": "read-only",
};

export function isMutatingCompetitor(call: ToolCall, expectedCommand: string): boolean {
  return extractBashCommands([call]).some((cmd) => {
    const subcommand = weaverSubcommand(cmd);
    return (
      subcommand !== undefined &&
      subcommand !== expectedCommand &&
      SUBCOMMAND_MUTABILITY[subcommand] === "mutating"
    );
  });
}
