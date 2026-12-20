/** 台北時區（UTC+8，無日光節約）的今天。 */
export function todayTaipei(now: Date = new Date()): string {
  return new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10);
}
