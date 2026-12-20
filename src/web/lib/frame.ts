/** 取景與讀碼用的區域比例（橫向 16:9），配合橫放的禮品卡。 */
export const SCAN_ASPECT = 16 / 9;

/** 相機畫面中，置中的 16:9 區域（畫面座標）。直的畫面取中間一段；更寬的畫面切掉左右。 */
export function scanRegion(vw: number, vh: number): { sx: number; sy: number; sw: number; sh: number } {
  if (vw / vh > SCAN_ASPECT) {
    const sw = Math.round(vh * SCAN_ASPECT);
    return { sx: Math.round((vw - sw) / 2), sy: 0, sw, sh: vh };
  }
  const sh = Math.round(vw / SCAN_ASPECT);
  return { sx: 0, sy: Math.round((vh - sh) / 2), sw: vw, sh };
}
