import { describe, expect, it, vi } from 'vite-plus/test';
import { createRequestQueue } from './request-queue.js';

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

describe('createRequestQueue', () => {
  it('runs enqueued work in the order it was enqueued', async () => {
    const order: number[] = [];
    const { enqueue } = createRequestQueue((n: number) => {
      order.push(n);
    }, vi.fn());

    enqueue(1);
    enqueue(2);
    enqueue(3);
    await flush();

    expect(order).toEqual([1, 2, 3]);
  });

  it('runs one request at a time', async () => {
    const started: number[] = [];
    const finished: number[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const { enqueue } = createRequestQueue(async (n: number) => {
      started.push(n);
      if (n === 1) await gate;
      finished.push(n);
    }, vi.fn());

    enqueue(1);
    enqueue(2);
    await flush();

    expect(started).toEqual([1]);
    expect(finished).toEqual([]);

    release();
    await flush();

    expect(started).toEqual([1, 2]);
    expect(finished).toEqual([1, 2]);
  });

  it('reports a failed request and keeps serving the next one', async () => {
    const failure = new Error('handler boom');
    const report = vi.fn();
    const ran: number[] = [];

    const { enqueue } = createRequestQueue((n: number) => {
      ran.push(n);
      if (n === 1) return Promise.reject(failure);
      return Promise.resolve();
    }, report);

    enqueue(1);
    enqueue(2);
    await flush();

    expect(ran).toEqual([1, 2]);
    expect(report).toHaveBeenCalledOnce();
    expect(report).toHaveBeenCalledWith(failure);
  });

  it('reports a handler that throws synchronously and keeps serving the next one', async () => {
    const failure = new Error('handler boom');
    const report = vi.fn();
    const ran: number[] = [];

    const { enqueue } = createRequestQueue((n: number) => {
      ran.push(n);
      if (n === 1) throw failure;
    }, report);

    enqueue(1);
    enqueue(2);
    await flush();

    expect(ran).toEqual([1, 2]);
    expect(report).toHaveBeenCalledOnce();
    expect(report).toHaveBeenCalledWith(failure);
  });

  it('keeps serving when reporting a failed request throws', async () => {
    const ran: number[] = [];

    const { enqueue } = createRequestQueue(
      (n: number) => {
        ran.push(n);
        if (n === 1) throw new Error('handler boom');
      },
      () => {
        throw new Error('report boom');
      },
    );

    enqueue(1);
    enqueue(2);
    await flush();

    expect(ran).toEqual([1, 2]);
  });

  it('is busy from enqueue until the last request has finished, a failed one included', async () => {
    const releases: (() => void)[] = [];
    const { enqueue, isBusy } = createRequestQueue(async (n: number) => {
      await new Promise<void>((resolve) => releases.push(resolve));
      if (n === 2) throw new Error('handler boom');
    }, vi.fn());

    expect(isBusy()).toBe(false);

    enqueue(1);
    enqueue(2);
    expect(isBusy()).toBe(true);

    await flush();
    releases[0]();
    await flush();
    expect(isBusy()).toBe(true);

    releases[1]();
    await flush();
    expect(isBusy()).toBe(false);
  });
});
