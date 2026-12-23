export function validateFilePath(
  filePath: string,
): { ok: true } | { ok: false; reason: "CONTROL_CHARS" | "URI_FRAGMENT" } {
  // biome-ignore lint/suspicious/noControlCharactersInRegex: intentionally detecting control chars
  if (/[\x00-\x1f]/.test(filePath)) return { ok: false, reason: "CONTROL_CHARS" };
  if (filePath.includes("?") || filePath.includes("#"))
    return { ok: false, reason: "URI_FRAGMENT" };
  return { ok: true };
}
