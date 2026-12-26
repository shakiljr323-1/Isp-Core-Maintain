/**
 * Pure server-side attendance, IP CIDR whitelist, monthly sheet & auto-salary math utilities.
 * Zero external dependencies — deterministic and unit-testable.
 */

export interface CidrMatchResult {
  allowed: boolean;
  clientIp: string;
  matchedRule: string | null;
  vpnWarning: boolean;
  reason: string;
}

export interface AttendanceHolidayDef {
  date: string; // YYYY-MM-DD
  name: string;
}

export interface MonthlyAttendanceDayRow {
  dayNumber: string; // '01'..'31'
  date: string; // 'YYYY-MM-DD'
  dayName: string; // 'Sunday'..'Saturday'
  dutyShift: string;
  checkInTime: string;
  checkOutTime: string;
  lastPunch: string;
  isLate: boolean;
  lateAdjusted: boolean;
  lateMinutes: number;
  isEarlyOut: boolean;
  finalStatus:
    | 'Present'
    | 'Late'
    | 'Absent'
    | 'Weekend'
    | 'Holiday'
    | 'Outstation'
    | 'Leave (Approved)'
    | 'Leave (Pending)'
    | 'Leave (Rejected)'
    | 'LWP'
    | 'Upcoming';
  statusLabel: string;
  holidayName?: string;
  canAdjustLate: boolean;
  source?: 'web-punch' | 'gps' | 'request' | 'leave' | 'calendar';
}

export interface MonthlyAttendanceSummary {
  month: string; // YYYY-MM
  totalDaysInMonth: number;
  totalHolidays: number;
  totalWeekend: number;
  totalDayOff: number;
  totalOutstation: number;
  totalPresence: number;
  totalAbsent: number;
  totalLate: number;
  totalEarlyOut: number;
  approvedLeave: number;
  rejectedLeave: number;
  totalLwp: number;
  lateDeductionDays: number;
  totalSalaryableDays: number;
}

export interface AutoSalaryCalculation {
  baseSalaryBdt: number;
  daysInMonth: number;
  salaryableDays: number;
  perDayRateBdt: number;
  absentDays: number;
  lwpDays: number;
  lateCount: number;
  lateDeductionDays: number;
  attendanceDeductionBdt: number;
  estimatedNetSalaryBdt: number;
}

export interface MinimalWebPunch {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  punchTimeIso: string;
  punchTimeDisplay: string;
  processStatus: 'Pending' | 'Processed' | 'Flagged';
}

export interface MinimalGpsAttendance {
  employeeId: string;
  date: string;
  checkInTime: string;
  checkOutTime?: string;
  status: 'Present' | 'Late' | 'Checked Out';
}

export interface MinimalLeave {
  employeeId: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  status: 'Pending' | 'Approved' | 'Declined';
}

export interface MinimalAttendanceRequest {
  id: string;
  employeeId: string;
  requestType: 'outstation' | 'regular_adjustment' | 'work_requisition' | 'late_adjustment';
  targetDate: string; // YYYY-MM-DD
  endDate?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reason: string;
}

const DEFAULT_BD_HOLIDAYS: Record<string, string> = {
  '02-21': 'Shaheed Dibosh & Int. Mother Language Day',
  '03-17': 'National Children’s Day',
  '03-26': 'Independence Day',
  '04-14': 'Pohela Boishakh',
  '05-01': 'May Day',
  '08-05': 'July Mass Uprising Day',
  '12-16': 'Bijoy Dibosh (Victory Day)',
  '12-25': 'Christmas Day',
};

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function normalizeIp(raw: string): string {
  let clean = String(raw || '').trim();
  if (clean.includes(',')) {
    clean = clean.split(',')[0].trim();
  }
  if (clean.startsWith('::ffff:')) {
    clean = clean.slice(7);
  }
  if (clean === '::1') return '127.0.0.1';
  // Strip IPv4 port if present (e.g. 203.112.1.5:51234)
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(clean)) {
    clean = clean.split(':')[0];
  }
  return clean;
}

export function parseIpv4ToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    value = (value << 8) | n;
  }
  return value >>> 0;
}

export function ipMatchesCidrOrExact(clientIpRaw: string, ruleRaw: string): boolean {
  const clientIp = normalizeIp(clientIpRaw);
  const rule = String(ruleRaw || '').trim();
  if (!rule) return false;
  if (rule === '*') return true;
  if (clientIp === rule) return true;

  if (!rule.includes('/')) {
    const cInt = parseIpv4ToInt(clientIp);
    const rInt = parseIpv4ToInt(rule);
    return cInt !== null && rInt !== null && cInt === rInt;
  }

  const [baseIp, maskStr] = rule.split('/');
  const maskBits = Number(maskStr);
  if (!Number.isInteger(maskBits) || maskBits < 0 || maskBits > 32) return false;
  const cInt = parseIpv4ToInt(clientIp);
  const bInt = parseIpv4ToInt(baseIp);
  if (cInt === null || bInt === null) return false;
  if (maskBits === 0) return true;
  const mask = (0xffffffff << (32 - maskBits)) >>> 0;
  return (cInt & mask) === (bInt & mask);
}

export function evaluateIpWhitelist(
  clientIpRaw: string,
  allowedIps: string[] | undefined,
  options?: { hasProxyVpnHeader?: boolean }
): CidrMatchResult {
  const clientIp = normalizeIp(clientIpRaw);
  const rules = (allowedIps || []).map((r) => r.trim()).filter(Boolean);
  const isLoopback = clientIp === '127.0.0.1' || clientIp === 'localhost';

  if (options?.hasProxyVpnHeader) {
    return {
      allowed: false,
      clientIp,
      matchedRule: null,
      vpnWarning: true,
      reason: 'Proxy/VPN headers detected — disconnect VPN before punching attendance.',
    };
  }

  if (rules.length === 0) {
    return {
      allowed: true,
      clientIp,
      matchedRule: 'ANY',
      vpnWarning: false,
      reason: 'No CIDR restriction configured for this profile.',
    };
  }

  for (const rule of rules) {
    if (ipMatchesCidrOrExact(clientIp, rule)) {
      return {
        allowed: true,
        clientIp,
        matchedRule: rule,
        vpnWarning: false,
        reason: `Verified via office subnet rule ${rule}.`,
      };
    }
  }

  // Note: local preview/dev loopback still clearly flags outside whitelist only when strict
  return {
    allowed: false,
    clientIp,
    matchedRule: null,
    vpnWarning: !isLoopback,
    reason: isLoopback
      ? 'Localhost preview IP is outside office CIDR whitelist (will flag for review).'
      : 'IP is outside allowed office CIDR range — please disconnect VPN or connect via office network.',
  };
}

export function getDaysInMonth(month: string): { year: number; monthIndex: number; daysInMonth: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(month.trim());
  const now = new Date();
  const year = match ? Number(match[1]) : now.getUTCFullYear();
  const monthNum = match ? Number(match[2]) : now.getUTCMonth() + 1;
  const clampedMonth = Math.min(12, Math.max(1, monthNum));
  const daysInMonth = new Date(Date.UTC(year, clampedMonth, 0)).getUTCDate();
  return { year, monthIndex: clampedMonth - 1, daysInMonth };
}

function formatDateYmd(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function formatHumanLastPunch(isoStr: string): string {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  const dd = String(d.getDate()).padStart(2, '0');
  const mon = MONTH_SHORT[d.getMonth()] || 'Jan';
  const yyyy = d.getFullYear();
  const time = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return `${dd}-${mon}-${yyyy} ${time}`;
}

function parseMinutesFromTimeStr(timeStr: string): number | null {
  const s = String(timeStr || '').trim();
  if (!s) return null;
  const ampm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i.exec(s);
  if (ampm) {
    let h = Number(ampm[1]);
    const m = Number(ampm[2]);
    const period = ampm[4].toUpperCase();
    if (period === 'PM' && h < 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    return h * 60 + m;
  }
  const h24 = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (h24) {
    return Number(h24[1]) * 60 + Number(h24[2]);
  }
  return null;
}

function format24hTimeFromDate(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(
    d.getSeconds()
  ).padStart(2, '0')}`;
}

export function computeMonthlyAttendanceSheet(params: {
  employeeId: string;
  month: string; // YYYY-MM
  dutyShift?: string;
  shiftStartMinute?: number; // default 09:30 -> 570
  shiftEndMinute?: number; // default 18:00 -> 1080
  weekendDayOfWeek?: number; // default 5 (Friday in Bangladesh)
  punches: MinimalWebPunch[];
  attendanceRecords: MinimalGpsAttendance[];
  leaves: MinimalLeave[];
  requests: MinimalAttendanceRequest[];
  holidays?: AttendanceHolidayDef[];
  todayYmd?: string;
}): { rows: MonthlyAttendanceDayRow[]; summary: MonthlyAttendanceSummary } {
  const {
    employeeId,
    month,
    dutyShift = 'General Shift (09:30–18:00)',
    shiftStartMinute = 9 * 60 + 30,
    shiftEndMinute = 18 * 60,
    weekendDayOfWeek = 5,
    punches,
    attendanceRecords,
    leaves,
    requests,
    holidays = [],
  } = params;

  const { year, monthIndex, daysInMonth } = getDaysInMonth(month);
  const todayYmd = params.todayYmd || new Date().toISOString().slice(0, 10);
  const normalizedMonth = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

  const holidayMap = new Map<string, string>();
  for (const [mmdd, name] of Object.entries(DEFAULT_BD_HOLIDAYS)) {
    holidayMap.set(`${year}-${mmdd}`, name);
  }
  for (const h of holidays) {
    holidayMap.set(h.date, h.name);
  }

  const empPunches = punches.filter((p) => p.employeeId === employeeId && p.date.startsWith(normalizedMonth));
  const empGps = attendanceRecords.filter(
    (a) => a.employeeId === employeeId && a.date.startsWith(normalizedMonth)
  );
  const empLeaves = leaves.filter((l) => l.employeeId === employeeId);
  const empReqs = requests.filter((r) => r.employeeId === employeeId);

  const rows: MonthlyAttendanceDayRow[] = [];
  let totalHolidays = 0;
  let totalWeekend = 0;
  const totalDayOff = 0;
  let totalOutstation = 0;
  let totalPresence = 0;
  let totalAbsent = 0;
  let totalLate = 0;
  let totalEarlyOut = 0;
  let approvedLeave = 0;
  let rejectedLeave = 0;
  let totalLwp = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const date = formatDateYmd(year, monthIndex, day);
    const dt = new Date(Date.UTC(year, monthIndex, day));
    const dow = dt.getUTCDay();
    const dayName = DAY_NAMES[dow];
    const dayNumber = String(day).padStart(2, '0');
    const holidayName = holidayMap.get(date);
    const isWeekend = dow === weekendDayOfWeek;
    const isFuture = date > todayYmd;

    const dayPunches = empPunches
      .filter((p) => p.date === date)
      .sort((a, b) => a.punchTimeIso.localeCompare(b.punchTimeIso));
    const dayGps = empGps.find((a) => a.date === date);

    const dayLeave = empLeaves.find((l) => date >= l.fromDate && date <= l.toDate);
    const dayOutstation = empReqs.find(
      (r) =>
        r.requestType === 'outstation' &&
        date >= r.targetDate &&
        date <= (r.endDate || r.targetDate)
    );
    const dayRegularAdj = empReqs.find(
      (r) =>
        r.requestType === 'regular_adjustment' &&
        r.targetDate === date &&
        r.status === 'Approved'
    );
    const dayLateAdj = empReqs.find(
      (r) => r.requestType === 'late_adjustment' && r.targetDate === date
    );

    let checkInTime = '';
    let checkOutTime = '';
    let lastPunch = '';
    let isLate = false;
    let lateMinutes = 0;
    let lateAdjusted = false;
    let isEarlyOut = false;
    let source: MonthlyAttendanceDayRow['source'] = 'calendar';

    if (dayPunches.length > 0) {
      const first = new Date(dayPunches[0].punchTimeIso);
      const last = new Date(dayPunches[dayPunches.length - 1].punchTimeIso);
      checkInTime = Number.isNaN(first.getTime()) ? dayPunches[0].punchTimeDisplay : format24hTimeFromDate(first);
      if (dayPunches.length > 1) {
        checkOutTime = Number.isNaN(last.getTime())
          ? dayPunches[dayPunches.length - 1].punchTimeDisplay
          : format24hTimeFromDate(last);
      }
      lastPunch = formatHumanLastPunch(dayPunches[dayPunches.length - 1].punchTimeIso);
      source = 'web-punch';
    } else if (dayGps) {
      checkInTime = dayGps.checkInTime || '';
      checkOutTime = dayGps.checkOutTime || '';
      lastPunch = `${date} ${checkOutTime || checkInTime}`.trim();
      source = 'gps';
    }

    const inMins = parseMinutesFromTimeStr(checkInTime);
    const outMins = parseMinutesFromTimeStr(checkOutTime);

    if (inMins !== null && inMins > shiftStartMinute) {
      isLate = true;
      lateMinutes = inMins - shiftStartMinute;
    } else if (dayGps?.status === 'Late') {
      isLate = true;
      lateMinutes = Math.max(lateMinutes, 15);
    }

    if (dayLateAdj?.status === 'Approved' && isLate) {
      lateAdjusted = true;
      isLate = false;
    }

    if (outMins !== null && outMins < shiftEndMinute && dayPunches.length > 1) {
      isEarlyOut = true;
    }

    let finalStatus: MonthlyAttendanceDayRow['finalStatus'] = 'Upcoming';
    let statusLabel = 'Scheduled';

    if (holidayName) {
      totalHolidays += 1;
      finalStatus = 'Holiday';
      statusLabel = holidayName;
      if (checkInTime) {
        totalPresence += 1;
      }
    } else if (isWeekend && !checkInTime && !dayRegularAdj) {
      totalWeekend += 1;
      finalStatus = 'Weekend';
      statusLabel = 'Weekend';
    } else if (dayOutstation && dayOutstation.status === 'Approved') {
      totalOutstation += 1;
      finalStatus = 'Outstation';
      statusLabel = 'Outstation Duty';
      source = 'request';
    } else if (dayLeave) {
      if (dayLeave.status === 'Approved') {
        const isLwp = dayLeave.leaveType.toLowerCase().includes('lwp') || dayLeave.leaveType.toLowerCase().includes('unpaid');
        if (isLwp) {
          totalLwp += 1;
          finalStatus = 'LWP';
          statusLabel = 'Leave Without Pay';
        } else {
          approvedLeave += 1;
          finalStatus = 'Leave (Approved)';
          statusLabel = `${dayLeave.leaveType} Leave (Approved)`;
        }
        source = 'leave';
      } else if (dayLeave.status === 'Declined') {
        rejectedLeave += 1;
        if (checkInTime) {
          totalPresence += 1;
          finalStatus = isLate ? 'Late' : 'Present';
          statusLabel = isLate ? `Late (${lateMinutes}m)` : 'Present';
        } else if (!isFuture) {
          totalAbsent += 1;
          finalStatus = 'Leave (Rejected)';
          statusLabel = `${dayLeave.leaveType} Leave (Rejected)`;
        } else {
          finalStatus = 'Upcoming';
          statusLabel = 'Scheduled';
        }
      } else {
        if (!isFuture && !checkInTime) {
          totalAbsent += 1;
        }
        finalStatus = 'Leave (Pending)';
        statusLabel = `${dayLeave.leaveType} Leave (Pending)`;
        source = 'leave';
      }
    } else if (checkInTime || dayRegularAdj) {
      totalPresence += 1;
      if (isEarlyOut) totalEarlyOut += 1;
      if (isLate) {
        totalLate += 1;
        finalStatus = 'Late';
        statusLabel = `Late (+${lateMinutes}m)`;
      } else {
        finalStatus = 'Present';
        statusLabel = lateAdjusted
          ? 'Present (Late Adjusted)'
          : dayRegularAdj
          ? 'Present (Regularized)'
          : 'Present';
      }
      if (dayRegularAdj && !checkInTime) {
        source = 'request';
      }
    } else if (dayOutstation && dayOutstation.status === 'Pending') {
      if (!isFuture) {
        totalAbsent += 1;
      }
      finalStatus = 'Outstation';
      statusLabel = 'Outstation (Pending)';
      source = 'request';
    } else if (isFuture) {
      finalStatus = 'Upcoming';
      statusLabel = 'Upcoming';
    } else {
      totalAbsent += 1;
      finalStatus = 'Absent';
      statusLabel = 'Absent';
    }

    const canAdjustLate =
      isLate && !lateAdjusted && (!dayLateAdj || dayLateAdj.status === 'Rejected');

    rows.push({
      dayNumber,
      date,
      dayName,
      dutyShift: holidayName ? holidayName : isWeekend ? 'Weekly Off' : dutyShift,
      checkInTime,
      checkOutTime,
      lastPunch,
      isLate,
      lateAdjusted,
      lateMinutes,
      isEarlyOut,
      finalStatus,
      statusLabel,
      holidayName,
      canAdjustLate,
      source,
    });
  }

  // Exact rule: 3 unadjusted Lates = 1 day salary deduction
  const lateDeductionDays = Math.floor(totalLate / 3);
  const rawSalaryable = daysInMonth - totalAbsent - totalLwp - lateDeductionDays;
  const totalSalaryableDays = Math.max(0, Math.min(daysInMonth, rawSalaryable));

  return {
    rows,
    summary: {
      month: normalizedMonth,
      totalDaysInMonth: daysInMonth,
      totalHolidays,
      totalWeekend,
      totalDayOff,
      totalOutstation,
      totalPresence,
      totalAbsent,
      totalLate,
      totalEarlyOut,
      approvedLeave,
      rejectedLeave,
      totalLwp,
      lateDeductionDays,
      totalSalaryableDays,
    },
  };
}

export function computeAutoSalaryFromSummary(params: {
  baseSalaryBdt: number;
  summary: MonthlyAttendanceSummary;
}): AutoSalaryCalculation {
  const baseSalaryBdt = Math.max(0, Number(params.baseSalaryBdt) || 0);
  const { daysInMonth, totalSalaryableDays, totalAbsent, totalLwp, totalLate, lateDeductionDays } = {
    daysInMonth: Math.max(1, params.summary.totalDaysInMonth),
    totalSalaryableDays: params.summary.totalSalaryableDays,
    totalAbsent: params.summary.totalAbsent,
    totalLwp: params.summary.totalLwp,
    totalLate: params.summary.totalLate,
    lateDeductionDays: params.summary.lateDeductionDays,
  };

  const perDayRateBdt = baseSalaryBdt / daysInMonth;
  const totalDeductionDays = Math.min(daysInMonth, totalAbsent + totalLwp + lateDeductionDays);
  const attendanceDeductionBdt = Math.round(totalDeductionDays * perDayRateBdt);
  const estimatedNetSalaryBdt = Math.max(0, Math.round(baseSalaryBdt - attendanceDeductionBdt));

  return {
    baseSalaryBdt,
    daysInMonth,
    salaryableDays: totalSalaryableDays,
    perDayRateBdt: Number(perDayRateBdt.toFixed(2)),
    absentDays: totalAbsent,
    lwpDays: totalLwp,
    lateCount: totalLate,
    lateDeductionDays,
    attendanceDeductionBdt,
    estimatedNetSalaryBdt,
  };
}
