export interface AfterHandledRequestOpts {
  parsed: boolean;
  method: string;
  markUsed: () => void;
  startPass: () => void;
}

const RETIRE = 'retire';
const PING = 'ping';

export function afterHandledRequest(opts: AfterHandledRequestOpts): void {
  if (!opts.parsed) {
    opts.markUsed();
    return;
  }
  if (opts.method === RETIRE) return;
  opts.markUsed();
  if (opts.method !== PING) opts.startPass();
}
