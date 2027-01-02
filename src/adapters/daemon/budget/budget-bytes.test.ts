import { describe, expect, it } from 'vite-plus/test';
import { budgetBytes } from './budget-bytes.js';

describe('budgetBytes', () => {
  it("is a quarter of the machine's memory", () => {
    expect(budgetBytes({ totalMemBytes: 8_000_000 })).toBe(2_000_000);
  });

  it("follows the container's limit when it is the smaller", () => {
    expect(budgetBytes({ totalMemBytes: 8_000_000, constrainedBytes: 4_000_000 })).toBe(1_000_000);
  });

  it("follows the machine's memory when the container's limit is the larger", () => {
    expect(budgetBytes({ totalMemBytes: 4_000_000, constrainedBytes: 8_000_000 })).toBe(1_000_000);
  });

  it('ignores a limit of zero', () => {
    expect(budgetBytes({ totalMemBytes: 8_000_000, constrainedBytes: 0 })).toBe(2_000_000);
  });

  it('ignores a negative limit', () => {
    expect(budgetBytes({ totalMemBytes: 8_000_000, constrainedBytes: -1 })).toBe(2_000_000);
  });
});
