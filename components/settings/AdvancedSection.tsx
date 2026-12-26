import React, { useEffect, useMemo, useState } from 'react';
import { FeatureFlags, SystemSettings } from '../../types';
import { APP_VERSION, clearLocalAuditLogs, getLocalAuditLogs, logAdminAction } from '../../utils/settingsAudit';
import useAppStore from '../../store/useAppStore';
import { ConfirmDialog, FieldLabel, SettingRow, SettingsCard, StatusText, ToggleSwitch, inputClass, secondaryBtnClass } from './shared';
import { Trash2 } from 'lucide-react';

interface AdvancedSectionProps {
  settings: SystemSettings;
  onChange: <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => void;
  lang: 'ar' | 'en';
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const FLAG_LIST: { key: keyof FeatureFlags; ar: string; en: string; descAr: string; descEn: string }[] = [
  { key: 'aiCopilot', ar: 'المساعد الذكي العائم', en: 'Floating AI Copilot', descAr: 'إظهار أو إخفاء زر المساعد الذكي العائم.', descEn: 'Show or hide the floating AI assistant button.' },
  { key: 'faceAttendance', ar: 'الحضور بالتعرف على الوجوه', en: 'Face Attendance Module', descAr: 'إظهار وحدة التعرف على الوجوه في القائمة الجانبية.', descEn: 'Toggle face attendance visibility in navigation.' },
  { key: 'smartAuditor', ar: 'المدقق المالي الذكي', en: 'Smart AI Auditor', descAr: 'تفعيل وحدة التدقيق الذكي للمستندات المالية.', descEn: 'Enable AI auditing module for financial forms.' },
  { key: 'teamHub', ar: 'مركز تواصل الفريق', en: 'Team Hub Chat', descAr: 'تفعيل الدردشة الداخلية ومجموعات العمل.', descEn: 'Enable internal team chat and groups.' },
  { key: 'newsCenter', ar: 'مركز الأخبار', en: 'News Center', descAr: 'إظهار مركز الأخبار والتحديثات.', descEn: 'Show news and updates center in sidebar.' }
];

const AdvancedSection: React.FC<AdvancedSectionProps> = ({ settings, onChange, lang, showToast }) => {
  const isRTL = lang === 'ar';
  const user = useAppStore(s => s.user);
  const [serverHealth, setServerHealth] = useState<{ status: string; uptimeSeconds?: number; nodeVersion?: string; aiConfigured?: boolean } | null>(null);
  const [auditLogs, setAuditLogs] = useState(() => getLocalAuditLogs().slice(0, 20));
  const [confirmClearCache, setConfirmClearCache] = useState(false);

  const flags: FeatureFlags = settings.featureFlags || {
    aiCopilot: true,
    faceAttendance: true,
    smartAuditor: true,
    teamHub: true,
    newsCenter: true
  };

  useEffect(() => {
    fetch('/api/health')
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data) setServerHealth(data);
      })
      .catch(() => setServerHealth(null));
  }, []);

  const navPerf = useMemo(() => {
    try {
      const entries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      const nav = entries[0];
      if (!nav) return null;
      return {
        domReadyMs: Math.round(nav.domContentLoadedEventEnd),
        loadMs: Math.round(nav.loadEventEnd || nav.responseEnd)
      };
    } catch {
      return null;
    }
  }, []);

  const handleClearCache = async () => {
    try {
      const keysToClear = ['qubi_runtime_error_logs_v1', 'qubi_notification_history_v1'];
      keysToClear.forEach(k => localStorage.removeItem(k));
      if ('caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.map(n => caches.delete(n)));
      }
      await logAdminAction({
        action: 'SAVE',
        module: 'Cache',
        user,
        details: 'Cleared temporary browser caches and transient logs'
      });
      setAuditLogs(getLocalAuditLogs().slice(0, 20));
      showToast(isRTL ? 'تم تنظيف الذاكرة المؤقتة دون المساس بالبيانات الأساسية' : 'Temporary caches cleared safely');
    } catch {
      showToast(isRTL ? 'تعذر مسح الذاكرة المؤقتة' : 'Failed to clear cache', 'error');
    } finally {
      setConfirmClearCache(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Maintenance Mode */}
      <SettingsCard
        title={isRTL ? 'وضع الصيانة' : 'Maintenance Mode'}
        description={
          isRTL
            ? 'يمنع غير المديرين مؤقتاً من استخدام النظام مع إظهار رسالة مخصصة.'
            : 'Temporarily blocks non-admin users with a custom notice.'
        }
      >
        <div className="space-y-4">
          <SettingRow
            label={isRTL ? 'تفعيل وضع الصيانة' : 'Enable Maintenance Mode'}
            description={isRTL ? 'يبقى المدراء (Admin) قادرين على الدخول وإلغاء التفعيل.' : 'Admin accounts retain full access during maintenance.'}
          >
            <ToggleSwitch
              checked={Boolean(settings.maintenanceMode)}
              onChange={v => onChange('maintenanceMode', v)}
              label="Maintenance mode"
            />
          </SettingRow>
          <div>
            <FieldLabel htmlFor="maintenanceMessage">
              {isRTL ? 'رسالة الصيانة للمستخدمين' : 'Maintenance Message'}
            </FieldLabel>
            <input
              id="maintenanceMessage"
              type="text"
              value={settings.maintenanceMessage || ''}
              onChange={e => onChange('maintenanceMessage', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </SettingsCard>

      {/* Feature Flags */}
      <SettingsCard
        title={isRTL ? 'تفعيل وتعطيل الوحدات' : 'Feature Flags'}
        description={
          isRTL
            ? 'التحكم المباشر في الوحدات الاختيارية دون حذف أي بيانات.'
            : 'Enable or hide optional modules without deleting data.'
        }
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {FLAG_LIST.map(f => (
            <SettingRow key={f.key} label={isRTL ? f.ar : f.en} description={isRTL ? f.descAr : f.descEn}>
              <ToggleSwitch
                checked={flags[f.key] !== false}
                onChange={val => onChange('featureFlags', { ...flags, [f.key]: val })}
                label={isRTL ? f.ar : f.en}
              />
            </SettingRow>
          ))}
        </div>
      </SettingsCard>

      {/* Health & Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SettingsCard title={isRTL ? 'صحة النظام والإصدار' : 'System Health & Version'}>
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">{isRTL ? 'إصدار التطبيق' : 'Application Version'}</dt>
              <dd className="font-mono font-semibold tabular-nums">v{APP_VERSION}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-500">{isRTL ? 'حالة الخادم الخلفي' : 'Backend Server'}</dt>
              <dd>
                <StatusText tone={serverHealth?.status === 'ok' ? 'success' : 'neutral'}>
                  {serverHealth?.status === 'ok'
                    ? (isRTL ? 'متصل' : 'Online')
                    : (isRTL ? 'استضافة ثابتة / غير متصل' : 'Static / Offline')}
                </StatusText>
              </dd>
            </div>
            {serverHealth?.nodeVersion && (
              <div className="py-2.5 flex justify-between">
                <dt className="text-slate-500">Node.js</dt>
                <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">{serverHealth.nodeVersion}</dd>
              </div>
            )}
            {typeof serverHealth?.uptimeSeconds === 'number' && (
              <div className="py-2.5 flex justify-between">
                <dt className="text-slate-500">{isRTL ? 'مدة تشغيل الخادم' : 'Server Uptime'}</dt>
                <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">{serverHealth.uptimeSeconds}s</dd>
              </div>
            )}
            {navPerf && (
              <div className="py-2.5 flex justify-between">
                <dt className="text-slate-500">{isRTL ? 'زمن تحميل الصفحة' : 'Initial Page Load'}</dt>
                <dd className="font-mono tabular-nums text-slate-700 dark:text-slate-300">{navPerf.loadMs} ms</dd>
              </div>
            )}
          </dl>
        </SettingsCard>

        <SettingsCard
          title={isRTL ? 'إدارة الذاكرة المؤقتة' : 'Cache Management'}
          description={isRTL ? 'تنظيف الملفات المؤقتة وسجلات الأخطاء العابرة فقط.' : 'Clears temporary caches and transient logs only.'}
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {isRTL
                ? 'لا يؤثر هذا الإجراء على بيانات الموظفين أو الأرشيف أو الإعدادات المحفوظة سحابياً.'
                : 'Your employees, archived documents, and cloud-synced settings are never affected.'}
            </p>
            <button type="button" onClick={() => setConfirmClearCache(true)} className={secondaryBtnClass}>
              <Trash2 size={14} />
              <span>{isRTL ? 'تنظيف الذاكرة المؤقتة' : 'Clear Temporary Cache'}</span>
            </button>
          </div>
        </SettingsCard>
      </div>

      {/* Audit Logs */}
      <SettingsCard
        title={isRTL ? 'سجل التغييرات الإدارية' : 'Administrative Audit Log'}
        description={isRTL ? 'أحدث 20 إجراء إداري مسجل.' : 'Most recent 20 administrative changes.'}
        action={
          auditLogs.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                clearLocalAuditLogs();
                setAuditLogs([]);
                showToast(isRTL ? 'تم مسح السجل المحلي' : 'Local audit log cleared', 'info');
              }}
              className={secondaryBtnClass}
            >
              <Trash2 size={14} />
              <span>{isRTL ? 'مسح المحلي' : 'Clear Local'}</span>
            </button>
          ) : undefined
        }
      >
        {auditLogs.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-500">
            {isRTL ? 'لا توجد تغييرات مسجلة بعد.' : 'No administrative actions recorded yet.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {auditLogs.map(log => (
              <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">{log.details}</div>
                  <div className="text-slate-500 mt-0.5">
                    {log.userName} · {log.action} · {log.module}
                  </div>
                </div>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  {new Date(log.timestamp).toLocaleString(isRTL ? 'ar-QA' : 'en-GB')}
                </span>
              </div>
            ))}
          </div>
        )}
      </SettingsCard>

      <ConfirmDialog
        open={confirmClearCache}
        title={isRTL ? 'تنظيف الذاكرة المؤقتة' : 'Clear Temporary Cache'}
        description={
          isRTL
            ? 'سيتم مسح ذاكرة التخزين المؤقت للمتصفح وسجلات الأخطاء المحلية. هل تريد المتابعة؟'
            : 'This removes browser cache entries and local transient error logs. Continue?'
        }
        confirmLabel={isRTL ? 'تنظيف الآن' : 'Clear Cache'}
        cancelLabel={isRTL ? 'إلغاء' : 'Cancel'}
        tone="warning"
        onConfirm={handleClearCache}
        onCancel={() => setConfirmClearCache(false)}
      />
    </div>
  );
};

export default AdvancedSection;
