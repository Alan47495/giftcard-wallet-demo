export function showToast(message: string) {
  dispatchEvent(new CustomEvent('toast', { detail: message }));
}
