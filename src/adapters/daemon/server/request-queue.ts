export interface RequestQueue<TArgs extends unknown[]> {
  enqueue: (...args: TArgs) => void;
  isBusy: () => boolean;
}

export function createRequestQueue<TArgs extends unknown[]>(
  handle: (...args: TArgs) => void | Promise<void>,
  report: (err: Error) => void,
): RequestQueue<TArgs> {
  let queue: Promise<void> = Promise.resolve();
  let unfinished = 0;
  return {
    enqueue: (...args) => {
      unfinished++;
      queue = queue
        .then(() => handle(...args))
        .catch(report)
        .catch(() => {})
        .finally(() => {
          unfinished--;
        });
    },
    isBusy: () => unfinished > 0,
  };
}
