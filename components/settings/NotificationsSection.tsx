import React, { useState } from 'react';
import { NotificationCategories, NotificationSettings, SystemSettings } from '../../types';
import { SettingRow, SettingsCard, StatusText, ToggleSwitch, secondaryBtnClass, selectClass } from './shared';
import { useToast } from '../ToastProvider';
import { Bell, Trash2 } from 'lucide-react';

interface NotificationsSectionProps {
  settings: SystemSettings;
  onChange: <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => void;
  lang: 'ar' | 'en';
}

const CATEGORIES: { key: keyof NotificationCategories; ar: string; en: string; descAr: string; descEn: string }[] = [
  { key: 'attendance', ar: 'الحضور والانصراف', en: 'Attendance & Shifts', descAr: 'التأخير والغياب وتحديثات سجل الدوام.', descEn: 'Late arrivals, absences, and shift updates.' },
  { key: 'finance', ar: 'العمليات المالية', en: 'Finance & Safe', descAr: 'الإغلاق اليومي وسندات الصرف والعهد.', descEn: 'Daily closing, vouchers, and custody alerts.' },
  { key: 'archive', ar: 'الأرشيف والمستندات', en: 'Archive & Documents', descAr: 'حفظ وحذف وتعديل المستندات الرسمية.', descEn: 'Document creation, updates, and deletions.' },
  { key: 'security', ar: 'الأمان والحسابات', en: 'Security & Access', descAr: 'تغيير الصلاحيات وكلمات المرور وتسجيل الدخول.', descEn: 'Role changes, password updates, and sign-ins.' },
  { key: 'system', ar: 'النظام والنسخ الاحتياطي', en: 'System & Backups', descAr: 'حالة المزامنة ووضع الصيانة والتنبيهات الفنية.', descEn: 'Sync status, maintenance mode, and health alerts.' }
];

const NotificationsSection: React.FC<NotificationsSectionProps> = ({ settings, onChange, lang }) => {
  const isRTL = lang === 'ar';
  const { history, clearHistory, showToast } = useToast();
  const [pushStatus, setPushStatus] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const notif: NotificationSettings = settings.notifications || {
    inAppEnabled: true,
    emailEnabled: false,
    pushEnabled: false,
    frequency: 'instant',
    categories: {
      attendance: true,
      finance: true,
      archive: true,
      security: true,
      system: true
    }
  };

  const updateNotif = (patch: Partial<NotificationSettings>) => {
    onChange('notifications', { ...notif, ...patch });
  };

  const updateCategory = (key: keyof NotificationCategories, val: boolean) => {
    onChange('notifications', {
      ...notif,
      categories: { ...notif.categories, [key]: val }
    });
  };

  const handleTogglePush = async (enabled: boolean) => {
    if (!enabled) {
      updateNotif({ pushEnabled: false });
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast(isRTL ? 'المتصفح الحالي لا يدعم إشعارات سطح المكتب' : 'Browser notifications are not supported', 'info');
      return;
    }
    const perm = await Notification.requestPermission();
    setPushStatus(perm);
    if (perm === 'granted') {
      updateNotif({ pushEnabled: true });
      showToast(isRTL ? 'تم تفعيل إشعارات المتصفح' : 'Browser notifications enabled');
    } else {
      updateNotif({ pushEnabled: false });
      showToast(isRTL ? 'تم رفض إذن إشعارات المتصفح من الإعدادات' : 'Notification permission was denied', 'error');
    }
  };

  const handleTestNotification = () => {
    showToast(isRTL ? 'هذا إشعار تجريبي للتأكد من عمل التنبيهات داخل النظام' : 'Test in-app notification delivered', 'info');
    if (notif.pushEnabled && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(settings.companyNameAr || 'QUBI System', {
        body: isRTL ? 'إشعار المتصفح يعمل بنجاح.' : 'Browser push notification is working.'
      });
    }
  };

  return (
    <div className="space-y-6">
      <SettingsCard
        title={isRTL ? 'قنوات الإشعارات' : 'Notification Channels'}
        description={
          isRTL
            ? 'اختر كيفية استلام التنبيهات والتحديثات داخل النظام.'
            : 'Choose how alerts and operational updates are delivered.'
        }
        action={
          <button type="button" onClick={handleTestNotification} className={secondaryBtnClass}>
            <Bell size={14} />
            <span>{isRTL ? 'إرسال تجربة' : 'Send Test'}</span>
          </button>
        }
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <SettingRow
            label={isRTL ? 'إشعارات داخل التطبيق' : 'In-App Notifications'}
            description={isRTL ? 'التنبيهات المنبثقة (تبقى تنبيهات الأخطاء ظاهرة دائماً).' : 'Toast alerts for actions (critical error alerts remain active).'}
          >
            <ToggleSwitch
              checked={notif.inAppEnabled}
              onChange={v => updateNotif({ inAppEnabled: v })}
              label="In-app notifications"
            />
          </SettingRow>

          <SettingRow
            label={isRTL ? 'إشعارات المتصفح (Push)' : 'Browser Push Notifications'}
            description={
              pushStatus === 'unsupported'
                ? (isRTL ? 'غير مدعومة في هذا المتصفح.' : 'Not supported by this browser.')
                : `${isRTL ? 'حالة الإذن:' : 'Permission:'} ${pushStatus}`
            }
          >
            <ToggleSwitch
              checked={notif.pushEnabled && pushStatus === 'granted'}
              disabled={pushStatus === 'unsupported'}
              onChange={handleTogglePush}
              label="Browser push notifications"
            />
          </SettingRow>

          <SettingRow
            label={isRTL ? 'إشعارات البريد الإلكتروني' : 'Email Notifications'}
            description={
              isRTL
                ? 'يحفظ التفضيل — الإرسال الفعلي يتطلب ربط مزود بريد (SMTP/SendGrid) على الخادم.'
                : 'Preference stored — actual email delivery requires server SMTP configuration.'
            }
          >
            <ToggleSwitch
              checked={notif.emailEnabled}
              onChange={v => updateNotif({ emailEnabled: v })}
              label="Email notifications"
            />
          </SettingRow>

          <SettingRow
            label={isRTL ? 'معدل التنبيهات' : 'Alert Frequency'}
          >
            <select
              value={notif.frequency}
              onChange={e => updateNotif({ frequency: e.target.value as NotificationSettings['frequency'] })}
              className={`${selectClass} w-44`}
            >
              <option value="instant">{isRTL ? 'فوري' : 'Instant'}</option>
              <option value="hourly">{isRTL ? 'ملخص كل ساعة' : 'Hourly summary'}</option>
              <option value="daily">{isRTL ? 'ملخص يومي' : 'Daily digest'}</option>
              <option value="digest">{isRTL ? 'أسبوعي' : 'Weekly digest'}</option>
            </select>
          </SettingRow>
        </div>
      </SettingsCard>

      <SettingsCard
        title={isRTL ? 'فئات التنبيهات' : 'Notification Categories'}
        description={
          isRTL
            ? 'فعّل أو عطّل التنبيهات لكل وحدة على حدة.'
            : 'Enable or mute alerts individually per operational module.'
        }
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {CATEGORIES.map(cat => (
            <SettingRow
              key={cat.key}
              label={isRTL ? cat.ar : cat.en}
              description={isRTL ? cat.descAr : cat.descEn}
            >
              <ToggleSwitch
                checked={notif.categories[cat.key] !== false}
                onChange={v => updateCategory(cat.key, v)}
                label={isRTL ? cat.ar : cat.en}
              />
            </SettingRow>
          ))}
        </div>
      </SettingsCard>

      <SettingsCard
        title={isRTL ? 'سجل الإشعارات الأخيرة' : 'Notification History'}
        description={
          isRTL
            ? `${history.length} تنبيه مسجل محلياً`
            : `${history.length} notifications stored locally`
        }
        action={
          history.length > 0 ? (
            <button type="button" onClick={clearHistory} className={secondaryBtnClass}>
              <Trash2 size={14} />
              <span>{isRTL ? 'مسح السجل' : 'Clear History'}</span>
            </button>
          ) : undefined
        }
      >
        {history.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {isRTL ? 'لم يتم تسجيل أي إشعارات بعد.' : 'No notifications recorded yet.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {history.map(item => (
              <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <StatusText tone={item.type === 'error' ? 'error' : item.type === 'info' ? 'info' : 'success'}>
                    {item.type}
                  </StatusText>
                  <span className="text-sm text-slate-800 dark:text-slate-200 truncate">{item.message}</span>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                  {new Date(item.timestamp).toLocaleString(isRTL ? 'ar-QA' : 'en-GB')}
                </span>
              </div>
            ))}
          </div>
        )}
      </SettingsCard>
    </div>
  );
};

export default NotificationsSection;
