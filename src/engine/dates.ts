/**
 * Pure UTC date helpers for ROSTER-IQ.
 * All functions operate on ISO strings ('YYYY-MM' and 'YYYY-MM-DD') using UTC
 * arithmetic so results are identical across server (UTC) and client (e.g. IST).
 */

const ISO_MONTH_RE = /^(\d{4})-(\d{2})$/;
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidMonth(month: string): boolean {
  const m = ISO_MONTH_RE.exec(month);
  if (!m) return false;
  const mm = Number(m[2]);
  return mm >= 1 && mm <= 12;
}

export function isValidIsoDate(date: string): boolean {
  const m = ISO_DATE_RE.exec(date);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === mo &&
    dt.getUTCDate() === d
  );
}

export function daysInMonth(month: string): number {
  const m = ISO_MONTH_RE.exec(month);
  if (!m) {
    throw new Error(`Invalid ISO month "${month}". Expected YYYY-MM.`);
  }
  const year = Number(m[1]);
  const mon = Number(m[2]);
  return new Date(Date.UTC(year, mon, 0)).getUTCDate();
}

export function weekdayOf(date: string): number {
  if (!isValidIsoDate(date)) {
    throw new Error(`Invalid ISO date "${date}". Expected YYYY-MM-DD.`);
  }
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function isSunday(date: string): boolean {
  return weekdayOf(date) === 0;
}

export function addDays(date: string, delta: number): string {
  if (!isValidIsoDate(date)) {
    throw new Error(`Invalid ISO date "${date}". Expected YYYY-MM-DD.`);
  }
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function monthDates(month: string): string[] {
  const total = daysInMonth(month);
  const out: string[] = [];
  for (let day = 1; day <= total; day++) {
    out.push(`${month}-${String(day).padStart(2, "0")}`);
  }
  return out;
}

export function dateInMonth(date: string, month: string): boolean {
  return isValidIsoDate(date) && isValidMonth(month) && date.startsWith(`${month}-`);
}
