import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { IspDatabase } from './types';

export interface BillingSchedulerRunRecord {
  id: string;
  executedAt: string;
  trigger: 'cron' | 'manual';
  actorName: string;
  dryRun: boolean;
  invoicesGenerated: number;
  remindersSent: number;
  suspendedCount: number;
  vipProtectedCount: number;
  summary: string;
}

export interface BillingSchedulerConfig {
  cronEnabled: boolean;
  autoGenerateMonthlyInvoices: boolean;
  autoSendPreDueSms: boolean;
  autoDisconnectEnabled: boolean;
  graceDays: number;
  preDueReminderDays: number[];
  runHourUtc: number;
  lastAutoRunDate?: string;
  lastRunAt?: string;
  runs: BillingSchedulerRunRecord[];
}

export interface BillingSchedulerTargetPreview {
  subscriberId: string;
  userId: string;
  fullName: string;
  phone: string;
  zone: string;
  packageName: string;
  monthlyFee: number;
  dueAmount: number;
  nextBillingDate: string;
  vipPostpaid: boolean;
  action: 'Generate Invoice' | 'Pre-Due SMS Reminder' | 'Grace Auto-Suspend' | 'VIP Protected';
  reason: string;
}

export interface BillingSchedulerPreviewSnapshot {
  evaluatedAt: string;
  counts: {
    toInvoice: number;
    toRemind: number;
    toSuspend: number;
    vipProtected: number;
  };
  targets: BillingSchedulerTargetPreview[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SCHEDULER_FILE = path.join(DATA_DIR, 'billing_scheduler_state.json');

function defaultSchedulerConfig(): BillingSchedulerConfig {
  return {
    cronEnabled: true,
    autoGenerateMonthlyInvoices: true,
    autoSendPreDueSms: true,
    autoDisconnectEnabled: true,
    graceDays: 3,
    preDueReminderDays: [3, 1],
    runHourUtc: 18, // 00:00 AM Bangladesh Time (UTC+6)
    runs: [],
  };
}

export function loadBillingSchedulerConfig(): BillingSchedulerConfig {
  try {
    if (!fs.existsSync(SCHEDULER_FILE)) {
      const init = defaultSchedulerConfig();
      saveBillingSchedulerConfig(init);
      return init;
    }
    const raw = fs.readFileSync(SCHEDULER_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<BillingSchedulerConfig>;
    const def = defaultSchedulerConfig();
    return {
      cronEnabled: typeof parsed.cronEnabled === 'boolean' ? parsed.cronEnabled : def.cronEnabled,
      autoGenerateMonthlyInvoices:
        typeof parsed.autoGenerateMonthlyInvoices === 'boolean'
          ? parsed.autoGenerateMonthlyInvoices
          : def.autoGenerateMonthlyInvoices,
      autoSendPreDueSms:
        typeof parsed.autoSendPreDueSms === 'boolean' ? parsed.autoSendPreDueSms : def.autoSendPreDueSms,
      autoDisconnectEnabled:
        typeof parsed.autoDisconnectEnabled === 'boolean'
          ? parsed.autoDisconnectEnabled
          : def.autoDisconnectEnabled,
      graceDays: Number.isFinite(Number(parsed.graceDays))
        ? Math.min(30, Math.max(0, Math.round(Number(parsed.graceDays))))
        : def.graceDays,
      preDueReminderDays:
        Array.isArray(parsed.preDueReminderDays) && parsed.preDueReminderDays.length > 0
          ? parsed.preDueReminderDays
              .map((d) => Math.min(14, Math.max(1, Math.round(Number(d)))))
              .filter((v, idx, arr) => Number.isFinite(v) && arr.indexOf(v) === idx)
              .sort((a, b) => b - a)
          : def.preDueReminderDays,
      runHourUtc: Number.isFinite(Number(parsed.runHourUtc))
        ? Math.min(23, Math.max(0, Math.round(Number(parsed.runHourUtc))))
        : def.runHourUtc,
      lastAutoRunDate: parsed.lastAutoRunDate,
      lastRunAt: parsed.lastRunAt,
      runs: Array.isArray(parsed.runs) ? parsed.runs.slice(0, 40) : [],
    };
  } catch {
    return defaultSchedulerConfig();
  }
}

export function saveBillingSchedulerConfig(cfg: BillingSchedulerConfig): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  cfg.runs = cfg.runs.slice(0, 40);
  const tmpFile = `${SCHEDULER_FILE}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(cfg, null, 2), 'utf8');
  fs.renameSync(tmpFile, SCHEDULER_FILE);
}

export function evaluateBillingSchedulerPreview(
  db: IspDatabase,
  cfg: BillingSchedulerConfig,
  now = new Date()
): BillingSchedulerPreviewSnapshot {
  const targets: BillingSchedulerTargetPreview[] = [];
  const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const graceMs = cfg.graceDays * 86400 * 1000;
  const maxLead = cfg.preDueReminderDays.length > 0 ? Math.max(...cfg.preDueReminderDays) : 3;

  let toInvoice = 0;
  let toRemind = 0;
  let toSuspend = 0;
  let vipProtected = 0;

  for (const sub of db.subscribers) {
    const dueMs = new Date(`${sub.nextBillingDate}T00:00:00Z`).getTime();
    if (Number.isNaN(dueMs)) continue;

    const daysUntilDue = Math.round((dueMs - todayUtcMs) / 86400000);
    const overdueMs = todayUtcMs - dueMs;
    const zoneLabel = sub.address || 'Core POP';

    // 1. Monthly invoice generation for accounts reaching billing date with 0 due
    if (cfg.autoGenerateMonthlyInvoices && daysUntilDue <= 0 && sub.dueAmount <= 0 && sub.status === 'Active') {
      toInvoice += 1;
      targets.push({
        subscriberId: sub.id,
        userId: sub.userId,
        fullName: sub.fullName,
        phone: sub.phone,
        zone: zoneLabel,
        packageName: sub.packageName,
        monthlyFee: sub.monthlyFee,
        dueAmount: sub.dueAmount,
        nextBillingDate: sub.nextBillingDate,
        vipPostpaid: Boolean(sub.vipPostpaid),
        action: 'Generate Invoice',
        reason: `Billing date (${sub.nextBillingDate}) reached — add monthly MRC ৳${sub.monthlyFee}`,
      });
      continue;
    }

    // 2. Grace-period auto-suspend check for unpaid accounts
    if (sub.dueAmount > 0 && sub.status !== 'Suspended' && overdueMs >= graceMs) {
      if (sub.vipPostpaid) {
        vipProtected += 1;
        targets.push({
          subscriberId: sub.id,
          userId: sub.userId,
          fullName: sub.fullName,
          phone: sub.phone,
          zone: zoneLabel,
          packageName: sub.packageName,
          monthlyFee: sub.monthlyFee,
          dueAmount: sub.dueAmount,
          nextBillingDate: sub.nextBillingDate,
          vipPostpaid: true,
          action: 'VIP Protected',
          reason: `Overdue by ${Math.floor(overdueMs / 86400000)}d (৳${sub.dueAmount}) — protected by VIP Postpaid SLA`,
        });
      } else if (cfg.autoDisconnectEnabled) {
        toSuspend += 1;
        targets.push({
          subscriberId: sub.id,
          userId: sub.userId,
          fullName: sub.fullName,
          phone: sub.phone,
          zone: zoneLabel,
          packageName: sub.packageName,
          monthlyFee: sub.monthlyFee,
          dueAmount: sub.dueAmount,
          nextBillingDate: sub.nextBillingDate,
          vipPostpaid: false,
          action: 'Grace Auto-Suspend',
          reason: `Overdue ${Math.floor(overdueMs / 86400000)}d >= ${cfg.graceDays}d grace · Due ৳${sub.dueAmount}`,
        });
      }
      continue;
    }

    // 3. Pre-due SMS reminder targets (within reminder lead window or due today)
    if (
      cfg.autoSendPreDueSms &&
      ((daysUntilDue >= 0 && daysUntilDue <= maxLead) || (sub.dueAmount > 0 && sub.status === 'Active'))
    ) {
      toRemind += 1;
      targets.push({
        subscriberId: sub.id,
        userId: sub.userId,
        fullName: sub.fullName,
        phone: sub.phone,
        zone: zoneLabel,
        packageName: sub.packageName,
        monthlyFee: sub.monthlyFee,
        dueAmount: sub.dueAmount > 0 ? sub.dueAmount : sub.monthlyFee,
        nextBillingDate: sub.nextBillingDate,
        vipPostpaid: Boolean(sub.vipPostpaid),
        action: 'Pre-Due SMS Reminder',
        reason:
          daysUntilDue > 0
            ? `Due in ${daysUntilDue} day(s) (${sub.nextBillingDate}) — send payment reminder SMS`
            : `Unpaid balance ৳${sub.dueAmount} inside ${cfg.graceDays}d grace window`,
      });
    }
  }

  return {
    evaluatedAt: now.toISOString(),
    counts: {
      toInvoice,
      toRemind,
      toSuspend,
      vipProtected,
    },
    targets: targets.slice(0, 120),
  };
}
