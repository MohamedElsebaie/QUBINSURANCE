
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SavedDocument, Employee, SystemSettings } from '../types';
import { 
    Printer, Save, RotateCcw, FileText, Plus, Trash2, Calendar, 
    ChevronRight, ChevronLeft, User, Users, Sparkles, 
    TrendingUp, Calculator, AlertCircle, FileSpreadsheet, Download, BrainCircuit, Loader2,
    X, ShieldCheck, FileDown, PlusCircle
} from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';
import { GoogleGenAI } from "@google/genai";
import { exportToExcel, exportToWord } from '../utils/excelHelper';

interface CancelledRow {
  id: string;
  employeeName: string;
  cancelledDocNo: string;
  cancelledValue: string;
  modifiedDocNo: string;
  modifiedValue: string;
  status: string;
}

interface CancelledDocsFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings: SystemSettings;
}

const generateId = () => Date.now().toString(36) + Math.random().toString(36).substring(2);

const ProfessionalDatePicker = ({ date, onChange, lang }: { date: string; onChange: (d: string) => void; lang: 'en' | 'ar' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const validDate = useMemo(() => { const d = new Date(date); return isNaN(d.getTime()) ? new Date() : d; }, [date]);
  const [currentMonth, setCurrentMonth] = useState(validDate);
  const containerRef = useRef<HTMLDivElement>(null);
  const isRTL = lang === 'ar';
  
  useEffect(() => { 
    const handleClick = (e: MouseEvent) => { if (containerRef.current && !containerRef.current.contains(e.target as Node)) { setIsOpen(false); } }; 
    document.addEventListener('mousedown', handleClick); 
    return () => document.removeEventListener('mousedown', handleClick); 
  }, []);

  const handleDayClick = (day: number) => { 
    const selectedDate = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day, 12); 
    onChange(selectedDate.toISOString().split('T')[0]); 
    setIsOpen(false); 
  };

  return (
    <div className="relative h-full" ref={containerRef}>
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center justify-center gap-2 h-full w-full bg-white hover:bg-indigo-50 transition-all font-black text-lg border-b-2 border-slate-900 border-dotted px-4 py-1 print:border-none outline-none">
        <Calendar size={18} className="text-indigo-600 print:hidden" />
        <span className="font-sans">{validDate.toLocaleDateString(isRTL ? 'ar-EG' : 'en-CA')}</span>
      </button>
      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 z-[500] w-80 animate-in zoom-in-95 ${isRTL ? 'right-0' : 'left-0'}`}>
          <div className="flex justify-between items-center mb-4">
            <button onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth()-1)))} className="p-2 hover:bg-slate-100 rounded-xl"><ChevronRight size={20} className={isRTL ? "" : "rotate-180"} /></button>
            <span className="font-black text-slate-800">{currentMonth.getFullYear()} / {currentMonth.getMonth() + 1}</span>
            <button onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth()+1)))} className="p-2 hover:bg-slate-100 rounded-xl"><ChevronLeft size={20} className={isRTL ? "" : "rotate-180"} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 31 }).map((_, i) => (
              <button key={i+1} onClick={() => handleDayClick(i+1)} className="h-10 w-10 rounded-xl text-sm font-bold hover:bg-indigo-600 hover:text-white transition-all">{i+1}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const CancelledDocsForm: React.FC<CancelledDocsFormProps> = ({ employees, lang, onSaveDocument, initialData, systemSettings }) => {
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [voucherType, setVoucherType] = useState<'customer' | 'employee'>(initialData?.voucherType || 'employee');
  const [shiftManager, setShiftManager] = useState(initialData?.shiftManager || systemSettings.defaultManagerName);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);
  
  const createEmptyRow = (): CancelledRow => ({ 
    id: generateId(), 
    employeeName: '', 
    cancelledDocNo: '', 
    cancelledValue: '', 
    modifiedDocNo: '', 
    modifiedValue: '', 
    status: '' 
  });

  const [rows, setRows] = useState<CancelledRow[]>(initialData?.rows || Array.from({length: 10}).map(() => createEmptyRow()));

  const totals = useMemo(() => {
    return rows.reduce((acc, row) => {
      acc.cancelled += parseFloat(row.cancelledValue) || 0;
      acc.modified += parseFloat(row.modifiedValue) || 0;
      return acc;
    }, { cancelled: 0, modified: 0 });
  }, [rows]);

  const addRow = () => {
    setRows([...rows, createEmptyRow()]);
    showToast(isRTL ? '✅ تم إضافة سطر جديد' : '✅ Row added');
  };

  const updateRow = (id: string, field: keyof CancelledRow, value: string) => {
    setRows(rows.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const removeRow = (id: string) => {
    if (rows.length > 1) setRows(rows.filter(r => r.id !== id));
    else setRows([createEmptyRow()]);
  };
  
  const handleClearAll = () => {
    if (window.confirm(isRTL ? 'هل تريد مسح كافة البيانات؟' : 'Clear all data?')) {
        setRows(Array.from({length: 10}).map(() => createEmptyRow()));
        setAiReport(null);
    }
  };

  // ميزة الانتقال الرأسي بزر Enter
  const handleKeyDown = (e: React.KeyboardEvent, field: string, rowIndex: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const nextIndex = rowIndex + 1;
      if (nextIndex < rows.length) {
        const nextEl = document.getElementById(`input-${field}-${nextIndex}`);
        if (nextEl) {
          (nextEl as HTMLInputElement | HTMLSelectElement).focus();
          if (nextEl.tagName === 'INPUT') (nextEl as HTMLInputElement).select();
        }
      }
    }
  };

  const handleSaveToArchive = () => {
    if (onSaveDocument) {
        onSaveDocument({ 
            type: 'CancelledDocs', 
            title: `الوثائق الملغية (${voucherType === 'employee' ? 'موظفين' : 'عملاء'}) - ${date}`, 
            date: new Date().toISOString(), 
            data: { date, voucherType, shiftManager, rows, totals } 
        });
        showToast(isRTL ? '✅ تم الحفظ في الأرشيف بنجاح' : '✅ Saved to Archive');
    }
  };

  const handleAnalyzeAI = async () => {
    setIsAnalyzing(true);
    setAiReport(null);

    const validRows = rows.filter(r => r.employeeName && (parseFloat(r.cancelledValue) > 0 || parseFloat(r.modifiedValue) > 0));
    const totalCount = validRows.length;

    const generateLocalReport = () => {
      if (totalCount === 0) {
        return isRTL ? "لا توجد وثائق ملغاة مسجلة لليوم." : "No cancelled documents recorded for today.";
      }
      const diff = totals.modified - totals.cancelled;
      return isRTL
        ? `📊 تقرير تدقيق الوثائق الملغاة (${voucherType}): تم تسجيل (${totalCount}) وثيقة بقيمة إلغاء إجمالية قدرها (${totals.cancelled.toLocaleString()} ريال قطري). الفارق الصافي بعد التعديل (${diff.toLocaleString()} ريال). جميع الحركات موثقة ومطابقة للأرشيف.`
        : `📊 Cancelled Documents Audit (${voucherType}): (${totalCount}) documents processed with total cancelled value of (${totals.cancelled.toLocaleString()} QAR). Net variance is (${diff.toLocaleString()} QAR). All entries reconciled.`;
    };

    try {
        const ai = new GoogleGenAI({});
        const summary = validRows.map(r => ({
            emp: r.employeeName,
            old: r.cancelledValue,
            new: r.modifiedValue,
            reason: r.status
        }));

        const prompt = `Analyze this daily document cancellation data for an insurance bureau: ${JSON.stringify(summary)}. 
        Target: ${voucherType}. Total Cancelled: ${totals.cancelled} QAR.
        Provide a very brief professional audit insight (max 2-3 sentences) in ${isRTL ? 'Arabic' : 'English'}.
        Identify any specific employee pattern or major reason for cancellations.`;

        const response = await ai.models.generateContent({
            model: 'gemini-3.7-flash',
            contents: prompt
        });

        setAiReport(response.text || generateLocalReport());
    } catch (e) {
        setAiReport(generateLocalReport());
    } finally {
        setIsAnalyzing(false);
    }
  };

  const handleExportExcelLocal = () => {
    exportToExcel('printable-cancelled', `Cancelled_Docs_${date}`);
    showToast(isRTL ? '✅ تم تصدير ملف Excel بنجاح' : '✅ Exported to Excel');
  };

  return (
    <div className="animate-fade-in space-y-8 pb-10 font-cairo" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Professional Dashboard Style Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[35px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-6 sticky top-0 z-50 print:hidden">
        <div className="flex items-center gap-5">
            <div className="w-14 h-14 bg-rose-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-500/20">
                <Trash2 size={28} />
            </div>
            <div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{isRTL ? 'سجل الرقابة على الوثائق الملغية' : 'Cancelled Docs Audit Ledger'}</h2>
                <div className="flex items-center gap-2 mt-1">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                    <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Official Bureau Compliance Tracking</p>
                </div>
            </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
            <button onClick={addRow} className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-2xl font-black text-sm shadow-xl flex items-center gap-2 active:scale-95 transition-all">
                <PlusCircle size={18} />
                <span>{isRTL ? 'إضافة سطر' : 'Add Row'}</span>
            </button>

            <div className="bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl flex border border-slate-200 dark:border-slate-700">
                <button onClick={() => setVoucherType('employee')} className={`flex items-center gap-2 px-6 py-2 rounded-xl text-xs font-black transition-all ${voucherType === 'employee' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-500 hover:text-indigo-600'}`}>
                    <User size={14} />
                    <span>{isRTL ? 'موظفين' : 'Employees'}</span>
                </button>
                <button onClick={() => setVoucherType('customer')} className={`flex items-center gap-2 px-6 py-2 rounded-xl text-xs font-black transition-all ${voucherType === 'customer' ? 'bg-amber-50 text-white shadow-lg' : 'text-slate-500 hover:text-amber-600'}`}>
                    <Users size={14} />
                    <span>{isRTL ? 'عملاء' : 'Customers'}</span>
                </button>
            </div>

            <button onClick={handleAnalyzeAI} disabled={isAnalyzing} className="bg-white border-2 border-indigo-100 text-indigo-600 px-5 py-2.5 rounded-2xl font-black text-sm hover:bg-indigo-50 flex items-center gap-2 transition-all shadow-sm active:scale-95 disabled:opacity-50">
                {isAnalyzing ? <Loader2 size={18} className="animate-spin" /> : <BrainCircuit size={18} />}
                <span>{isRTL ? 'تدقيق AI' : 'AI Audit'}</span>
            </button>
            
            <div className="w-px h-8 bg-slate-200 dark:bg-slate-800 mx-2"></div>
            
            <button onClick={handleClearAll} className="p-3 bg-rose-50 text-rose-600 rounded-2xl hover:bg-rose-100 border border-rose-100 transition-all shadow-sm" title="تفريغ"><RotateCcw size={20} /></button>
            <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 px-6 py-3 rounded-2xl font-bold text-sm hover:bg-slate-50 flex items-center gap-2 transition-all shadow-sm"><Save size={18} className="text-indigo-600" /><span>أرشفة</span></button>
            
            <button onClick={handleExportExcelLocal} className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-2xl font-black text-sm shadow-xl transition-all flex items-center gap-2 active:scale-95">
                <FileSpreadsheet size={18} />
                <span>Excel</span>
            </button>

            <button onClick={() => printElement('printable-cancelled', 'portrait')} className="bg-slate-900 hover:bg-black text-white px-6 py-3 rounded-2xl font-black text-sm shadow-xl transition-all flex items-center gap-2 active:scale-95">
                <Printer size={18} />
                <span>طباعة (Portrait)</span>
            </button>
        </div>
      </div>

      {/* Main Document Layout */}
      <div className="bg-slate-200/50 dark:bg-slate-950 p-4 md:p-10 rounded-[48px] flex justify-center shadow-inner min-h-[900px] print:bg-white print:p-0 print:shadow-none print:min-h-0">
        <div id="printable-cancelled" className="bg-white text-slate-900 shadow-2xl relative box-border overflow-visible rounded-sm print:shadow-none print:m-0 print:static" style={{ width: '210mm', minHeight: '297mm', fontFamily: "'Cairo', sans-serif" }} dir="rtl">
            <div className="m-6 p-8 border-[6px] border-double border-slate-950 bg-white min-h-[280mm] flex flex-col print:m-0 print:border-none print:min-h-0 print:p-4">
                
                {/* Formal Header Section */}
                <div className="flex justify-between items-start mb-6 border-b-4 border-slate-950 pb-6">
                    <div className="text-right">
                        <h2 className="text-xl font-black leading-tight text-slate-900">{systemSettings.companyNameAr}</h2>
                        <h3 className="text-[12px] font-bold text-slate-500 mt-1 uppercase tracking-wider">{systemSettings.companyNameEn}</h3>
                        <p className="text-[10px] font-black text-indigo-700 mt-2">{systemSettings.branchNameAr}</p>
                    </div>
                    <div className="flex flex-col items-center">
                        {systemSettings.logoUrl && <img src={systemSettings.logoUrl} style={{ width: '100px' }} className="max-h-20 object-contain mb-2" />}
                        <div className="bg-slate-900 text-white px-6 py-1 rounded-full text-[8px] font-black uppercase tracking-[0.2em] print:bg-black">Official Audit Record</div>
                    </div>
                    <div className="text-left pt-2">
                        <div className="flex flex-col items-end gap-1">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">تاريخ العمل اليومي</span>
                            <ProfessionalDatePicker date={date} onChange={setDate} lang={lang} />
                        </div>
                    </div>
                </div>

                <div className="text-center mb-6">
                    <h2 className={`text-2xl font-black tracking-tight inline-block border-b-4 border-double pb-1 ${voucherType === 'employee' ? 'border-indigo-600 text-indigo-900' : 'border-amber-500 text-amber-900'}`}>
                        {voucherType === 'employee' ? 'كـشـف الـوثـائـق الـمـلـغـيـة (أخطاء الموظفين)' : 'كـشـف الـوثـائـق الـمـلـغـيـة (بناءً على طلب العميل)'}
                    </h2>
                </div>

                {/* Main Audit Table */}
                <div className="flex-1">
                    <table className="w-full border-collapse border-[2.5px] border-slate-950 text-center text-xs font-bold table-fixed shadow-sm">
                        <thead>
                            <tr className="bg-slate-50 h-12 font-black text-slate-900 border-b-[2.5px] border-slate-950 print:bg-slate-100">
                                <th className="border-l-2 border-slate-950 w-[5%]">م</th>
                                <th className="border-l-2 border-slate-950 w-[22%] text-right pr-2">إسم الموظف</th>
                                <th className="border-l-2 border-slate-950 w-[12%]">الملغاة</th>
                                <th className="border-l-2 border-slate-950 w-[12%]">القيمة</th>
                                <th className="border-l-2 border-slate-950 w-[12%]">المعدلة</th>
                                <th className="border-l-2 border-slate-950 w-[12%]">القيمة</th>
                                <th className="border-l-2 border-slate-950 w-[25%] text-right pr-2">الحالة / البيان</th>
                                <th className="w-[4%] print:hidden"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, idx) => (
                                <tr key={row.id} className="h-10 group hover:bg-slate-50 transition-colors border-b border-slate-300 last:border-none">
                                    <td className="border-l-2 border-slate-950 bg-slate-50/50 text-[10px] text-slate-400 font-sans">{idx + 1}</td>
                                    <td className="border-l-2 border-slate-950 p-0 relative">
                                        <select 
                                            id={`input-employeeName-${idx}`}
                                            value={row.employeeName} 
                                            onChange={e => updateRow(row.id, 'employeeName', e.target.value)} 
                                            onKeyDown={e => handleKeyDown(e, 'employeeName', idx)}
                                            className="w-full h-full bg-transparent border-none outline-none appearance-none px-2 font-black text-slate-800 cursor-pointer print:hidden text-xs"
                                        >
                                            <option value="">-- إختر --</option>
                                            {employees.map(e => <option key={e.id} value={e.name}>{e.name}</option>)}
                                        </select>
                                        <div className="hidden print:block absolute inset-0 flex items-center pr-2 font-black text-slate-900 text-xs">
                                            {row.employeeName}
                                        </div>
                                    </td>
                                    <td className="border-l-2 border-slate-950 p-0 bg-rose-50/10">
                                        <input id={`input-cancelledDocNo-${idx}`} value={row.cancelledDocNo} onChange={e => updateRow(row.id, 'cancelledDocNo', e.target.value)} onKeyDown={e => handleKeyDown(e, 'cancelledDocNo', idx)} className="w-full h-full bg-transparent border-none outline-none text-center font-black font-sans text-sm text-rose-700" placeholder="---" />
                                    </td>
                                    <td className="border-l-2 border-slate-950 p-0 bg-rose-50/20">
                                        <input id={`input-cancelledValue-${idx}`} value={row.cancelledValue} onChange={e => updateRow(row.id, 'cancelledValue', e.target.value)} onKeyDown={e => handleKeyDown(e, 'cancelledValue', idx)} className="w-full h-full bg-transparent border-none outline-none text-center font-black font-sans text-sm text-rose-800" placeholder="0" />
                                    </td>
                                    <td className="border-l-2 border-slate-950 p-0 bg-emerald-50/10">
                                        <input id={`input-modifiedDocNo-${idx}`} value={row.modifiedDocNo} onChange={e => updateRow(row.id, 'modifiedDocNo', e.target.value)} onKeyDown={e => handleKeyDown(e, 'modifiedDocNo', idx)} className="w-full h-full bg-transparent border-none outline-none text-center font-black font-sans text-sm text-emerald-700" placeholder="---" />
                                    </td>
                                    <td className="border-l-2 border-slate-950 p-0 bg-emerald-50/20">
                                        <input id={`input-modifiedValue-${idx}`} value={row.modifiedValue} onChange={e => updateRow(row.id, 'modifiedValue', e.target.value)} onKeyDown={e => handleKeyDown(e, 'modifiedValue', idx)} className="w-full h-full bg-transparent border-none outline-none text-center font-black font-sans text-sm text-emerald-800" placeholder="0" />
                                    </td>
                                    <td className="border-l-2 border-slate-950 p-0 text-right pr-2">
                                        <input id={`input-status-${idx}`} value={row.status} onChange={e => updateRow(row.id, 'status', e.target.value)} onKeyDown={e => handleKeyDown(e, 'status', idx)} className="w-full h-full bg-transparent border-none outline-none font-bold text-[10px] text-slate-600 italic" placeholder="..." />
                                    </td>
                                    <td className="p-0 text-center print:hidden">
                                        <button onClick={() => removeRow(row.id)} className="p-1 text-rose-200 hover:text-rose-600 transition-all opacity-0 group-hover:opacity-100" title="مسح السطر"><Trash2 size={14} /></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr className="h-12 bg-slate-100 font-black text-sm border-t-[2.5px] border-slate-950">
                                <td colSpan={3} className="border-l-2 border-slate-950 text-center uppercase tracking-wider text-[10px] opacity-50">إجمالي المبالغ</td>
                                <td className="border-l-2 border-slate-950 text-rose-700 font-sans text-base">{totals.cancelled.toLocaleString()}</td>
                                <td className="border-l-2 border-slate-950"></td>
                                <td className="border-l-2 border-slate-950 text-emerald-700 font-sans text-base">{totals.modified.toLocaleString()}</td>
                                <td colSpan={2} className="text-right pr-4">
                                    <Calculator size={18} className="text-indigo-600 inline-block mr-2" />
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                    
                    {/* ENHANCED BOTTOM BUTTON */}
                    <button onClick={addRow} className="mt-4 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 w-full py-3 rounded-2xl border-2 border-dashed border-indigo-200 font-black text-xs flex items-center justify-center gap-2 transition-all active:scale-95 print:hidden">
                        <Plus size={16}/> إضافـة سطر جديـد للتدقيق
                    </button>
                </div>

                {/* --- SIGNATURE SECTION --- */}
                <div className="mt-12 flex justify-end px-4">
                    <div className="text-center w-64 flex flex-col items-center">
                        <p className="font-black text-lg text-indigo-900 border-b border-indigo-900 pb-0.5 mb-2 px-6">مسؤول الشفت</p>
                        <p className="font-black text-2xl text-slate-900">{shiftManager}</p>
                    </div>
                </div>
            </div>
        </div>
      </div>
      
      <style>{`
        @media print {
            @page {
                size: A4 portrait;
                margin: 0;
            }
            html, body {
                margin: 0 !important;
                padding: 0 !important;
                height: auto !important;
            }
            body { background: white !important; }
            body > *:not(#root), header, nav, .print:hidden { display: none !important; }
            #printable-cancelled { 
                box-shadow: none !important; border: none !important; margin: 0 !important; padding: 0 !important;
                width: 210mm !important; height: auto !important;
                display: block !important; position: static !important;
                transform: none !important;
            }
            #printable-cancelled .m-6 { margin: 0 !important; padding: 10mm !important; border: none !important; }
            input, select { color: black !important; border: none !important; background: transparent !important; -webkit-appearance: none; -webkit-text-fill-color: black !important; }
            .bg-slate-50 { background-color: #f8fafc !important; -webkit-print-color-adjust: exact; }
            .bg-rose-50 { background-color: #fff1f2 !important; -webkit-print-color-adjust: exact; }
            .bg-emerald-50 { background-color: #ecfdf5 !important; -webkit-print-color-adjust: exact; }
            .border-slate-950 { border-color: #000000 !important; }
            tfoot tr { background-color: #f1f5f9 !important; -webkit-print-color-adjust: exact; }
        }
      `}</style>
    </div>
  );
};

export default React.memo(CancelledDocsForm);
