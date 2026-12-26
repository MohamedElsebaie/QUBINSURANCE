import React, { useRef, useState } from 'react';
import { SystemSettings } from '../../types';
import useAppStore from '../../store/useAppStore';
import {
  BackupPayload,
  BackupSnapshotRecord,
  buildBackupPayload,
  deleteBackupSnapshot,
  formatBytes,
  listBackupSnapshots,
  logAdminAction,
  saveBackupSnapshot,
  validateBackupPayload
} from '../../utils/settingsAudit';
import {
  ConfirmDialog,
  SettingRow,
  SettingsCard,
  StatusText,
  ToggleSwitch,
  dangerBtnClass,
  primaryBtnClass,
  secondaryBtnClass,
  selectClass
} from './shared';
import { Download, RotateCcw, Trash2, Upload } from 'lucide-react';

interface BackupSectionProps {
  settings: SystemSettings;
  onChange: <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => void;
  onRestoreSettings: (s: SystemSettings) => Promise<void>;
  lang: 'ar' | 'en';
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const BackupSection: React.FC<BackupSectionProps> = ({
  settings,
  onChange,
  onRestoreSettings,
  lang,
  showToast
}) => {
  const isRTL = lang === 'ar';
  const user = useAppStore(s => s.user);
  const allEmployees = useAppStore(s => s.allEmployees);
  const records = useAppStore(s => s.records);
  const savedDocuments = useAppStore(s => s.savedDocuments);
  const restoreDefaultSettings = useAppStore(s => s.restoreDefaultSettings);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [snapshots, setSnapshots] = useState<BackupSnapshotRecord[]>(() => listBackupSnapshots());
  const [pendingRestore, setPendingRestore] = useState<{ payload: BackupPayload; summary: string } | null>(null);
  const [confirmFactoryReset, setConfirmFactoryReset] = useState(false);

  const downloadJson = (payload: BackupPayload, filename: string) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExport = async (type: 'full' | 'settings_only') => {
    const payload = buildBackupPayload({
      type,
      createdBy: user?.displayName || user?.email || 'Admin',
      systemSettings: settings,
      allEmployees,
      records,
      savedDocuments
    });
    const stamp = new Date().toISOString().split('T')[0];
    const filename = type === 'full' ? `qubi-backup-full-${stamp}.json` : `qubi-settings-${stamp}.json`;
    saveBackupSnapshot(payload, filename);
    setSnapshots(listBackupSnapshots());
    downloadJson(payload, filename);
    await logAdminAction({
      action: 'BACKUP',
      module: 'BackupRestore',
      user,
      details: `Exported ${type} backup (${filename})`
    });
    showToast(isRTL ? 'تم إنشاء وتحميل النسخة الاحتياطية بنجاح' : 'Backup exported successfully');
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const check = validateBackupPayload(parsed);
        if (!check.valid || !check.summary) {
          showToast(check.errors[0] || (isRTL ? 'ملف النسخة الاحتياطية غير صالح' : 'Invalid backup file'), 'error');
          return;
        }
        const summary = isRTL
          ? `الإصدار ${check.summary.version} · النوع: ${check.summary.type === 'full' ? 'كامل' : 'إعدادات فقط'} · موظفون: ${check.summary.employees} · سجلات: ${check.summary.records} · مستندات: ${check.summary.documents}`
          : `v${check.summary.version} · Type: ${check.summary.type} · Staff: ${check.summary.employees} · Records: ${check.summary.records} · Docs: ${check.summary.documents}`;
        setPendingRestore({ payload: parsed, summary });
      } catch {
        showToast(isRTL ? 'تعذر قراءة ملف JSON' : 'Could not parse JSON backup file', 'error');
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const confirmRestore = async () => {
    if (!pendingRestore) return;
    const { payload } = pendingRestore;
    await onRestoreSettings(payload.systemSettings);
    if (payload.meta.type === 'full') {
      useAppStore.setState(state => ({
        allEmployees: Array.isArray(payload.allEmployees) ? payload.allEmployees : state.allEmployees,
        records: Array.isArray(payload.records) ? payload.records : state.records,
        savedDocuments: Array.isArray(payload.savedDocuments) ? payload.savedDocuments : state.savedDocuments
      }));
    }
    await logAdminAction({
      action: 'RESTORE',
      module: 'BackupRestore',
      user,
      details: `Restored ${payload.meta.type} backup from ${payload.meta.createdAt}`,
      severity: 'critical'
    });
    setPendingRestore(null);
    showToast(isRTL ? 'تمت استعادة البيانات بنجاح. يُنصح بالضغط على "مزامنة الآن" لتحديث السحابة.' : 'Backup restored successfully.');
  };

  const handleFactoryReset = async () => {
    await restoreDefaultSettings();
    setConfirmFactoryReset(false);
    showToast(isRTL ? 'تمت استعادة الإعدادات الافتراضية للنظام' : 'Default system settings restored', 'info');
  };

  return (
    <div className="space-y-6">
      <SettingsCard
        title={isRTL ? 'تصدير واستيراد النسخ الاحتياطية' : 'Export & Import Backups'}
        description={
          isRTL
            ? 'لا تتضمن النسخ الاحتياطية أي كلمات مرور أو مفاتيح سرية.'
            : 'Backups never include passwords or secret API keys.'
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => handleExport('full')} className={primaryBtnClass}>
            <Download size={14} />
            <span>{isRTL ? 'نسخة كاملة (JSON)' : 'Export Full Backup'}</span>
          </button>
          <button type="button" onClick={() => handleExport('settings_only')} className={secondaryBtnClass}>
            <Download size={14} />
            <span>{isRTL ? 'تصدير الإعدادات فقط' : 'Export Settings Only'}</span>
          </button>
          <label className={`${secondaryBtnClass} cursor-pointer`}>
            <Upload size={14} />
            <span>{isRTL ? 'استيراد نسخة احتياطية' : 'Import Backup'}</span>
            <input ref={fileInputRef} type="file" accept="application/json,.json" onChange={handleFileSelect} className="hidden" />
          </label>
        </div>
      </SettingsCard>

      <SettingsCard
        title={isRTL ? 'إعدادات جدولة النسخ الاحتياطي' : 'Backup Preferences'}
        description={
          isRTL
            ? 'تحفظ هذه السياسة على مستوى النظام. الجدولة التلقائية في الخلفية تتطلب وظيفة خادم (Cloud Function/Cron).'
            : 'Stored system policy. Automated background execution requires a scheduled server job.'
        }
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <SettingRow label={isRTL ? 'تفعيل سياسة النسخ الاحتياطي' : 'Enable Backup Policy'}>
            <ToggleSwitch
              checked={Boolean(settings.autoBackupEnabled)}
              onChange={v => onChange('autoBackupEnabled', v)}
              label="Auto backup policy"
            />
          </SettingRow>
          <SettingRow label={isRTL ? 'التكرار الموصى به' : 'Target Frequency'}>
            <select
              value={settings.backupFrequency || 'weekly'}
              onChange={e => onChange('backupFrequency', e.target.value as any)}
              className={`${selectClass} w-44`}
            >
              <option value="daily">{isRTL ? 'يومي' : 'Daily'}</option>
              <option value="weekly">{isRTL ? 'أسبوعي' : 'Weekly'}</option>
              <option value="monthly">{isRTL ? 'شهري' : 'Monthly'}</option>
            </select>
          </SettingRow>
          <SettingRow label={isRTL ? 'مدة الاحتفاظ (أيام)' : 'Retention Period (days)'}>
            <select
              value={settings.backupRetentionDays ?? 30}
              onChange={e => onChange('backupRetentionDays', parseInt(e.target.value, 10))}
              className={`${selectClass} w-44`}
            >
              <option value={7}>7 {isRTL ? 'أيام' : 'days'}</option>
              <option value={30}>30 {isRTL ? 'يوماً' : 'days'}</option>
              <option value={90}>90 {isRTL ? 'يوماً' : 'days'}</option>
              <option value={365}>365 {isRTL ? 'يوماً' : 'days'}</option>
            </select>
          </SettingRow>
        </div>
      </SettingsCard>

      <SettingsCard
        title={isRTL ? 'سجل النسخ الاحتياطية' : 'Backup History'}
        description={isRTL ? `${snapshots.length} نسخة مسجلة على هذا الجهاز` : `${snapshots.length} snapshots logged locally`}
      >
        {snapshots.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-500">
            {isRTL ? 'لم يتم إنشاء أي نسخة احتياطية بعد.' : 'No backups created yet.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {snapshots.map(s => (
              <div key={s.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{s.label}</div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                    {new Date(s.createdAt).toLocaleString(isRTL ? 'ar-QA' : 'en-GB')} · {formatBytes(s.sizeBytes)} · {s.counts.employees} {isRTL ? 'موظف' : 'staff'} · {s.counts.records} {isRTL ? 'سجل' : 'records'}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {s.payload ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingRestore({
                          payload: s.payload!,
                          summary: isRTL ? `استعادة النسخة المحفوظة: ${s.label}` : `Restore saved snapshot: ${s.label}`
                        })
                      }
                      className={secondaryBtnClass}
                    >
                      <RotateCcw size={13} />
                      <span>{isRTL ? 'استعادة' : 'Restore'}</span>
                    </button>
                  ) : (
                    <StatusText tone="neutral">{isRTL ? 'ملف خارجي' : 'External file'}</StatusText>
                  )}
                  <button
                    type="button"
                    aria-label="Delete snapshot"
                    onClick={() => {
                      deleteBackupSnapshot(s.id);
                      setSnapshots(listBackupSnapshots());
                    }}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </SettingsCard>

      {/* Danger Zone */}
      <SettingsCard
        title={isRTL ? 'منطقة الإجراءات الحساسة' : 'Recovery & Reset'}
        description={isRTL ? 'إجراءات تؤثر على إعدادات النظام بالكامل وتتطلب تأكيداً كتابياً.' : 'Destructive actions affecting global configuration.'}
        className="border-rose-200 dark:border-rose-900/60"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {isRTL ? 'استعادة الإعدادات الافتراضية' : 'Restore Factory Default Settings'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isRTL
                ? 'يعيد الألوان والقوائم والسياسات للوضع الافتراضي دون حذف الموظفين أو المستندات.'
                : 'Resets colors, menus, and policies to defaults without deleting employee or document records.'}
            </p>
          </div>
          <button type="button" onClick={() => setConfirmFactoryReset(true)} className={dangerBtnClass}>
            <RotateCcw size={14} />
            <span>{isRTL ? 'استعادة الافتراضي' : 'Restore Defaults'}</span>
          </button>
        </div>
      </SettingsCard>

      <ConfirmDialog
        open={Boolean(pendingRestore)}
        title={isRTL ? 'تأكيد استعادة النسخة الاحتياطية' : 'Confirm Backup Restore'}
        description={
          pendingRestore
            ? `${pendingRestore.summary}. ${isRTL ? 'سيتم استبدال الإعدادات الحالية فوراً.' : 'Current settings will be replaced immediately.'}`
            : ''
        }
        confirmLabel={isRTL ? 'تنفيذ الاستعادة' : 'Restore Now'}
        cancelLabel={isRTL ? 'إلغاء' : 'Cancel'}
        tone="warning"
        onConfirm={confirmRestore}
        onCancel={() => setPendingRestore(null)}
      />

      <ConfirmDialog
        open={confirmFactoryReset}
        title={isRTL ? 'تأكيد استعادة الإعدادات الافتراضية' : 'Restore Default Settings'}
        description={
          isRTL
            ? 'سيتم مسح جميع التخصيصات الحالية في إعدادات النظام وإعادتها للوضع الافتراضي.'
            : 'All customized system settings will be replaced with default values.'
        }
        confirmLabel={isRTL ? 'استعادة' : 'Restore'}
        cancelLabel={isRTL ? 'إلغاء' : 'Cancel'}
        tone="danger"
        requireText="RESET"
        onConfirm={handleFactoryReset}
        onCancel={() => setConfirmFactoryReset(false)}
      />
    </div>
  );
};

export default BackupSection;
