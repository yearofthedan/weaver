export interface AfterHandledRequestOpts {
  method: string;
  markUsed: () => void;
  startPass: () => void;
}

const RETIRE = 'retire';
const PING = 'ping';
const NO_METHOD = 'unknown';

export function afterHandledRequest(opts: AfterHandledRequestOpts): void {
  if (opts.method === RETIRE) return;
  opts.markUsed();
  if (opts.method !== PING && opts.method !== NO_METHOD) opts.startPass();
}
