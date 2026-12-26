
import React, { useEffect, Suspense, useRef } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Login from './components/Login';
import { ToastProvider } from './components/ToastProvider';
import useAppStore from './store/useAppStore';
import { Loader2, Moon, Sun, Wrench, LogOut, Settings2 } from 'lucide-react';
import ErrorBoundary from './components/ErrorBoundary';
import FloatingAICopilot from './components/FloatingAICopilot';
import { auth } from './firebaseConfig';
import { recordRuntimeError, logAdminAction } from './utils/settingsAudit';

const lazyRetry = (factory: () => Promise<any>) => {
  return React.lazy(async () => {
    try {
      const mod = await factory();
      return mod.default ? mod : { default: mod };
    } catch (err) {
      console.warn('Initial dynamic import failed, retrying...', err);
      try {
        await new Promise(r => setTimeout(r, 500));
        const retryMod = await factory();
        return retryMod.default ? retryMod : { default: retryMod };
      } catch (retryErr) {
        console.error('Dynamic import retry failed:', retryErr);
        throw retryErr;
      }
    }
  });
};

const AttendanceManager = lazyRetry(() => import('./components/AttendanceManager'));
const QubiAttendanceRegister = lazyRetry(() => import('./components/QubiAttendanceRegister'));
const AttendanceAnalyzer = lazyRetry(() => import('./components/AttendanceAnalyzer'));
const EmployeeList = lazyRetry(() => import('./components/EmployeeList'));
const AIReport = lazyRetry(() => import('./components/AIReport'));
const MonthlyShiftSchedule = lazyRetry(() => import('./components/MonthlyShiftSchedule'));
const SafeManagement = lazyRetry(() => import('./components/SafeManagement'));
const ExcessCustody = lazyRetry(() => import('./components/ExcessCustody'));
const DocumentArchive = lazyRetry(() => import('./components/DocumentArchive'));
const AuditLog = lazyRetry(() => import('./components/AuditLog'));
const SmartAuditor = lazyRetry(() => import('./components/SmartAuditor'));
const ExcelAnalysis = lazyRetry(() => import('./components/ExcelAnalysis'));
const WordAnalysis = lazyRetry(() => import('./components/WordAnalysis'));
const EmployeePerformance = lazyRetry(() => import('./components/EmployeePerformance'));
const CredentialForm = lazyRetry(() => import('./components/CredentialForm'));
const CasualLeaveForm = lazyRetry(() => import('./components/CasualLeaveForm'));
const AnnualLeaveForm = lazyRetry(() => import('./components/AnnualLeaveForm'));
const WorkResumptionForm = lazyRetry(() => import('./components/WorkResumptionForm'));
const PaymentVoucherForm = lazyRetry(() => import('./components/PaymentVoucherForm'));
const BillsDueForm = lazyRetry(() => import('./components/BillsDueForm'));
const OvertimeForm = lazyRetry(() => import('./components/OvertimeForm'));
const OvertimeHoursForm = lazyRetry(() => import('./components/OvertimeHoursForm'));
const MonthlyReportForm = lazyRetry(() => import('./components/MonthlyReportForm'));
const DailyClosingDemo = lazyRetry(() => import('./components/DailyClosingDemo'));
const DailyClosingForm = lazyRetry(() => import('./components/DailyClosingForm'));
const MoneyReceiptForm = lazyRetry(() => import('./components/MoneyReceiptForm'));
const BankDepositG4Form = lazyRetry(() => import('./components/BankDepositG4Form'));
const NotesForm = lazyRetry(() => import('./components/NotesForm'));
const CashForm = lazyRetry(() => import('./components/CashForm'));
const EmployeeClosingForm = lazyRetry(() => import('./components/EmployeeClosingForm'));
const EmployeeCashClosingForm = lazyRetry(() => import('./components/EmployeeCashClosingForm'));
const FinalDailyAmountForm = lazyRetry(() => import('./components/FinalDailyAmountForm'));
const DuplicateForm = lazyRetry(() => import('./components/DuplicateForm'));
const DailyFundForm = lazyRetry(() => import('./components/DailyFundForm'));
const UniversalAnalyzer = lazyRetry(() => import('./components/UniversalAnalyzer'));
const NewsCenter = lazyRetry(() => import('./components/NewsCenter'));
const SystemBaseline = lazyRetry(() => import('./components/SystemBaseline'));
const SmartEmailGenerator = lazyRetry(() => import('./components/SmartEmailGenerator'));
const SystemSettingsComponent = lazyRetry(() => import('./components/SystemSettings'));
const TeamHub = lazyRetry(() => import('./components/TeamHub'));
const ProfessionalDocEditor = lazyRetry(() => import('./components/ProfessionalDocEditor'));
const AgentCommandCenter = lazyRetry(() => import('./components/AgentCommandCenter'));
const EmployeeAppraisal = lazyRetry(() => import('./components/EmployeeAppraisal'));
const HRModule = lazyRetry(() => import('./components/HRModule'));
const CentralArchiveHub = lazyRetry(() => import('./components/CentralArchiveHub').then(m => ({ default: m.CentralArchiveHub })));
const FaceAttendance = lazyRetry(() => import('./components/FaceAttendance'));
const CancelledDocsForm = lazyRetry(() => import('./components/CancelledDocsForm'));
const MasaarDocsForm = lazyRetry(() => import('./components/MasaarDocsForm'));

const adjustColor = (color: string, amount: number) => {
    try {
        return '#' + color.replace(/^#/, '').replace(/../g, c => ('0'+Math.min(255, Math.max(0, parseInt(c, 16) + amount)).toString(16)).substr(-2));
    } catch {
        return color;
    }
}

const LoadingFallback = () => (
  <div className="flex flex-col items-center justify-center h-full w-full min-h-[400px] text-slate-400">
    <Loader2 size={48} className="animate-spin text-indigo-500 mb-4" />
    <p className="font-bold text-sm">جاري تحميل الوحدة...</p>
  </div>
);

const TabRenderer: React.FC = () => {
    const activeTab = useAppStore(state => state.activeTab);
    const lang = useAppStore(state => state.lang);
    const user = useAppStore(state => state.user);
    const allEmployees = useAppStore(state => state.allEmployees);
    const systemSettings = useAppStore(state => state.systemSettings);
    const records = useAppStore(state => state.records);
    const annualLeaves = useAppStore(state => state.annualLeaves);
    const dateRange = useAppStore(state => state.dateRange);
    const setDateRange = useAppStore(state => state.setDateRange);
    const initialFormData = useAppStore(state => state.initialFormData);

    if (!user) return null;

    const props = {
        lang, user, employees: allEmployees, systemSettings, records, 
        annualLeaves, dateRange, setDateRange,
        initialData: initialFormData,
        onUpdateRecord: useAppStore.getState().handleUpdateRecord,
        onDeleteRecord: useAppStore.getState().handleDeleteRecord,
        onAddEmployee: useAppStore.getState().handleAddEmployee,
        onEditEmployee: useAppStore.getState().handleEditEmployee,
        onRemoveEmployee: useAppStore.getState().handleRemoveEmployee,
        onSaveDocument: useAppStore.getState().handleSaveDocument,
        onClearRecords: useAppStore.getState().handleClearRecords,
        onClearEmployees: useAppStore.getState().handleClearEmployees,
        handleUpdateSettings: useAppStore.getState().handleUpdateSettings,
        setActiveTab: useAppStore.getState().setActiveTab
    };

    switch (activeTab) {
      case 'dashboard': return <Dashboard />;
      case 'faceAttendance': return <FaceAttendance />;
      case 'teamHub': return <TeamHub />;
      case 'hrModule': return <HRModule {...props} />;
      case 'attendance': return <AttendanceManager {...props} />;
      case 'attendanceRegister': return <QubiAttendanceRegister {...props} />;
      case 'attendanceAnalyzer': return <AttendanceAnalyzer />;
      case 'employees': return <EmployeeList {...props} />;
      case 'monthlyShift': return <MonthlyShiftSchedule {...props} />;
      case 'safeManagement': return <SafeManagement {...props} />;
      case 'excessCustody': return <ExcessCustody {...props} />;
      case 'centralArchive': return <CentralArchiveHub />;
      case 'archive': return <DocumentArchive />;
      case 'systemSettings': return <SystemSettingsComponent settings={systemSettings} onUpdate={props.handleUpdateSettings} lang={lang} />;
      case 'systemBaseline': return <SystemBaseline {...props} />;
      case 'smartAuditor': return <SmartAuditor {...props} />;
      case 'auditLogs': return <AuditLog />;
      case 'insights': return <AIReport />;
      case 'agentConsole': return <AgentCommandCenter />;
      case 'cancelledDocs': return <CancelledDocsForm {...props} />;
      case 'masaarDocs': return <MasaarDocsForm {...props} />;
      case 'casualLeave': return <CasualLeaveForm {...props} />;
      case 'annualLeave': return <AnnualLeaveForm {...props} />;
      case 'workResumption': return <WorkResumptionForm {...props} />;
      case 'paymentVoucher': return <PaymentVoucherForm {...props} />;
      case 'billsDue': return <BillsDueForm {...props} />;
      case 'overtimeForm': return <OvertimeForm {...props} />;
      case 'overtimeHours': return <OvertimeHoursForm {...props} employees={allEmployees} lang={lang} systemSettings={systemSettings} user={user!} onSaveDocument={props.onSaveDocument} initialData={initialFormData} />;
      case 'monthlyReport': return <MonthlyReportForm {...props} employees={allEmployees} records={records} annualLeaves={annualLeaves} lang={lang} dateRange={dateRange} systemSettings={systemSettings} onSaveDocument={props.onSaveDocument} initialData={initialFormData} />;
      case 'dailyClosingDemo': return <DailyClosingDemo {...props} />;
      case 'dailyClosingForm': return <DailyClosingForm {...props} />;
      case 'moneyReceipt': return <MoneyReceiptForm {...props} />;
      case 'bankDepositG4': return <BankDepositG4Form {...props} />;
      case 'notesForm': return <NotesForm {...props} />;
      case 'cashForm': return <CashForm />;
      case 'employeeClosing': return <EmployeeClosingForm {...props} />;
      case 'employeeCashClosing': return <EmployeeCashClosingForm {...props} />;
      case 'finalDailyAmount': return <FinalDailyAmountForm {...props} />;
      case 'duplicateForm': return <DuplicateForm {...props} />;
      case 'dailyFund': return <DailyFundForm {...props} />;
      case 'universalAnalyzer': return <UniversalAnalyzer />;
      case 'newsCenter': return <NewsCenter />;
      case 'excelAnalysis': return <ExcelAnalysis {...props} />;
      case 'wordAnalysis': return <WordAnalysis />;
      case 'employeePerformance': return <EmployeePerformance lang={lang} systemSettings={systemSettings} user={user!} onNavigate={props.setActiveTab} />;
      case 'employeeAppraisal': return <EmployeeAppraisal employees={allEmployees} lang={lang} systemSettings={systemSettings} />;
      case 'credentialForm': return <CredentialForm />;
      case 'emailGenerator': return <SmartEmailGenerator />;
      case 'profDocEditor': return <ProfessionalDocEditor />;
      default: return <Dashboard />;
    }
};

const AppContent: React.FC = () => {
    const user = useAppStore(state => state.user);
    const loading = useAppStore(state => state.loading);
    const lang = useAppStore(state => state.lang);
    const setLang = useAppStore(state => state.setLang);
    const setActiveTab = useAppStore(state => state.setActiveTab);
    const darkMode = useAppStore(state => state.darkMode);
    const setDarkMode = useAppStore(state => state.setDarkMode);
    const toggleDarkMode = useAppStore(state => state.toggleDarkMode);
    const initAuthListener = useAppStore(state => state.initAuthListener);
    const initDataListeners = useAppStore(state => state.initDataListeners);
    const systemSettings = useAppStore(state => state.systemSettings);

    const isRTL = lang === 'ar';
    const listenersRef = useRef(false);

    useEffect(() => {
        const unsubAuth = initAuthListener();
        return () => unsubAuth();
    }, [initAuthListener]);

    useEffect(() => {
        const onWindowError = (event: ErrorEvent) => {
            if (event?.message) recordRuntimeError(event.message, event.filename || 'window');
        };
        const onRejection = (event: PromiseRejectionEvent) => {
            const msg = event?.reason?.message || String(event?.reason || 'Unhandled rejection');
            recordRuntimeError(msg, 'promise');
        };
        window.addEventListener('error', onWindowError);
        window.addEventListener('unhandledrejection', onRejection);
        return () => {
            window.removeEventListener('error', onWindowError);
            window.removeEventListener('unhandledrejection', onRejection);
        };
    }, []);

    useEffect(() => {
        if (!user?.uid || listenersRef.current) return;
        listenersRef.current = true;
        const unsubData = initDataListeners();
        return () => {
            unsubData();
            listenersRef.current = false;
        };
    }, [user?.uid, initDataListeners]);

    useEffect(() => {
        const root = document.documentElement;
        if (systemSettings.globalFontScale) root.style.setProperty('--app-font-scale', String(systemSettings.globalFontScale));
        if (systemSettings.fontFamily) root.style.setProperty('--app-font-family', systemSettings.fontFamily);
        root.style.setProperty('--app-heading-font', systemSettings.headingFontFamily || systemSettings.fontFamily || "'Alexandria', 'Cairo', sans-serif");
        root.style.setProperty('--app-font-weight', systemSettings.fontWeightBase || '400');
        root.style.setProperty('--app-line-height', String(systemSettings.lineHeightScale || 1.55));
        const lsMap: Record<string, string> = { tight: '-0.02em', normal: '0em', wide: '0.025em' };
        root.style.setProperty('--app-letter-spacing', lsMap[systemSettings.letterSpacing || 'normal'] || '0em');
        if (systemSettings.primaryColor) {
            root.style.setProperty('--app-primary', systemSettings.primaryColor);
            root.style.setProperty('--app-primary-text', systemSettings.primaryColor);
            root.style.setProperty('--app-primary-hover', adjustColor(systemSettings.primaryColor, -20));
            root.style.setProperty('--app-primary-light', `${systemSettings.primaryColor}1a`);
            document.body.dataset.customTheme =
                systemSettings.primaryColor.toLowerCase() !== '#4f46e5' ? 'true' : 'false';
        }
        if (systemSettings.secondaryColor) {
            root.style.setProperty('--app-secondary', systemSettings.secondaryColor);
        }
        if (typeof systemSettings.tableBorderOpacity === 'number') {
            root.style.setProperty('--app-border-opacity', String(systemSettings.tableBorderOpacity));
        }
        if (systemSettings.borderRadius) {
            const rMap: Record<string, string> = { none: '0px', sm: '0.5rem', md: '0.75rem', lg: '1.25rem', full: '1.75rem' };
            root.style.setProperty('--app-radius', rMap[systemSettings.borderRadius] || '0.75rem');
        }
        if (systemSettings.mainBackgroundColor && !darkMode) {
            root.style.setProperty('--app-main-bg', systemSettings.mainBackgroundColor);
        } else {
            root.style.removeProperty('--app-main-bg');
        }
        document.body.dataset.animations = systemSettings.animationsEnabled === false ? 'off' : 'on';
        document.body.dataset.density = systemSettings.layoutDensity || 'comfortable';
        document.body.dataset.cardStyle = systemSettings.cardStyle || 'bordered';
        document.body.dataset.sidebarStyle = systemSettings.sidebarStyle || 'solid';
    }, [systemSettings, darkMode]);

    useEffect(() => {
        if (systemSettings.themeMode !== 'system' || !window.matchMedia) return;
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const apply = () => setDarkMode(mq.matches);
        apply();
        mq.addEventListener?.('change', apply);
        return () => mq.removeEventListener?.('change', apply);
    }, [systemSettings.themeMode, setDarkMode]);

    useEffect(() => {
        document.documentElement.classList.toggle('dark', Boolean(darkMode));
        document.body.classList.toggle('dark', Boolean(darkMode));
        document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light';
    }, [darkMode]);

    // Automatic session timeout (inactivity logout)
    useEffect(() => {
        const timeoutMin = systemSettings.sessionTimeoutMinutes || 0;
        if (!user || user.isOfflineMode || timeoutMin <= 0) return;

        let timer: ReturnType<typeof setTimeout>;
        const resetTimer = () => {
            clearTimeout(timer);
            timer = setTimeout(async () => {
                await logAdminAction({
                    action: 'SECURITY',
                    module: 'Session',
                    user,
                    details: `Automatic sign-out after ${timeoutMin} minutes of inactivity`,
                    severity: 'info'
                });
                await auth.signOut().catch(() => {});
                useAppStore.getState().setUser(null);
            }, timeoutMin * 60 * 1000);
        };

        const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
        events.forEach(ev => window.addEventListener(ev, resetTimer, { passive: true }));
        resetTimer();
        return () => {
            clearTimeout(timer);
            events.forEach(ev => window.removeEventListener(ev, resetTimer));
        };
    }, [user, systemSettings.sessionTimeoutMinutes]);

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white font-cairo">
                <Loader2 size={48} className="animate-spin text-indigo-500 mb-4" />
                <p className="font-bold text-sm text-slate-300">جاري تحميل نظام التأمين الموحد...</p>
            </div>
        );
    }
    if (!user) return <Login />;

    if (systemSettings.maintenanceMode && user.role !== 'Admin') {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6 font-cairo" dir={isRTL ? 'rtl' : 'ltr'}>
                <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-5 shadow-sm">
                    <div className="w-14 h-14 mx-auto rounded-xl bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                        <Wrench size={26} />
                    </div>
                    <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                        {isRTL ? 'النظام في وضع الصيانة' : 'Scheduled Maintenance'}
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {systemSettings.maintenanceMessage || (isRTL ? 'النظام تحت الصيانة المجدولة حاليًا. يرجى المحاولة لاحقًا.' : 'The system is currently undergoing scheduled maintenance.')}
                    </p>
                    <button
                        type="button"
                        onClick={async () => {
                            await auth.signOut().catch(() => {});
                            useAppStore.getState().setUser(null);
                        }}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                        <LogOut size={16} />
                        <span>{isRTL ? 'تسجيل الخروج' : 'Sign Out'}</span>
                    </button>
                </div>
            </div>
        );
    }

    const aiCopilotEnabled = systemSettings.featureFlags?.aiCopilot !== false;

    return (
        <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 font-cairo transition-colors duration-300" dir={isRTL ? 'rtl' : 'ltr'}>
            <Sidebar />
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                {systemSettings.maintenanceMode && user.role === 'Admin' && (
                    <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/70 px-6 py-2 flex items-center justify-between gap-4 text-xs text-amber-900 dark:text-amber-200 print:hidden">
                        <div className="flex items-center gap-2 font-semibold">
                            <Wrench size={14} className="shrink-0" />
                            <span>{isRTL ? 'وضع الصيانة مفعّل — غير المديرين يرون شاشة الصيانة حالياً' : 'Maintenance mode is active — non-admin users are locked out'}</span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setActiveTab('systemSettings')}
                            className="inline-flex items-center gap-1.5 font-semibold underline hover:no-underline whitespace-nowrap shrink-0"
                        >
                            <Settings2 size={13} />
                            <span>{isRTL ? 'إدارة' : 'Manage'}</span>
                        </button>
                    </div>
                )}
                <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 sm:px-8 z-20 print:hidden shadow-sm shrink-0">
                    <div className="flex items-center gap-3">
                        <button type="button" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition-colors hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0">{lang === 'ar' ? 'English' : 'العربية'}</button>
                        <button
                            type="button"
                            onClick={toggleDarkMode}
                            title={darkMode ? (isRTL ? 'التبديل إلى الوضع الفاتح' : 'Switch to Light Mode') : (isRTL ? 'التبديل إلى الوضع الداكن' : 'Switch to Dark Mode')}
                            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                            className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-amber-400 rounded-lg transition-colors hover:bg-slate-200 dark:hover:bg-slate-700 shrink-0"
                        >
                            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
                        </button>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex flex-col items-end">
                            <span className="text-xs font-bold text-slate-800 dark:text-white">{user?.displayName}</span>
                            <span className={`text-[11px] font-medium ${user.isOfflineMode ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{user.isOfflineMode ? (isRTL ? 'وضع المعاينة المحلي' : 'Local Preview') : (isRTL ? 'متصل بالسحابة' : 'Cloud Connected')}</span>
                        </div>
                    </div>
                </header>
                <main className={`flex-1 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-slate-950 transition-colors duration-300 ${systemSettings.layoutDensity === 'compact' ? 'p-4 sm:p-5' : 'p-4 sm:p-8'}`}>
                    <Suspense fallback={<LoadingFallback />}>
                        <TabRenderer />
                    </Suspense>
                </main>
            </div>
            {aiCopilotEnabled && <FloatingAICopilot />}
        </div>
    );
};

const App: React.FC = () => (
    <ErrorBoundary><ToastProvider><AppContent /></ToastProvider></ErrorBoundary>
);

export default App;
