
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SavedDocument, SystemSettings } from '../types';
import { 
  Printer, Save, Calendar, ChevronRight, ChevronLeft, 
  AlignLeft, AlignCenter, AlignRight, Minus, Plus, 
  Settings2, Sparkles, Image as ImageIcon, 
  Maximize2, Minimize2, Eye, Type, MessageSquareText, Copy, 
  Check, X, EyeOff, Download, Layout, Square, MoveHorizontal, MoveVertical, Settings, FileSpreadsheet, FileDown, RotateCcw, FileText
} from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { exportToExcel, exportToWord } from '../utils/excelHelper';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';

interface FinalDailyAmountFormProps {
  lang: 'en' | 'ar';
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  savedDocuments?: SavedDocument[];
  systemSettings: SystemSettings;
}

const RowControls = ({ currentHeight, currentFont, onHeightChange, onFontChange, onHide }: { currentHeight: number, currentFont: number, onHeightChange: (d: number) => void, onFontChange: (d: number) => void, onHide?: () => void }) => (
    <div className="RowControls absolute left-0 top-0 h-full flex items-center gap-1 pl-1 transition-all duration-300 bg-white/90 backdrop-blur-md print:hidden border-r border-slate-200 z-[60] -translate-x-1 hover:translate-x-0 shadow-sm opacity-0 hover:opacity-100">
        <div className="flex flex-col gap-1 p-0.5 bg-slate-50 rounded border border-slate-100">
            <button onClick={(e) => { e.stopPropagation(); onHeightChange(5); }} className="p-0.5 hover:bg-indigo-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Maximize2 size={10} /></button>
            <button onClick={(e) => { e.stopPropagation(); onHeightChange(-5); }} className="p-0.5 hover:bg-indigo-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Minimize2 size={10} /></button>
        </div>
        <div className="flex flex-col gap-1 p-0.5 bg-slate-50 rounded border border-slate-100">
            <button onClick={(e) => { e.stopPropagation(); onFontChange(0.1); }} className="p-0.5 hover:bg-emerald-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Plus size={10} /></button>
            <button onClick={(e) => { e.stopPropagation(); onFontChange(-0.1); }} className="p-1 hover:bg-emerald-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Minus size={10} /></button>
        </div>
        {onHide && (
            <div className="flex flex-col gap-1 p-0.5 bg-rose-50 rounded border border-rose-100">
                <button onClick={(e) => { e.stopPropagation(); onHide(); }} className="p-0.5 hover:bg-rose-600 hover:text-white rounded text-rose-600 bg-white border border-slate-200 transition-colors" title="إخفاء الصف"><EyeOff size={10} /></button>
            </div>
        )}
    </div>
);

const ProfessionalDatePicker = ({ date, onChange, lang }: { date: string; onChange: (d: string) => void; lang: 'en' | 'ar' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const validDate = useMemo(() => { const d = new Date(date); return isNaN(d.getTime()) ? new Date() : d; }, [date]);
  const [currentMonth, setCurrentMonth] = useState(validDate);
  const containerRef = useRef<HTMLDivElement>(null);
  const isRTL = lang === 'ar';

  useEffect(() => { const handleClick = (e: MouseEvent) => { if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false); }; document.addEventListener('mousedown', handleClick); return () => document.removeEventListener('mousedown', handleClick); }, []);

  const handleDayClick = (day: number) => {
    const selectedDate = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day, 12);
    onChange(selectedDate.toISOString().split('T')[0]);
    setIsOpen(false);
  };

  const monthNames = lang === 'ar' ? ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'] : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const weekDays = lang === 'ar' ? ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'] : ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const startDay = (new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay() + 1) % 7;

  return (
    <div className="relative h-full w-full" ref={containerRef}>
      <button type="button" onClick={() => setIsOpen(!isOpen)} className="date-picker-trigger flex items-center justify-center gap-2 h-full w-full bg-white hover:bg-slate-50 transition-all font-black text-xl px-2 border border-slate-200 rounded-lg group outline-none">
        <Calendar size={20} className="text-indigo-500 group-hover:scale-110 transition-transform" />
        <span className="font-sans text-slate-800 tracking-tight">{validDate.toISOString().split('T')[0]}</span>
      </button>
      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 z-[500] w-80 animate-in zoom-in-95 ${isRTL ? 'right-0' : 'left-0'}`}>
          <div className="flex justify-between items-center mb-4"><button type="button" onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))} className="p-1 hover:bg-slate-100 rounded transition-colors"><ChevronRight size={20} className={isRTL ? "" : "rotate-180"} /></button><span className="font-bold text-slate-700">{monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}</span><button type="button" onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))} className="p-1 hover:bg-slate-100 rounded transition-colors"><ChevronLeft size={20} className={isRTL ? "" : "rotate-180"} /></button></div>
          <div className="grid grid-cols-7 gap-1 mb-2 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">{weekDays.map(d => <span key={d}>{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: startDay }).map((_, i) => <div key={`empty-${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => { 
              const day = i + 1; 
              const isSelected = validDate.getDate() === day && validDate.getMonth() === currentMonth.getMonth() && validDate.getFullYear() === currentMonth.getFullYear(); 
              return (<button key={day} type="button" onClick={() => handleDayClick(day)} className={`h-9 w-9 rounded-lg text-sm flex items-center justify-center font-bold transition-all ${isSelected ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-600'}`}>{day}</button>); 
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const GULF_RATES_FIXED: Record<string, number> = { 'SAR': 0.9000, 'AED': 0.9000, 'OMR': 9.0000, 'KWD': 10.5000, 'BHD': 9.0000 };

export default function FinalDailyAmountForm({ lang, onSaveDocument, initialData, savedDocuments, systemSettings }: FinalDailyAmountFormProps) {
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const syncDraftToCloud = useAppStore(state => state.syncDraftToCloud);
  const getDraftFromCloud = useAppStore(state => state.getDraftFromCloud);
  const userUid = useAppStore(state => state.user?.uid);
  const isOfflineMode = useAppStore(state => state.user?.isOfflineMode);
  
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeCell, setActiveCell] = useState<string | null>(null);
  
  const [printScale, setPrintScale] = useState<number>(initialData?.printScale || 0.85);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(initialData?.orientation || 'portrait');
  const [margins, setMargins] = useState(initialData?.margins || { top: 2, right: 2, bottom: 2, left: 2 });

  const [selectedCol, setSelectedCol] = useState<string | null>(null);
  const [colStyles, setColStyles] = useState<Record<string, { fontSize: number, fontFamily: string, textAlign: 'right' | 'center' | 'left' }>>({
    currency: { fontSize: 1.4, fontFamily: "'Cairo', sans-serif", textAlign: 'center' },
    amount: { fontSize: 1.5, fontFamily: "'Cairo', sans-serif", textAlign: 'center' },
    netCash: { fontSize: 1.3, fontFamily: "'Cairo', sans-serif", textAlign: 'center' },
    rate: { fontSize: 1.2, fontFamily: "'Cairo', sans-serif", textAlign: 'center' },
    calculated: { fontSize: 1.8, fontFamily: "'Cairo', sans-serif", textAlign: 'left' },
  });

  const [globalTextAlign, setGlobalTextAlign] = useState<'right' | 'center' | 'left'>('right');
  const [globalFontScale, setGlobalFontScale] = useState(1.1); 
  const [fontFamily, setFontFamily] = useState("'Cairo', sans-serif");
  const [logoSize, setLogoSize] = useState(systemSettings.logoSize);
  const [isNetCashHidden, setIsNetCashHidden] = useState(false);
  
  const [notesFontSize, setNotesFontSize] = useState(initialData?.notesFontSize || 1.1);
  const [notesFontFamily, setNotesFontFamily] = useState(initialData?.notesFontFamily || "'Cairo', sans-serif");
  const [subRowStyles, setSubRowStyles] = useState<Record<string, { height: number, fontSize: number }>>({});

  const managerName = useMemo(() => {
      const name = systemSettings?.defaultManagerName;
      if (name && typeof name === 'string' && name.trim().length > 0) {
          return name;
      }
      return "محمد السباعي";
  }, [systemSettings]);

  const isActive = (id: string) => activeCell === id;

  const getInitialRows = () => [
    { id: 1, currency: 'ريال قطري', amount: '', netCash: '', rate: '1.00', calculated: 0 },
    { id: 3, currency: 'ريال سعودي', amount: '', netCash: '', rate: '0.90', calculated: 0 },
    { id: 7, currency: 'درهم اماراتي', amount: '', netCash: '', rate: '0.90', calculated: 0 },
    { id: 6, currency: 'ريال عماني', amount: '', netCash: '', rate: '9.00', calculated: 0 },
    { id: 5, currency: 'دينار كويتي', amount: '', netCash: '', rate: '10.50', calculated: 0 },
    { id: 4, currency: 'دينار بحريني', amount: '', netCash: '', rate: '9.00', calculated: 0 },
    { id: 2, currency: 'دولار', amount: '', netCash: '', rate: '3.50', calculated: 0 },
    { id: 35, currency: 'يورو', amount: '', netCash: '', rate: '4.00', calculated: 0 },
    { id: 10, currency: 'دينار اردني', amount: '', netCash: '', rate: '5.00', calculated: 0 },
    { id: 99, currency: 'السحب الالي', amount: '', netCash: '', rate: '1.00', calculated: 0 },
  ];

  const [rows, setRows] = useState(getInitialRows());
  const [smallValues, setSmallValues] = useState<Record<string, string>>({ 'SAR': '', 'AED': '', 'OMR': '', 'KWD': '', 'BHD': '' });
  const [hiddenCurrencies, setHiddenCurrencies] = useState<string[]>([]);
  const [systemTotal, setSystemTotal] = useState('');
  const [notes, setNotes] = useState(['', '', '', '']);

  useEffect(() => {
    const loadCloudDraft = async () => {
        if (!initialData && userUid && !isOfflineMode) {
            const cloudDraft = await getDraftFromCloud(`final_closing_${date}`);
            if (cloudDraft) {
                if (cloudDraft.rows) setRows(cloudDraft.rows);
                if (cloudDraft.systemTotal) setSystemTotal(cloudDraft.systemTotal);
                if (cloudDraft.smallValues) setSmallValues(cloudDraft.smallValues);
                if (cloudDraft.notes) setNotes(cloudDraft.notes);
            }
        }
    };
    loadCloudDraft();
  }, [date, userUid, isOfflineMode, initialData, getDraftFromCloud]);

  useEffect(() => {
      if (!initialData && userUid && !isOfflineMode) {
          const timeoutId = setTimeout(() => {
              syncDraftToCloud(`final_closing_${date}`, { 
                  rows, 
                  systemTotal, 
                  smallValues, 
                  notes 
              });
          }, 2000);
          return () => clearTimeout(timeoutId);
      }
  }, [rows, systemTotal, smallValues, notes, date, userUid, isOfflineMode, initialData, syncDraftToCloud]);

  useEffect(() => {
    if (initialData) {
      if (initialData.date) setDate(initialData.date);
      if (initialData.rows) setRows(initialData.rows);
      if (initialData.systemTotal) setSystemTotal(initialData.systemTotal);
      if (initialData.smallValues) setSmallValues(prev => ({ ...prev, ...initialData.smallValues }));
      if (initialData.hiddenCurrencies) setHiddenCurrencies(initialData.hiddenCurrencies);
      if (initialData.textAlign) setGlobalTextAlign(initialData.textAlign);
      if (initialData.fontScale) setGlobalFontScale(initialData.fontScale);
      if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
      if (initialData.notes) setNotes(initialData.notes);
      if (initialData.logoSize) setLogoSize(initialData.logoSize);
      if (initialData.subRowStyles) setSubRowStyles(initialData.subRowStyles);
      if (initialData.isNetCashHidden !== undefined) setIsNetCashHidden(initialData.isNetCashHidden);
      if (initialData.notesFontSize) setNotesFontSize(initialData.notesFontSize);
      if (initialData.notesFontFamily) setNotesFontFamily(initialData.notesFontFamily);
      if (initialData.printScale) setPrintScale(initialData.printScale);
      if (initialData.orientation) setOrientation(initialData.orientation);
      if (initialData.margins) setMargins(initialData.margins);
      if (initialData.colStyles) {
          setColStyles(prev => {
              const next = { ...prev };
              Object.keys(initialData.colStyles).forEach(k => {
                  next[k] = { ...prev[k], ...initialData.colStyles[k] };
              });
              return next;
          });
      }
    }
  }, [initialData]);

  const handleRowChange = (id: number, field: 'currency' | 'amount' | 'netCash' | 'rate', value: string) => {
    setRows(prev => prev.map(r => {
      if (r.id === id) {
        const updatedRow = { ...r, [field]: value };
        const amt = parseFloat(updatedRow.amount) || 0;
        const rt = parseFloat(updatedRow.rate) || 0;
        return { ...updatedRow, calculated: amt * rt };
      }
      return r;
    }));
  };

  const handleKeyDownDownwards = (e: React.KeyboardEvent, field: string, rowId: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const currentIndex = rows.findIndex(r => r.id === rowId);
      if (currentIndex < rows.length - 1) {
        const nextRowId = rows[currentIndex + 1].id;
        const nextInputId = `input-${field}-${nextRowId}`;
        const nextEl = document.getElementById(nextInputId);
        if (nextEl) {
          (nextEl as HTMLInputElement).focus();
          (nextEl as HTMLInputElement).select();
        }
      }
    }
  };

  const smallRowsData = useMemo(() => {
    const data = [{ id: 1, code: 'SAR', name: 'ريال سعودي' }, { id: 2, code: 'AED', name: 'درهم إماراتي' }, { id: 3, code: 'OMR', name: 'ريال عماني' }, { id: 4, code: 'KWD', name: 'دينار كويتي' }, { id: 5, code: 'BHD', name: 'دينار بحريني' }];
    let totalQAR = 0;
    const mapped = data.map(d => {
      const amount = parseFloat(smallValues[d.code] || '0');
      const rate = GULF_RATES_FIXED[d.code];
      const qar = amount * rate;
      totalQAR += qar;
      return { ...d, amount, rate, qar };
    });
    return { rows: mapped, total: totalQAR };
  }, [smallValues]);

  const totalEmployeesValue = useMemo(() => {
      const mainTotal = rows.reduce((sum, r) => sum + r.calculated, 0);
      const smallCoinsTotal = smallRowsData.total;
      return mainTotal + smallCoinsTotal;
  }, [rows, smallRowsData.total]);

  const differenceValue = totalEmployeesValue - (parseFloat(systemTotal.replace(/,/g, '')) || 0);

  const formattedDifference = useMemo(() => {
    const val = differenceValue;
    const formattedNum = Math.abs(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (val > 0) return `+ ${formattedNum}`;
    if (val < 0) return `- ${formattedNum}`;
    return "0.00";
  }, [differenceValue]);

  const handleLoadFromReceipt = async () => {
    setIsLoading(true);
    try {
        let sourceData: any = null; let atmVal = "";
        const cloudDraft = await getDraftFromCloud(`receipt_draft_v2`);
        if (cloudDraft) { sourceData = cloudDraft.values; atmVal = cloudDraft.atmWithdrawal || ""; }
        if (!sourceData) {
            const draftStr = localStorage.getItem('ae_money_receipt_draft_v2');
            if (draftStr) { const draft = JSON.parse(draftStr); if (draft.values) { sourceData = draft.values; atmVal = draft.atmWithdrawal || ""; } }
        }
        if (sourceData) {
            const SMALL_RATES_LOCAL: Record<string, number> = { 'SAR': 0.90, 'AED': 0.90, 'OMR': 9.00, 'KWD': 10.5, 'BHD': 9.00 };
            let smallDenomTotalQAR = 0;
            const newSmallValues: Record<string, string> = { 'SAR': '', 'AED': '', 'OMR': '', 'KWD': '', 'BHD': '' };
            ['SAR', 'AED', 'OMR', 'KWD', 'BHD'].forEach(code => { 
                const ded = parseFloat(sourceData[code]?.deduction) || 0; 
                smallDenomTotalQAR += ded * (SMALL_RATES_LOCAL[code] || 0); 
                newSmallValues[code] = sourceData[code]?.deduction || '';
            });

            let calculatedImportTotal = 0;

            const updatedRows = getInitialRows().map(r => {
                if (r.id === 99) {
                    const val = parseFloat(atmVal) || 0;
                    calculatedImportTotal += val;
                    return { ...r, amount: atmVal, netCash: atmVal, calculated: val };
                }
                const codeMap: Record<number, string> = { 1: 'QAR', 3: 'SAR', 7: 'AED', 6: 'OMR', 5: 'KWD', 4: 'BHD', 2: 'USD' };
                const code = codeMap[r.id];
                if (code && sourceData[code]) {
                    const amt = parseFloat(sourceData[code].amount) || 0;
                    const ded = parseFloat(sourceData[code].deduction) || 0;
                    const rate = parseFloat(r.rate) || 1;
                    
                    const net = code === 'QAR' ? amt : (amt - ded);
                    
                    const finalVal = net * rate;
                    calculatedImportTotal += finalVal;
                    return { ...r, amount: sourceData[code].amount, netCash: net.toFixed(2), calculated: finalVal };
                }
                return r;
            });

            const grandTotalWithSmall = calculatedImportTotal + smallDenomTotalQAR;

            setRows(updatedRows);
            setSmallValues(newSmallValues);
            setSystemTotal(grandTotalWithSmall.toFixed(2));
            showToast(isRTL ? `تم استيراد البيانات سحابياً بنجاح وتحديث إجمالي النظام` : `Data imported from cloud successfully. System total updated.`);
        }
    } catch (error) { console.error(error); } finally { setIsLoading(false); }
  };

  const handleExportToExcelLocal = () => {
    exportToExcel('printable-form', `Final_Daily_Closing_${date}`);
    showToast(isRTL ? '✅ تم تصدير ملف Excel' : '✅ Exported to Excel');
  };

  const handleExportToWordLocal = () => {
    exportToWord('printable-form', `Final_Daily_Closing_${date}`);
    showToast(isRTL ? '✅ تم تصدير مستند Word جديد' : '✅ Exported to a new Word Document');
  };

  const updateSubRowStyle = (rowKey: string, type: 'height' | 'fontSize', delta: number) => {
    setSubRowStyles(prev => {
        const current = prev[rowKey] || { height: 45, fontSize: 1.1 };
        const newState = { ...current };
        if (type === 'height') newState.height = Math.max(20, current.height + delta);
        else newState.fontSize = Math.max(0.4, Math.min(3.0, current.fontSize + delta));
        return { ...prev, [rowKey]: newState };
    });
  };

  const updateColStyle = (key: string, field: 'fontSize' | 'fontFamily' | 'textAlign', val: any) => {
    setColStyles(prev => ({
        ...prev,
        [key]: { ...prev[key], [field]: val }
    }));
  };

  return (
    <div className="animate-in fade-in duration-500 space-y-8 pb-10" dir={isRTL ? 'rtl' : 'ltr'} onClick={() => { setActiveCell(null); setSelectedCol(null); }}>
      <div className="relative overflow-hidden bg-gradient-to-br from-indigo-900 via-slate-800 to-indigo-950 p-6 rounded-[32px] shadow-2xl text-white print:hidden" onClick={(e) => e.stopPropagation()}>
        <div className="relative z-10 flex flex-col xl:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20 shadow-inner">
               <Sparkles size={36} className="text-amber-300" />
            </div>
            <div>
              <h2 className="text-3xl font-black tracking-tight">{isRTL ? 'الإغلاق النهائي الموحد' : 'Final Consolidated Closing'}</h2>
              <p className="text-indigo-200/70 font-medium text-xs font-sans uppercase tracking-[0.2em]">Master Closing Terminal</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center justify-center gap-3">
            {selectedCol && colStyles[selectedCol] && (
                <div className="flex items-center gap-2 bg-amber-400 p-1.5 rounded-2xl border border-amber-500 shadow-xl animate-in zoom-in slide-in-from-top-2">
                    <span className="px-3 text-[10px] font-black text-amber-950 uppercase tracking-widest border-l border-amber-900/20">
                        تنسيق {selectedCol === 'currency' ? 'العملة' : selectedCol === 'amount' ? 'المبلغ' : selectedCol === 'netCash' ? 'الصافي' : selectedCol === 'rate' ? 'السعر' : 'القطري'}
                    </span>
                    <div className="flex bg-white/20 rounded-lg p-0.5 border border-amber-600/20">
                        <button onClick={(e) => { e.stopPropagation(); updateColStyle(selectedCol, 'textAlign', 'right'); }} className={`p-1.5 rounded-md ${colStyles[selectedCol].textAlign === 'right' ? 'bg-white text-amber-600 shadow-sm' : 'text-amber-900/70 hover:bg-white/40'}`}><AlignRight size={14}/></button>
                        <button onClick={(e) => { e.stopPropagation(); updateColStyle(selectedCol, 'textAlign', 'center'); }} className={`p-1.5 rounded-md ${colStyles[selectedCol].textAlign === 'center' ? 'bg-white text-amber-600 shadow-sm' : 'text-amber-900/70 hover:bg-white/40'}`}><AlignCenter size={14}/></button>
                        <button onClick={(e) => { e.stopPropagation(); updateColStyle(selectedCol, 'textAlign', 'left'); }} className={`p-1.5 rounded-md ${colStyles[selectedCol].textAlign === 'left' ? 'bg-white text-amber-600 shadow-sm' : 'text-amber-900/70 hover:bg-white/40'}`}><AlignLeft size={14}/></button>
                    </div>
                    <div className="flex items-center bg-white/20 rounded-lg p-0.5 border border-amber-600/20">
                        <button onClick={(e) => { e.stopPropagation(); updateColStyle(selectedCol, 'fontSize', Math.max(0.5, colStyles[selectedCol].fontSize - 0.1)); }} className="p-1.5 hover:bg-white/40 rounded-md text-amber-900"><Minus size={14}/></button>
                        <span className="text-[10px] font-black w-8 text-center text-amber-950">{Math.round(colStyles[selectedCol].fontSize * 100)}%</span>
                        <button onClick={(e) => { e.stopPropagation(); updateColStyle(selectedCol, 'fontSize', Math.min(3.0, colStyles[selectedCol].fontSize + 0.1)); }} className="p-1.5 hover:bg-white/40 rounded-md text-amber-900"><Plus size={14}/></button>
                    </div>
                    <div className="flex items-center bg-white/20 rounded-lg p-0.5 border border-amber-600/20">
                        <Type size={14} className="mx-1 text-amber-900" />
                        <select 
                            value={colStyles[selectedCol].fontFamily} 
                            onChange={(e) => { e.stopPropagation(); updateColStyle(selectedCol, 'fontFamily', e.target.value); }}
                            className="bg-transparent border-none text-[10px] font-black text-amber-950 outline-none cursor-pointer"
                        >
                            <option value="'Cairo', sans-serif">Cairo</option>
                            <option value="'Tajawal', sans-serif">Tajawal</option>
                            <option value="'Amiri', serif">Amiri</option>
                            <option value="Arial, sans-serif">Arial Body CS</option>
                            <option value="'Aptos (Body)', sans-serif">Aptos</option>
                        </select>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); setSelectedCol(null); }} className="p-1.5 bg-white/20 hover:bg-rose-500 hover:text-white rounded-xl text-amber-950 transition-all border border-amber-600/20">
                        <X size={16} />
                    </button>
                </div>
            )}
            {hiddenCurrencies.length > 0 && (
                <button onClick={() => setHiddenCurrencies([])} className="p-3 bg-rose-500/20 hover:bg-rose-600 text-rose-200 hover:text-white rounded-2xl border border-rose-400/30 transition-all flex items-center gap-2 font-bold text-sm shadow-lg animate-pulse">
                    <RotateCcw size={18} />
                    <span>إظهار كافة الصفوف المخفية</span>
                </button>
            )}
            <button onClick={() => setIsNetCashHidden(!isNetCashHidden)} className={`p-3 rounded-2xl border transition-all flex items-center gap-2 font-bold text-sm ${isNetCashHidden ? 'bg-amber-50 text-indigo-900 border-amber-400' : 'bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border-white/10'}`}><Eye size={18} /><span>{isRTL ? (isNetCashHidden ? 'إظهار الصافي' : 'إخفاء الصافي') : (isNetCashHidden ? 'Show' : 'Hide')}</span></button>
            <button onClick={handleLoadFromReceipt} disabled={isLoading} className="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white px-5 py-3 rounded-2xl font-bold border border-white/10 transition-all flex items-center gap-2 text-sm"><Download size={18} className="text-sky-400" /><span>استيراد المبالغ</span></button>
            <button onClick={handleExportToExcelLocal} className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-2xl font-black shadow-lg transition-all flex items-center gap-2 text-sm"><FileSpreadsheet size={18} /><span>حفظ Excel</span></button>
            <button onClick={handleExportToWordLocal} className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-2xl font-black shadow-lg transition-all flex items-center gap-2 text-sm"><FileText size={18} /><span>تصدير Word</span></button>
            <button onClick={() => onSaveDocument?.({ type: 'FinalDailyAmount', title: `Final Closing - ${date}`, date: new Date().toISOString(), data: { date, rows, systemTotal, smallValues, hiddenCurrencies, textAlign: globalTextAlign, fontScale: globalFontScale, fontFamily, notes, logoSize, subRowStyles, isNetCashHidden, notesFontSize, notesFontFamily, colStyles, printScale, orientation, margins } })} className="bg-slate-700 hover:bg-slate-800 text-white px-6 py-3 rounded-2xl font-black shadow-lg transition-all flex items-center gap-2 hover:scale-105 active:scale-95 text-sm"><Save size={18} /><span>{isRTL ? 'أرشفة السجل' : 'Archive'}</span></button>
            <button onClick={() => printElement('printable-form', orientation, `Final Closing - ${date}`)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-2xl font-black transition-all flex items-center gap-2 text-sm shadow-xl"><FileDown size={18} /><span>حفظ PDF</span></button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 space-y-6 print:hidden" onClick={(e) => e.stopPropagation()}>
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
                <h3 className="font-black text-slate-800 dark:text-white flex items-center gap-3 border-b border-slate-50 dark:border-slate-800 pb-4">
                    <Layout size={20} className="text-indigo-500" /> 
                    {isRTL ? 'إعداد الصفحة (Word Style)' : 'Page Setup'}
                </h3>
                
                <div className="space-y-6">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">اتجاه الصفحة</label>
                        <div className="flex bg-slate-50 dark:bg-slate-800 p-1 rounded-xl border border-slate-100">
                            <button onClick={() => setOrientation('portrait')} className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-2 font-bold text-xs ${orientation === 'portrait' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}>
                                <Square size={14} className="rotate-0" /> {isRTL ? 'رأسي' : 'Portrait'}
                            </button>
                            <button onClick={() => setOrientation('landscape')} className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center gap-2 font-bold text-xs ${orientation === 'landscape' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}>
                                <Square size={14} className="rotate-90" /> {isRTL ? 'أفقي' : 'Landscape'}
                            </button>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1 flex justify-between">
                            <span>حجم محتوى الصفحة</span>
                            <span className="text-indigo-600">{Math.round(printScale * 100)}%</span>
                        </label>
                        <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 p-2 rounded-2xl border border-slate-100">
                            <button onClick={() => setPrintScale(s => Math.max(0.2, s - 0.02))} className="p-2 hover:bg-white rounded-lg text-slate-500"><Minus size={16}/></button>
                            <input type="range" min="0.2" max="1.5" step="0.01" value={printScale} onChange={e => setPrintScale(parseFloat(e.target.value))} className="flex-1 accent-indigo-600" />
                            <button onClick={() => setPrintScale(s => Math.min(1.5, s + 0.02))} className="p-2 hover:bg-white rounded-lg text-slate-500"><Plus size={16}/></button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
                <h3 className="font-black text-slate-800 dark:text-white flex items-center gap-3 border-b border-slate-50 dark:border-slate-800 pb-4"><Settings2 size={20} className="text-indigo-500" /> تنسيق المستند</h3>
                <div className="space-y-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">تاريخ الإغلاق</label>
                        <div className="h-14"><ProfessionalDatePicker date={date} onChange={setDate} lang={lang} /></div>
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">نوع الخط العام</label>
                        <select value={fontFamily} onChange={(e) => setFontFamily(e.target.value)} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-sm outline-none">
                            <option value="'Cairo', sans-serif">Cairo (Standard)</option>
                            <option value="'Tajawal', sans-serif">Tajawal (Modern)</option>
                            <option value="'Amiri', serif">Amiri (Classic)</option>
                            <option value="Arial, sans-serif">Arial Body CS</option>
                            <option value="'Aptos (Body)', sans-serif">Aptos (Body)</option>
                        </select>
                    </div>
                </div>
            </div>
            
            <div className={`bg-gradient-to-br p-8 rounded-[32px] shadow-xl text-white flex flex-col gap-2 ${Math.abs(differenceValue) < 0.01 ? 'from-emerald-600 to-teal-700 shadow-emerald-500/20' : 'from-rose-600 to-pink-700 shadow-rose-500/20'}`}>
                <div className="flex items-center gap-3"><div className="p-2 bg-white/20 rounded-lg"><Sparkles size={20}/></div><span className="text-xs font-bold uppercase tracking-widest opacity-80">الفرق النهائي</span></div>
                <p className="font-black text-4xl font-sans" dir="ltr">{formattedDifference}</p>
            </div>
        </div>

        <div className="lg:col-span-3">
            <div className="bg-slate-200/50 dark:bg-slate-950 p-6 md:p-10 rounded-[48px] shadow-inner flex flex-col items-center overflow-x-auto min-h-[900px]">
                <div 
                    id="printable-form" 
                    className="bg-white text-black shadow-2xl relative box-border overflow-visible rounded-xl" 
                    style={{ 
                        width: orientation === 'portrait' ? '210mm' : '297mm', 
                        fontFamily: fontFamily,
                        transform: `scale(${printScale})`,
                        transformOrigin: 'top center',
                        height: 'auto',
                        minHeight: 'auto'
                    }} 
                    dir="rtl"
                >
                  <style>{`
                    @media print {
                        @page {
                            size: A4 ${orientation};
                            margin: 0;
                        }
                        body {
                            margin: 0;
                            padding: 0;
                            background: white !important;
                        }
                        #printable-form {
                            width: ${orientation === 'portrait' ? '210mm' : '297mm'} !important;
                            height: 100vh !important;
                            max-height: 100vh !important;
                            margin: 0 !important;
                            padding: 0 !important;
                            box-shadow: none !important;
                            background: white !important;
                            zoom: ${printScale} !important;
                            transform: none !important;
                            border-radius: 0 !important;
                            overflow: visible !important;
                            display: flex !important;
                            flex-direction: column !important;
                        }
                        .print-layout-container {
                            border: 1px solid black !important;
                        }
                        .table-print-border, .grid-cell-border, .border, .border-l, .border-r, .border-t, .border-b, .border-x, .border-y {
                            border-width: 1px !important;
                            border-style: solid !important;
                            border-color: black !important;
                        }
                        .print-signature-section {
                            margin-top: auto !important;
                            padding-top: 5px !important;
                            padding-bottom: 5px !important;
                            visibility: visible !important;
                            opacity: 1 !important;
                            display: flex !important;
                            page-break-inside: avoid !important;
                            position: static !important;
                            border-top: 1px solid #000 !important;
                        }
                        .manager-name-print {
                            display: block !important;
                            visibility: visible !important;
                            color: black !important;
                            -webkit-text-fill-color: black !important;
                            opacity: 1 !important;
                            position: relative !important;
                            z-index: 10 !important;
                        }
                        h1, h2, h3, p, span, td, th, input {
                            color: black !important;
                            -webkit-print-color-adjust: exact !important;
                            print-color-adjust: exact !important;
                            -webkit-text-fill-color: black !important;
                            background-color: transparent !important;
                        }
                        .print-hidden {
                            display: none !important;
                        }
                        table, tr, td, div {
                            page-break-inside: avoid !important;
                        }
                        input::placeholder {
                            color: transparent !important;
                        }
                        .bg-[#e7f3ff], .bg-indigo-900, .bg-amber-400, .bg-amber-50, .bg-amber-100, .bg-emerald-50, .bg-slate-50, .bg-slate-100 {
                            background-color: transparent !important;
                            border-color: black !important;
                        }
                        .text-indigo-900, .text-slate-500, .text-slate-900, .text-amber-950, .text-slate-400, .text-slate-700, .text-indigo-600, .text-emerald-800 {
                            color: black !important;
                        }
                    }
                  `}</style>
                  <div 
                    className="print-layout-container flex-1 border border-black p-6 flex flex-col h-full bg-white rounded-sm overflow-visible gap-1"
                    style={{
                        paddingTop: `${margins.top}mm`,
                        paddingRight: `${margins.right}mm`,
                        paddingBottom: `${margins.bottom}mm`,
                        paddingLeft: `${margins.left}mm`,
                        margin: orientation === 'portrait' ? '5mm' : '10px',
                        boxSizing: 'border-box'
                    }}
                  >
                    
                    <div className="flex justify-between items-center px-4 py-2 border-b border-black mb-1 print:border-black">
                        <div className="text-right">
                            <h1 className="text-xl font-black text-indigo-900 leading-tight print:text-black print:text-xl">{systemSettings.companyNameAr}</h1>
                            <p className="text-[10px] font-bold text-slate-500 print:text-black">{systemSettings.branchNameAr}</p>
                        </div>
                        <div className="text-center flex flex-col items-center">
                            <div className="bg-white text-indigo-900 px-4 py-0.5 rounded-xl mb-1 min-w-[180px] flex flex-col items-center justify-center border-2 border-slate-100 shadow-sm overflow-hidden relative print:border-none print:shadow-none">
                                {systemSettings.logoUrl ? (
                                    <img src={systemSettings.logoUrl} alt="Logo" style={{ width: `${logoSize * 0.8}px` }} className="object-contain max-h-16 transition-all duration-200" />
                                ) : (
                                    <div className="p-2"><ImageIcon size={32} className="text-indigo-600" /></div>
                                )}
                            </div>
                            <div className="bg-amber-400 text-indigo-950 px-4 py-1 rounded-full font-black text-sm shadow-sm border border-amber-500/30 print:border-black print:bg-white print:text-black print:shadow-none">
                                عمل يوم {new Date(date).toLocaleDateString('ar-EG', { weekday: 'long' })} <span className="font-sans text-xs ml-1">({date})</span>
                            </div>
                        </div>
                        <div className="text-left"><h1 className="text-lg font-bold text-indigo-900 font-sans print:text-black">{systemSettings.companyNameEn}</h1><p className="text-[10px] font-bold text-slate-400 font-sans print:text-black">{systemSettings.branchNameEn}</p></div>
                    </div>

                    <div className="flex bg-[#e7f3ff] text-slate-900 text-center font-black h-10 items-center rounded-lg mb-1 border border-slate-300 overflow-hidden print:bg-white print:border-black">
                        <div className="w-[8%] border-l border-slate-300 h-full flex items-center justify-center text-base print:border-black">الرقم</div>
                        <div onClick={(e) => { e.stopPropagation(); setSelectedCol('currency'); }} className={`w-[20%] border-l border-slate-300 h-full flex items-center justify-center text-base cursor-pointer hover:bg-indigo-100 ${selectedCol === 'currency' ? 'bg-amber-400 text-amber-950 ring-2 ring-inset ring-amber-600' : ''} print:border-black`}>العملة</div>
                        <div onClick={(e) => { e.stopPropagation(); setSelectedCol('amount'); }} className={`w-[18%] border-l border-slate-300 h-full flex items-center justify-center text-base cursor-pointer hover:bg-indigo-100 ${selectedCol === 'amount' ? 'bg-amber-400 text-amber-950 ring-2 ring-inset ring-amber-600' : ''} print:border-black`}>المبلغ</div>
                        {!isNetCashHidden && (<div onClick={(e) => { e.stopPropagation(); setSelectedCol('netCash'); }} className={`w-[16%] border-l border-slate-300 h-full flex items-center justify-center text-xs print:hidden cursor-pointer hover:bg-indigo-100 ${selectedCol === 'netCash' ? 'bg-amber-400 text-amber-950 ring-2 ring-inset ring-amber-600' : ''}`}>الصافي كاش</div>)}
                        <div onClick={(e) => { e.stopPropagation(); setSelectedCol('rate'); }} className={`w-[13%] border-l border-slate-300 h-full flex items-center justify-center text-xs cursor-pointer hover:bg-indigo-100 ${selectedCol === 'rate' ? 'bg-amber-400 text-amber-950 ring-2 ring-inset ring-amber-600' : ''} print:border-black`}>سعر التحويل</div>
                        <div onClick={(e) => { e.stopPropagation(); setSelectedCol('calculated'); }} className={`flex-1 h-full flex items-center justify-center text-base cursor-pointer hover:bg-indigo-100 ${selectedCol === 'calculated' ? 'bg-amber-400 text-amber-950 ring-2 ring-inset ring-amber-600' : ''} print:border-black`}>المبلغ بالقطري</div>
                    </div>

                    <div className="space-y-0.5">
                      {rows.map((row, idx) => {
                        const style = subRowStyles[String(row.id)] || { height: 45, fontSize: 1.3 };
                        return (
                        <div key={row.id} className={`flex group transition-colors border border-slate-100 relative ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'} print:border-black print:bg-white`} style={{ height: `${style.height}px` }}>
                          <div className="w-[8%] border-l border-indigo-900/10 flex items-center justify-center font-black text-lg text-slate-400 print:border-black grid-cell-border print:text-black">{row.id}</div>
                          <div className={`w-[20%] border-l border-indigo-900/10 flex items-center pr-2 font-black text-lg text-slate-700 relative cursor-pointer ${isActive(`${row.id}-currency`) ? 'ring-2 ring-indigo-500 z-10' : ''} ${selectedCol === 'currency' ? 'bg-amber-50/50' : ''} print:border-black grid-cell-border`} onClick={(e) => {e.stopPropagation(); setActiveCell(`${row.id}-currency`)}}>
                              <input 
                                id={`input-currency-${row.id}`}
                                type="text" 
                                value={row.currency} 
                                onChange={(e) => handleRowChange(row.id, 'currency', e.target.value)} 
                                onKeyDown={(e) => handleKeyDownDownwards(e, 'currency', row.id)}
                                className="w-full bg-transparent outline-none border-none p-0 font-black print:text-black" 
                                style={{ textAlign: (colStyles.currency.textAlign) as any, fontSize: `${colStyles.currency.fontSize * style.fontSize * 0.6}rem`, fontFamily: colStyles.currency.fontFamily }} 
                              />
                          </div>
                          <div className={`w-[18%] border-l border-indigo-900/10 p-0 relative cursor-pointer ${isActive(`${row.id}-amount`) ? 'ring-2 ring-indigo-500 z-10' : ''} ${selectedCol === 'amount' ? 'bg-amber-50/50' : ''} print:border-black grid-cell-border`} onClick={(e) => {e.stopPropagation(); setActiveCell(`${row.id}-amount`)}}>
                            <input 
                              id={`input-amount-${row.id}`}
                              type="text" 
                              value={row.amount} 
                              onChange={(e) => handleRowChange(row.id, 'amount', e.target.value)} 
                              onKeyDown={(e) => handleKeyDownDownwards(e, 'amount', row.id)}
                              className="w-full h-full font-black text-lg outline-none bg-transparent font-sans text-center print:text-black" 
                              style={{ textAlign: (colStyles.amount.textAlign) as any, fontSize: `${colStyles.amount.fontSize * style.fontSize * 0.6}rem`, fontFamily: colStyles.amount.fontFamily }} 
                              placeholder="0.00" 
                            />
                          </div>
                          {!isNetCashHidden && (
                              <div className={`w-[16%] border-l border-indigo-900/10 p-0 relative print:hidden ${isActive(`${row.id}-netCash`) ? 'ring-2 ring-indigo-500 z-10' : ''} ${selectedCol === 'netCash' ? 'bg-amber-50/50' : ''}`} onClick={(e) => {e.stopPropagation(); setActiveCell(`${row.id}-netCash`)}}>
                                <input 
                                  id={`input-netCash-${row.id}`}
                                  type="text" 
                                  value={row.netCash} 
                                  onChange={(e) => handleRowChange(row.id, 'netCash', e.target.value)} 
                                  onKeyDown={(e) => handleKeyDownDownwards(e, 'netCash', row.id)}
                                  className="w-full h-full font-black text-lg outline-none bg-indigo-50/30 text-indigo-600 font-sans text-center" 
                                  style={{ textAlign: (colStyles.netCash.textAlign) as any, fontSize: `${colStyles.netCash.fontSize * style.fontSize * 0.6}rem`, fontFamily: colStyles.netCash.fontFamily }} 
                                  placeholder="0.00" 
                                />
                              </div>
                          )}
                          <div className={`w-[13%] border-l border-indigo-900/10 flex items-center justify-center font-black text-lg font-sans text-slate-400 cursor-pointer ${isActive(`${row.id}-rate`) ? 'ring-2 ring-indigo-500 z-10' : ''} ${selectedCol === 'rate' ? 'bg-amber-50/50' : ''} print:border-black grid-cell-border`} onClick={(e) => {e.stopPropagation(); setActiveCell(`${row.id}-rate`)}}>
                              <input 
                                id={`input-rate-${row.id}`}
                                type="text" 
                                value={row.rate} 
                                onChange={(e) => handleRowChange(row.id, 'rate', e.target.value)} 
                                onKeyDown={(e) => handleKeyDownDownwards(e, 'rate', row.id)}
                                className="w-full bg-transparent outline-none border-none p-0 font-black text-center print:text-black" 
                                style={{ textAlign: (colStyles.rate.textAlign) as any, fontSize: `${colStyles.rate.fontSize * style.fontSize * 0.6}rem`, fontFamily: colStyles.rate.fontFamily }} 
                              />
                          </div>
                          <div className={`flex-1 flex items-center pl-4 font-black text-xl font-sans transition-all ${selectedCol === 'calculated' ? 'bg-amber-100 text-amber-900 ring-1 ring-inset ring-amber-200' : 'bg-emerald-50 text-emerald-800'} print:bg-white print:text-black print:border-black grid-cell-border`} style={{ justifyContent: colStyles.calculated.textAlign === 'right' ? 'flex-end' : colStyles.calculated.textAlign === 'center' ? 'center' : 'flex-start', fontSize: `${colStyles.calculated.fontSize * style.fontSize * 0.6}rem`, fontFamily: colStyles.calculated.fontFamily }}>
                              {row.calculated.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </div>
                          <RowControls 
                                currentHeight={style.height} 
                                currentFont={style.fontSize} 
                                onHeightChange={(d) => updateSubRowStyle(String(row.id), 'height', d)} 
                                onFontChange={(d) => updateSubRowStyle(String(row.id), 'fontSize', d)} 
                          />
                        </div>
                      )})}
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1">
                            <div className="bg-slate-50 border-2 border-indigo-900/20 p-2 rounded-xl shadow-inner h-full print:border-black print:bg-white print:shadow-none">
                                <p className="text-[10px] font-black text-indigo-500 mb-1 uppercase tracking-widest flex items-center gap-1 print:text-black"><MessageSquareText size={10}/> الملاحظات</p>
                                {notes.map((note, idx) => (
                                    <input 
                                        key={idx} 
                                        id={`note-input-${idx}`}
                                        type="text" 
                                        value={note} 
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                const nextInput = document.getElementById(`note-input-${idx + 1}`);
                                                if (nextInput) nextInput.focus();
                                            }
                                        }}
                                        onChange={(e) => { const n = [...notes]; n[idx] = e.target.value; setNotes(n); }} 
                                        className="w-full border-b border-dotted border-indigo-900/20 bg-transparent outline-none h-7 transition-colors focus:border-indigo-500 font-black print:border-black" 
                                        style={{ fontSize: `${notesFontSize * 0.8}rem`, fontFamily: notesFontFamily }} 
                                        placeholder="..." 
                                    />
                                ))}
                            </div>
                        </div>
                        <div className="flex flex-col gap-1">
                            <div className="flex items-center justify-between bg-white border border-indigo-900/10 p-2 rounded-lg print:border-black"><span className="font-black text-slate-600 text-xs print:text-black">إجمالي مبالغ الموظفين</span><span className="font-black text-xl font-sans text-indigo-900 print:text-black">{totalEmployeesValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></div>
                            <div className="flex items-center justify-between bg-white border border-indigo-900/10 p-2 rounded-lg print:border-black"><span className="font-black text-slate-600 text-xs print:text-black">المبلغ الإجمالي حسب النظام</span><input type="text" value={systemTotal} onChange={(e) => /^\d*[.,]?\d*$/.test(e.target.value) && setSystemTotal(e.target.value)} className="font-black text-xl font-sans text-slate-800 text-left outline-none border-none bg-white w-32 focus:ring-0 print:text-black" dir="ltr" placeholder="0.00" /></div>
                            <div className={`flex items-center justify-between p-2 rounded-lg border transition-all ${Math.abs(differenceValue) < 0.01 ? 'bg-emerald-50 border-emerald-500 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'} print:bg-white print:border-black print:text-black`}><div className="flex flex-col"><span className="font-black text-base">الفرق</span><span className="text-[8px] uppercase font-bold opacity-60">Final Difference</span></div><span className="font-black text-3xl font-sans">{formattedDifference}</span></div>
                        </div>
                    </div>

                    <div className="mt-1 border-2 border-indigo-900/10 rounded-xl overflow-visible bg-white print:bg-white print:text-black print:border-black print:rounded-none" style={{ pageBreakInside: 'avoid' }}>
                        <div className="bg-indigo-900 text-white text-center py-1 font-black text-xs tracking-wide flex justify-between items-center px-4 print:bg-white print:text-black print:border-b print:border-black">
                            <span className="flex-1 text-center font-black">العملات الخليجية (الفئات أقل من 100)</span>
                        </div>
                        <table className="w-full text-center text-[10px] font-bold border-collapse print:border-black" dir="rtl">
                            <thead><tr className="bg-slate-100 border-b border-indigo-900/10 h-6 print:bg-white print:border-black"><th className="p-0.5 border-l print:border-black">م</th><th className="p-0.5 border-l print:border-black">نوع العملة</th><th className="p-0.5 border-l print:border-black">المبلغ</th><th className="p-0.5 border-l print:border-black">الصرف</th><th className="p-0.5 print:border-black">بالقطري</th></tr></thead>
                            <tbody>
                                {smallRowsData.rows.map((row) => {
                                    if (hiddenCurrencies.includes(row.code)) return null;
                                    const style = subRowStyles[row.code] || { height: 35, fontSize: 1.1 };
                                    return (
                                        <tr key={row.code} className="border-b border-indigo-900/5 bg-white print:bg-white print:border-black relative group" style={{ height: `${style.height}px` }}>
                                            <td className="p-0 border-l print:border-black" style={{ fontSize: `${style.fontSize * 0.7}rem` }}>{row.id}</td>
                                            <td className="p-0 border-l text-right pr-2 font-black print:border-black" style={{ fontSize: `${style.fontSize * 0.7}rem` }}>{row.name}</td>
                                            <td className="p-0 border-l print:border-black"><input type="text" value={smallValues[row.code] || ''} onChange={(e) => /^\d*\.?\d*$/.test(e.target.value) && setSmallValues({...smallValues, [row.code]: e.target.value})} className="w-full h-full text-center bg-transparent font-black font-sans text-indigo-700 outline-none print:text-black" style={{ fontSize: `${style.fontSize * 0.8}rem` }} placeholder="0" /></td>
                                            <td className="p-0 border-l font-sans opacity-50 print:border-black" style={{ fontSize: `${style.fontSize * 0.6}rem` }}>{row.rate.toFixed(3)}</td>
                                            <td className="p-0 font-black font-sans text-emerald-700 bg-emerald-50/20 print:bg-white print:text-black print:border-black" style={{ fontSize: `${style.fontSize * 0.8}rem` }}>{Math.round(row.qar)}</td>
                                            <td className="p-0 border-none print:hidden relative w-0 h-0 overflow-visible">
                                                <RowControls 
                                                    currentHeight={style.height} 
                                                    currentFont={style.fontSize} 
                                                    onHeightChange={(d: number) => updateSubRowStyle(row.code, 'height', d)} 
                                                    onFontChange={(d: number) => updateSubRowStyle(row.code, 'fontSize', d)} 
                                                    onHide={() => setHiddenCurrencies(prev => [...prev, row.code])}
                                                />
                                            </td>
                                        </tr>
                                    );
                                })}
                                <tr className="bg-amber-400 text-indigo-950 h-10 print:bg-white print:text-black print:border-t-2 print:border-black">
                                    <td colSpan={4} className="p-1 text-right pr-10 font-black text-base print:border-black">الإجمالي المقابل بالريال القطري</td>
                                    <td className="p-1 font-black text-xl font-sans underline underline-offset-4 print:border-black">QAR {Math.round(smallRowsData.total).toLocaleString()}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <div className="mt-auto pt-4 px-12 pb-4 flex justify-between items-end border-t border-slate-100 print-signature-section" style={{ pageBreakInside: 'avoid' }}>
                         <div className="text-center w-64 opacity-50">
                            <h3 className="font-black text-[10px] text-slate-400 mb-4 border-b border-slate-200 inline-block px-4 print:text-black print:border-black">توقيع المستلم</h3>
                        </div>
                        <div className="text-center w-64">
                            <h3 className="font-black text-sm text-indigo-900 mb-2 border-b border-indigo-900 inline-block px-8 whitespace-nowrap print:text-black print:border-black">مشرف الشفت</h3>
                            <p className="text-xl font-black text-slate-800 whitespace-nowrap manager-name-print print:text-black" style={{ minHeight: '30px', display: 'block' }}>
                                {managerName}
                            </p>
                        </div>
                    </div>
                  </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
}
