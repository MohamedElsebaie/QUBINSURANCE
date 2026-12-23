
import React, { useState, useEffect, useMemo } from 'react';
import { db, auth } from '../firebaseConfig';
import { collection, query, onSnapshot, QuerySnapshot, DocumentData } from "firebase/firestore";
import { GoogleGenAI } from "@google/genai";
import { ShieldAlert, RefreshCw, CheckCircle2, Bot, BrainCircuit, Calculator, Volume2 } from 'lucide-react';
import { UserAccount } from '../types';
import useAppStore from '../store/useAppStore';
import { isQuotaError } from '../services/geminiService';

interface SmartAuditorProps {
  lang: 'en' | 'ar';
  user: UserAccount;
}

const SmartAuditor: React.FC<SmartAuditorProps> = ({ lang, user }) => {
  const isRTL = lang === 'ar';
  const executeAgentPrompt = useAppStore(state => state.executeAgentPrompt);
  
  const [isLoading, setIsLoading] = useState(false);
  const [auditDate, setAuditDate] = useState(new Date().toISOString().split('T')[0]);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  
  const [wordRecords, setWordRecords] = useState<any[]>([]);
  const [savedDocs, setSavedDocs] = useState<any[]>([]);

  useEffect(() => {
    if (user.isOfflineMode || !auth.currentUser) return;

    const unsubWord = onSnapshot(collection(db, "word_analysis_records"), (s: QuerySnapshot<DocumentData>) => {
        setWordRecords(s.docs.map(d => d.data()));
    }, (err) => { if (err.code !== 'permission-denied') console.error(err); });

    const unsubDocs = onSnapshot(collection(db, "archived_documents"), (s: QuerySnapshot<DocumentData>) => {
        setSavedDocs(s.docs.map(d => d.data()));
    }, (err) => { if (err.code !== 'permission-denied') console.error(err); });

    return () => { unsubWord(); unsubDocs(); };
  }, [user.isOfflineMode, auth.currentUser]);

  const dataToAudit = useMemo(() => {
    const targetDate = auditDate;
    const dayWordRecords = wordRecords.filter(r => r.fileDate === targetDate);
    const dayReceipt = savedDocs.find(d => d.type === 'MoneyReceiptForm' && d.data?.date === targetDate);
    const dayFinal = savedDocs.find(d => d.type === 'FinalDailyAmount' && d.data?.date === targetDate);

    return {
        date: targetDate,
        totalFromWordAnalysis: dayWordRecords.reduce((s, r) => s + r.totalAmount, 0),
        receiptTotal: dayReceipt?.data?.atmWithdrawal ? parseFloat(dayReceipt.data.atmWithdrawal) + 0 : 0, 
        finalClosingSystemTotal: dayFinal?.data?.systemTotal || 0,
        finalClosingEmployeeTotal: dayFinal?.data?.rows?.reduce((s: number, r: any) => s + (parseFloat(r.calculated) || 0), 0) || 0,
        employeeCountInWord: dayWordRecords.length
    };
  }, [wordRecords, savedDocs, auditDate]);

  const handleRunAudit = async () => {
    setIsLoading(true);
    const diff = Math.abs(dataToAudit.totalFromWordAnalysis - dataToAudit.finalClosingEmployeeTotal);
    const hasDiscrepancy = diff > 0.01;

    const generateLocalAudit = () => {
        if (hasDiscrepancy) {
            return isRTL 
              ? `⚠️ ALERT (تنبيه تدقيق مالي): يوجد فارق غير مطابق قدره ${diff.toLocaleString()} ريال قطري بين إجمالي تقارير الوورد (${dataToAudit.totalFromWordAnalysis.toLocaleString()} ريال) وإجمالي إغلاق الموظفين (${dataToAudit.finalClosingEmployeeTotal.toLocaleString()} ريال) لتاريخ ${dataToAudit.date}. يرجى مراجعة قيود الصندوق.`
              : `⚠️ ALERT (Audit Discrepancy): A variance of ${diff.toLocaleString()} QAR was identified between Word reports total (${dataToAudit.totalFromWordAnalysis.toLocaleString()}) and final closing total (${dataToAudit.finalClosingEmployeeTotal.toLocaleString()}) for date ${dataToAudit.date}.`;
        } else {
            return isRTL 
              ? `✅ CLEAR (تدقيق مالي سليم): تطابق مالي تام بنسبة 100% بين إجمالي تقارير الوورد (${dataToAudit.totalFromWordAnalysis.toLocaleString()} ريال) وإجمالي الإغلاق المالي (${dataToAudit.finalClosingEmployeeTotal.toLocaleString()} ريال) لتاريخ ${dataToAudit.date}. لا توجد أي فروقات محاسبية.`
              : `✅ CLEAR (Audit Verified): 100% exact match between Word reports total (${dataToAudit.totalFromWordAnalysis.toLocaleString()} QAR) and closing total (${dataToAudit.finalClosingEmployeeTotal.toLocaleString()} QAR) for ${dataToAudit.date}.`;
        }
    };

    try {
        const ai = new GoogleGenAI({});
        const prompt = `You are an expert Senior Auditor. Audit date: ${dataToAudit.date}.
        Discrepancy Check: Word Reports (${dataToAudit.totalFromWordAnalysis}) vs Final Closing Sum (${dataToAudit.finalClosingEmployeeTotal}).
        Task: Provide a very brief audit summary in ${isRTL ? 'Arabic' : 'English'}.
        If there is a difference, start with "ALERT". If perfect, start with "CLEAR".`;

        const res = await ai.models.generateContent({ model: 'gemini-3.7-flash', contents: prompt });
        const analysisText = res.text || generateLocalAudit();
        setAiAnalysis(analysisText);

        if (analysisText.includes("ALERT") || analysisText.includes("تنبيه")) {
            await executeAgentPrompt(`نبهني صوتياً بوجود خطأ في التدقيق المالي لليوم: ${analysisText}`);
        } else {
            await executeAgentPrompt(`أخبرني صوتياً أن التدقيق المالي سليم تماماً لليوم`);
        }
    } catch (error: any) {
        const fallbackText = generateLocalAudit();
        setAiAnalysis(fallbackText);
        if (hasDiscrepancy) {
            await executeAgentPrompt(`نبهني صوتياً بوجود خطأ في التدقيق المالي لليوم: ${fallbackText}`);
        } else {
            await executeAgentPrompt(`أخبرني صوتياً أن التدقيق المالي سليم تماماً لليوم`);
        }
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="bg-gradient-to-br from-slate-900 to-indigo-900 p-8 rounded-[40px] text-white relative overflow-hidden shadow-2xl">
            <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
                <div className="flex items-center gap-6">
                    <div className="w-20 h-20 bg-white/10 backdrop-blur-xl rounded-[28px] flex items-center justify-center border border-white/20">
                        <ShieldAlert size={40} className="text-amber-400" />
                    </div>
                    <div>
                        <h2 className="text-3xl font-black tracking-tight">{isRTL ? 'المدقق المالي الذكي' : 'Smart AI Auditor'}</h2>
                        <p className="text-indigo-200/70 font-medium">{isRTL ? 'نظام الرقابة الصوتية والتقنية الموحد' : 'Unified Voice & Tech Audit System'}</p>
                    </div>
                </div>
                <div className="flex items-center gap-3 bg-white/10 p-2 rounded-[24px] border border-white/10 backdrop-blur-md">
                    <input type="date" value={auditDate} onChange={e => setAuditDate(e.target.value)} className="bg-transparent border-none outline-none font-black font-sans px-4 py-2" />
                    <button onClick={handleRunAudit} disabled={isLoading} className="bg-amber-400 hover:bg-amber-500 text-slate-900 px-8 py-3 rounded-2xl font-black flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50">
                        {isLoading ? <RefreshCw className="animate-spin" /> : <BrainCircuit size={20} />}
                        <span>{isRTL ? 'بدء التدقيق' : 'Run Audit'}</span>
                    </button>
                </div>
            </div>
            <div className="absolute -bottom-12 -left-12 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl"></div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 space-y-4">
                <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                    <h3 className="font-black text-slate-400 uppercase text-[10px] tracking-widest mb-4">{isRTL ? 'البيانات المكتشفة' : 'Detected Streams'}</h3>
                    <div className="space-y-3">
                        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                            <span className="text-sm font-bold text-slate-600">{isRTL ? 'إجمالي التقارير' : 'Reports Sum'}</span>
                            <span className="font-black text-indigo-600 font-sans">{dataToAudit.totalFromWordAnalysis.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                            <span className="text-sm font-bold text-slate-600">{isRTL ? 'إجمالي الإغلاق' : 'Closing Sum'}</span>
                            <span className="font-black text-emerald-600 font-sans">{dataToAudit.finalClosingEmployeeTotal.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
                
                <div className="bg-indigo-600 p-6 rounded-3xl text-white shadow-xl shadow-indigo-600/20">
                    <div className="flex items-center gap-3 mb-2">
                        <Volume2 size={24} />
                        <span className="font-black text-lg">{isRTL ? 'التنبيه الصوتي' : 'Voice Alert'}</span>
                    </div>
                    <p className="text-xs font-medium text-indigo-100 leading-relaxed">
                        {isRTL 
                        ? 'عند انتهاء التدقيق، سيقوم المساعد الذكي بالتحدث إليك وإخبارك بالنتيجة فوراً لتوفير وقتك.' 
                        : 'Once audit completes, the AI Copilot will speak the results to you instantly to save time.'}
                    </p>
                </div>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-[32px] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden min-h-[400px] flex flex-col">
                <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
                    <h3 className="font-black text-slate-800 dark:text-white">{isRTL ? 'نتائج التدقيق والتحليل' : 'Audit Findings'}</h3>
                    {aiAnalysis && <CheckCircle2 className="text-emerald-500" size={24} />}
                </div>
                <div className="flex-1 p-8">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center h-full gap-4 text-slate-400">
                            <RefreshCw className="animate-spin" size={48} />
                            <p className="font-bold">{isRTL ? 'جاري مطابقة الأرقام...' : 'Matching digits...'}</p>
                        </div>
                    ) : aiAnalysis ? (
                        <div className="prose dark:prose-invert max-w-none animate-in fade-in">
                            {aiAnalysis.split('\n').map((line, i) => (
                                <p key={i} className="mb-2 font-bold text-slate-700 dark:text-slate-300">{line}</p>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full gap-4 opacity-30">
                            <Bot size={80} className="text-slate-300" />
                            <p className="font-black text-xl text-slate-400 uppercase">{isRTL ? 'اضغط للبدء' : 'Press to start'}</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    </div>
  );
};

export default SmartAuditor;
