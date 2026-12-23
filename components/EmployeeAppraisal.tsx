
import React, { useState, useEffect } from 'react';
import { Employee, SystemSettings } from '../types';
import { translations } from '../utils/translations';
import { Printer, Sparkles, Award, TrendingUp, Medal, CalendarDays, Quote, Loader2, Calendar } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { GoogleGenAI } from "@google/genai";

interface EmployeeAppraisalProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  systemSettings: SystemSettings;
}

type CertType = 'evaluation' | 'appreciation';
type PeriodType = 'monthly' | 'annual';

const SHIFT_MANAGERS_LIST = ['حسين محمد', 'محمد السباعي', 'منتصر النعيم'];

const EmployeeAppraisal: React.FC<EmployeeAppraisalProps> = ({ employees, lang, systemSettings }) => {
  const t = translations[lang].appraisal;
  const isRTL = lang === 'ar';
  
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [year, setYear] = useState(new Date().getFullYear().toString());
  const [periodType, setPeriodType] = useState<PeriodType>('monthly');
  const [loading, setLoading] = useState(false);
  const [certType, setCertType] = useState<CertType>('evaluation'); 
  const [aiFeedback, setAiFeedback] = useState('');
  const [appreciationText, setAppreciationText] = useState('');

  const [scores, setScores] = useState({
    productivity: '95%',
    volume: '200'
  });

  const handleGenerate = async () => {
    if (!selectedEmpId) return;
    setLoading(true);
    
    const emp = employees.find(e => e.id === selectedEmpId);
    if (emp) {
        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            let prompt = '';
            const periodLabel = periodType === 'monthly' ? `month of ${month}` : `full year of ${year}`;

            if (certType === 'evaluation') {
                prompt = `Generate a professional performance appraisal feedback for an employee named "${emp.name}" working as "${emp.role}". 
                Language: ${lang === 'ar' ? 'Arabic' : 'English'}.
                Context: Productivity is "${scores.productivity}" and document quantity is "${scores.volume}".
                Period: ${periodLabel}.
                Output: A single professional and encouraging paragraph (max 30 words). Keep it concise to fit a certificate.`;
            } else {
                prompt = `Write a formal and elegant certificate of appreciation text for "${emp.name}" for their outstanding dedication and hard work during the ${periodLabel}.
                Language: ${lang === 'ar' ? 'Arabic' : 'English'}.
                Tone: Official, appreciative, and inspiring.
                Output: A single rich paragraph (approx 40 words) suitable for a certificate body.`;
            }
            
            const result = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: prompt,
            });

            if (certType === 'evaluation') {
                setAiFeedback(result.text || '');
            } else {
                setAppreciationText(result.text || '');
            }

        } catch (error) {
            console.error("AI Error", error);
            if (certType === 'evaluation') {
                setAiFeedback(isRTL ? "أداء متميز يعكس الالتزام والدقة في العمل." : "Outstanding performance reflecting commitment.");
            } else {
                setAppreciationText(isRTL ? "نتقدم لكم بجزيل الشكر والعرفان على جهودكم المتميزة وتفانيكم في العمل، متمنين لكم دوام التوفيق والنجاح." : "We extend our sincere thanks and gratitude for your outstanding efforts and dedication.");
            }
        }
    }
    setLoading(false);
  };

  const selectedEmp = employees.find(e => e.id === selectedEmpId);

  return (
    <div className="space-y-8 animate-fade-in pb-20" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Enhanced Luxury Controls - Hidden on Print */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-6 print:hidden">
         <div className="flex items-center gap-4 w-full xl:w-auto">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg transition-all ${certType === 'evaluation' ? 'bg-amber-50 text-white' : 'bg-indigo-600 text-white'}`}>
                {certType === 'evaluation' ? <Award size={32} /> : <Medal size={32} />}
            </div>
            <div>
               <h2 className="text-2xl font-black text-slate-800 dark:text-white leading-tight">
                   {certType === 'evaluation' ? (isRTL ? 'تقييم الأداء الاحترافي' : 'Performance Evaluation') : (isRTL ? 'شهادة شكر وتقدير' : 'Certificate of Appreciation')}
               </h2>
               <div className="flex items-center gap-2 mt-1">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                    <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">{isRTL ? 'نظام التقييم الذكي' : 'Smart Appraisal Node'}</p>
               </div>
            </div>
         </div>
         
         <div className="flex flex-wrap items-center gap-4 w-full xl:w-auto justify-end">
            
            {/* Period Type Toggle (Monthly / Annual) */}
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-inner">
                <button 
                    onClick={() => setPeriodType('monthly')} 
                    className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${periodType === 'monthly' ? 'bg-white text-indigo-600 shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    <Calendar size={14} /> {isRTL ? 'تقييم شهري' : 'Monthly'}
                </button>
                <button 
                    onClick={() => setPeriodType('annual')} 
                    className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${periodType === 'annual' ? 'bg-white text-amber-600 shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
                >
                    <TrendingUp size={14} /> {isRTL ? 'تقييم سنوي' : 'Annual'}
                </button>
            </div>

            {/* Date Picker Switcher */}
            <div className="flex items-center bg-slate-50 dark:bg-slate-800 px-4 py-2 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                <CalendarDays size={18} className="text-indigo-500 ml-2" />
                {periodType === 'monthly' ? (
                    <input 
                        type="month" 
                        value={month} 
                        onChange={(e) => setMonth(e.target.value)} 
                        className="bg-transparent font-black text-sm outline-none text-slate-700 dark:text-white"
                    />
                ) : (
                    <select 
                        value={year} 
                        onChange={(e) => setYear(e.target.value)} 
                        className="bg-transparent font-black text-sm outline-none text-slate-700 dark:text-white"
                    >
                        {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                )}
            </div>

            {certType === 'evaluation' && (
                <div className="flex gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 animate-in slide-in-from-top-2">
                    <div className="flex flex-col px-2">
                        <span className="text-[9px] font-black text-slate-400 uppercase">{isRTL ? 'الوثائق' : 'Docs'}</span>
                        <input type="text" value={scores.volume} onChange={(e) => setScores({...scores, volume: e.target.value})} className="bg-white dark:bg-slate-900 border-none rounded-lg w-20 text-center font-black text-indigo-600 outline-none h-8 text-sm" />
                    </div>
                    <div className="w-px h-8 bg-slate-200 dark:bg-slate-700 self-center"></div>
                    <div className="flex flex-col px-2">
                        <span className="text-[9px] font-black text-slate-400 uppercase">{isRTL ? 'الإنتاجية' : 'Prod'}</span>
                        <input type="text" value={scores.productivity} onChange={(e) => setScores({...scores, productivity: e.target.value})} className="bg-white dark:bg-slate-900 border-none rounded-lg w-20 text-center font-black text-indigo-600 outline-none h-8 text-sm" />
                    </div>
                </div>
            )}

            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
                <button onClick={() => setCertType('evaluation')} className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${certType === 'evaluation' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{isRTL ? 'تقييم' : 'Eval'}</button>
                <button onClick={() => setCertType('appreciation')} className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${certType === 'appreciation' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{isRTL ? 'شكر' : 'Appr'}</button>
            </div>

            <select value={selectedEmpId} onChange={(e) => setSelectedEmpId(e.target.value)} className="bg-slate-50 dark:bg-slate-800 border-none rounded-2xl px-6 py-2.5 font-bold text-slate-700 dark:text-white outline-none focus:ring-4 focus:ring-indigo-500/10 text-sm min-w-[200px] shadow-sm">
               <option value="">{t.selectEmployee}</option>
               {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            
            <button onClick={handleGenerate} disabled={!selectedEmpId || loading} className={`text-white px-8 py-3 rounded-2xl font-black flex items-center gap-2 transition-all shadow-xl disabled:opacity-50 disabled:cursor-not-allowed transform active:scale-95 ${certType === 'evaluation' ? 'bg-amber-500 hover:bg-amber-600' : 'bg-indigo-600 hover:bg-indigo-700'}`}>
               {loading ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} />}
               <span className="text-sm">{isRTL ? 'توليد المحتوى' : 'Generate Content'}</span>
            </button>
            
            <button onClick={() => printElement('printable-appraisal', 'portrait')} className="bg-slate-900 text-white px-6 py-3 rounded-2xl font-black flex items-center gap-2 shadow-xl hover:bg-black transition-all transform active:scale-95">
               <Printer size={20} />
               <span className="text-sm">{t.printReport}</span>
            </button>
         </div>
      </div>

      <div className="bg-slate-200/50 dark:bg-slate-950 p-6 md:p-10 rounded-[40px] shadow-inner flex justify-center overflow-x-auto min-h-[900px]">
         <div id="printable-appraisal" className="bg-[#fffdf5] text-slate-900 shadow-2xl relative box-border overflow-hidden transition-colors duration-500 border-[1px] border-amber-200 flex flex-col justify-between" style={{ width: '210mm', height: '296mm', maxHeight: '296mm', fontFamily: "'Cairo', 'Inter', sans-serif" }} dir="rtl">
            
            <style>{`
                @media print {
                    @page { size: A4 portrait; margin: 0; }
                    body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                    #printable-appraisal { 
                        width: 210mm !important; 
                        height: 296mm !important; 
                        max-height: 296mm !important; 
                        margin: 0 !important; 
                        page-break-after: always;
                        overflow: hidden !important;
                    }
                }
            `}</style>

            <div className={`absolute inset-3 border-[6px] border-double pointer-events-none rounded-sm transition-colors duration-500 ${certType === 'evaluation' ? 'border-[#b8860b]' : 'border-indigo-900'}`}></div>
            <div className={`absolute inset-8 border-[1px] pointer-events-none rounded-sm opacity-30 transition-colors duration-500 ${certType === 'evaluation' ? 'border-[#b8860b]' : 'border-indigo-900'}`}></div>
            
            <div className="relative z-10 flex flex-col h-full px-12 py-10 justify-between">
               
               <div className="flex justify-between items-start">
                  <div className="text-right">
                     <h1 className={`text-2xl font-black transition-colors ${certType === 'evaluation' ? 'text-[#8b7b2a]' : 'text-indigo-950'}`}>{systemSettings.companyNameAr}</h1>
                     <p className={`${certType === 'evaluation' ? 'text-[#b8860b]' : 'text-indigo-700'} font-black mt-1 text-xs uppercase tracking-widest`}>{systemSettings.branchNameAr}</p>
                  </div>
                  
                  <div className="text-center pt-2 flex flex-col items-center">
                     <h2 className={`text-5xl font-amiri font-black mb-1 drop-shadow-sm transition-colors ${certType === 'evaluation' ? 'text-[#8b7b2a]' : 'text-indigo-900'}`}>
                         {certType === 'evaluation' ? 'شهادة تقييم أداء' : 'شهادة شكر وتقدير'}
                     </h2>
                     <div className={`h-[3px] w-48 bg-gradient-to-r from-transparent via-[${certType === 'evaluation' ? '#b8860b' : '#312e81'}] to-transparent mb-1 rounded-full opacity-70`}></div>
                     <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.5em]">Official Bureau Certification</p>
                  </div>

                  <div className="text-left">
                     <h1 className={`text-lg font-black font-sans transition-colors ${certType === 'evaluation' ? 'text-[#8b7b2a]' : 'text-indigo-950'}`}>{systemSettings.companyNameEn}</h1>
                     <p className={`${certType === 'evaluation' ? 'text-[#b8860b]' : 'text-indigo-700'} font-bold mt-1 text-[8px] uppercase tracking-tighter`}>{systemSettings.branchNameEn}</p>
                  </div>
               </div>

               <div className="flex-1 flex flex-col items-center text-center justify-center space-y-6">
                  
                  {certType === 'evaluation' ? (
                      <>
                        <div className="space-y-4 w-full">
                            <p className="text-2xl text-slate-600 font-medium font-amiri">تشهد إدارة المكتب بأن الموظف</p>
                            <div className="relative inline-block w-full">
                                <h1 className="text-6xl font-black text-slate-800 font-amiri leading-normal border-b-[3px] border-[#eec858]/40 pb-2 w-full">
                                    {selectedEmp ? selectedEmp.name : "..................................."}
                                </h1>
                            </div>
                            <p className="text-xl text-slate-500 font-medium font-amiri">
                                قد أتم فترة العمل <span className="font-black text-slate-800">{periodType === 'monthly' ? 'عن شهر' : 'عن عام'}</span> 
                                <span className="font-black text-[#b8860b] text-2xl px-2 font-sans" dir="ltr">
                                    {periodType === 'monthly' ? month : year}
                                </span> 
                                بكفاءة وتميز مهني عالي.
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-8 w-full max-w-xl mx-auto my-4">
                            <div className="border-[2px] border-[#eec858]/30 p-6 rounded-[24px] flex flex-col items-center justify-center">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">كمية الوثائق</p>
                                <p className="text-5xl font-black text-[#b8860b] font-sans">{scores.volume}</p>
                            </div>
                            <div className="border-[2px] border-[#eec858]/30 p-6 rounded-[24px] flex flex-col items-center justify-center">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">الإنتاجية</p>
                                <p className="text-5xl font-black text-[#b8860b] font-sans">{scores.productivity}</p>
                            </div>
                        </div>

                        {aiFeedback && (
                            <div className="w-full max-w-3xl border-r-[6px] border-[#daa520] p-6 text-right rounded-r-2xl italic bg-white/50">
                                <Quote size={32} className="text-[#eec858] opacity-30 rotate-180 mb-2" />
                                <p className="text-xl font-bold text-slate-700 leading-relaxed font-amiri">
                                {aiFeedback}
                                </p>
                            </div>
                        )}
                      </>
                  ) : (
                      <>
                        <div className="mt-8 space-y-8 w-full px-8">
                            <p className="text-3xl text-slate-700 font-medium font-amiri">تتقدم إدارة المكتب بخالص الشكر والتقدير إلى الموظف</p>
                            <div className="relative inline-block w-full">
                                <h1 className="text-7xl font-black text-indigo-900 font-amiri py-6 border-b-[3px] border-indigo-200">
                                    {selectedEmp ? selectedEmp.name : "..................................."}
                                </h1>
                            </div>
                            <div className="w-full max-w-4xl mx-auto mt-8 bg-white/40 p-8 rounded-[40px] border-[1px] border-indigo-100">
                                <p className="text-2xl leading-loose font-amiri text-slate-800 text-center font-bold">
                                    {appreciationText || "اكتب نص التقدير هنا..."}
                                </p>
                            </div>
                        </div>
                      </>
                  )}

               </div>

               <footer className="w-full max-w-5xl mx-auto px-6 pb-6">
                  <div className="flex justify-between items-start mb-8 px-8">
                      <div className="text-center w-64">
                          <p className="font-black text-xl text-slate-900 mb-2 font-amiri">المدير العام</p>
                          <p className="font-bold text-[8px] text-slate-400 mb-6 tracking-[0.3em] uppercase font-sans">Authorized Approval</p>
                          <div className="border-b-[2px] border-slate-900 border-dotted w-full h-1 opacity-20"></div>
                      </div>
                      <div className="text-center w-64">
                          <p className="font-black text-xl text-slate-900 mb-2 font-amiri">مدير الشؤون الإدارية</p>
                          <p className="font-bold text-[8px] text-slate-400 mb-6 tracking-[0.3em] uppercase font-sans">Official Signature</p>
                          <div className="border-b-[2px] border-slate-900 border-dotted w-full h-1 opacity-20"></div>
                      </div>
                  </div>
                  
                  <div className="flex justify-between items-end gap-4 pt-4 border-t-[1px] border-slate-200">
                      {SHIFT_MANAGERS_LIST.map((name, i) => (
                          <div key={i} className="text-center flex-1">
                              <p className={`font-black text-[8px] uppercase tracking-[0.2em] mb-2 transition-colors ${certType === 'evaluation' ? 'text-[#8b7b2a]' : 'text-indigo-800'}`}>مسئول الشفت</p>
                              <p className={`font-amiri text-lg text-slate-900 font-black whitespace-nowrap`}>
                                  {name}
                              </p>
                          </div>
                      ))}
                  </div>
               </footer>

            </div>
         </div>
      </div>
    </div>
  );
};

export default EmployeeAppraisal;
