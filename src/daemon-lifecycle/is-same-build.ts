export function isSameBuild(daemonBuildId: unknown, localBuildId: number | null): boolean {
  return daemonBuildId === localBuildId;
}
