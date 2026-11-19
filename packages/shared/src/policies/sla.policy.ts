import { DateTime } from 'luxon';
import type { Priority } from '../contracts/ticket.js';
const businessHours = { high: 4, medium: 30, low: 50 } as const;
/** RN-04. Premissa: seg-sex 08-18 America/Cuiaba, sem feriados; dia útil = 10h. */
export function calculateDeadline(reference: Date, priority: Priority): Date {
  if (!Number.isFinite(reference.getTime()))
    throw new Error('Invalid reference date');
  if (priority === 'critical') return new Date(reference.getTime() + 3_600_000);
  let remaining = businessHours[priority] * 60;
  let cursor = DateTime.fromJSDate(reference, { zone: 'America/Cuiaba' });
  while (remaining > 0) {
    if (cursor.weekday > 5 || cursor.hour >= 18) {
      cursor = cursor.plus({ days: 1 }).startOf('day').set({ hour: 8 });
      continue;
    }
    if (cursor.hour < 8) cursor = cursor.startOf('day').set({ hour: 8 });
    const close = cursor.startOf('day').set({ hour: 18 });
    const used = Math.min(remaining, close.diff(cursor, 'minutes').minutes);
    cursor = cursor.plus({ minutes: used });
    remaining -= used;
  }
  return cursor.toJSDate();
}
export function isOverdue(
  deadline: Date,
  now: Date,
  resolved: boolean,
): boolean {
  return !resolved && now.getTime() > deadline.getTime();
}
export function canReopen(resolvedAt: Date, now: Date): boolean {
  const elapsed = now.getTime() - resolvedAt.getTime();
  return elapsed >= 0 && elapsed <= 7 * 86_400_000;
}
