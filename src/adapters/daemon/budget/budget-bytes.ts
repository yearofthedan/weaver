const SHARE = 4;

export function budgetBytes(opts: { totalMemBytes: number; constrainedBytes?: number }): number {
  const limits = [opts.totalMemBytes, opts.constrainedBytes].filter(
    (limit): limit is number => limit !== undefined && limit > 0,
  );
  return Math.min(...limits) / SHARE;
}
