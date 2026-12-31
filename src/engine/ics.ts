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

/**
 * 3개월 구독 로테이션 교체 알림 .ics 생성 (각 월 결제일 D-2, 말일 및 1일 클램핑, CRLF)
 */
export function generateRotationIcs(
  plan: {
    mode: string;
    months: Array<{
      monthOffset: number;
      year: number;
      month: number;
      label: string;
      monthlyTotalKrw: number;
      switchActions: Array<{
        kind: string;
        brandName: string;
        reason: string;
      }>;
    }>;
  },
  billingDay: number,
  now?: Date,
): string {
  const stamp = formatUtcStamp(now ?? new Date());
  const rawBillingDay = Number.isFinite(billingDay) ? Math.floor(billingDay) : 25;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SubMeta//Rotation Schedule//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  for (const monthPlan of plan.months) {
    const safeYear = Math.max(2020, Math.min(2100, Math.floor(monthPlan.year)));
    const safeMonth = Math.max(1, Math.min(12, Math.floor(monthPlan.month)));
    const maxDay = daysInMonth(safeYear, safeMonth);
    const clampedBilling = Math.max(1, Math.min(maxDay, rawBillingDay));
    const notifyDay = Math.max(1, clampedBilling - 2);
    const dateStr = `${safeYear}${pad2(safeMonth)}${pad2(notifyDay)}`;
    const uid = `submeta-rot-${dateStr}-${monthPlan.monthOffset}@submeta.local`;

    const actionLines = monthPlan.switchActions
      .map((a) => `${a.brandName}: ${a.reason}`)
      .join(' / ');
    const summary = `[빨간 펜] ${monthPlan.label} 슬롯 교체 점검`;
    const description = `예상 월 청구 ${monthPlan.monthlyTotalKrw.toLocaleString('ko-KR')}원 | ${actionLines || '현재 조합 유지 확인'}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dateStr}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
