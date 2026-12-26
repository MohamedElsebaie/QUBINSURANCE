import React, { useMemo } from 'react';
import { SystemSettings } from '../../types';
import { FieldLabel, SettingsCard, inputClass, selectClass } from './shared';
import { Globe, Upload, X } from 'lucide-react';

interface GeneralSectionProps {
  settings: SystemSettings;
  onChange: <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => void;
  lang: 'ar' | 'en';
  errors: Record<string, string>;
  onError: (msg: string) => void;
}

const CURRENCIES: { code: NonNullable<SystemSettings['defaultCurrency']>; labelAr: string; labelEn: string }[] = [
  { code: 'QAR', labelAr: 'ريال قطري (QAR)', labelEn: 'Qatari Riyal (QAR)' },
  { code: 'SAR', labelAr: 'ريال سعودي (SAR)', labelEn: 'Saudi Riyal (SAR)' },
  { code: 'AED', labelAr: 'درهم إماراتي (AED)', labelEn: 'UAE Dirham (AED)' },
  { code: 'KWD', labelAr: 'دينار كويتي (KWD)', labelEn: 'Kuwaiti Dinar (KWD)' },
  { code: 'OMR', labelAr: 'ريال عماني (OMR)', labelEn: 'Omani Rial (OMR)' },
  { code: 'BHD', labelAr: 'دينار بحريني (BHD)', labelEn: 'Bahraini Dinar (BHD)' },
  { code: 'USD', labelAr: 'دولار أمريكي (USD)', labelEn: 'US Dollar (USD)' }
];

const TIMEZONES = [
  { value: 'Asia/Qatar', label: 'Asia/Qatar (GMT+3)' },
  { value: 'Asia/Riyadh', label: 'Asia/Riyadh (GMT+3)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GMT+4)' },
  { value: 'Asia/Kuwait', label: 'Asia/Kuwait (GMT+3)' },
  { value: 'Africa/Cairo', label: 'Africa/Cairo (GMT+2)' },
  { value: 'UTC', label: 'UTC (GMT+0)' }
];

const LANDING_PAGES = [
  { id: 'dashboard', ar: 'لوحة التحكم الرئيسية', en: 'Dashboard' },
  { id: 'attendanceRegister', ar: 'سجل الحضور — المكتب الموحد', en: 'QUBI Attendance Register' },
  { id: 'safeManagement', ar: 'إدارة الخزنة المركزية', en: 'Master Safe Control' },
  { id: 'dailyClosingDemo', ar: 'الإغلاق اليومي', en: 'Daily Closing' },
  { id: 'centralArchive', ar: 'وحدة الأرشفة المركزية', en: 'Central Archive' },
  { id: 'teamHub', ar: 'مركز التواصل', en: 'Team Hub' },
  { id: 'hrModule', ar: 'مركز الموارد البشرية', en: 'HR Center' }
];

const GeneralSection: React.FC<GeneralSectionProps> = ({ settings, onChange, lang, errors, onError }) => {
  const isRTL = lang === 'ar';

  const regionalPreview = useMemo(() => {
    const now = new Date();
    const tz = settings.timezone || 'Asia/Qatar';
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: settings.timeFormat === '12h'
    }).formatToParts(now);

    const get = (t: string) => parts.find(p => p.type === t)?.value || '';
    const y = get('year');
    const m = get('month');
    const d = get('day');
    const dateStr =
      settings.dateFormat === 'DD/MM/YYYY'
        ? `${d}/${m}/${y}`
        : settings.dateFormat === 'MM/DD/YYYY'
        ? `${m}/${d}/${y}`
        : `${y}-${m}-${d}`;
    const timeStr = `${get('hour')}:${get('minute')}${get('dayPeriod') ? ` ${get('dayPeriod')}` : ''}`;

    const currency = settings.defaultCurrency || 'QAR';
    const amountStr = new Intl.NumberFormat(settings.defaultLanguage === 'en' ? 'en-US' : 'en-US', {
      style: 'currency',
      currency
    }).format(12540.5);

    return { dateStr, timeStr, amountStr };
  }, [settings.dateFormat, settings.timeFormat, settings.timezone, settings.defaultCurrency, settings.defaultLanguage]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onError(isRTL ? 'يرجى اختيار ملف صورة صالح (PNG, JPG, SVG, WebP)' : 'Please select a valid image file');
      return;
    }
    if (file.size > 1_500_000) {
      onError(isRTL ? 'حجم الشعار يجب ألا يتجاوز 1.5 ميجابايت' : 'Logo file must be under 1.5 MB');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => onChange('logoUrl', reader.result as string);
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      <SettingsCard
        title={isRTL ? 'هوية التطبيق والمنشأة' : 'Application & Organization Identity'}
        description={
          isRTL
            ? 'تظهر هذه البيانات في الشريط الجانبي والترويسات الرسمية ونماذج الطباعة.'
            : 'Displayed in the sidebar, official headers, and printable reports.'
        }
      >
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-slate-100 dark:border-slate-800">
            <div className="w-20 h-20 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
              {settings.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={settings.companyNameEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain p-1.5"
                />
              ) : (
                <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">Q</span>
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {isRTL ? 'شعار النظام' : 'System Logo'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isRTL ? 'PNG أو JPG أو SVG · بحد أقصى 1.5 ميجابايت' : 'PNG, JPG, or SVG · Max 1.5 MB'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors">
                  <Upload size={14} />
                  <span>{isRTL ? 'رفع شعار' : 'Upload Logo'}</span>
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                {settings.logoUrl && (
                  <button
                    type="button"
                    onClick={() => onChange('logoUrl', '')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors"
                  >
                    <X size={14} />
                    <span>{isRTL ? 'إزالة' : 'Remove'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <FieldLabel htmlFor="companyNameAr" required>
                {isRTL ? 'اسم المنشأة (عربي)' : 'Organization Name (Arabic)'}
              </FieldLabel>
              <input
                id="companyNameAr"
                type="text"
                value={settings.companyNameAr || ''}
                onChange={e => onChange('companyNameAr', e.target.value)}
                className={inputClass}
              />
              {errors.companyNameAr && <p className="text-xs text-rose-600 mt-1">{errors.companyNameAr}</p>}
            </div>
            <div>
              <FieldLabel htmlFor="companyNameEn" required>
                {isRTL ? 'اسم المنشأة (إنجليزي)' : 'Organization Name (English)'}
              </FieldLabel>
              <input
                id="companyNameEn"
                type="text"
                dir="ltr"
                value={settings.companyNameEn || ''}
                onChange={e => onChange('companyNameEn', e.target.value)}
                className={inputClass}
              />
              {errors.companyNameEn && <p className="text-xs text-rose-600 mt-1">{errors.companyNameEn}</p>}
            </div>
            <div>
              <FieldLabel htmlFor="branchNameAr">
                {isRTL ? 'اسم الفرع / المنفذ (عربي)' : 'Branch Name (Arabic)'}
              </FieldLabel>
              <input
                id="branchNameAr"
                type="text"
                value={settings.branchNameAr || ''}
                onChange={e => onChange('branchNameAr', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <FieldLabel htmlFor="branchNameEn">
                {isRTL ? 'اسم الفرع / المنفذ (إنجليزي)' : 'Branch Name (English)'}
              </FieldLabel>
              <input
                id="branchNameEn"
                type="text"
                dir="ltr"
                value={settings.branchNameEn || ''}
                onChange={e => onChange('branchNameEn', e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="md:col-span-2">
              <FieldLabel htmlFor="appDescriptionAr">
                {isRTL ? 'وصف التطبيق (عربي)' : 'Application Description (Arabic)'}
              </FieldLabel>
              <textarea
                id="appDescriptionAr"
                rows={2}
                value={settings.appDescriptionAr || ''}
                onChange={e => onChange('appDescriptionAr', e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        title={isRTL ? 'التوقيعات والمسؤول الافتراضي' : 'Default Signatures & Supervisor'}
        description={
          isRTL
            ? 'تُستخدم تلقائياً في النماذج الرسمية وسندات الإغلاق اليومي.'
            : 'Pre-filled automatically in official forms and daily closing reports.'
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <FieldLabel htmlFor="defaultManagerName">
              {isRTL ? 'اسم المشرف الافتراضي' : 'Default Supervisor Name'}
            </FieldLabel>
            <input
              id="defaultManagerName"
              type="text"
              value={settings.defaultManagerName || ''}
              onChange={e => onChange('defaultManagerName', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <FieldLabel htmlFor="defaultManagerRole">
              {isRTL ? 'المسمى الوظيفي' : 'Supervisor Title'}
            </FieldLabel>
            <input
              id="defaultManagerRole"
              type="text"
              value={settings.defaultManagerRole || ''}
              onChange={e => onChange('defaultManagerRole', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        title={isRTL ? 'اللغة والإعدادات الإقليمية' : 'Language & Regional Preferences'}
        description={
          isRTL
            ? 'ضبط اللغة الافتراضية وصيغة التاريخ والوقت والعملة والمنطقة الزمنية.'
            : 'Configure default language, date/time formatting, currency, and time zone.'
        }
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div>
              <FieldLabel htmlFor="defaultLanguage">
                {isRTL ? 'اللغة الافتراضية' : 'Default Language'}
              </FieldLabel>
              <select
                id="defaultLanguage"
                value={settings.defaultLanguage || 'ar'}
                onChange={e => onChange('defaultLanguage', e.target.value as 'ar' | 'en')}
                className={selectClass}
              >
                <option value="ar">العربية (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="defaultCurrency">
                {isRTL ? 'العملة الافتراضية' : 'Default Currency'}
              </FieldLabel>
              <select
                id="defaultCurrency"
                value={settings.defaultCurrency || 'QAR'}
                onChange={e => onChange('defaultCurrency', e.target.value as any)}
                className={selectClass}
              >
                {CURRENCIES.map(c => (
                  <option key={c.code} value={c.code}>
                    {isRTL ? c.labelAr : c.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="timezone">
                {isRTL ? 'المنطقة الزمنية' : 'Time Zone'}
              </FieldLabel>
              <select
                id="timezone"
                value={settings.timezone || 'Asia/Qatar'}
                onChange={e => onChange('timezone', e.target.value)}
                className={selectClass}
              >
                {TIMEZONES.map(tz => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="dateFormat">
                {isRTL ? 'صيغة التاريخ' : 'Date Format'}
              </FieldLabel>
              <select
                id="dateFormat"
                value={settings.dateFormat || 'YYYY-MM-DD'}
                onChange={e => onChange('dateFormat', e.target.value as any)}
                className={selectClass}
              >
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="timeFormat">
                {isRTL ? 'صيغة الوقت' : 'Time Format'}
              </FieldLabel>
              <select
                id="timeFormat"
                value={settings.timeFormat || '12h'}
                onChange={e => onChange('timeFormat', e.target.value as any)}
                className={selectClass}
              >
                <option value="12h">{isRTL ? '12 ساعة (AM/PM)' : '12-hour (AM/PM)'}</option>
                <option value="24h">{isRTL ? '24 ساعة' : '24-hour'}</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="defaultLandingPage">
                {isRTL ? 'الصفحة الافتراضية' : 'Default Landing Page'}
              </FieldLabel>
              <select
                id="defaultLandingPage"
                value={settings.defaultLandingPage || 'dashboard'}
                onChange={e => onChange('defaultLandingPage', e.target.value)}
                className={selectClass}
              >
                {LANDING_PAGES.map(p => (
                  <option key={p.id} value={p.id}>
                    {isRTL ? p.ar : p.en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
              <Globe size={14} className="text-indigo-500" />
              {isRTL ? 'معاينة التنسيق:' : 'Format Preview:'}
            </span>
            <span className="font-mono tabular-nums">{regionalPreview.dateStr}</span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-mono tabular-nums">{regionalPreview.timeStr}</span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-mono tabular-nums">{regionalPreview.amountStr}</span>
          </div>
        </div>
      </SettingsCard>
    </div>
  );
};

export default GeneralSection;
