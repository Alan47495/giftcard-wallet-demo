import { ApiError, NetworkError } from './api';
import { showToast } from './toast';

/** 需要連線的操作：離線時提示；其他錯誤回傳訊息讓畫面顯示。成功回傳 null。 */
export async function runOnline(fn: () => Promise<void>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    if (e instanceof NetworkError) {
      showToast('需要網路連線');
      return null;
    }
    if (e instanceof ApiError && e.status === 401) return '請重新登入';
    return e instanceof Error ? e.message : String(e);
  }
}
