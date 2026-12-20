import { describe, expect, it } from 'vitest';
import { scanRegion } from './frame';

describe('scanRegion', () => {
  it('直的 4K 畫面：取中間 16:9 的橫向區域，寬度不縮', () => {
    expect(scanRegion(2160, 3840)).toEqual({ sx: 0, sy: 1313, sw: 2160, sh: 1215 });
  });
  it('直的 1080p（不支援 4K 時）：一樣取中間 16:9', () => {
    expect(scanRegion(1080, 1920)).toEqual({ sx: 0, sy: 656, sw: 1080, sh: 608 });
  });
  it('本來就是橫的畫面：整張都用', () => {
    expect(scanRegion(1920, 1080)).toEqual({ sx: 0, sy: 0, sw: 1920, sh: 1080 });
  });
  it('比 16:9 更寬的畫面：取中間 16:9，不切掉上下', () => {
    expect(scanRegion(2400, 1080)).toEqual({ sx: 240, sy: 0, sw: 1920, sh: 1080 });
  });
});
