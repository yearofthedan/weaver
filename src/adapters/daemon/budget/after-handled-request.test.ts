import { describe, expect, it, vi } from 'vite-plus/test';
import { afterHandledRequest } from './after-handled-request.js';

describe('afterHandledRequest', () => {
  function handled(method: string) {
    const markUsed = vi.fn();
    const startPass = vi.fn();

    afterHandledRequest({ method, markUsed, startPass });

    return { markUsed, startPass };
  }

  it('records the use and starts a pass after an operation', () => {
    const { markUsed, startPass } = handled('findReferences');

    expect(markUsed).toHaveBeenCalledOnce();
    expect(startPass).toHaveBeenCalledOnce();
  });

  it('records the use, and starts no pass, after a ping', () => {
    const { markUsed, startPass } = handled('ping');

    expect(markUsed).toHaveBeenCalledOnce();
    expect(startPass).not.toHaveBeenCalled();
  });

  it('records nothing after a retire', () => {
    const { markUsed, startPass } = handled('retire');

    expect(markUsed).not.toHaveBeenCalled();
    expect(startPass).not.toHaveBeenCalled();
  });

  it('records the use, and starts no pass, for a line whose method could not be read', () => {
    const { markUsed, startPass } = handled('unknown');

    expect(markUsed).toHaveBeenCalledOnce();
    expect(startPass).not.toHaveBeenCalled();
  });
});
