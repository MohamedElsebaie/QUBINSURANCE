import React, { useState, useEffect, useRef, useMemo } from 'react';
import { SavedDocument } from '../types';
import { translations } from '../utils/translations';
import { Printer, Save, RotateCcw, Plus, Minus, Type, Rows, Columns, FileText, AlignCenter, AlignLeft, AlignRight, MousePointer2, Calendar, Calculator, TrendingUp, ArrowDownCircle, ArrowUpCircle, AlertCircle } from 'lucide-react';
import { printElement } from '../utils/printHelper';

interface DailyFundFormProps {
  lang: 'en' | 'ar';
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
}

interface FundRow {
  id: string;
  sequence: number;
  day: string;
  date: string;
  cashWithdrawal: string;
  otherExpenses: string;
  balanceAddition: string;
  netFund: string;
}

const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

const RowDatePicker = ({ date, onDateSelect, lang, fontSize }: { date: string; onDateSelect: (d: string) => void; lang: 'en' | 'ar', fontSize: string }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleDayClick = (selectedDate: Date) => {
    const offset = selectedDate.getTimezoneOffset();
    const localDate = new Date(selectedDate.getTime() - (offset * 60 * 1000));
    onDateSelect(localDate.toISOString().split('T')[0]);
    setIsOpen(false);
  };

  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();

  return (
    <div className="relative w-full h-full" ref={containerRef}>
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="w-full h-full text-center font-bold bg-transparent outline-none cursor-pointer py-1 font-sans text-slate-900"
        style={{ fontSize }}
      >
        {date || '----/--/--'}
      </button>
      {isOpen && (
        <div className={`absolute top-full mt-1 bg-white rounded-lg shadow-2xl border border-gray-300 p-3 z-50 w-64 ${lang === 'ar' ? 'right-0' : 'left-0'}`}>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const d = new Date(new Date().getFullYear(), new Date().getMonth(), day);
              return (
                <button key={day} onClick={() => handleDayClick(d)} className="h-8 w-8 rounded-md text-xs flex items-center justify-center font-bold text-gray-700 hover:bg-indigo-600 hover:text-white">
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const DailyFundForm: React.FC<DailyFundFormProps> = ({ lang, onSaveDocument, initialData }) => {
  const currentLang = lang === 'en' ? 'en' : 'ar';
  const t = (translations[currentLang] || translations.ar || translations.en)?.dailyFund || {
    title: currentLang === 'ar' ? 'صندوق العهدة اليومي' : 'Daily Petty Cash Fund',
    saveToArchive: currentLang === 'ar' ? 'أرشفة' : 'Archive'
  };
  const isRTL = currentLang === 'ar';

  const createInitialRows = (): FundRow[] => {
    return Array.from({ length: 31 }).map((_, i) => ({
      id: generateId(), sequence: i + 1, day: '', date: '', cashWithdrawal: '', otherExpenses: '', balanceAddition: '', netFund: ''
    }));
  };

  const [rows, setRows] = useState<FundRow[]>(initialData?.rows || createInitialRows());
  const [date, setDate] = useState(initialData?.date || new Date().toISOString().split('T')[0]);
  
  const [activeRowId, setActiveRowId] = useState<string | null>(null);
  const [activeColIndex, setActiveColIndex] = useState<number | null>(null);

  const [rowHeights, setRowHeights] = useState<Record<string, number>>(initialData?.rowHeights || {});
  const [colWidths, setColWidths] = useState<Record<number, number>>(initialData?.colWidths || {});
  const [rowFontScales, setRowFontScales] = useState<Record<string, number>>(initialData?.rowFontScales || {});
  
  const [textAlign, setTextAlign] = useState<'right' | 'center' | 'left'>(initialData?.textAlign || 'center');

  // حساب تفاصيل المعادلة والإجمالي الكلي
  const totals = useMemo(() => {
    return rows.reduce((acc, row) => {
        const add = parseFloat(row.balanceAddition) || 0;
        const cash = parseFloat(row.cashWithdrawal) || 0;
        const other = parseFloat(row.otherExpenses) || 0;
        
        acc.totalAdd += add;
        acc.totalCash += cash;
        acc.totalOther += other;
        acc.netTotal += (add - cash - other);
        
        return acc;
    }, { totalAdd: 0, totalCash: 0, totalOther: 0, netTotal: 0 });
  }, [rows]);

  const handleDateChange = (id: string, dateStr: string) => {
    const rowIdx = rows.findIndex(r => r.id === id);
    if (rowIdx === -1) return;

    const [year, month, day] = dateStr.split('-').map(Number);
    const baseDate = new Date(year, month - 1, day);
    const locale = lang === 'ar' ? 'ar-EG' : 'en-US';

    setRows(prev => {
      const newRows = [...prev];
      if (rowIdx === 0) {
        for (let i = 0; i < newRows.length; i++) {
          const nextDate = new Date(baseDate);
          nextDate.setDate(baseDate.getDate() + i);
          const ndYear = nextDate.getFullYear();
          const ndMonth = String(nextDate.getMonth() + 1).padStart(2, '0');
          const ndDay = String(nextDate.getDate()).padStart(2, '0');
          const nextDateStr = `${ndYear}-${ndMonth}-${ndDay}`;
          const dayName = nextDate.toLocaleDateString(locale, { weekday: 'long' });
          newRows[i] = { ...newRows[i], date: nextDateStr, day: dayName };
        }
      } else {
        const dayName = baseDate.toLocaleDateString(locale, { weekday: 'long' });
        newRows[rowIdx] = { ...newRows[rowIdx], date: dateStr, day: dayName };
      }
      return newRows;
    });
  };

  const handleInputChange = (id: string, field: keyof FundRow, val: string) => {
    if (field !== 'cashWithdrawal' && field !== 'otherExpenses' && field !== 'balanceAddition') return;
    setRows(prev => prev.map(row => {
      if (row.id === id) {
        const updatedRow = { ...row, [field]: val };
        // المعادلة: صافي العهدة = إضافة الرصيد - سحب نقدي - مصروفات أخرى
        const add = parseFloat(updatedRow.balanceAddition) || 0;
        const cash = parseFloat(updatedRow.cashWithdrawal) || 0;
        const other = parseFloat(updatedRow.otherExpenses) || 0;
        const net = add - cash - other;
        return { ...updatedRow, netFund: net !== 0 ? net.toFixed(2) : '' };
      }
      return row;
    }));
  };

  const handleRowScale = (delta: number) => {
    if (!activeRowId) return;
    setRowHeights(prev => ({
      ...prev,
      [activeRowId]: Math.max(20, (prev[activeRowId] || 40) + delta * 10)
    }));
  };

  const handleColScale = (delta: number) => {
    if (activeColIndex === null) return;
    setColWidths(prev => ({
      ...prev,
      [activeColIndex]: Math.max(2, (prev[activeColIndex] || 10) + delta)
    }));
  };

  const handleFontScale = (delta: number) => {
    if (!activeRowId) return;
    setRowFontScales(prev => ({
      ...prev,
      [activeRowId]: Math.max(0.5, (prev[activeRowId] || 1) + delta * 0.1)
    }));
  };

  const clearFormatting = () => {
    setRowHeights({});
    setColWidths({});
    setRowFontScales({});
    setActiveRowId(null);
    setActiveColIndex(null);
  };

  return (
    <div className="animate-fade-in space-y-6" onClick={() => { setActiveRowId(null); setActiveColIndex(null); }}>
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col gap-4 print:hidden" onClick={e => e.stopPropagation()}>
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex flex-col">
            <h2 className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
            <div className="flex items-center gap-2 mt-1">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${activeRowId || activeColIndex !== null ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
                    {activeRowId || activeColIndex !== null ? 'تحكم فردي مفعل' : 'حدد خلية للتحكم الفردي'}
                </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 justify-center">
            <button onClick={clearFormatting} className="bg-slate-100 text-slate-600 px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-slate-200 transition-colors" title="إعادة تعيين التنسيق"><RotateCcw size={18} /><span>مسح التنسيق</span></button>
            <button onClick={() => onSaveDocument?.({ type: 'DailyFundForm', title: `صندوق العهدة - ${date}`, date: new Date().toISOString(), data: { rows, date, rowHeights, colWidths, rowFontScales, textAlign } })} className="bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-slate-50 transition-colors shadow-sm"><Save size={18} className="text-indigo-600" /><span>{t.saveToArchive}</span></button>
            <div className="flex bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/20 overflow-hidden">
                <button onClick={() => printElement('printable-form', 'landscape')} className="px-4 py-2 text-white hover:bg-indigo-700 font-bold transition-all flex items-center gap-2 border-r border-indigo-500" title="طباعة أفقي"><Printer size={18} /><span>أفقي</span></button>
                <button onClick={() => printElement('printable-form', 'portrait')} className="px-4 py-2 text-white hover:bg-indigo-700 font-bold transition-all flex items-center gap-2" title="طباعة رأسي"><FileText size={18} /><span>رأسي</span></button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl border border-slate-100 dark:border-slate-700">
           <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
              <button onClick={() => setTextAlign('left')} className={`p-1.5 rounded ${textAlign === 'left' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400'}`}><AlignLeft size={16}/></button>
              <button onClick={() => setTextAlign('center')} className={`p-1.5 rounded ${textAlign === 'center' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400'}`}><AlignCenter size={16}/></button>
              <button onClick={() => setTextAlign('right')} className={`p-1.5 rounded ${textAlign === 'right' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400'}`}><AlignRight size={16}/></button>
           </div>
           <div className={`flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border transition-all ${activeRowId ? 'border-indigo-500 ring-2 ring-indigo-500/10' : 'border-slate-200 opacity-50'}`}>
              <Rows size={16} className={activeRowId ? 'text-indigo-600' : 'text-slate-400'} />
              <button disabled={!activeRowId} onClick={() => handleRowScale(-1)} className="p-1 hover:bg-slate-100 rounded text-slate-500"><Minus size={14}/></button>
              <span className="text-[10px] font-bold w-12 text-center text-slate-900">{activeRowId ? `${rowHeights[activeRowId] || 40}px` : '--'}</span>
              <button disabled={!activeRowId} onClick={() => handleRowScale(1)} className="p-1 hover:bg-slate-100 rounded text-slate-500"><Plus size={14}/></button>
           </div>
           <div className={`flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border transition-all ${activeColIndex !== null ? 'border-indigo-500 ring-2 ring-indigo-500/10' : 'border-slate-200 opacity-50'}`}>
              <Columns size={16} className={activeColIndex !== null ? 'text-indigo-600' : 'text-slate-400'} />
              <button disabled={activeColIndex === null} onClick={() => handleColScale(-1)} className="p-1 hover:bg-slate-100 rounded text-slate-500"><Minus size={14}/></button>
              <span className="text-[10px] font-bold w-12 text-center text-slate-900">{activeColIndex !== null ? `${colWidths[activeColIndex] || 'Auto'}` : '--'}</span>
              <button disabled={activeColIndex === null} onClick={() => handleColScale(1)} className="p-1 hover:bg-slate-100 rounded text-slate-500"><Plus size={14}/></button>
           </div>
           <div className={`flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border transition-all ${activeRowId ? 'border-indigo-500 ring-2 ring-indigo-500/10' : 'border-slate-200 opacity-50'}`}>
              <Type size={16} className={activeRowId ? 'text-indigo-600' : 'text-slate-400'} />
              <button disabled={!activeRowId} onClick={() => handleFontScale(-1)} className="p-1 hover:bg-slate-100 rounded text-slate-500"><Minus size={14}/></button>
              <span className="text-[10px] font-bold w-12 text-center text-slate-900">{activeRowId ? `${Math.round((rowFontScales[activeRowId] || 1) * 100)}%` : '--'}</span>
              <button disabled={!activeRowId} onClick={() => handleFontScale(1)} className="p-1 hover:bg-slate-100 rounded text-slate-500"><Plus size={14}/></button>
           </div>
        </div>
      </div>

      <div className="bg-slate-100 dark:bg-slate-800/50 p-4 md:p-8 rounded-2xl overflow-x-auto flex flex-col items-center">
        
        {/* Total Summary Card - Hidden on Print */}
        <div className="w-full max-w-[210mm] mb-6 bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-indigo-100 dark:border-slate-700 flex flex-col md:flex-row items-center justify-between gap-6 print:hidden">
            <div className="flex items-center gap-4">
                <div className="p-4 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 rounded-2xl">
                    <Calculator size={28} />
                </div>
                <div>
                    <h3 className="text-xl font-black text-slate-800 dark:text-white">{isRTL ? 'إجمالي رصيد العهدة الكلي' : 'Total Net Fund Balance'}</h3>
                    <p className="text-xs text-slate-500 font-bold mt-1">المعادلة: إضافة الرصيد - سحب نقدي - مصروفات أخرى</p>
                </div>
            </div>
            
            <div className="flex flex-wrap items-center justify-center gap-4">
                <div className="flex flex-col items-center px-4 py-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl border border-emerald-100 dark:border-emerald-800">
                    <div className="flex items-center gap-1 text-emerald-600 mb-1">
                        <ArrowUpCircle size={14} />
                        <span className="text-[10px] font-black uppercase">إجمالي الإضافات</span>
                    </div>
                    <span className="text-lg font-black text-slate-800 dark:text-white font-sans">{totals.totalAdd.toLocaleString()}</span>
                </div>

                <div className="flex flex-col items-center px-4 py-2 bg-rose-50 dark:bg-rose-900/20 rounded-xl border border-rose-100 dark:border-rose-800">
                    <div className="flex items-center gap-1 text-rose-600 mb-1">
                        <ArrowDownCircle size={14} />
                        <span className="text-[10px] font-black uppercase">إجمالي السحب</span>
                    </div>
                    <span className="text-lg font-black text-slate-800 dark:text-white font-sans">{totals.totalCash.toLocaleString()}</span>
                </div>

                <div className="flex flex-col items-center px-4 py-2 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-100 dark:border-amber-800">
                    <div className="flex items-center gap-1 text-amber-600 mb-1">
                        <AlertCircle size={14} />
                        <span className="text-[10px] font-black uppercase">مصروفات أخرى</span>
                    </div>
                    <span className="text-lg font-black text-slate-800 dark:text-white font-sans">{totals.totalOther.toLocaleString()}</span>
                </div>

                <div className="w-px h-10 bg-slate-200 dark:bg-slate-700 hidden md:block"></div>

                <div className="flex items-center gap-3">
                    <TrendingUp size={24} className={totals.netTotal >= 0 ? 'text-emerald-500' : 'text-rose-500'} />
                    <div className={`text-4xl font-black font-sans ${totals.netTotal >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}>
                        {totals.netTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })} 
                        <span className="text-sm text-slate-400 ml-2 font-bold">QAR</span>
                    </div>
                </div>
            </div>
        </div>

        <div id="printable-form" className="bg-white text-black shadow-xl relative box-border" style={{ width: 'fit-content', minWidth: '210mm', minHeight: '297mm', fontFamily: "'Cairo', sans-serif" }} dir="rtl">
          <div className="p-6 w-full h-full flex flex-col items-center">
            <h1 className="text-2xl font-black text-black border-b-4 border-black pb-1 px-12 mb-8 inline-block uppercase tracking-widest">صندوق العهدة اليومي</h1>
            
            <table className="border-collapse border-[3px] border-black text-center table-fixed w-full text-slate-900">
              <colgroup>
                 <col style={{ width: `${colWidths[0] || 5}%` }} />
                 <col style={{ width: `${colWidths[1] || 10}%` }} />
                 <col style={{ width: `${colWidths[2] || 16}%` }} />
                 <col style={{ width: `${colWidths[3] || 14}%` }} />
                 <col style={{ width: `${colWidths[4] || 30}%` }} />
                 <col style={{ width: `${colWidths[5] || 12}%` }} />
                 <col style={{ width: `${colWidths[6] || 13}%` }} />
              </colgroup>
              <thead>
                <tr className="bg-[#d9d9d9] font-black border-b-[3px] border-black h-14 text-lg print:bg-[#d9d9d9] print-color-adjust text-slate-900">
                  <th onClick={(e) => { e.stopPropagation(); setActiveColIndex(0); }} className={`border-l-[2px] border-black cursor-pointer hover:bg-slate-200 transition-colors ${activeColIndex === 0 ? 'bg-indigo-100' : ''}`}>م</th>
                  <th onClick={(e) => { e.stopPropagation(); setActiveColIndex(1); }} className={`border-l-[2px] border-black cursor-pointer hover:bg-slate-200 transition-colors ${activeColIndex === 1 ? 'bg-indigo-100' : ''}`}>اليوم</th>
                  <th onClick={(e) => { e.stopPropagation(); setActiveColIndex(2); }} className={`border-l-[2px] border-black cursor-pointer hover:bg-slate-200 transition-colors ${activeColIndex === 2 ? 'bg-indigo-100' : ''}`}>التاريخ</th>
                  <th onClick={(e) => { e.stopPropagation(); setActiveColIndex(3); }} className={`border-l-[2px] border-black cursor-pointer hover:bg-slate-200 transition-colors ${activeColIndex === 3 ? 'bg-indigo-100' : ''}`}>سحب نقدي (ر.ق)</th>
                  <th onClick={(e) => { e.stopPropagation(); setActiveColIndex(4); }} className={`border-l-[2px] border-black cursor-pointer hover:bg-slate-200 transition-colors ${activeColIndex === 4 ? 'bg-indigo-100' : ''}`}>مصروفات أخرى</th>
                  <th onClick={(e) => { e.stopPropagation(); setActiveColIndex(5); }} className={`border-l-[2px] border-black cursor-pointer hover:bg-slate-200 transition-colors ${activeColIndex === 5 ? 'bg-indigo-100' : ''}`}>إضافة للرصيد</th>
                  <th onClick={(e) => { e.stopPropagation(); setActiveColIndex(6); }} className={`cursor-pointer hover:bg-slate-200 transition-colors ${activeColIndex === 6 ? 'bg-indigo-100' : ''}`}>صافي العهدة</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isRowActive = activeRowId === row.id;
                  const rowHeight = rowHeights[row.id] || 40;
                  const rowFontSize = (rowFontScales[row.id] || 1) * 0.875;

                  return (
                    <tr 
                      key={row.id} 
                      onClick={(e) => { e.stopPropagation(); setActiveRowId(row.id); }}
                      className={`border-b-2 border-black transition-all ${isRowActive ? 'bg-indigo-50/30 ring-2 ring-indigo-500 ring-inset' : 'hover:bg-slate-50'}`}
                      style={{ height: `${rowHeight}px` }}
                    >
                      <td className={`border-l-2 border-black font-black text-slate-900 ${isRowActive ? 'bg-indigo-100/50' : 'bg-gray-50'}`}>{row.sequence}</td>
                      <td onClick={(e) => { e.stopPropagation(); setActiveRowId(row.id); setActiveColIndex(1); }} className={`border-l-2 border-black font-bold whitespace-nowrap px-1 cursor-pointer text-slate-900 ${activeColIndex === 1 ? 'bg-indigo-50/50' : ''}`} style={{ fontSize: `${rowFontSize}rem` }}>{row.day}</td>
                      <td onClick={(e) => { e.stopPropagation(); setActiveRowId(row.id); setActiveColIndex(2); }} className={`border-l-2 border-black p-0 cursor-pointer ${activeColIndex === 2 ? 'bg-indigo-50/50' : ''}`}>
                          <RowDatePicker 
                              date={row.date} 
                              onDateSelect={(d) => handleDateChange(row.id, d)} 
                              lang={lang} 
                              fontSize={`${rowFontSize}rem`}
                          />
                      </td>
                      <td onClick={(e) => { e.stopPropagation(); setActiveRowId(row.id); setActiveColIndex(3); }} className={`border-l-2 border-black p-0 cursor-pointer ${activeColIndex === 3 ? 'bg-indigo-50/50' : ''}`}>
                          <input 
                              type="text" 
                              value={row.cashWithdrawal} 
                              onFocus={() => { setActiveRowId(row.id); setActiveColIndex(3); }}
                              onChange={(e) => handleInputChange(row.id, 'cashWithdrawal', e.target.value)} 
                              className="w-full h-full bg-transparent outline-none font-bold font-sans text-slate-900" 
                              style={{ textAlign, fontSize: `${rowFontSize}rem` }}
                          />
                      </td>
                      <td onClick={(e) => { e.stopPropagation(); setActiveRowId(row.id); setActiveColIndex(4); }} className={`border-l-2 border-black p-0 cursor-pointer ${activeColIndex === 4 ? 'bg-indigo-50/50' : ''}`}>
                          <input 
                              type="text" 
                              value={row.otherExpenses} 
                              onFocus={() => { setActiveRowId(row.id); setActiveColIndex(4); }}
                              onChange={(e) => handleInputChange(row.id, 'otherExpenses', e.target.value)} 
                              className="w-full h-full bg-transparent px-2 font-bold focus:bg-yellow-50 transition-colors text-slate-900" 
                              style={{ textAlign, fontSize: `${rowFontSize}rem` }}
                          />
                      </td>
                      <td onClick={(e) => { e.stopPropagation(); setActiveRowId(row.id); setActiveColIndex(5); }} className={`border-l-2 border-black p-0 cursor-pointer ${activeColIndex === 5 ? 'bg-indigo-50/50' : ''}`}>
                          <input 
                              type="text" 
                              value={row.balanceAddition} 
                              onFocus={() => { setActiveRowId(row.id); setActiveColIndex(5); }}
                              onChange={(e) => handleInputChange(row.id, 'balanceAddition', e.target.value)} 
                              className="w-full h-full bg-transparent outline-none font-bold font-sans text-slate-900" 
                              style={{ textAlign, fontSize: `${rowFontSize}rem` }}
                          />
                      </td>
                      <td onClick={(e) => { e.stopPropagation(); setActiveRowId(row.id); setActiveColIndex(6); }} className={`font-black text-indigo-700 bg-indigo-50/30 font-sans cursor-pointer ${activeColIndex === 6 ? 'bg-indigo-100/50' : ''}`} style={{ fontSize: `${rowFontSize}rem` }}>
                          {row.netFund}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DailyFundForm;