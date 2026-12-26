import React, { useMemo, useState } from 'react';
import { db } from '../../firebaseConfig';
import { doc, getDocFromServer } from 'firebase/firestore';
import useAppStore from '../../store/useAppStore';
import {
  clearRuntimeErrorLogs,
  estimateLocalStorageUsage,
  formatBytes,
  getRuntimeErrorLogs,
  logAdminAction
} from '../../utils/settingsAudit';
import { SettingsCard, StatusText, primaryBtnClass, secondaryBtnClass } from './shared';
import { CheckCircle2, Database, Loader2, RefreshCw, Trash2, Wrench } from 'lucide-react';

interface DataDatabaseSectionProps {
  lang: 'ar' | 'en';
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const DataDatabaseSection: React.FC<DataDatabaseSectionProps> = ({ lang, showToast }) => {
  const isRTL = lang === 'ar';
  const user = useAppStore(s => s.user);
  const allEmployees = useAppStore(s => s.allEmployees);
  const records = useAppStore(s => s.records);
  const savedDocuments = useAppStore(s => s.savedDocuments);
  const syncStatus = useAppStore(s => s.syncStatus);
  const syncProgress = useAppStore(s => s.syncProgress);
  const lastSyncedTime = useAppStore(s => s.lastSyncedTime);
  const syncAllLocalToCloud = useAppStore(s => s.syncAllLocalToCloud);
  const repairLocalData = useAppStore(s => s.repairLocalData);

  const [pingState, setPingState] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [pingError, setPingError] = useState('');
  const [quotaInfo, setQuotaInfo] = useState<{ usage?: number; quota?: number } | null>(null);
  const [errorLogs, setErrorLogs] = useState(() => getRuntimeErrorLogs());

  const storageUsage = useMemo(() => estimateLocalStorageUsage(), [allEmployees.length, records.length, savedDocuments.length]);

  const validationReport = useMemo(() => {
    const empIds = new Set(allEmployees.map(e => e.id));
    const dupEmpCount = allEmployees.length - empIds.size;
    const missingNames = allEmployees.filter(e => !e.name || !e.name.trim()).length;
    const orphanRecords = records.filter(r => r.employeeId && !empIds.has(r.employeeId)).length;
    const missingDates = records.filter(r => !r.date).length;
    const issueCount = dupEmpCount + missingNames + orphanRecords + missingDates;
    return { dupEmpCount, missingNames, orphanRecords, missingDates, issueCount };
  }, [allEmployees, records]);

  React.useEffect(() => {
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(est => setQuotaInfo({ usage: est.usage, quota: est.quota })).catch(() => {});
    }
  }, []);

  const handleTestFirestore = async () => {
    if (user?.isOfflineMode) {
      setPingState('fail');
      setPingError(isRTL ? 'وضع المعاينة المحلي نشط — لا يوجد اتصال سحابي نشط.' : 'Local preview mode active.');
      return;
    }
    setPingState('testing');
    setPingError('');
    const started = performance.now();
    try {
      await getDocFromServer(doc(db, 'system', 'settings'));
      const elapsed = Math.round(performance.now() - started);
      setLatencyMs(elapsed);
      setPingState('ok');
      showToast(isRTL ? `الاتصال بقاعدة البيانات سليم (${elapsed}ms)` : `Database reachable (${elapsed}ms)`);
    } catch (err: any) {
      setPingState('fail');
      setLatencyMs(null);
      setPingError(err?.message || 'Connection failed');
      showToast(isRTL ? 'تعذر الوصول إلى Firestore' : 'Firestore connection failed', 'error');
    }
  };

  const handleRepair = async () => {
    repairLocalData();
    await logAdminAction({
      action: 'SAVE',
      module: 'DataIntegrity',
      user,
      details: 'Executed local data validation and repair'
    });
    showToast(isRTL ? 'تم فحص وإصلاح البيانات المحلية بنجاح' : 'Local data repaired');
  };

  const handleClearErrors = () => {
    clearRuntimeErrorLogs();
    setErrorLogs([]);
    showToast(isRTL ? 'تم مسح سجل الأخطاء' : 'Error log cleared', 'info');
  };

  return (
    <div className="space-y-6">
      <SettingsCard
        title={isRTL ? 'حالة قاعدة البيانات والمزامنة' : 'Database & Sync Status'}
        description={
          isRTL
            ? 'لا يتم عرض أي بيانات اعتماد أو مفاتيح سرية لقاعدة البيانات في الواجهة.'
            : 'Database credentials and secrets are never exposed in the frontend.'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleTestFirestore} disabled={pingState === 'testing'} className={secondaryBtnClass}>
              {pingState === 'testing' ? <Loader2 size={14} className="animate-spin" /> : <Database size={14} />}
              <span>{isRTL ? 'فحص الاتصال' : 'Test Connection'}</span>
            </button>
            <button
              type="button"
              onClick={() => syncAllLocalToCloud()}
              disabled={syncStatus === 'syncing' || user?.isOfflineMode}
              className={primaryBtnClass}
            >
              {syncStatus === 'syncing' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              <span>{isRTL ? 'مزامنة الآن' : 'Sync Now'}</span>
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1">
            <div className="text-xs text-slate-500">{isRTL ? 'حالة الاتصال' : 'Connection'}</div>
            <div>
              {pingState === 'ok' ? (
                <StatusText tone="success">
                  {isRTL ? 'متصل' : 'Connected'} · <span className="font-mono tabular-nums">{latencyMs}ms</span>
                </StatusText>
              ) : pingState === 'fail' ? (
                <StatusText tone="error">{isRTL ? 'غير متصل' : 'Unavailable'}</StatusText>
              ) : (
                <StatusText tone={user?.isOfflineMode ? 'warning' : 'neutral'}>
                  {user?.isOfflineMode ? (isRTL ? 'وضع محلي' : 'Local Mode') : (isRTL ? 'غير مختبر بعد' : 'Not tested yet')}
                </StatusText>
              )}
            </div>
            {pingError && <p className="text-[11px] text-rose-600 dark:text-rose-400">{pingError}</p>}
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-500">{isRTL ? 'الموظفون' : 'Employees'}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">{allEmployees.length}</div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-500">{isRTL ? 'سجلات الحضور' : 'Attendance Records'}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">{records.length}</div>
          </div>
          <div className="space-y-1">
            <div className="text-xs text-slate-500">{isRTL ? 'المستندات المؤرشفة' : 'Archived Docs'}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">{savedDocuments.length}</div>
          </div>
        </div>

        {(syncStatus === 'syncing' || lastSyncedTime) && (
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
            {syncStatus === 'syncing' && (
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-300"
                  style={{ width: `${syncProgress}%` }}
                />
              </div>
            )}
            {lastSyncedTime && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isRTL ? 'آخر مزامنة ناجحة:' : 'Last successful sync:'}{' '}
                <span className="font-mono tabular-nums">{new Date(lastSyncedTime).toLocaleString(isRTL ? 'ar-QA' : 'en-GB')}</span>
              </p>
            )}
          </div>
        )}
      </SettingsCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SettingsCard
          title={isRTL ? 'فحص سلامة البيانات' : 'Data Validation & Repair'}
          description={isRTL ? 'تحقق من السجلات المكررة أو الحقول المفقودة محلياً.' : 'Detects duplicates, missing fields, and orphaned records.'}
          action={
            <button type="button" onClick={handleRepair} className={secondaryBtnClass}>
              <Wrench size={14} />
              <span>{isRTL ? 'إصلاح تلقائي' : 'Auto Repair'}</span>
            </button>
          }
        >
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">{isRTL ? 'معرّفات موظفين مكررة' : 'Duplicate employee IDs'}</dt>
              <dd className="font-mono font-bold tabular-nums">{validationReport.dupEmpCount}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">{isRTL ? 'موظفون بدون اسم' : 'Employees missing names'}</dt>
              <dd className="font-mono font-bold tabular-nums">{validationReport.missingNames}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">{isRTL ? 'سجلات حضور غير مرتبطة بموظف' : 'Orphaned attendance records'}</dt>
              <dd className="font-mono font-bold tabular-nums">{validationReport.orphanRecords}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">{isRTL ? 'سجلات بدون تاريخ' : 'Records missing dates'}</dt>
              <dd className="font-mono font-bold tabular-nums">{validationReport.missingDates}</dd>
            </div>
          </dl>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            {validationReport.issueCount === 0 ? (
              <StatusText tone="success">{isRTL ? 'جميع السجلات سليمة ولا توجد تعارضات' : 'All records pass validation'}</StatusText>
            ) : (
              <StatusText tone="warning">
                {isRTL ? `تم رصد ${validationReport.issueCount} ملاحظة تحتاج مراجعة` : `${validationReport.issueCount} issues detected`}
              </StatusText>
            )}
          </div>
        </SettingsCard>

        <SettingsCard
          title={isRTL ? 'استخدام التخزين المحلي' : 'Storage Usage'}
          description={
            quotaInfo?.quota
              ? `${formatBytes(storageUsage.totalBytes)} · ${isRTL ? 'حصة المتصفح' : 'Browser quota'}: ${formatBytes(quotaInfo.quota)}`
              : formatBytes(storageUsage.totalBytes)
          }
        >
          <div className="space-y-2.5 max-h-56 overflow-y-auto">
            {storageUsage.items.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">{isRTL ? 'التخزين المحلي فارغ.' : 'Local storage is empty.'}</p>
            ) : (
              storageUsage.items.map(item => (
                <div key={item.key} className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100 dark:border-slate-800/70 text-xs">
                  <span className="font-mono text-slate-600 dark:text-slate-400 truncate">{item.key}</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200 shrink-0">
                    {formatBytes(item.bytes)}
                  </span>
                </div>
              ))
            )}
          </div>
        </SettingsCard>
      </div>

      <SettingsCard
        title={isRTL ? 'مراقبة أخطاء التشغيل' : 'Runtime Error Monitoring'}
        description={isRTL ? 'يلتقط الأخطاء الفعلية في المتصفح مع إخفاء أي بيانات حساسة.' : 'Captures real browser errors with sensitive data redacted.'}
        action={
          errorLogs.length > 0 ? (
            <button type="button" onClick={handleClearErrors} className={secondaryBtnClass}>
              <Trash2 size={14} />
              <span>{isRTL ? 'مسح' : 'Clear'}</span>
            </button>
          ) : undefined
        }
      >
        {errorLogs.length === 0 ? (
          <div className="py-6 flex items-center justify-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 size={16} />
            <span>{isRTL ? 'لا توجد أخطاء تشغيل مسجلة.' : 'No runtime errors recorded.'}</span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
            {errorLogs.map(err => (
              <div key={err.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-mono text-rose-700 dark:text-rose-400 break-words">{err.message}</div>
                  <div className="text-slate-400 mt-0.5">{err.source}</div>
                </div>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  {new Date(err.timestamp).toLocaleString(isRTL ? 'ar-QA' : 'en-GB')}
                </span>
              </div>
            ))}
          </div>
        )}
      </SettingsCard>
    </div>
  );
};

export default DataDatabaseSection;
