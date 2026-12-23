import React, { useState, useEffect, useMemo, useRef } from 'react';
import { translations } from '../utils/translations';
import { Printer, Upload, Image as ImageIcon, Save, Calendar, RotateCcw, AlertTriangle, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import useAppStore from '../store/useAppStore';

const CURRENCIES = [
    { code: 'QAR', name: 'ريال قطري', denoms: [500, 200, 100, 50, 20, 10, 5, 1] }, 
    { code: 'SAR', name: 'ريال سعودي', denoms: [500, 200, 100, 50, 20, 10, 5, 1] }, 
    { code: 'AED', name: 'درهم إماراتي', denoms: [1000, 500, 200, 100, 50, 20, 10, 5] }, 
    { code: 'OMR', name: 'ريال عماني', denoms: [50, 20, 10, 5, 1, 0.5, 0.1] },
    { code: 'KWD', name: 'دينار كويتي', denoms: [20, 10, 5, 1, 0.5, 0.25] }, 
    { code: 'BHD', name: 'دينار بحريني', denoms: [20, 10, 5, 1, 0.5] }
];

const EXCHANGE_RATES: Record<string, number> = { 'QAR': 1.00, 'SAR': 0.90, 'AED': 0.90, 'OMR': 9.00, 'KWD': 10.50, 'BHD': 9.00 };

const calculateCurrencyTotal = (currencyCode: string, counts: Record<string, Record<string, string>>) => { 
  const currCounts = counts[currencyCode]; 
  if (!currCounts) return 0; 
  let total = 0; 
  Object.entries(currCounts).forEach(([denomStr, countStr]) => { 
    const denom = parseFloat(String(denomStr)); 
    const count = parseInt(String(countStr)) || 0; 
    total += denom * count; 
  }); 
  return total; 
};

const CurrencyTable = ({ currency, counts, onCountChange, t }: { currency: typeof CURRENCIES[0], counts: Record<string, Record<string, string>>, onCountChange: (code: string, denom: number, val: string) => void, t: any }) => {
  const total = calculateCurrencyTotal(currency.code, counts);
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => { 
    if (e.key === 'Enter') { 
      e.preventDefault(); 
      const inputs = Array.from(document.querySelectorAll('.cash-count-input')) as HTMLInputElement[]; 
      const index = inputs.indexOf(e.currentTarget); 
      if (index > -1 && index < inputs.length - 1) { 
        const nextInput = inputs[index + 1]; 
        nextInput.focus(); 
        nextInput.select(); 
      } 
    } 
  };
  return (
    <div className="border-[3px] border-black flex flex-col h-full bg-white text-center shadow-sm">
      <div className="bg-[#c6e0b4] py-2 font-bold text-xl border-b-2 border-black">{currency.name}</div>
      <div className="bg-[#1f497d] text-white flex border-b-2 border-black text-sm font-bold">
        <div className="flex-1 py-1 border-r border-white font-sans">{currency.code}</div>
        <div className="flex-1 py-1 border-r border-white font-sans">COUNT {currency.code}</div>
        <div className="w-16 py-1">{t.denom}</div>
      </div>
      <div className="flex-1">
        {currency.denoms.map((denom, idx) => {
          const countStr = counts[currency.code]?.[String(denom)] || ""; 
          const count = parseInt(countStr) || 0; 
          const value = count * denom;
          return (
            <div key={denom} className={`flex border-b border-black last:border-b-0 text-sm font-bold ${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}>
              <div className="flex-1 py-1 border-r border-black flex items-center justify-center font-sans">
                {value > 0 ? value.toLocaleString(undefined, { maximumFractionDigits: 3 }) : "0"}
              </div>
              <div className="flex-1 p-0 border-r border-black bg-blue-50/30 relative">
                <input 
                  type="text" 
                  value={countStr} 
                  onChange={(e) => onCountChange(currency.code, denom, e.target.value)} 
                  onKeyDown={handleKeyDown} 
                  className="w-full h-full text-center bg-transparent outline-none font-bold text-black absolute inset-0 cash-count-input font-sans" 
                />
              </div>
              <div className="w-16 py-1 bg-[#1f497d] text-white font-sans">{denom}</div>
            </div>
          );
        })}
      </div>
      <div className="flex border-t-[3px] border-black font-bold text-lg">
        <div className="flex-1 py-2 text-left pl-2 text-base font-sans">{currency.code} {total.toLocaleString(undefined, { maximumFractionDigits: 3 })}</div>
        <div className="flex-1 py-2 bg-gray-200 border-l border-black text-right pr-2 text-base font-sans">{currency.code} 0</div>
        <div className="w-16 py-2 bg-[#ffc000] border-l border-black text-xs flex items-center justify-center font-sans">TOTAL</div>
      </div>
    </div>
  );
};

const ProfessionalDatePicker = ({ date, onChange, lang }: { date: string; onChange: (d: string) => void; lang: 'en' | 'ar' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const validDate = useMemo(() => { const d = new Date(date); return isNaN(d.getTime()) ? new Date() : d; }, [date]);
  const [currentMonth, setCurrentMonth] = useState(validDate); 
  const containerRef = useRef<HTMLDivElement>(null); 
  const isRTL = lang === 'ar';
  
  useEffect(() => { 
    const handleClick = (e: MouseEvent) => { 
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) { 
        setIsOpen(false); 
      } 
    }; 
    document.addEventListener('mousedown', handleClick); 
    return () => document.removeEventListener('mousedown', handleClick); 
  }, []);

  const handleDayClick = (day: number) => { 
    const selectedDate = new Date(currentMonth); 
    selectedDate.setDate(day); 
    const offset = selectedDate.getTimezoneOffset(); 
    const localDate = new Date(selectedDate.getTime() - (offset*60*1000)); 
    onChange(localDate.toISOString().split('T')[0]); 
    setIsOpen(false); 
  };

  const formattedDisplay = useMemo(() => { 
    const dayName = validDate.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'long' }); 
    const d = String(validDate.getDate()).padStart(2, '0'); 
    const m = String(validDate.getMonth() + 1).padStart(2, '0'); 
    const y = validDate.getFullYear(); 
    return `${dayName} ${d}/${m}/${y}`; 
  }, [validDate, lang]);

  return (
    <div className="relative" ref={containerRef}>
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 hover:bg-white dark:hover:bg-slate-700 transition-all hover:shadow-md min-w-[240px] group text-right">
        <Calendar size={18} className="text-indigo-500 group-hover:scale-110 transition-transform" />
        <span className="text-sm font-bold text-slate-800 dark:text-white mx-auto tracking-wide">{formattedDisplay}</span>
      </button>
      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-5 z-50 w-80 animate-in zoom-in-95 ${isRTL ? 'right-0' : 'left-0'}`}>
          <div className="flex justify-between items-center mb-4">
            <button type="button" onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))} className="p-1 hover:bg-slate-100 rounded text-slate-500">
              <ChevronRight size={20} className={isRTL ? "" : "rotate-180"} />
            </button>
            <span className="font-bold">{currentMonth.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' })}</span>
            <button type="button" onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))} className="p-1 hover:bg-slate-100 rounded text-slate-500">
              <ChevronLeft size={20} className={isRTL ? "" : "rotate-180"} />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 31 }).map((_, i) => { 
              const day = i + 1; 
              const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day); 
              if (d.getMonth() !== currentMonth.getMonth()) return null; 
              return (
                <button 
                  key={day} 
                  onClick={() => handleDayClick(day)} 
                  className="h-9 w-9 rounded-lg text-sm flex items-center justify-center hover:bg-indigo-600 hover:text-white transition-colors"
                >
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

const CashForm: React.FC = () => {
  const { lang, onSaveDocument, initialFormData } = useAppStore(state => ({
    lang: state.lang,
    onSaveDocument: state.handleSaveDocument,
    initialFormData: state.initialFormData,
  }));
  
  const t = translations[lang].cash;
  const isRTL = lang === 'ar';
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [counts, setCounts] = useState<Record<string, Record<string, string>>>({});
  const [atmTotal, setAtmTotal] = useState<string>('');

  useEffect(() => { 
    if (initialFormData) { 
      if (initialFormData.counts) setCounts(initialFormData.counts); 
      if (initialFormData.date) setDate(initialFormData.date); 
      if (initialFormData.atmTotal) setAtmTotal(initialFormData.atmTotal); 
    } else { 
      const init: Record<string, Record<string, string>> = {}; 
      CURRENCIES.forEach(curr => { 
        init[curr.code] = {}; 
        curr.denoms.forEach(d => { init[curr.code][String(d)] = ""; }); 
      }); 
      setCounts(init); 
    } 
  }, [initialFormData]);

  const grandTotalQAR = useMemo(() => { 
    let total = 0; 
    CURRENCIES.forEach(curr => { 
      const nativeVal = calculateCurrencyTotal(curr.code, counts); 
      const rate = EXCHANGE_RATES[curr.code] || 0; 
      total += (nativeVal * rate); 
    }); 
    return total; 
  }, [counts]);

  const totalDailyAmount = useMemo(() => { 
    const atm = parseFloat(atmTotal) || 0; 
    return grandTotalQAR + atm; 
  }, [grandTotalQAR, atmTotal]);

  const handleClear = () => {
    if (window.confirm(isRTL ? 'هل أنت متأكد من مسح جميع البيانات؟' : 'Clear all data?')) {
      const resetCounts: Record<string, Record<string, string>> = {};
      CURRENCIES.forEach(curr => {
        resetCounts[curr.code] = {};
        curr.denoms.forEach(d => { resetCounts[curr.code][String(d)] = ""; });
      });
      setCounts(resetCounts);
      setAtmTotal('');
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 flex flex-col xl:flex-row justify-between items-center gap-4 print:hidden">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">{t.subtitle}</p>
        </div>
        <div className="flex items-center gap-3">
            <ProfessionalDatePicker date={date} onChange={setDate} lang={lang} />
            <button onClick={handleClear} className="bg-rose-100 hover:bg-rose-200 text-rose-700 px-4 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all">
              <RotateCcw size={18} />
              <span>تفريغ</span>
            </button>
            <button onClick={() => onSaveDocument?.({ type: 'CashForm', title: `Cash Form - ${date}`, date: new Date().toISOString(), data: { date, counts, atmTotal } })} className="bg-white border border-slate-200 text-slate-700 px-4 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all shadow-sm">
              <Save size={18} className="text-indigo-600" />
              <span>{t.saveToArchive}</span>
            </button>
            <button onClick={() => printElement('printable-form', 'landscape')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 transition-all shadow-lg">
              <Printer size={18} />
              <span>طباعة</span>
            </button>
        </div>
      </div>

      <div className="bg-slate-100 dark:bg-slate-800/50 p-4 md:p-8 rounded-2xl overflow-x-auto flex justify-center">
        <div id="printable-form" className="bg-white text-black shadow-xl box-border" style={{ width: '297mm', minHeight: '210mm', fontFamily: "'Cairo', 'Inter', sans-serif" }} dir="rtl">
          <div className="flex-1 m-2 border-[4px] border-black p-4 flex flex-col h-full bg-white">
            <div className="flex justify-between items-center mb-6 border-b-2 border-black pb-2">
              <div className="text-right w-1/3"><h2 className="text-xl font-bold">المكتب القطري الموحد للتأمين</h2></div>
              <div className="text-center w-1/3"><h1 className="text-3xl font-extrabold bg-yellow-300 inline-block px-4 py-1 border border-black rounded">نموذج الكاش</h1></div>
              <div className="w-1/3"></div>
            </div>
            
            <div className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="flex flex-col items-center bg-gray-50 border-[3px] border-black p-4 rounded-xl shadow-sm">
                  <h3 className="text-xl font-bold mb-2">إجمالي العملات (QAR)</h3>
                  <div className="text-3xl font-extrabold text-black bg-[#ffc000] px-4 py-2 border-2 border-black rounded w-full text-center font-sans">
                    {grandTotalQAR.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="flex flex-col items-center bg-blue-50 border-[3px] border-black p-4 rounded-xl shadow-sm">
                  <h3 className="text-xl font-bold mb-2">إجمالي السحب الآلي ATM</h3>
                  <input 
                    type="text" 
                    value={atmTotal} 
                    onChange={(e) => { if (e.target.value === '' || /^\d*\.?\d*$/.test(e.target.value)) setAtmTotal(e.target.value); }} 
                    className="text-3xl font-extrabold text-black bg-white px-4 py-2 border-2 border-black rounded w-full text-center outline-none font-sans" 
                    placeholder="0.00" 
                  />
                </div>
                <div className="flex flex-col items-center bg-green-50 border-[3px] border-black p-4 rounded-xl shadow-sm">
                  <h3 className="text-xl font-bold mb-2">الإجمالي الكلي لليوم</h3>
                  <div className="text-3xl font-extrabold text-white bg-green-600 px-4 py-2 border-2 border-black rounded w-full text-center shadow-md font-sans">
                    {totalDailyAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
            </div>

            <div className="grid grid-cols-3 gap-4 flex-1">
              {CURRENCIES.map(curr => (
                <div key={curr.code} className="h-full">
                  <CurrencyTable 
                    currency={curr} 
                    counts={counts} 
                    onCountChange={(c, d, v) => { if (v === '' || /^\d*$/.test(v)) setCounts(prev => ({ ...prev, [c]: { ...prev[c], [String(d)]: v } })); }} 
                    t={t} 
                  />
                </div>
              ))}
            </div>

            <div className="mt-8 py-8 px-12 flex justify-end items-end border-t-2 border-black/10">
                <div className="text-center w-80">
                    <h3 className="font-black text-xl text-indigo-900 mb-4 border-b-2 border-indigo-900 inline-block px-10">مسئول الشفت</h3>
                    <div className="relative">
                        <p className="text-3xl font-black text-slate-800">محمد السباعي</p>
                    </div>
                </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CashForm;