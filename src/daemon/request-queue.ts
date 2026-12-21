export function createRequestQueue<TArgs extends unknown[]>(
  handle: (...args: TArgs) => void | Promise<void>,
): (...args: TArgs) => void {
  let queue: Promise<void> = Promise.resolve();
  return (...args) => {
    queue = queue.then(() => handle(...args));
  };
}
