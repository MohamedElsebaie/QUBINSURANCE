import { AuditRecord, AttendanceRecord, Employee, SavedDocument, SystemSettings, UserAccount } from '../types';
import { db } from '../firebaseConfig';
import { doc, setDoc } from 'firebase/firestore';
import { stripUndefined } from './modelFactory';

export const APP_VERSION = '2.8.8';
const LOCAL_AUDIT_KEY = 'qubi_admin_audit_logs_v1';
const LOCAL_BACKUPS_KEY = 'qubi_backup_snapshots_v1';
const LOCAL_ERROR_LOGS_KEY = 'qubi_runtime_error_logs_v1';
const MAX_LOCAL_AUDIT = 150;
const MAX_BACKUPS = 10;

const SENSITIVE_KEY_PATTERN = /(password|secret|token|api[-_]?key|credential|private[-_]?key|authorization)/i;

export const redactSensitiveText = (text: string): string => {
  if (!text) return '';
  return text
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_KEY]')
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .replace(/(password|secret|token|apiKey)\s*[:=]\s*["']?[^\s,"'}]+["']?/gi, '$1=[REDACTED]');
};

export const sanitizeForLog = (input: any): any => {
  if (typeof input === 'string') return redactSensitiveText(input);
  if (Array.isArray(input)) return input.map(sanitizeForLog);
  if (input && typeof input === 'object') {
    const out: Record<string, any> = {};
    Object.entries(input).forEach(([k, v]) => {
      out[k] = SENSITIVE_KEY_PATTERN.test(k) ? '[REDACTED]' : sanitizeForLog(v);
    });
    return out;
  }
  return input;
};

export const getLocalAuditLogs = (): AuditRecord[] => {
  try {
    const raw = localStorage.getItem(LOCAL_AUDIT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const clearLocalAuditLogs = () => {
  try {
    localStorage.removeItem(LOCAL_AUDIT_KEY);
  } catch {
    // ignore storage errors
  }
};

export const logAdminAction = async (params: {
  action: AuditRecord['action'];
  module: string;
  details: string;
  user: UserAccount | null;
  targetId?: string;
  severity?: AuditRecord['severity'];
}): Promise<AuditRecord> => {
  const entry: AuditRecord = stripUndefined({
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    action: params.action,
    module: params.module,
    userName: params.user?.displayName || params.user?.email || 'System',
    userId: params.user?.uid,
    targetId: params.targetId,
    details: redactSensitiveText(params.details),
    timestamp: new Date().toISOString(),
    severity: params.severity || 'info'
  });

  try {
    const existing = getLocalAuditLogs();
    const updated = [entry, ...existing].slice(0, MAX_LOCAL_AUDIT);
    localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(updated));
  } catch {
    // ignore local quota errors
  }

  if (params.user && !params.user.isOfflineMode) {
    try {
      await setDoc(doc(db, 'audit_logs', entry.id), entry);
    } catch (err) {
      console.warn('Audit log cloud write warning:', err);
    }
  }

  return entry;
};

export interface RuntimeErrorEntry {
  id: string;
  message: string;
  source: string;
  timestamp: string;
}

export const getRuntimeErrorLogs = (): RuntimeErrorEntry[] => {
  try {
    const raw = localStorage.getItem(LOCAL_ERROR_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const recordRuntimeError = (message: string, source = 'app') => {
  try {
    const entry: RuntimeErrorEntry = {
      id: `err_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      message: redactSensitiveText(String(message).slice(0, 400)),
      source,
      timestamp: new Date().toISOString()
    };
    const next = [entry, ...getRuntimeErrorLogs()].slice(0, 50);
    localStorage.setItem(LOCAL_ERROR_LOGS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
};

export const clearRuntimeErrorLogs = () => {
  try {
    localStorage.removeItem(LOCAL_ERROR_LOGS_KEY);
  } catch {
    // ignore
  }
};

export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
};

export const estimateLocalStorageUsage = (): {
  totalBytes: number;
  items: { key: string; bytes: number }[];
} => {
  const items: { key: string; bytes: number }[] = [];
  let totalBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const val = localStorage.getItem(key) || '';
      const bytes = new Blob([key + val]).size;
      totalBytes += bytes;
      items.push({ key, bytes });
    }
  } catch {
    // ignore
  }
  items.sort((a, b) => b.bytes - a.bytes);
  return { totalBytes, items };
};

export interface BackupPayload {
  meta: {
    appName: string;
    appVersion: string;
    createdAt: string;
    createdBy: string;
    type: 'full' | 'settings_only';
    schemaVersion: number;
  };
  systemSettings: SystemSettings;
  allEmployees?: Employee[];
  records?: AttendanceRecord[];
  savedDocuments?: SavedDocument[];
}

export interface BackupSnapshotRecord {
  id: string;
  label: string;
  type: 'full' | 'settings_only';
  createdAt: string;
  createdBy: string;
  sizeBytes: number;
  counts: {
    employees: number;
    records: number;
    documents: number;
  };
  payload?: BackupPayload;
}

export const buildBackupPayload = (params: {
  type: 'full' | 'settings_only';
  createdBy: string;
  systemSettings: SystemSettings;
  allEmployees?: Employee[];
  records?: AttendanceRecord[];
  savedDocuments?: SavedDocument[];
}): BackupPayload => {
  const cleanSettings = sanitizeForLog(params.systemSettings) as SystemSettings;
  const payload: BackupPayload = {
    meta: {
      appName: 'QUBI Insurance System',
      appVersion: APP_VERSION,
      createdAt: new Date().toISOString(),
      createdBy: params.createdBy,
      type: params.type,
      schemaVersion: 1
    },
    systemSettings: cleanSettings
  };

  if (params.type === 'full') {
    payload.allEmployees = params.allEmployees || [];
    payload.records = params.records || [];
    payload.savedDocuments = params.savedDocuments || [];
  }

  return payload;
};

export const validateBackupPayload = (
  raw: any
): { valid: boolean; errors: string[]; summary?: { type: string; version: string; createdAt: string; employees: number; records: number; documents: number } } => {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['الملف ليس كائن JSON صالحاً / Invalid JSON object'] };
  }
  if (!raw.meta || typeof raw.meta !== 'object') {
    errors.push('بيانات الترويسة (meta) مفقودة / Missing backup metadata');
  }
  if (!raw.systemSettings || typeof raw.systemSettings !== 'object') {
    errors.push('بيانات الإعدادات (systemSettings) مفقودة / Missing systemSettings');
  }
  if (raw.meta?.type === 'full') {
    if (raw.allEmployees && !Array.isArray(raw.allEmployees)) errors.push('قائمة الموظفين غير صالحة / Invalid employees array');
    if (raw.records && !Array.isArray(raw.records)) errors.push('سجلات الحضور غير صالحة / Invalid records array');
    if (raw.savedDocuments && !Array.isArray(raw.savedDocuments)) errors.push('المستندات المؤرشفة غير صالحة / Invalid documents array');
  }
  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    errors: [],
    summary: {
      type: raw.meta.type || 'settings_only',
      version: raw.meta.appVersion || 'unknown',
      createdAt: raw.meta.createdAt || '',
      employees: Array.isArray(raw.allEmployees) ? raw.allEmployees.length : 0,
      records: Array.isArray(raw.records) ? raw.records.length : 0,
      documents: Array.isArray(raw.savedDocuments) ? raw.savedDocuments.length : 0
    }
  };
};

export const listBackupSnapshots = (): BackupSnapshotRecord[] => {
  try {
    const raw = localStorage.getItem(LOCAL_BACKUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveBackupSnapshot = (payload: BackupPayload, label: string): BackupSnapshotRecord => {
  const serialized = JSON.stringify(payload);
  const sizeBytes = new Blob([serialized]).size;
  // Store full payload locally only if reasonably small (< 1.5 MB) to protect localStorage quota
  const canStorePayload = sizeBytes < 1_500_000;
  const record: BackupSnapshotRecord = {
    id: `bkp_${Date.now()}`,
    label,
    type: payload.meta.type,
    createdAt: payload.meta.createdAt,
    createdBy: payload.meta.createdBy,
    sizeBytes,
    counts: {
      employees: payload.allEmployees?.length || 0,
      records: payload.records?.length || 0,
      documents: payload.savedDocuments?.length || 0
    },
    ...(canStorePayload ? { payload } : {})
  };

  try {
    const next = [record, ...listBackupSnapshots()].slice(0, MAX_BACKUPS);
    localStorage.setItem(LOCAL_BACKUPS_KEY, JSON.stringify(next));
  } catch {
    // Fallback: save metadata without embedded payload
    try {
      const liteRecord = { ...record };
      delete liteRecord.payload;
      const next = [liteRecord, ...listBackupSnapshots()].slice(0, MAX_BACKUPS);
      localStorage.setItem(LOCAL_BACKUPS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return record;
};

export const deleteBackupSnapshot = (id: string) => {
  try {
    const next = listBackupSnapshots().filter(b => b.id !== id);
    localStorage.setItem(LOCAL_BACKUPS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
};
