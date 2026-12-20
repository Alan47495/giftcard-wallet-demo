import { describe, expect, it } from 'vitest';
import { periodRange } from './period';

describe('periodRange', () => {
  it('本月到月底', () => {
    expect(periodRange('month', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(periodRange('month', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });
  it('一月的上月是去年十二月', () => {
    expect(periodRange('last-month', '2026-01-05')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(periodRange('last-month', '2026-10-26')).toEqual({ from: '2026-09-01', to: '2026-09-30' });
  });
  it('今年與全部', () => {
    expect(periodRange('year', '2026-10-26')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(periodRange('all', '2026-10-26')).toEqual({ from: null, to: null });
  });
});
