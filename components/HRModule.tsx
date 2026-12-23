
import React, { useState, useMemo } from 'react';
import { Employee, AttendanceRecord, SystemSettings, AttendanceStatus } from '../types';
import { translations } from '../utils/translations';
import { 
    Briefcase, Users, CalendarOff, Building, FileText, 
    Sparkles, Loader2, FileSignature, ArrowRight, 
    BarChart3, TrendingUp, ShieldCheck, Quote,
    UserCheck, Award, MailPlus, Slash, Plane, FileCheck, Banknote, Clock, KeyRound, ListChecks
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { useToast } from './ToastProvider';

interface HRModuleProps {
  employees: Employee[];
  records: AttendanceRecord[];
  lang: 'en' | 'ar';
  systemSettings: SystemSettings;
  setActiveTab: (tab: string) => void;
}

const StatCard = ({ title, value, icon, subtext, colorClass }: any) => (
    <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between group relative overflow-hidden transition-all hover:shadow-md">
        <div>
            <p className={`text-[10px] font-black uppercase tracking-widest mb-2 ${colorClass}`}>{title}</p>
            <h3 className="text-4xl font-black text-slate-800 dark:text-white font-sans">{value}</h3>
            {subtext && <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase">{subtext}</p>}
        </div>
        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center bg-opacity-10 text-opacity-100 group-hover:scale-110 transition-transform ${colorClass}`}>
            {icon}
        </div>
    </div>
);

const ActionButton = ({ label, icon, onClick, isRTL }: any) => (
    <button onClick={onClick} className="w-full flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 hover:bg-white dark:hover:bg-slate-800 hover:shadow-md hover:border-indigo-300 transition-all group">
        <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-white dark:bg-slate-900 shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                {icon}
            </div>
            <span className="font-bold text-slate-700 dark:text-slate-200 text-xs">{label}</span>
        </div>
        <ArrowRight size={14} className={`text-slate-300 dark:text-slate-600 group-hover:text-indigo-500 transition-transform ${isRTL ? 'rotate-180 group-hover:-translate-x-1' : 'group-hover:translate-x-1'}`} />
    </button>
);

const HRModule: React.FC<HRModuleProps> = ({ employees, records, lang, systemSettings, setActiveTab }) => {
    const t = translations[lang].hrModule;
    const sideT = translations[lang].sidebar;
    const isRTL = lang === 'ar';
    const { showToast } = useToast();
    
    const [aiInsight, setAiInsight] = useState('');
    const [isLoadingAi, setIsLoadingAi] = useState(false);

    const hrStats = useMemo(() => {
        const today = new Date().toISOString().split('T')[0];
        const todayRecords = records.filter(r => r.date === today);
        const onLeave = todayRecords.filter(r => 
            r.status === AttendanceStatus.CASUAL || 
            r.status === AttendanceStatus.SICK || 
            r.status === AttendanceStatus.VACATION
        ).length;
        
        const departments = new Set(employees.map(e => e.department));

        return {
            totalEmployees: employees.length,
            onLeaveToday: onLeave,
            activeDepartments: departments.size
        };
    }, [employees, records]);

    const handleGenerateInsight = async () => {
        setIsLoadingAi(true);
        setAiInsight('');
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const prompt = `As an expert HR analyst, review the following data for the Unified Qatari Insurance Bureau and provide a concise, professional summary in ${isRTL ? 'Arabic' : 'English'}.
            - Total Employees: ${hrStats.totalEmployees}
            - Employees on Leave Today: ${hrStats.onLeaveToday}
            - Number of Departments: ${hrStats.activeDepartments}
            Highlight one positive trend and one area for attention. Format the output as a single paragraph.`;

            const response = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: prompt,
            });
            
            setAiInsight(response.text || (isRTL ? 'لم يتم توليد رؤى.' : 'No insights generated.'));
        } catch (error: any) {
            showToast(isRTL ? 'خطأ في الاتصال بالذكاء الاصطناعي' : 'AI connection error', 'error');
        } finally {
            setIsLoadingAi(false);
        }
    };

    // المجموعات المنظمة للنماذج لضمان عدم اختفاء أي منها
    const employeeForms = [
        { id: 'casualLeave', label: sideT.casualLeave, icon: <Slash size={16} className="text-orange-500" /> },
        { id: 'annualLeave', label: sideT.annualLeave, icon: <Plane size={16} className="text-sky-500" /> },
        { id: 'workResumption', label: sideT.workResumption, icon: <FileCheck size={16} className="text-emerald-500" /> },
        { id: 'paymentVoucher', label: sideT.paymentVoucher, icon: <Banknote size={16} className="text-indigo-400" /> },
        { id: 'billsDue', label: sideT.billsDue, icon: <FileText size={16} className="text-rose-500" /> },
        { id: 'overtimeForm', label: sideT.overtimeForm, icon: <Clock size={16} className="text-indigo-500" /> },
        { id: 'overtimeHours', label: sideT.overtimeHours, icon: <Clock size={16} className="text-blue-500" /> },
    ];

    const workforceActions = [
        { id: 'employees', label: sideT.employees, icon: <Users size={16} className="text-blue-500" /> },
        { id: 'attendance', label: sideT.attendance, icon: <UserCheck size={16} className="text-indigo-500" /> },
        { id: 'credentialForm', label: sideT.credentialForm, icon: <KeyRound size={16} className="text-purple-500" /> },
        { id: 'monthlyShift', label: sideT.monthlyShift, icon: <Clock size={16} className="text-amber-500" /> },
    ];

    const reportActions = [
        { id: 'monthlyReport', label: sideT.monthlyReport, icon: <ListChecks size={16} className="text-slate-500" /> },
        { id: 'employeePerformance', label: sideT.employeePerformance, icon: <TrendingUp size={16} className="text-emerald-500" /> },
        { id: 'employeeAppraisal', label: sideT.employeeAppraisal, icon: <Award size={16} className="text-amber-500" /> },
        { id: 'insights', label: sideT.insights, icon: <Sparkles size={16} className="text-indigo-500" /> },
        { id: 'emailGenerator', label: sideT.emailGenerator, icon: <MailPlus size={16} className="text-rose-500" /> },
    ];
    
    return (
        <div className="space-y-10 animate-fade-in pb-10" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row justify-between items-center gap-6">
                <div className="flex items-center gap-6">
                    <div className="w-20 h-20 bg-rose-500 rounded-3xl flex items-center justify-center text-white shadow-xl shadow-rose-500/20">
                        <Briefcase size={40} />
                    </div>
                    <div>
                        <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
                        <p className="text-slate-500 font-medium">{t.subtitle}</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <StatCard title={t.totalEmployees} value={hrStats.totalEmployees} icon={<Users size={28}/>} colorClass="text-indigo-600" subtext="Active Directory" />
                <StatCard title={t.onLeaveToday} value={hrStats.onLeaveToday} icon={<CalendarOff size={28}/>} colorClass="text-amber-600" subtext="Current Exceptions" />
                <StatCard title={t.activeDepartments} value={hrStats.activeDepartments} icon={<Building size={28}/>} colorClass="text-emerald-600" subtext="Operational Units" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* العمود الجانبي للنماذج الموظفين */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm">
                        <h3 className="font-black text-slate-800 dark:text-white mb-4 px-2 flex items-center gap-2 text-sm uppercase tracking-wider">
                            <FileSignature size={16} className="text-indigo-500" /> 
                            {t.employeeForms}
                        </h3>
                        <div className="space-y-2">
                            {employeeForms.map(form => <ActionButton key={form.id} label={form.label} icon={form.icon} onClick={() => setActiveTab(form.id)} isRTL={isRTL} />)}
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm">
                        <h3 className="font-black text-slate-800 dark:text-white mb-4 px-2 flex items-center gap-2 text-sm uppercase tracking-wider">
                            <ShieldCheck size={16} className="text-emerald-500" /> 
                            {t.workforceManagement}
                        </h3>
                        <div className="space-y-2">
                            {workforceActions.map(action => <ActionButton key={action.id} label={action.label} icon={action.icon} onClick={() => setActiveTab(action.id)} isRTL={isRTL} />)}
                        </div>
                    </div>
                </div>

                {/* المحتوى الرئيسي (الرؤى والتقارير) */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm">
                        <h3 className="font-black text-slate-800 dark:text-white mb-4 px-2 flex items-center gap-2 text-sm uppercase tracking-wider">
                            <BarChart3 size={16} className="text-amber-500" /> 
                            {t.reportsAnalytics}
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {reportActions.map(action => <ActionButton key={action.id} label={action.label} icon={action.icon} onClick={() => setActiveTab(action.id)} isRTL={isRTL} />)}
                        </div>
                    </div>

                    <div className="bg-gradient-to-br from-indigo-600 to-violet-700 p-8 rounded-[40px] text-white shadow-2xl shadow-indigo-600/20 flex flex-col items-center text-center relative overflow-hidden">
                        <Sparkles size={120} className="absolute -right-10 -bottom-10 opacity-10 rotate-12" />
                        <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mb-4 border border-white/20 relative z-10">
                            <Sparkles size={32} />
                        </div>
                        <h3 className="text-2xl font-black relative z-10">{t.aiInsightTitle}</h3>
                        <button 
                            onClick={handleGenerateInsight}
                            disabled={isLoadingAi}
                            className="mt-6 bg-white text-indigo-700 px-8 py-3 rounded-2xl font-black shadow-xl flex items-center gap-2 hover:scale-105 active:scale-95 transition-all disabled:opacity-70 relative z-10"
                        >
                            {isLoadingAi ? <Loader2 size={20} className="animate-spin" /> : <TrendingUp size={20} />}
                            <span>{isLoadingAi ? (isRTL ? 'جاري التحليل...' : 'Analyzing...') : t.generateAiInsight}</span>
                        </button>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm min-h-[200px] flex items-center justify-center relative">
                        {isLoadingAi ? (
                            <Loader2 size={32} className="animate-spin text-indigo-500" />
                        ) : aiInsight ? (
                            <div className="text-center animate-in fade-in slide-in-from-bottom-4">
                                <Quote size={40} className="text-indigo-100 dark:text-indigo-900/40 mx-auto mb-4" />
                                <p className="text-lg font-bold text-slate-700 dark:text-slate-300 leading-relaxed italic px-4">{aiInsight}</p>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-3 opacity-30">
                                <Sparkles size={48} className="text-slate-300" />
                                <p className="text-slate-400 font-bold">{isRTL ? 'ستظهر الرؤى والتحليلات هنا.' : 'Insights will appear here.'}</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default HRModule;
