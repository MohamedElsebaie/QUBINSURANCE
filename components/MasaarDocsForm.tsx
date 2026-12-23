
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SavedDocument, Employee, SystemSettings } from '../types';
import { 
    Printer, Save, RotateCcw, FileText, Plus, Trash2, Calendar, 
    ChevronRight, ChevronLeft, Type, Minus, Rows, X, Sparkles, 
    Hash, DollarSign, User, ChevronDown, Trash, FileSymlink,
    ArrowLeftRight, PlusCircle, Calculator, CreditCard, Banknote, FileSpreadsheet, Palette
} from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';
import { exportToExcel } from '../utils/excelHelper';
import { translations } from '../utils/translations';


interface MasaarRow {
  id: string;
  docNo: string;
  customerName: string;
  amount: string;
  paymentMethod: 'CASH' | 'LINK' | 'TRANSFER';
  status: string;
}

interface MasaarDocsFormProps {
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
    const selectedDate = new Date(currentMonth); 
    selectedDate.setDate(day); 
    onChange(selectedDate.toISOString().split('T')[0]); 
    setIsOpen(false); 
  };

  return (
    <div className="relative h-full" ref={containerRef}>
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center justify-center gap-2 h-full w-full bg-white hover:bg-indigo-50 transition-all font-black text-lg border-b-2 border-indigo-600 border-dotted px-4 py-1 print:border-none outline-none group">
        <Calendar size={18} className="text-indigo-600 group-hover:scale-110 transition-transform print:hidden" />
        <span className="font-sans text-slate-900">{validDate.toLocaleDateString(isRTL ? 'ar-EG' : 'en-CA')}</span>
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

const MasaarDocsForm: React.FC<MasaarDocsFormProps> = ({ employees, lang, onSaveDocument, initialData, systemSettings }) => {
  const isRTL = lang === 'ar';
  const t = translations[lang]?.masaarDocs || translations.ar?.masaarDocs || {
    title: isRTL ? "ملاحظات وثائق مسار" : "Masaar Docs Notes",
    subtitle: isRTL ? "سجل حركات وتوثيق نظام مسار" : "Masaar System Transaction Log",
    docNo: isRTL ? "رقم الوثيقة" : "Doc No",
    customerName: isRTL ? "اسم العميل" : "Customer Name",
    amount: isRTL ? "المبلغ" : "Amount",
    paymentMethod: isRTL ? "طريقة الدفع" : "Payment Method",
    status: isRTL ? "الحالة / ملاحظات" : "Status / Notes",
    saveToArchive: isRTL ? "أرشفة السجل" : "Archive Record",
    tableTitle: isRTL ? "كشف عمليات مسار اليومية" : "Daily Masaar Transactions List",
    total: isRTL ? "الإجمالي الكلي" : "Grand Total",
    addDocRow: isRTL ? "إضافة سطر" : "Add Row",
    clearTable: isRTL ? "مسح كافة البيانات" : "Clear Table",
    print: isRTL ? "طباعة / PDF" : "Print / PDF",
    shiftManager: isRTL ? "مسؤول الشفت" : "Shift Manager",
    receiverSignature: isRTL ? "توقيع المستلم" : "Receiver Signature"
  };
  const { showToast } = useToast();
  
  const [date, setDate] = useState(initialData?.date || new Date().toISOString().split('T')[0]);
  const [shiftManager, setShiftManager] = useState(initialData?.shiftManager || systemSettings.defaultManagerName);
  const [printColor, setPrintColor] = useState(initialData?.printColor || '#000000');

  const createEmptyRow = (): MasaarRow => ({ 
    id: generateId(), 
    docNo: '', 
    customerName: '', 
    amount: '', 
    paymentMethod: 'CASH', 
    status: '' 
  });
  
  const [rows, setRows] = useState<MasaarRow[]>(initialData?.rows || Array.from({length: 15}).map(() => createEmptyRow()));

  const totalAmount = useMemo(() => {
    return rows.reduce((sum, row) => sum + (parseFloat(row.amount) || 0), 0);
  }, [rows]);

  const handleSaveToArchive = () => {
    if (onSaveDocument) {
        onSaveDocument({ 
            type: 'MasaarDocs', 
            title: `${t.title} - ${date}`, 
            date: new Date().toISOString(), 
            data: { date, shiftManager, rows, totalAmount, printColor } 
        });
        showToast(isRTL ? '✅ تم الحفظ في الأرشيف' : '✅ Saved to Archive');
    }
  };

  const handleClearAll = () => {
    if (window.confirm(isRTL ? 'هل تريد مسح كافة البيانات؟' : 'Clear all data?')) {
        setRows(Array.from({length: 15}).map(() => createEmptyRow()));
    }
  };

  const addRow = () => {
    setRows(prev => [...prev, createEmptyRow()]);
    showToast(isRTL ? '➕ تمت إضافة سطر جديد' : '➕ Row added');
  };

  const updateRow = (id: string, field: keyof MasaarRow, value: string) => {
    setRows(rows.map(r => r.id === id ? { ...r, [field]: value } : r));
  };
  
  const removeRow = (id: string) => {
    if (rows.length > 1) setRows(rows.filter(r => r.id !== id));
    else setRows([createEmptyRow()]);
  };

  const handleExportExcel = () => {
    exportToExcel('printable-masaar-form', `Masaar_Docs_${date}`);
    showToast(isRTL ? '✅ تم التصدير' : '✅ Exported');
  };

  const handleKeyDown = (e: React.KeyboardEvent, field: string, rowIndex: number) => {
      if (e.key === 'Enter') {
          e.preventDefault();
          const nextIndex = rowIndex + 1;
          if (nextIndex < rows.length) {
              const nextEl = document.getElementById(`input-${field}-${nextIndex}`);
              if (nextEl) (nextEl as HTMLInputElement).focus();
          }
      }
  };

  const getPaymentMethodLabel = (method: string) => {
    switch (method) {
      case 'CASH': return isRTL ? 'نقدي' : 'Cash';
      case 'LINK': return isRTL ? 'رابط' : 'Link';
      case 'TRANSFER': return isRTL ? 'تحويل' : 'Transfer';
      default: return method;
    }
  };

  // نمط الخط الموحد (يفرض اللون حتى في الوضع الليلي)
  const inputStyle = { color: printColor, fontWeight: 'bold', backgroundColor: 'transparent' };


  return (
    <div className="animate-fade-in space-y-8 pb-10 font-cairo" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[35px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-6 sticky top-0 z-50 print:hidden">
        <div className="flex items-center gap-5">
            <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-500/20">
                <FileSymlink size={28} />
            </div>
            <div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
                <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">{t.subtitle}</p>
            </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
            {/* منتقي الألوان */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 mr-2">
                <Palette size={14} className="text-slate-400 mx-1"/>
                {['#000000', '#1d4ed8', '#b91c1c', '#047857', '#7c3aed'].map(color => (
                    <button 
                        key={color}
                        onClick={() => setPrintColor(color)}
                        className={`w-5 h-5 rounded-md transition-transform ${printColor === color ? 'scale-110 ring-2 ring-offset-1 ring-slate-300' : 'hover:scale-105'}`}
                        style={{ backgroundColor: color }}
                        title={color}
                    />
                ))}
            </div>
            
            <button onClick={addRow} className="bg-indigo-50 hover:bg-indigo-100 text-indigo-600 px-5 py-3 rounded-2xl font-black text-sm flex items-center gap-2 active:scale-95 transition-all">
                <PlusCircle size={18} />
                <span>{t.addDocRow}</span>
            </button>
            <button onClick={handleClearAll} className="p-3 bg-rose-50 text-rose-600 rounded-2xl hover:bg-rose-100 border border-rose-100 transition-all shadow-sm"><RotateCcw size={20} /></button>
            <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 px-6 py-3 rounded-2xl font-bold text-sm hover:bg-slate-50 flex items-center gap-2 transition-all shadow-sm"><Save size={18} className="text-blue-600" /><span>{t.saveToArchive}</span></button>
            <button onClick={handleExportExcel} className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-2xl font-bold text-sm shadow-xl transition-all flex items-center gap-2 active:scale-95"><FileSpreadsheet size={18} /><span>Excel</span></button>
            <button onClick={() => printElement('printable-masaar-form', 'portrait')} className="bg-slate-900 hover:bg-black text-white px-6 py-3 rounded-2xl font-black text-sm shadow-xl transition-all flex items-center gap-2 active:scale-95"><Printer size={18}/><span>{t.print}</span></button>
        </div>
      </div>

      {/* Main Document */}
      <div className="bg-slate-200/50 dark:bg-slate-950 p-4 md:p-10 rounded-[48px] flex justify-center shadow-inner min-h-[900px] print:bg-white print:p-0 print:shadow-none print:min-h-0">
        <div id="printable-masaar-form" className="bg-white text-slate-900 shadow-2xl relative box-border overflow-visible rounded-sm print:shadow-none print:m-0 print:static" style={{ width: '210mm', minHeight: '297mm', fontFamily: "'Cairo', sans-serif" }} dir="rtl">
            <div className="m-8 p-10 border-[6px] border-double border-slate-950 bg-white min-h-[280mm] flex flex-col print:m-0 print:border-none print:min-h-0">
                
                {/* Header */}
                <div className="flex justify-between items-start mb-8 border-b-4 border-slate-950 pb-6">
                    <div className="text-right">
                        <h2 className="text-2xl font-black leading-tight text-slate-900">{systemSettings.companyNameAr}</h2>
                        <h3 className="text-sm font-bold text-slate-500 mt-1 uppercase tracking-wider">{systemSettings.companyNameEn}</h3>
                        <p className="text-[10px] font-black text-indigo-700 mt-2">{systemSettings.branchNameAr}</p>
                    </div>
                    <div className="flex flex-col items-center">
                        {systemSettings.logoUrl && <img src={systemSettings.logoUrl} style={{ width: '120px' }} className="max-h-24 object-contain mb-2" />}
                        <div className="bg-slate-900 text-white px-8 py-1 rounded-full text-[10px] font-black uppercase tracking-[0.3em]" style={{ color: printColor }}>{isRTL ? 'سجل مسار' : 'Masaar Ledger'}</div>
                    </div>
                    <div className="text-left pt-2">
                        <div className="flex flex-col items-end gap-1">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{isRTL ? 'تاريخ العمل' : 'Work Date'}</span>
                            <ProfessionalDatePicker date={date} onChange={setDate} lang={lang} />
                        </div>
                    </div>
                </div>

                <div className="bg-slate-50 border-y-2 border-slate-950 py-4 text-center mb-8 print:bg-white">
                    <h2 className="text-3xl font-black tracking-tight text-slate-900" style={{ color: printColor }}>
                        {t.tableTitle}
                    </h2>
                </div>

                {/* Table */}
                <div className="flex-1">
                    <table className="w-full border-collapse border-[2.5px] border-slate-950 text-center text-xs font-bold table-fixed shadow-sm">
                        <thead>
                            <tr className="bg-slate-100 h-12 font-black text-slate-900 border-b-[2.5px] border-slate-950 print:bg-slate-50" style={{ color: printColor }}>
                                <th className="border-l-2 border-slate-950 w-[5%]">{isRTL ? 'م' : 'No.'}</th>
                                <th className="border-l-2 border-slate-950 w-[15%]">{t.docNo}</th>
                                <th className="border-l-2 border-slate-950 w-[30%] text-right pr-4">{t.customerName}</th>
                                <th className="border-l-2 border-slate-950 w-[15%]">{t.amount} (QAR)</th>
                                <th className="border-l-2 border-slate-950 w-[15%]">{t.paymentMethod}</th>
                                <th className="border-l-2 border-slate-950 w-[20%]">{t.status}</th>
                                <th className="w-[4%] print:hidden"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, idx) => (
                                <tr key={row.id} className="h-10 group hover:bg-slate-50 transition-colors border-b border-slate-300 last:border-none">
                                    <td className="border-l-2 border-slate-950 bg-slate-50/50 text-[10px] text-slate-400 font-sans" style={{ color: printColor }}>{idx + 1}</td>
                                    <td className="border-l-2 border-slate-950 p-0 bg-indigo-50/10">
                                        <input 
                                            id={`input-docNo-${idx}`}
                                            value={row.docNo} 
                                            onChange={e => updateRow(row.id, 'docNo', e.target.value)} 
                                            onKeyDown={e => handleKeyDown(e, 'docNo', idx)}
                                            style={inputStyle}
                                            className="w-full h-full bg-transparent border-none outline-none text-center font-black font-sans text-sm text-indigo-900" 
                                            placeholder="---" 
                                        />
                                    </td>
                                    <td className="border-l-2 border-slate-950 p-0">
                                        <input 
                                            id={`input-customerName-${idx}`}
                                            value={row.customerName} 
                                            onChange={e => updateRow(row.id, 'customerName', e.target.value)} 
                                            onKeyDown={e => handleKeyDown(e, 'customerName', idx)}
                                            style={inputStyle}
                                            className="w-full h-full bg-transparent border-none outline-none text-right pr-2 font-bold text-slate-800" 
                                            placeholder={isRTL ? "اسم العميل..." : "Customer Name..."} 
                                        />
                                    </td>
                                    <td className="border-l-2 border-slate-950 p-0 bg-emerald-50/20">
                                        <input 
                                            id={`input-amount-${idx}`}
                                            type="number"
                                            value={row.amount} 
                                            onChange={e => updateRow(row.id, 'amount', e.target.value)} 
                                            onKeyDown={e => handleKeyDown(e, 'amount', idx)}
                                            style={inputStyle}
                                            className="w-full h-full bg-transparent border-none outline-none text-center font-black font-sans text-sm text-emerald-800" 
                                            placeholder="0.00" 
                                        />
                                    </td>
                                    <td className="border-l-2 border-slate-950 p-0">
                                        <div className="relative h-full w-full">
                                            <select 
                                                value={row.paymentMethod} 
                                                onChange={e => updateRow(row.id, 'paymentMethod', e.target.value as 'CASH' | 'LINK' | 'TRANSFER')} 
                                                className="w-full h-full bg-transparent border-none outline-none appearance-none font-bold text-xs text-center cursor-pointer print:hidden"
                                                style={inputStyle}
                                            >
                                                <option value="CASH">{isRTL ? 'نقدي (Cash)' : 'Cash'}</option>
                                                <option value="LINK">{isRTL ? 'رابط (Link)' : 'Link'}</option>
                                                <option value="TRANSFER">{isRTL ? 'تحويل (Transfer)' : 'Transfer'}</option>
                                            </select>
                                            <div className="hidden print:flex absolute inset-0 items-center justify-center font-bold text-xs" style={{ color: printColor }}>
                                                {getPaymentMethodLabel(row.paymentMethod)}
                                            </div>
                                            <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none print:hidden">
                                                {row.paymentMethod === 'CASH' ? <Banknote size={14} className="text-emerald-500"/> : <CreditCard size={14} className="text-indigo-500"/>}
                                            </div>
                                        </div>
                                    </td>
                                    <td className="border-l-2 border-slate-950 p-0">
                                        <input 
                                            id={`input-status-${idx}`}
                                            value={row.status} 
                                            onChange={e => updateRow(row.id, 'status', e.target.value)} 
                                            onKeyDown={e => handleKeyDown(e, 'status', idx)}
                                            style={inputStyle}
                                            className="w-full h-full bg-transparent border-none outline-none text-center font-medium text-xs text-slate-500 italic" 
                                            placeholder={isRTL ? "الحالة..." : "Status..."} 
                                        />
                                    </td>
                                    <td className="p-0 text-center print:hidden">
                                        <button onClick={() => removeRow(row.id)} className="p-1 text-rose-200 hover:text-rose-600 transition-all opacity-0 group-hover:opacity-100" title="مسح السطر"><Trash2 size={14} /></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot>
                            <tr className="bg-slate-50 h-14 border-t-[2.5px] border-slate-950 font-black print:bg-slate-100">
                                <td colSpan={3} className="border-l-2 border-slate-950 text-center uppercase tracking-wider text-[11px] opacity-70" style={{ color: printColor }}>{t.total}</td>
                                <td className="border-l-2 border-slate-950 text-indigo-800 font-sans text-xl tracking-tight" style={{ color: printColor }}>{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                <td colSpan={3} className="text-right pr-4 bg-white" style={{ color: printColor }}></td>
                            </tr>
                        </tfoot>
                    </table>
                </div>

                {/* Footer Signature */}
                <div className="mt-16 flex justify-between px-8 print:mt-8">
                    <div className="text-center w-64">
                         <p className="font-black text-lg text-slate-400 mb-8 border-b border-slate-300 pb-2" style={{ color: printColor }}>{t.receiverSignature}</p>
                    </div>
                    <div className="text-center w-64 flex flex-col items-center">
                        <p className="font-black text-lg text-indigo-900 border-b-2 border-indigo-900 pb-1 mb-4 px-6" style={{ color: printColor }}>{t.shiftManager}</p>
                        <input 
                            value={shiftManager} 
                            onChange={e => setShiftManager(e.target.value)} 
                            className="text-center font-black text-2xl text-slate-900 bg-transparent border-none outline-none w-full print:text-black" 
                            style={{ color: printColor }}
                        />
                    </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(MasaarDocsForm);
