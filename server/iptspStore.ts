import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  classifyDestination,
  computeCallCharge,
  createDefaultIptspState,
  IptspState,
  SipExtension,
  WholesaleSipTrunk,
} from '../src/utils/iptspStore.ts';

const DATA_FILE = path.resolve(process.cwd(), 'data', 'iptsp-state.json');

interface ServerSipExtension extends SipExtension {
  passwordDigest?: string;
}

interface ServerSipTrunk extends WholesaleSipTrunk {
  secretDigest?: string;
}

interface ServerIptspState extends Omit<IptspState, 'sipAccounts' | 'sipTrunks'> {
  sipAccounts: ServerSipExtension[];
  sipTrunks?: ServerSipTrunk[];
}

function hashSipSecret(raw: string): string {
  const salt = crypto.randomBytes(12).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function loadServerIptspState(): ServerIptspState {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as Partial<ServerIptspState>;
      if (parsed && Array.isArray(parsed.didPool) && Array.isArray(parsed.sipAccounts)) {
        const base = createDefaultIptspState();
        return {
          ...base,
          ...parsed,
          pbx: { ...base.pbx, ...(parsed.pbx || {}) },
          voiceGateways:
            Array.isArray(parsed.voiceGateways) && parsed.voiceGateways.length > 0
              ? parsed.voiceGateways
              : base.voiceGateways,
          sipTrunks: Array.isArray(parsed.sipTrunks) ? parsed.sipTrunks : base.sipTrunks,
        };
      }
    }
  } catch {
    // fall back to fresh default
  }
  const fresh = createDefaultIptspState();
  saveServerIptspState(fresh);
  return fresh;
}

export function saveServerIptspState(state: ServerIptspState): ServerIptspState {
  const next: ServerIptspState = { ...state, updatedAt: new Date().toISOString() };
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // ignore read-only disk environments
  }
  return next;
}

export function sanitizeIptspResponse(state: ServerIptspState): IptspState {
  return {
    ...state,
    sipAccounts: state.sipAccounts.map(({ passwordDigest, ...rest }) => ({
      ...rest,
      hasPassword: Boolean(rest.hasPassword || passwordDigest),
    })),
    sipTrunks: (state.sipTrunks || []).map(({ secretDigest, ...rest }) => ({
      ...rest,
      hasSecret: Boolean(rest.hasSecret || secretDigest),
    })),
  };
}

export function createServerSipSecretDigest(rawPassword?: string): {
  hasPassword: boolean;
  passwordDigest?: string;
} {
  const trimmed = typeof rawPassword === 'string' ? rawPassword.trim() : '';
  if (!trimmed) return { hasPassword: false };
  return {
    hasPassword: true,
    passwordDigest: hashSipSecret(trimmed),
  };
}

export { classifyDestination, computeCallCharge };
