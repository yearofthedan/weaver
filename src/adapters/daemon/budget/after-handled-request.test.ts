import { describe, expect, it, vi } from 'vite-plus/test';
import { afterHandledRequest } from './after-handled-request.js';

describe('afterHandledRequest', () => {
  function handled(parsed: boolean, method: string) {
    const markUsed = vi.fn();
    const startPass = vi.fn();

    afterHandledRequest({ parsed, method, markUsed, startPass });

    return { markUsed, startPass };
  }

  it('records the use and starts a pass after an operation', () => {
    const { markUsed, startPass } = handled(true, 'findReferences');

    expect(markUsed).toHaveBeenCalledOnce();
    expect(startPass).toHaveBeenCalledOnce();
  });

  it('records the use, and starts no pass, after a ping', () => {
    const { markUsed, startPass } = handled(true, 'ping');

    expect(markUsed).toHaveBeenCalledOnce();
    expect(startPass).not.toHaveBeenCalled();
  });

  it('records nothing after a retire', () => {
    const { markUsed, startPass } = handled(true, 'retire');

    expect(markUsed).not.toHaveBeenCalled();
    expect(startPass).not.toHaveBeenCalled();
  });

  it('records the use, and starts no pass, when the line was not parsed', () => {
    const { markUsed, startPass } = handled(false, 'findReferences');

    expect(markUsed).toHaveBeenCalledOnce();
    expect(startPass).not.toHaveBeenCalled();
  });
});
