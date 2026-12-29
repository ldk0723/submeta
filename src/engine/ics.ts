function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\n|\r/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function formatUtcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad2(date.getUTCMonth() + 1)}` +
    `${pad2(date.getUTCDate())}T` +
    `${pad2(date.getUTCHours())}` +
    `${pad2(date.getUTCMinutes())}` +
    `${pad2(date.getUTCSeconds())}Z`
  );
}

/**
 * 결제·혜택 교체일 .ics 캘린더 파일 생성 (CRLF 줄바꿈, UTC DTSTAMP, 말일 클램핑)
 */
export function generateBillingIcs(input: {
  title: string;
  dayOfMonth: number;
  year: number;
  month: number;
  description: string;
  now?: Date;
}): string {
  const safeYear = Math.max(2020, Math.min(2100, Math.floor(input.year)));
  const safeMonth = Math.max(1, Math.min(12, Math.floor(input.month)));
  const maxDay = daysInMonth(safeYear, safeMonth);
  const safeDay = Math.max(1, Math.min(maxDay, Math.floor(input.dayOfMonth)));

  const dateStr = `${safeYear}${pad2(safeMonth)}${pad2(safeDay)}`;
  const stamp = formatUtcStamp(input.now ?? new Date());
  const uid = `submeta-${dateStr}-${Math.abs(input.title.length * 7919)}@submeta.local`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SubMeta//Subscription Diet Reminder//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dateStr}`,
    `RRULE:FREQ=MONTHLY;BYMONTHDAY=${safeDay}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
    `DESCRIPTION:${escapeIcsText(input.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}
