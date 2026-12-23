export function newlineOf(...texts: string[]): "\r\n" | "\n" {
  return texts.find((text) => text.includes("\n"))?.includes("\r\n") ? "\r\n" : "\n";
}
