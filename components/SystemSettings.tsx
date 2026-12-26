import React, { useEffect, useMemo, useState } from 'react';
import { SystemSettings } from '../types';
import {
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  Database,
  HardDriveDownload,
  Loader2,
  Lock,
  Menu,
  Palette,
  Plug,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users
} from 'lucide-react';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';
import { createSettings } from '../utils/modelFactory';
import { ConfirmDialog, StatusText, inputClass, primaryBtnClass, secondaryBtnClass } from './settings/shared';
import GeneralSection from './settings/GeneralSection';
import AppearanceSection from './settings/AppearanceSection';
import MenuSection from './settings/MenuSection';
import UsersSection from './settings/UsersSection';
import SecuritySection from './settings/SecuritySection';
import NotificationsSection from './settings/NotificationsSection';
import DataDatabaseSection from './settings/DataDatabaseSection';
import IntegrationsSection from './settings/IntegrationsSection';
import AdvancedSection from './settings/AdvancedSection';
import BackupSection from './settings/BackupSection';

type SectionId =
  | 'general'
  | 'appearance'
  | 'menu'
  | 'users'
  | 'security'
  | 'notifications'
  | 'data'
  | 'integrations'
  | 'advanced'
  | 'backup';

interface SectionDef {
  id: SectionId;
  groupAr: string;
  groupEn: string;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  keywords: string;
  icon: React.ReactNode;
  adminOnly: boolean;
}

interface SystemSettingsProps {
  settings: SystemSettings;
  onUpdate: (s: SystemSettings) => Promise<boolean> | void;
  lang: 'en' | 'ar';
}

const SECTIONS: SectionDef[] = [
  {
    id: 'general',
    groupAr: 'مساحة العمل',
    groupEn: 'Workspace',
    labelAr: 'الإعدادات العامة',
    labelEn: 'General',
    descAr: 'هوية المنشأة، الشعار، اللغة، العملة والتوقيعات الافتراضية.',
    descEn: 'Organization identity, logo, language, currency, and default signatures.',
    keywords: 'general company branch logo language currency timezone date time landing signature عام شركة شعار لغة عملة تاريخ وقت',
    icon: <Building2 size={16} />,
    adminOnly: true
  },
  {
    id: 'appearance',
    groupAr: 'مساحة العمل',
    groupEn: 'Workspace',
    labelAr: 'المظهر والتخصيص',
    labelEn: 'Appearance',
    descAr: 'وضع الألوان، الخطوط، كثافة العرض، الحركات والمعاينة الفورية.',
    descEn: 'Theme polarity, brand colors, fonts, density, animations, and live preview.',
    keywords: 'appearance theme dark light color palette preset primary secondary contrast font pairing heading body size weight line height spacing radius density sidebar card animation preview مظهر ألوان باليت تباين خطوط خط عناوين نصوص وزن تباعد داكن فاتح معاينة',
    icon: <Palette size={16} />,
    adminOnly: false
  },
  {
    id: 'menu',
    groupAr: 'مساحة العمل',
    groupEn: 'Workspace',
    labelAr: 'القائمة الجانبية',
    labelEn: 'Navigation Menu',
    descAr: 'التحكم في إظهار وإخفاء الوحدات داخل الشريط الجانبي.',
    descEn: 'Show or hide modules within the main navigation sidebar.',
    keywords: 'menu sidebar navigation visibility modules hide show قائمة جانبية تنقل إخفاء إظهار',
    icon: <Menu size={16} />,
    adminOnly: true
  },
  {
    id: 'users',
    groupAr: 'الوصول والأمان',
    groupEn: 'Access & Security',
    labelAr: 'إدارة المستخدمين',
    labelEn: 'Users & Roles',
    descAr: 'إنشاء وتعديل وتعطيل الحسابات والأدوار والصلاحيات الفردية.',
    descEn: 'Create, edit, deactivate accounts, assign roles and permissions.',
    keywords: 'users roles permissions admin hr finance entry staff activity مستخدمين أدوار صلاحيات حسابات موظفين',
    icon: <Users size={16} />,
    adminOnly: true
  },
  {
    id: 'security',
    groupAr: 'الوصول والأمان',
    groupEn: 'Access & Security',
    labelAr: 'الأمان والخصوصية',
    labelEn: 'Security & Privacy',
    descAr: 'تغيير كلمة المرور، سياسات الأمان، انتهاء الجلسة و2FA.',
    descEn: 'Password changes, policy enforcement, session timeout, and 2FA status.',
    keywords: 'security privacy password policy session timeout logout 2fa mfa rbac mask أمان خصوصية كلمة مرور جلسة خروج مصادقة',
    icon: <ShieldCheck size={16} />,
    adminOnly: false
  },
  {
    id: 'notifications',
    groupAr: 'الوصول والأمان',
    groupEn: 'Access & Security',
    labelAr: 'الإشعارات',
    labelEn: 'Notifications',
    descAr: 'قنوات التنبيه داخل التطبيق والمتصفح وفئات الإشعارات وسجلها.',
    descEn: 'In-app, push, and email preferences, categories, and alert history.',
    keywords: 'notifications alerts push email toast frequency history إشعارات تنبيهات بريد متصفح سجل',
    icon: <Bell size={16} />,
    adminOnly: false
  },
  {
    id: 'data',
    groupAr: 'البيانات والعمليات',
    groupEn: 'Data & Operations',
    labelAr: 'البيانات وقاعدة البيانات',
    labelEn: 'Data & Database',
    descAr: 'فحص الاتصال السحابي، المزامنة، سلامة البيانات والتخزين.',
    descEn: 'Database connectivity, cloud sync, validation, storage, and errors.',
    keywords: 'data database firestore sync validation repair storage quota error بيانات قاعدة سحابة مزامنة تخزين أخطاء',
    icon: <Database size={16} />,
    adminOnly: true
  },
  {
    id: 'integrations',
    groupAr: 'البيانات والعمليات',
    groupEn: 'Data & Operations',
    labelAr: 'التكاملات وAPI',
    labelEn: 'Integrations & API',
    descAr: 'حالة الخدمات المتصلة، وسيط الذكاء الاصطناعي والWebhooks.',
    descEn: 'Connected services, AI proxy diagnostics, endpoints, and webhooks.',
    keywords: 'integrations api proxy gemini firebase webhook test connection تكامل ربط خادم اختبار',
    icon: <Plug size={16} />,
    adminOnly: true
  },
  {
    id: 'advanced',
    groupAr: 'النظام',
    groupEn: 'System',
    labelAr: 'التحكم المتقدم',
    labelEn: 'Advanced Controls',
    descAr: 'وضع الصيانة، تفعيل الوحدات، صحة النظام والذاكرة المؤقتة.',
    descEn: 'Maintenance mode, feature flags, system health, cache, and audit logs.',
    keywords: 'advanced maintenance feature flags health version performance cache audit متقدم صيانة وحدات إصدار أداء كاش سجل',
    icon: <SlidersHorizontal size={16} />,
    adminOnly: true
  },
  {
    id: 'backup',
    groupAr: 'النظام',
    groupEn: 'System',
    labelAr: 'النسخ الاحتياطي والاستعادة',
    labelEn: 'Backup & Restore',
    descAr: 'تصدير واستيراد النسخ الاحتياطية واستعادة الإعدادات الافتراضية.',
    descEn: 'Export, validate, import backups, snapshot history, and factory reset.',
    keywords: 'backup restore recovery export import json reset default نسخ احتياطي استعادة تصدير استيراد إعادة ضبط',
    icon: <HardDriveDownload size={16} />,
    adminOnly: true
  }
];

const SystemSettingsComponent: React.FC<SystemSettingsProps> = ({ settings, onUpdate, lang }) => {
  const { showToast } = useToast();
  const user = useAppStore(state => state.user);
  const allEmployees = useAppStore(state => state.allEmployees);
  const setActiveTab = useAppStore(state => state.setActiveTab);
  const isRTL = lang === 'ar';
  const isAdmin = user?.role === 'Admin';
  const enforceRbac = settings.enforceRbac !== false;

  const [activeSection, setActiveSection] = useState<SectionId>(isAdmin ? 'general' : 'appearance');
  const [searchQuery, setSearchQuery] = useState('');
  const [draft, setDraft] = useState<SystemSettings>(() => createSettings(settings));
  const [baseline, setBaseline] = useState<string>(() => JSON.stringify(createSettings(settings)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [pendingNavSection, setPendingNavSection] = useState<SectionId | null>(null);
  const [confirmResetDraft, setConfirmResetDraft] = useState(false);

  const isDirty = useMemo(() => JSON.stringify(draft) !== baseline, [draft, baseline]);

  // Sync external updates only when user has no unsaved local edits
  useEffect(() => {
    if (!isDirty) {
      const normalized = createSettings(settings);
      setDraft(normalized);
      setBaseline(JSON.stringify(normalized));
    }
  }, [settings, isDirty]);

  // Warn browser tab close/refresh when there are unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const handleFieldChange = <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => {
    setDraft(prev => ({ ...prev, [field]: value }));
    if (errors[field as string]) {
      setErrors(prev => {
        const next = { ...prev };
        delete next[field as string];
        return next;
      });
    }
  };

  const validateDraft = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!draft.companyNameAr?.trim()) {
      nextErrors.companyNameAr = isRTL ? 'اسم المنشأة بالعربية مطلوب' : 'Arabic organization name is required';
    }
    if (!draft.companyNameEn?.trim()) {
      nextErrors.companyNameEn = isRTL ? 'اسم المنشأة بالإنجليزية مطلوب' : 'English organization name is required';
    }
    if (draft.integrations?.webhookUrl && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(draft.integrations.webhookUrl.trim())) {
      nextErrors.webhookUrl = isRTL ? 'رابط Webhook غير صحيح' : 'Invalid webhook URL';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!validateDraft()) {
      showToast(isRTL ? 'يرجى تصحيح الحقول المطلوبة قبل الحفظ' : 'Please fix validation errors before saving', 'error');
      return;
    }
    setIsSaving(true);
    try {
      const normalized = createSettings(draft);
      const result = await onUpdate(normalized);
      setBaseline(JSON.stringify(normalized));
      setDraft(normalized);
      if (result === false) {
        showToast(
          isRTL ? 'تم الحفظ محلياً، لكن تعذرت المزامنة مع السحابة' : 'Saved locally, but cloud sync failed',
          'info'
        );
      } else {
        showToast(isRTL ? 'تم حفظ الإعدادات وتطبيقها على النظام' : 'Settings saved and applied');
      }
    } catch {
      showToast(isRTL ? 'حدث خطأ أثناء حفظ الإعدادات' : 'Failed to save settings', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDiscard = () => {
    const restored = JSON.parse(baseline) as SystemSettings;
    setDraft(restored);
    setErrors({});
    setConfirmResetDraft(false);
    showToast(isRTL ? 'تم التراجع عن التغييرات غير المحفوظة' : 'Unsaved changes discarded', 'info');
  };

  const requestSectionChange = (nextId: SectionId) => {
    if (nextId === activeSection) {
      setMobileNavOpen(false);
      return;
    }
    if (isDirty) {
      setPendingNavSection(nextId);
    } else {
      setActiveSection(nextId);
      setMobileNavOpen(false);
    }
  };

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.filter(
      s =>
        s.labelAr.toLowerCase().includes(q) ||
        s.labelEn.toLowerCase().includes(q) ||
        s.descAr.toLowerCase().includes(q) ||
        s.descEn.toLowerCase().includes(q) ||
        s.keywords.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const groupedSections = useMemo(() => {
    const groups: { name: string; items: SectionDef[] }[] = [];
    filteredSections.forEach(sec => {
      const name = isRTL ? sec.groupAr : sec.groupEn;
      let group = groups.find(g => g.name === name);
      if (!group) {
        group = { name, items: [] };
        groups.push(group);
      }
      group.items.push(sec);
    });
    return groups;
  }, [filteredSections, isRTL]);

  const currentSectionDef = SECTIONS.find(s => s.id === activeSection) || SECTIONS[0];
  const isLocked = currentSectionDef.adminOnly && !isAdmin && enforceRbac;
  const BreadcrumbArrow = isRTL ? ChevronLeft : ChevronRight;

  // Sections whose Save Changes button updates global systemSettings
  const isSettingsFormSection = ['general', 'appearance', 'menu', 'security', 'notifications', 'integrations', 'advanced', 'backup'].includes(activeSection);

  return (
    <div className="max-w-[1440px] mx-auto pb-16 font-cairo">
      {/* Top Workspace Header & Breadcrumb */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0 space-y-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
            >
              {isRTL ? 'لوحة التحكم' : 'Dashboard'}
            </button>
            <BreadcrumbArrow size={13} />
            <span>{isRTL ? 'إعدادات النظام' : 'System Settings'}</span>
            <BreadcrumbArrow size={13} />
            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
              {isRTL ? currentSectionDef.labelAr : currentSectionDef.labelEn}
            </span>
          </nav>
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {isRTL ? currentSectionDef.labelAr : currentSectionDef.labelEn}
            </h1>
            {isDirty && (
              <StatusText tone="warning">
                {isRTL ? 'تغييرات غير محفوظة' : 'Unsaved changes'}
              </StatusText>
            )}
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isRTL ? currentSectionDef.descAr : currentSectionDef.descEn}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(v => !v)}
            className={`${secondaryBtnClass} lg:hidden`}
          >
            <Menu size={15} />
            <span>{isRTL ? 'الأقسام' : 'Sections'}</span>
          </button>

          {isSettingsFormSection && !isLocked && (
            <>
              {isDirty && (
                <button
                  type="button"
                  onClick={() => setConfirmResetDraft(true)}
                  disabled={isSaving}
                  className={secondaryBtnClass}
                >
                  <RotateCcw size={14} />
                  <span>{isRTL ? 'إلغاء التغييرات' : 'Cancel'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving || !isDirty}
                className={primaryBtnClass}
              >
                {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                <span>{isRTL ? 'حفظ التغييرات' : 'Save Changes'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="flex flex-col lg:flex-row gap-8 items-start">
        {/* Settings Navigation Sidebar */}
        <aside
          className={`w-full lg:w-[260px] shrink-0 lg:sticky lg:top-4 space-y-5 ${
            mobileNavOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="relative">
            <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={isRTL ? 'ابحث في الإعدادات...' : 'Search settings...'}
              className={`${inputClass} ps-9`}
            />
          </div>

          <nav className="space-y-5" aria-label={isRTL ? 'أقسام الإعدادات' : 'Settings sections'}>
            {groupedSections.length === 0 ? (
              <p className="text-xs text-slate-500 px-2 py-4">
                {isRTL ? 'لا توجد أقسام مطابقة.' : 'No matching sections.'}
              </p>
            ) : (
              groupedSections.map(group => (
                <div key={group.name} className="space-y-1">
                  <div className="px-3 pb-1 text-[11px] font-bold text-slate-400 dark:text-slate-500">
                    {group.name}
                  </div>
                  {group.items.map(sec => {
                    const active = sec.id === activeSection;
                    const lockedItem = sec.adminOnly && !isAdmin && enforceRbac;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => requestSectionChange(sec.id)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold transition-colors text-start ${
                          active
                            ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className="shrink-0">{sec.icon}</span>
                          <span className="truncate">{isRTL ? sec.labelAr : sec.labelEn}</span>
                        </span>
                        {lockedItem && <Lock size={13} className="text-slate-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </nav>

          {draft.lastUpdatedAt && (
            <div className="px-3 pt-4 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-400 space-y-0.5">
              <div>{isRTL ? 'آخر تحديث' : 'Last updated'}</div>
              <div className="font-mono tabular-nums">
                {new Date(draft.lastUpdatedAt).toLocaleString(isRTL ? 'ar-QA' : 'en-GB')}
              </div>
              {draft.lastUpdatedBy && <div className="truncate">{draft.lastUpdatedBy}</div>}
            </div>
          )}
        </aside>

        {/* Active Section Viewport */}
        <div className="flex-1 min-w-0 w-full">
          {isLocked ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 mx-auto flex items-center justify-center">
                <Lock size={22} />
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isRTL ? 'صلاحية مدير النظام مطلوبة' : 'Administrator Access Required'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                {isRTL
                  ? 'هذا القسم مخصص لحسابات مدير النظام (Admin) فقط. يمكنك تعديل تفضيلات المظهر والأمان الشخصي والإشعارات من القائمة الجانبية.'
                  : 'This section is restricted to Administrator accounts. You can still manage your appearance, password, and notification preferences.'}
              </p>
            </div>
          ) : (
            <>
              {activeSection === 'general' && (
                <GeneralSection
                  settings={draft}
                  onChange={handleFieldChange}
                  lang={lang}
                  errors={errors}
                  onError={msg => showToast(msg, 'error')}
                />
              )}
              {activeSection === 'appearance' && (
                <AppearanceSection settings={draft} onChange={handleFieldChange} lang={lang} />
              )}
              {activeSection === 'menu' && (
                <MenuSection settings={draft} onChange={handleFieldChange} lang={lang} />
              )}
              {activeSection === 'users' && (
                <UsersSection
                  currentUser={user}
                  allEmployees={allEmployees}
                  lang={lang}
                  showToast={showToast}
                />
              )}
              {activeSection === 'security' && (
                <SecuritySection
                  settings={draft}
                  onChange={handleFieldChange}
                  currentUser={user}
                  lang={lang}
                  showToast={showToast}
                />
              )}
              {activeSection === 'notifications' && (
                <NotificationsSection settings={draft} onChange={handleFieldChange} lang={lang} />
              )}
              {activeSection === 'data' && (
                <DataDatabaseSection lang={lang} showToast={showToast} />
              )}
              {activeSection === 'integrations' && (
                <IntegrationsSection
                  settings={draft}
                  onChange={handleFieldChange}
                  lang={lang}
                  showToast={showToast}
                />
              )}
              {activeSection === 'advanced' && (
                <AdvancedSection
                  settings={draft}
                  onChange={handleFieldChange}
                  lang={lang}
                  showToast={showToast}
                />
              )}
              {activeSection === 'backup' && (
                <BackupSection
                  settings={draft}
                  onChange={handleFieldChange}
                  onRestoreSettings={async restored => {
                    const normalized = createSettings(restored);
                    await onUpdate(normalized);
                    setDraft(normalized);
                    setBaseline(JSON.stringify(normalized));
                  }}
                  lang={lang}
                  showToast={showToast}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Unsaved Changes Navigation Warning */}
      <ConfirmDialog
        open={pendingNavSection !== null}
        title={isRTL ? 'تغييرات غير محفوظة' : 'Unsaved Changes'}
        description={
          isRTL
            ? 'لديك تغييرات لم يتم حفظها. هل تريد تجاهلها والانتقال إلى القسم الآخر؟'
            : 'You have unsaved changes. Discard them and leave this section?'
        }
        confirmLabel={isRTL ? 'تجاهل والانتقال' : 'Discard & Leave'}
        cancelLabel={isRTL ? 'البقاء هنا' : 'Stay Here'}
        tone="warning"
        onConfirm={() => {
          const restored = JSON.parse(baseline) as SystemSettings;
          setDraft(restored);
          setErrors({});
          if (pendingNavSection) setActiveSection(pendingNavSection);
          setPendingNavSection(null);
          setMobileNavOpen(false);
        }}
        onCancel={() => setPendingNavSection(null)}
      />

      {/* Discard Confirmation */}
      <ConfirmDialog
        open={confirmResetDraft}
        title={isRTL ? 'إلغاء التغييرات' : 'Discard Changes'}
        description={
          isRTL
            ? 'سيتم التراجع عن كافة التعديلات التي لم تُحفظ والعودة لآخر حالة محفوظة.'
            : 'All unsaved edits will revert to the last saved configuration.'
        }
        confirmLabel={isRTL ? 'تراجع' : 'Discard'}
        cancelLabel={isRTL ? 'إلغاء' : 'Keep Editing'}
        tone="warning"
        onConfirm={handleDiscard}
        onCancel={() => setConfirmResetDraft(false)}
      />
    </div>
  );
};

export default SystemSettingsComponent;
