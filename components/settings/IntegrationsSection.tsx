import React, { useState } from 'react';
import { IntegrationSettings, SystemSettings } from '../../types';
import { db } from '../../firebaseConfig';
import { doc, getDocFromServer } from 'firebase/firestore';
import { logAdminAction } from '../../utils/settingsAudit';
import useAppStore from '../../store/useAppStore';
import {
  FieldLabel,
  SettingRow,
  SettingsCard,
  StatusText,
  ToggleSwitch,
  inputClass,
  secondaryBtnClass
} from './shared';
import { Loader2, Plug } from 'lucide-react';

interface IntegrationsSectionProps {
  settings: SystemSettings;
  onChange: <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => void;
  lang: 'ar' | 'en';
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface IntegrationLog {
  id: string;
  service: string;
  status: 'ok' | 'error';
  detail: string;
  timestamp: string;
}

const IntegrationsSection: React.FC<IntegrationsSectionProps> = ({ settings, onChange, lang, showToast }) => {
  const isRTL = lang === 'ar';
  const user = useAppStore(s => s.user);
  const integrations: IntegrationSettings = settings.integrations || {
    apiBaseUrl: '/api',
    aiProxyEnabled: true,
    cloudSyncIntervalSeconds: 0,
    webhookEnabled: false,
    webhookUrl: ''
  };

  const [testing, setTesting] = useState<string | null>(null);
  const [healthResult, setHealthResult] = useState<{ ok: boolean; aiConfigured?: boolean; latency?: number; uptime?: number; nodeVersion?: string } | null>(null);
  const [firebaseResult, setFirebaseResult] = useState<{ ok: boolean; latency?: number } | null>(null);
  const [logs, setLogs] = useState<IntegrationLog[]>([]);

  const pushLog = (service: string, status: 'ok' | 'error', detail: string) => {
    setLogs(prev => [
      { id: `${Date.now()}_${Math.random()}`, service, status, detail, timestamp: new Date().toISOString() },
      ...prev
    ].slice(0, 15));
  };

  const updateInt = (patch: Partial<IntegrationSettings>) => {
    onChange('integrations', { ...integrations, ...patch });
  };

  const testApiHealth = async () => {
    setTesting('api');
    const started = performance.now();
    try {
      const base = (integrations.apiBaseUrl || '/api').replace(/\/+$/, '');
      const res = await fetch(`${base}/health`);
      const latency = Math.round(performance.now() - started);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setHealthResult({
        ok: data?.status === 'ok',
        aiConfigured: Boolean(data?.aiConfigured),
        latency,
        uptime: data?.uptimeSeconds,
        nodeVersion: data?.nodeVersion
      });
      pushLog('Backend API Proxy', 'ok', `HTTP 200 · ${latency}ms · AI key configured: ${data?.aiConfigured ? 'yes' : 'no'}`);
      await logAdminAction({
        action: 'INTEGRATION',
        module: 'API Proxy',
        user,
        details: `Health check passed (${latency}ms)`
      });
      showToast(isRTL ? `الخادم متصل بنجاح (${latency}ms)` : `API healthy (${latency}ms)`);
    } catch (err: any) {
      setHealthResult({ ok: false });
      pushLog('Backend API Proxy', 'error', err?.message || 'Static host or unreachable backend');
      showToast(isRTL ? 'تعذر الوصول إلى خادم API (قد يكون التطبيق يعمل على استضافة ثابتة)' : 'API endpoint unreachable', 'info');
    } finally {
      setTesting(null);
    }
  };

  const testFirebase = async () => {
    setTesting('firebase');
    const started = performance.now();
    try {
      await getDocFromServer(doc(db, 'system', 'settings'));
      const latency = Math.round(performance.now() - started);
      setFirebaseResult({ ok: true, latency });
      pushLog('Firebase Firestore', 'ok', `Connected · ${latency}ms`);
      showToast(isRTL ? `اتصال Firebase سليم (${latency}ms)` : `Firebase connected (${latency}ms)`);
    } catch (err: any) {
      setFirebaseResult({ ok: false });
      pushLog('Firebase Firestore', 'error', err?.message || 'Connection failed');
      showToast(isRTL ? 'فشل فحص اتصال Firebase' : 'Firebase connection check failed', 'error');
    } finally {
      setTesting(null);
    }
  };

  const webhookValid =
    !integrations.webhookUrl ||
    /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(integrations.webhookUrl.trim());

  return (
    <div className="space-y-6">
      <SettingsCard
        title={isRTL ? 'الخدمات المتصلة' : 'Connected Services'}
        description={
          isRTL
            ? 'لا تُعرض مفاتيح API السرية أبداً في الواجهة؛ جميع طلبات الذكاء الاصطناعي تمر عبر خادم وسيط.'
            : 'Secret API keys are never exposed in the client; AI requests run through the server proxy.'
        }
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {/* Firebase */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Firebase Firestore & Auth</div>
              <div className="text-xs text-slate-500">
                {isRTL ? 'قاعدة البيانات السحابية والمصادقة' : 'Cloud database and authentication'} · <span className="font-mono">qubiinsurance73-30d82</span>
              </div>
              {firebaseResult && (
                <StatusText tone={firebaseResult.ok ? 'success' : 'error'}>
                  {firebaseResult.ok ? `${isRTL ? 'متصل' : 'Connected'} · ${firebaseResult.latency}ms` : (isRTL ? 'فشل الاتصال' : 'Failed')}
                </StatusText>
              )}
            </div>
            <button type="button" onClick={testFirebase} disabled={testing === 'firebase' || user?.isOfflineMode} className={secondaryBtnClass}>
              {testing === 'firebase' ? <Loader2 size={14} className="animate-spin" /> : <Plug size={14} />}
              <span>{isRTL ? 'اختبار' : 'Test'}</span>
            </button>
          </div>

          {/* Gemini Proxy */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">Gemini AI Server Proxy</div>
              <div className="text-xs text-slate-500">
                {isRTL ? 'وسيط الذكاء الاصطناعي المحمي على الخادم (/api/gemini/proxy)' : 'Protected server-side AI proxy (/api/gemini/proxy)'}
              </div>
              {healthResult && (
                <StatusText tone={healthResult.ok && healthResult.aiConfigured ? 'success' : healthResult.ok ? 'warning' : 'error'}>
                  {healthResult.ok
                    ? `${isRTL ? 'الخادم متاح' : 'Server online'} · ${healthResult.latency}ms · ${
                        healthResult.aiConfigured
                          ? (isRTL ? 'المفتاح مهيأ على الخادم' : 'Key configured on server')
                          : (isRTL ? 'المفتاح غير مضبوط' : 'Key missing on server')
                      }`
                    : (isRTL ? 'الخادم الوسيط غير متاح' : 'Proxy unavailable')}
                </StatusText>
              )}
            </div>
            <button type="button" onClick={testApiHealth} disabled={testing === 'api'} className={secondaryBtnClass}>
              {testing === 'api' ? <Loader2 size={14} className="animate-spin" /> : <Plug size={14} />}
              <span>{isRTL ? 'اختبار' : 'Test'}</span>
            </button>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        title={isRTL ? 'إعدادات نقاط النهاية والربط' : 'API & Webhook Configuration'}
        description={
          isRTL
            ? 'ضبط عنوان الخادم الوسيط وإعدادات التكامل الخارجي.'
            : 'Configure API proxy path and optional webhook destination.'
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel htmlFor="apiBaseUrl" hint="/api">
                {isRTL ? 'مسار خادم API الوسيط' : 'API Base Path'}
              </FieldLabel>
              <input
                id="apiBaseUrl"
                dir="ltr"
                value={integrations.apiBaseUrl}
                onChange={e => updateInt({ apiBaseUrl: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="webhookUrl">
                {isRTL ? 'رابط Webhook (اختياري)' : 'Webhook URL (optional)'}
              </FieldLabel>
              <input
                id="webhookUrl"
                dir="ltr"
                type="url"
                placeholder="https://example.com/webhook"
                value={integrations.webhookUrl}
                onChange={e => updateInt({ webhookUrl: e.target.value })}
                className={inputClass}
              />
              {!webhookValid && (
                <p className="text-xs text-rose-600 mt-1">
                  {isRTL ? 'يرجى إدخال رابط يبدأ بـ http:// أو https://' : 'URL must start with http:// or https://'}
                </p>
              )}
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-2">
            <SettingRow
              label={isRTL ? 'تفعيل وسيط الذكاء الاصطناعي' : 'Enable AI Proxy Integration'}
              description={isRTL ? 'يستخدم متغير البيئة GEMINI_API_KEY على الخادم فقط.' : 'Uses server-side GEMINI_API_KEY only.'}
            >
              <ToggleSwitch
                checked={integrations.aiProxyEnabled}
                onChange={v => updateInt({ aiProxyEnabled: v })}
                label="AI proxy"
              />
            </SettingRow>
            <SettingRow
              label={isRTL ? 'تفعيل Webhook للأحداث الإدارية' : 'Enable Admin Webhook'}
              description={isRTL ? 'يتطلب خادماً خارجياً يقبل طلبات POST (لا يُرسل مفاتيح سرية).' : 'Requires an external HTTPS endpoint accepting POST.'}
            >
              <ToggleSwitch
                checked={integrations.webhookEnabled}
                disabled={!integrations.webhookUrl || !webhookValid}
                onChange={v => updateInt({ webhookEnabled: v })}
                label="Webhook"
              />
            </SettingRow>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        title={isRTL ? 'سجل اختبارات التكامل' : 'Integration Test Log'}
      >
        {logs.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-500">
            {isRTL ? 'اضغط "اختبار" بجانب أي خدمة لعرض نتائج الاتصال الفعلية.' : 'Click "Test" on any service above to log live results.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {logs.map(l => (
              <div key={l.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <StatusText tone={l.status === 'ok' ? 'success' : 'error'}>{l.service}</StatusText>
                  <span className="text-slate-600 dark:text-slate-400 truncate">{l.detail}</span>
                </div>
                <span className="font-mono tabular-nums text-slate-400 shrink-0">
                  {new Date(l.timestamp).toLocaleTimeString(isRTL ? 'ar-QA' : 'en-GB')}
                </span>
              </div>
            ))}
          </div>
        )}
      </SettingsCard>
    </div>
  );
};

export default IntegrationsSection;
