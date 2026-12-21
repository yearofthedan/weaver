import { describe, expect, it } from "vitest";
import { createRequestQueue } from "./request-queue.js";

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

describe("createRequestQueue", () => {
  it("runs enqueued work in the order it was enqueued", async () => {
    const order: number[] = [];
    const enqueue = createRequestQueue((n: number) => {
      order.push(n);
    });

    enqueue(1);
    enqueue(2);
    enqueue(3);
    await flush();

    expect(order).toEqual([1, 2, 3]);
  });

  it("runs one request at a time", async () => {
    const started: number[] = [];
    const finished: number[] = [];
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const enqueue = createRequestQueue(async (n: number) => {
      started.push(n);
      if (n === 1) await gate;
      finished.push(n);
    });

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
});
