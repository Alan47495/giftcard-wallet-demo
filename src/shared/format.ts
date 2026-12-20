const WEEKDAYS = '日一二三四五六';

export const money = (n: number) => n.toLocaleString('en-US');

export function dateLabel(date: string): string {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8))}（${WEEKDAYS[dow]}）`;
}
