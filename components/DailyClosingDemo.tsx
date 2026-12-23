
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SavedDocument, WordAnalysisRecord, SystemSettings } from '../types';
import { translations } from '../utils/translations';
import { Printer, Save, RotateCcw, Calendar, ChevronRight, ChevronLeft, Car, Truck, Download, Loader2, Trophy, Sparkles, Maximize2, Minimize2, Plus, Minus, CreditCard, Banknote as CashIcon, Coins, FileSpreadsheet, CheckCircle2, AlertTriangle, Calculator, Trash2, Globe, MousePointer2, Hash, DollarSign, Type } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { db } from '../firebaseConfig';
import { collection, query, getDocs, where } from "firebase/firestore";
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';

interface DailyClosingDemoProps {
  lang: 'en' | 'ar';
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings: SystemSettings;
}

interface RowStyle {
    height: number;
    fontSize: number;
}

const ProfessionalDatePicker = ({ date, onChange, lang, fontSize, tabIndex }: { date: string; onChange: (d: string) => void; lang: 'en' | 'ar', fontSize?: string, tabIndex?: number }) => {
  const [isOpen, setIsOpen] = useState(false);
  const validDate = useMemo(() => { 
    const d = new Date(date); 
    return isNaN(d.getTime()) ? new Date() : d; 
  }, [date]);
  const [currentMonth, setCurrentMonth] = useState(validDate);
  const containerRef = useRef<HTMLDivElement>(null);
  const isRTL = lang === 'ar';

  useEffect(() => { const handleClick = (e: MouseEvent) => { if (containerRef.current && !containerRef.current.contains(e.target as Node)) { setIsOpen(false); } }; document.addEventListener('mousedown', handleClick); return () => document.removeEventListener('mousedown', handleClick); }, []);
  useEffect(() => { setCurrentMonth(validDate); }, [validDate.getMonth(), validDate.getFullYear()]);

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
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        tabIndex={tabIndex}
        className="date-picker-trigger flex items-center justify-center gap-2 h-full w-full bg-white hover:bg-slate-50 transition-all font-black text-xl px-2 border-b-2 border-slate-100 group focus:ring-4 focus:ring-indigo-500/20 outline-none focus:bg-indigo-50/30"
      >
        <Calendar size={24} className="text-indigo-500 group-hover:scale-110 transition-transform print:hidden" />
        <span className="font-sans text-slate-800 tracking-tight" style={{ fontSize: fontSize || '1.5rem' }}>{validDate.toISOString().split('T')[0]}</span>
      </button>
      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 z-[500] w-80 animate-in zoom-in-95 ${isRTL ? 'right-0' : 'left-0'}`}>
          <div className="flex justify-between items-center mb-4"><button onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))} className="p-1 hover:bg-slate-100 rounded transition-colors"><ChevronRight size={20} className={isRTL ? "" : "rotate-180"} /></button><span className="font-bold text-slate-700">{monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}</span><button onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))} className="p-1 hover:bg-slate-100 rounded transition-colors"><ChevronLeft size={20} className={isRTL ? "" : "rotate-180"} /></button></div>
          <div className="grid grid-cols-7 gap-1 mb-2 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">{weekDays.map(d => <span key={d}>{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: startDay }).map((_, i) => <div key={`empty-${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => { 
              const day = i + 1; 
              const isSelected = validDate.getDate() === day && validDate.getMonth() === currentMonth.getMonth() && validDate.getFullYear() === currentMonth.getFullYear(); 
              return (<button key={day} onClick={() => handleDayClick(day)} className={`h-9 w-9 rounded-lg text-sm flex items-center justify-center font-bold transition-all ${isSelected ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-600'}`}>{day}</button>); 
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const RowControls = ({ currentHeight, currentFont, onHeightChange, onFontChange }: { currentHeight: number, currentFont: number, onHeightChange: (d: number) => void, onFontChange: (d: number) => void }) => (
    <div className="RowControls absolute left-0 top-0 h-full flex items-center gap-1 pl-1 opacity-0 group-hover:opacity-100 transition-all duration-300 bg-white/80 backdrop-blur-md print:hidden border-r border-slate-200 z-[60] -translate-x-1 group-hover:translate-x-0">
        <div className="flex flex-col gap-1 p-1 bg-slate-50 rounded-lg border border-slate-100">
            <button onClick={(e) => { e.stopPropagation(); onHeightChange(10); }} className="p-1 hover:bg-indigo-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Maximize2 size={10} /></button>
            <button onClick={(e) => { e.stopPropagation(); onHeightChange(-10); }} className="p-1 hover:bg-indigo-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Minimize2 size={10} /></button>
        </div>
        <div className="flex flex-col gap-1 p-1 bg-slate-50 rounded-lg border border-slate-100">
            <button onClick={(e) => { e.stopPropagation(); onFontChange(0.1); }} className="p-1 hover:bg-emerald-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Plus size={10} /></button>
            <button onClick={(e) => { e.stopPropagation(); onFontChange(-0.1); }} className="p-1 hover:bg-emerald-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Minus size={10} /></button>
        </div>
    </div>
);

const DailyClosingDemo: React.FC<DailyClosingDemoProps> = ({ lang, initialData, systemSettings }) => {
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const handleSaveDocumentStore = useAppStore(state => state.handleSaveDocument);
  const setActiveTab = useAppStore(state => state.setActiveTab);

  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [isImporting, setIsImporting] = useState(false);
  const [closingTitle, setClosingTitle] = useState('');
  const [mainRowStyles, setMainRowStyles] = useState<Record<string, RowStyle>>({});
  
  // Font settings
  const [fontFamily, setFontFamily] = useState("'Cairo', sans-serif");

  const getInitialValues = () => ({ 
    touristAtm: '0', touristCash: '0',
    cargoAtm: '0', cargoCash: '0', 
    onlineCarsCount: '0', onlineTotalAmount: '0',
    carsTourist: '0', carsCargo: '0',
    totalAtmManual: '0',
    totalCashManual: '0',
    note1: '', note2: '', note3: ''
  });

  const [values, setValues] = useState<Record<string, string>>(getInitialValues());

  const getDayName = (dStr: string) => { 
    if (!dStr) return '';
    const d = new Date(dStr); 
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('ar-EG', { weekday: 'long' }); 
  };
  const currentDayName = useMemo(() => getDayName(date), [date]);
  
  useEffect(() => {
    const dataToUse = initialData?.data || initialData;
    if (dataToUse) {
      if (dataToUse.date) setDate(dataToUse.date);
      if (dataToUse.values) setValues(dataToUse.values);
      if (dataToUse.closingTitle) setClosingTitle(dataToUse.closingTitle);
      if (dataToUse.mainRowStyles) setMainRowStyles(dataToUse.mainRowStyles);
      if (dataToUse.fontFamily) setFontFamily(dataToUse.fontFamily);
    } else {
      setClosingTitle(`إغلاق عمل يوم ${currentDayName}`);
    }
  }, [initialData, currentDayName]);

  const formatOutput = (val: number): string => {
      // If it's a whole number, return as integer string. Otherwise fixed at 2.
      return val % 1 === 0 ? String(val) : val.toFixed(2);
  };

  const handleTextChange = (key: string, val: string) => {
    if (val === '' || /^\d*\.?\d*$/.test(val)) {
        setValues(prev => {
            const next = { ...prev, [key]: val };
            
            // Auto-update tourist logic
            if (key === 'totalCashManual' || key === 'cargoCash') {
                const totalCash = parseFloat(next.totalCashManual) || 0;
                const cargoCash = parseFloat(next.cargoCash) || 0;
                next.touristCash = formatOutput(totalCash - cargoCash);
            }

            if (key === 'totalAtmManual' || key === 'cargoAtm') {
                const totalAtm = parseFloat(next.totalAtmManual) || 0;
                const cargoAtm = parseFloat(next.cargoAtm) || 0;
                next.touristAtm = formatOutput(totalAtm - cargoAtm);
            }
            
            return next;
        });
    }
  };

  const totalAtm = parseFloat(values.totalAtmManual) || 0;
  const totalCash = parseFloat(values.totalCashManual) || 0;
  const absoluteGrandTotal = totalCash + totalAtm;
  
  // FIXED: Only include Tourist and Cargo in the main Total Cars count as per request
  const totalCarsCount = (parseFloat(values.carsTourist) || 0) + (parseFloat(values.carsCargo) || 0);

  const defaultStyles: Record<string, RowStyle> = {
      header: { height: 90, fontSize: 2.2 },
      moneyRow: { height: 110, fontSize: 3.0 },
      summaryRow: { height: 110, fontSize: 3.2 },
      grandTotalBlock: { height: 130, fontSize: 4.5 },
      logistic: { height: 120, fontSize: 4.2 }
  };

  const getRowStyle = (key: string, type: keyof typeof defaultStyles = 'moneyRow') => {
      const def = defaultStyles[type];
      const st = mainRowStyles[key];
      return { height: st?.height || def.height, fontSize: st?.fontSize || def.fontSize };
  };

  const updateStyle = (key: string, type: keyof typeof defaultStyles, delta: number, styleType: 'height' | 'fontSize') => {
    setMainRowStyles(prev => {
        const current = prev[key] || defaultStyles[type];
        const newState = { ...current };
        if (styleType === 'height') newState.height = Math.max(30, current.height + delta);
        else newState.fontSize = Math.max(0.5, Math.min(8, current.fontSize + delta));
        return { ...prev, [key]: newState };
    });
  };

  const handleImportData = async () => {
    setIsImporting(true);
    try {
        const wordColl = collection(db, "word_analysis_records");
        const wordSnap = await getDocs(wordColl);
        const dayRecords = wordSnap.docs.map(d => d.data() as any).filter(r => r.fileDate === date);
        if (dayRecords.length === 0) {
            showToast(isRTL ? `⚠️ لا توجد بيانات لهذا التاريخ: ${date}` : `No records for ${date}`, "error");
            setIsImporting(false); return;
        }
        const summaryDoc = dayRecords.find(r => r.isSummary === true);
        const cargoDoc = dayRecords.find(r => r.isCargo === true);
        if (!summaryDoc) { showToast(isRTL ? "⚠️ ملف الملخص العام مفقود" : "Summary missing", "error"); setIsImporting(false); return; }
        const grandTotalAtm = Number(summaryDoc.totalATM) || 0;
        const grandTotalCash = Number(summaryDoc.totalCash) || 0;
        const cargoAtmVal = cargoDoc ? (Number(cargoDoc.totalATM) || 0) : 0;
        const cargoCashVal = cargoDoc ? (Number(cargoDoc.totalCash) || 0) : 0;
        
        const touristAtmVal = grandTotalAtm - cargoAtmVal;
        const touristCashVal = grandTotalCash - cargoCashVal;

        setValues(prev => ({ 
            ...prev, 
            cargoAtm: formatOutput(cargoAtmVal), 
            cargoCash: formatOutput(cargoCashVal), 
            touristAtm: formatOutput(touristAtmVal), 
            touristCash: formatOutput(touristCashVal), 
            totalAtmManual: formatOutput(grandTotalAtm), 
            totalCashManual: formatOutput(grandTotalCash) 
        }));
        showToast(isRTL ? `✅ تم الاستيراد وتطبيق المعادلات` : `Equations Synced`, "success");
    } catch (e: any) { showToast("Error: " + e.message, "error"); } finally { setIsImporting(false); }
  };

  const handleClearForm = () => {
      if (window.confirm(isRTL ? 'هل تريد مسح النموذج والبدء بيوم جديد؟' : 'Clear form for a new day?')) {
          setValues(getInitialValues());
          showToast(isRTL ? 'تم تفريغ النموذج' : 'Form Cleared', 'info');
      }
  };

  const handleSaveToArchive = () => {
      if (absoluteGrandTotal <= 0) {
          showToast(isRTL ? '⚠️ لا يمكن أرشفة نموذج فارغ (الإجمالي 0)' : '⚠️ Cannot archive an empty form', 'error');
          return;
      }
      const docPayload = { 
          type: 'DailyClosingDemo' as const, 
          title: `إغلاق يوم - ${date}`, 
          date, 
          data: { values, closingTitle, mainRowStyles, fontFamily } 
      };
      handleSaveDocumentStore(docPayload);
      showToast(isRTL ? '✅ تم الحفظ في الأرشيف بنجاح' : '✅ Saved to Archive', 'success');
      
      if (window.confirm(isRTL ? 'تم الحفظ! هل تريد الذهاب للأرشيف الآن لمراجعة المستند؟' : 'Saved! Go to Archive now?')) {
          setActiveTab('archive');
      }
  };

  return (
    <div className="animate-in fade-in duration-500 space-y-6 pb-20" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-4 print:hidden">
        <div className="flex items-center gap-5">
            <div className="w-16 h-16 bg-gradient-to-br from-indigo-600 to-violet-700 rounded-2xl flex items-center justify-center text-white shadow-xl">
                <Trophy size={32} />
            </div>
            <div>
                <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">إغلاق النخبة (Elite Logic)</h2>
                <p className="text-slate-500 dark:text-slate-400 font-medium italic">المعادلة: السياحي = الإجمالي - الشحن</p>
            </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 justify-end">
            <div className="flex items-center bg-slate-50 dark:bg-slate-800 rounded-xl px-2 py-1 border border-slate-200 dark:border-slate-700">
                <Type size={16} className="text-slate-400 mx-2" />
                <select 
                    value={fontFamily} 
                    onChange={(e) => setFontFamily(e.target.value)}
                    className="bg-transparent border-none text-xs font-bold text-slate-700 dark:text-white outline-none cursor-pointer py-2"
                >
                    <option value="'Cairo', sans-serif">Cairo</option>
                    <option value="'Tajawal', sans-serif">Tajawal</option>
                    <option value="'Amiri', serif">Amiri</option>
                    <option value="'Almarai', sans-serif">Almarai</option>
                    <option value="'Changa', sans-serif">Changa</option>
                    <option value="'El Messiri', sans-serif">El Messiri</option>
                    <option value="'Aref Ruqaa', serif">Aref Ruqaa</option>
                    <option value="sans-serif">System</option>
                    <option value="'Aptos (Body)', sans-serif">Aptos</option>
                </select>
            </div>
            <button onClick={handleClearForm} className="p-3 bg-rose-50 text-rose-600 rounded-2xl hover:bg-rose-100 border border-rose-100 transition-all"><RotateCcw size={20}/></button>
            <button onClick={handleImportData} disabled={isImporting} className="bg-blue-600 text-white hover:bg-blue-700 px-6 py-3 rounded-2xl font-black shadow-lg flex items-center gap-2 active:scale-95 disabled:opacity-50">
                {isImporting ? <Loader2 className="animate-spin" size={18}/> : <Sparkles size={18}/>}
                <span>استيراد وتحديث</span>
            </button>
            <button onClick={handleSaveToArchive} className="bg-emerald-600 text-white hover:bg-emerald-700 px-6 py-3 rounded-2xl font-black flex items-center gap-2 shadow-lg transition-all active:scale-95">
                <Save size={18} />
                <span>أرشفة</span>
            </button>
            <button onClick={() => printElement('printable-elite', 'landscape')} className="bg-slate-900 text-white px-8 py-3 rounded-2xl font-black shadow-xl flex items-center gap-2 hover:bg-black">
                <Printer size={18}/>
                <span>طباعة</span>
            </button>
        </div>
      </div>

      <div className="bg-slate-200/50 dark:bg-slate-950 p-6 md:p-10 rounded-[48px] shadow-inner flex justify-center overflow-x-auto min-h-[900px]">
        <div id="printable-elite" className="bg-white text-slate-900 shadow-2xl relative box-border overflow-visible rounded-3xl" style={{ width: '297mm', minHeight: '210mm', fontFamily: fontFamily }} dir="rtl">
          <div className="flex-1 m-4 p-4 flex flex-col h-full bg-white gap-6 overflow-visible">
            
            <div className="flex justify-between items-center border-b-4 border-slate-900 pb-4">
                <div className="flex items-center gap-4">
                    {systemSettings.logoUrl && <img src={systemSettings.logoUrl} style={{ width: '130px' }} className="object-contain" />}
                    <div className="text-right flex flex-col">
                        <h1 className="text-4xl font-black text-slate-900 leading-none">{systemSettings.companyNameAr}</h1>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] mt-2 border-t border-slate-100 pt-1">Operations Center</p>
                    </div>
                </div>
                <div className="bg-slate-900 text-white px-12 py-4 rounded-2xl shadow-lg">
                    <h2 className="text-3xl font-black tracking-tighter uppercase font-sans">DAILY CLOSING REPORT</h2>
                </div>
                <div className="text-left font-bold text-slate-700">
                    <p className="text-lg font-black">{systemSettings.branchNameAr}</p>
                </div>
            </div>

            <div className="flex gap-4 items-stretch relative group" style={{ height: `${getRowStyle('header', 'header').height}px` }}>
                <div className="flex-1 bg-slate-50 rounded-2xl border-[3px] border-slate-900 flex items-center relative overflow-hidden">
                    <div className="absolute right-0 h-full w-3 bg-indigo-600"></div>
                    <input 
                        type="text" 
                        tabIndex={1}
                        value={closingTitle} 
                        onChange={e => setClosingTitle(e.target.value)} 
                        className="w-full h-full bg-transparent outline-none border-none text-center font-black px-4 text-slate-900 focus:bg-indigo-50/50" 
                        style={{ fontSize: `${getRowStyle('header', 'header').fontSize}rem` }}
                    />
                </div>
                <div className="w-[35%] bg-slate-50 rounded-2xl border-[3px] border-slate-900 overflow-visible relative">
                    <ProfessionalDatePicker tabIndex={2} date={date} onChange={setDate} lang={lang} fontSize={`${getRowStyle('header', 'header').fontSize}rem`} />
                </div>
                <RowControls currentHeight={getRowStyle('header', 'header').height} currentFont={getRowStyle('header', 'header').fontSize} onHeightChange={d => updateStyle('header', 'header', d, 'height')} onFontChange={d => updateStyle('header', 'header', d, 'fontSize')} />
            </div>

            <div className="bg-amber-400 rounded-3xl p-2 flex items-center relative group border-[4px] border-slate-900 shadow-2xl" style={{ height: `${getRowStyle('absoluteTotal', 'grandTotalBlock').height}px` }}>
                <div className="w-[30%] flex flex-col items-center justify-center px-6">
                    <span className="font-black text-slate-900 text-3xl tracking-tighter uppercase">الإجمالي الكلي</span>
                </div>
                <div className="flex-1 bg-white rounded-2xl h-full flex items-center justify-between px-16 border-[3px] border-slate-900/10 shadow-inner">
                     <span className="font-sans font-black text-slate-300 text-5xl">QAR</span>
                     <span className="font-black text-slate-900 drop-shadow-md" style={{ fontSize: `${getRowStyle('absoluteTotal', 'grandTotalBlock').fontSize}rem` }}>{absoluteGrandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                <RowControls currentHeight={getRowStyle('absoluteTotal', 'grandTotalBlock').height} currentFont={getRowStyle('absoluteTotal', 'grandTotalBlock').fontSize} onHeightChange={d => updateStyle('absoluteTotal', 'grandTotalBlock', d, 'height')} onFontChange={d => updateStyle('absoluteTotal', 'grandTotalBlock', d, 'fontSize')} />
            </div>

            <div className="grid grid-cols-2 gap-6">
                <div className="bg-indigo-700 rounded-3xl p-2 flex items-center relative group border-[4px] border-slate-900 shadow-xl" style={{ height: `${getRowStyle('totalAtmDisplay', 'summaryRow').height}px` }}>
                    <div className="w-[35%] flex flex-col items-center justify-center px-4 text-white">
                        <span className="font-black text-xl tracking-tighter">إجمالي الـ ATM</span>
                        <div className="mt-1 opacity-50 flex items-center gap-1"><CreditCard size={14}/> <span className="text-[10px] font-bold">سحب آلي</span></div>
                    </div>
                    <div className="flex-1 bg-white rounded-2xl h-full flex items-center justify-center border-[2px] border-slate-900/10 relative overflow-hidden focus-within:ring-4 focus-within:ring-white/30">
                         <input 
                            type="text" 
                            tabIndex={3}
                            value={values.totalAtmManual} 
                            onChange={(e) => handleTextChange('totalAtmManual', e.target.value)} 
                            className="w-full h-full bg-transparent outline-none border-none text-center font-black text-indigo-900 drop-shadow-sm font-sans focus:bg-indigo-50/50" 
                            style={{ fontSize: `${getRowStyle('totalAtmDisplay', 'summaryRow').fontSize}rem` }} 
                         />
                    </div>
                    <RowControls currentHeight={getRowStyle('totalAtmDisplay', 'summaryRow').height} currentFont={getRowStyle('totalAtmDisplay', 'summaryRow').fontSize} onHeightChange={d => updateStyle('totalAtmDisplay', 'summaryRow', d, 'height')} onFontChange={d => updateStyle('totalAtmDisplay', 'summaryRow', d, 'fontSize')} />
                </div>

                <div className="bg-emerald-700 rounded-3xl p-2 flex items-center relative group border-[4px] border-slate-900 shadow-xl" style={{ height: `${getRowStyle('totalCashDisplay', 'summaryRow').height}px` }}>
                    <div className="w-[35%] flex flex-col items-center justify-center px-4 text-white">
                        <span className="font-black text-xl tracking-tighter">إجمالي الـ CASH</span>
                        <div className="mt-1 opacity-50 flex items-center gap-1"><CashIcon size={14}/> <span className="text-[10px] font-bold">صافي عملات</span></div>
                    </div>
                    <div className="flex-1 bg-white rounded-2xl h-full flex items-center justify-center border-[2px] border-slate-900/10 relative overflow-hidden focus-within:ring-4 focus-within:ring-white/30">
                         <input 
                            type="text" 
                            tabIndex={4}
                            value={values.totalCashManual} 
                            onChange={(e) => handleTextChange('totalCashManual', e.target.value)} 
                            className="w-full h-full bg-transparent outline-none border-none text-center font-black text-emerald-900 drop-shadow-sm font-sans focus:bg-emerald-50/50" 
                            style={{ fontSize: `${getRowStyle('totalCashDisplay', 'summaryRow').fontSize}rem` }} 
                         />
                    </div>
                    <RowControls currentHeight={getRowStyle('totalCashDisplay', 'summaryRow').height} currentFont={getRowStyle('totalCashDisplay', 'summaryRow').fontSize} onHeightChange={d => updateStyle('totalCashDisplay', 'summaryRow', d, 'height')} onFontChange={d => updateStyle('totalCashDisplay', 'summaryRow', d, 'fontSize')} />
                </div>
            </div>

            <div className="flex flex-col gap-4 flex-1 mt-2">
                {/* Cargo Section (Inputs) */}
                <div className="flex gap-4 relative group" style={{ height: `${getRowStyle('cargoRow', 'moneyRow').height}px` }}>
                    <div className="w-1/4 bg-emerald-600 text-white rounded-3xl border-[3px] border-slate-900 flex flex-col items-center justify-center shadow-xl">
                        <span className="font-black text-3xl">قسم الشحن</span>
                    </div>
                    <div className="flex-1 bg-white border-[3px] border-slate-900 rounded-3xl flex items-center relative overflow-hidden shadow-sm focus-within:ring-4 focus-within:ring-indigo-500/20">
                        <div className="bg-slate-100 w-24 h-full flex items-center justify-center border-l-[3px] border-slate-900 font-sans font-black text-indigo-600 text-xl uppercase">Atm</div>
                        <input type="text" tabIndex={5} value={values.cargoAtm} onChange={e => handleTextChange('cargoAtm', e.target.value)} className="w-full h-full bg-transparent text-center font-black font-sans text-slate-800 outline-none focus:bg-slate-50" style={{ fontSize: `${getRowStyle('cargoRow', 'moneyRow').fontSize}rem` }} placeholder="0" />
                    </div>
                    <div className="flex-1 bg-white border-[3px] border-slate-900 rounded-3xl flex items-center relative overflow-hidden shadow-sm focus-within:ring-4 focus-within:ring-indigo-500/20">
                        <div className="bg-slate-100 w-24 h-full flex items-center justify-center border-l-[3px] border-slate-900 font-sans font-black text-emerald-600 text-xl uppercase">Cash</div>
                        <input type="text" tabIndex={6} value={values.cargoCash} onChange={e => handleTextChange('cargoCash', e.target.value)} className="w-full h-full bg-transparent text-center font-black font-sans text-slate-800 outline-none focus:bg-slate-50" style={{ fontSize: `${getRowStyle('cargoRow', 'moneyRow').fontSize}rem` }} placeholder="0" />
                    </div>
                    <RowControls currentHeight={getRowStyle('cargoRow', 'moneyRow').height} currentFont={getRowStyle('cargoRow', 'moneyRow').fontSize} onHeightChange={d => updateStyle('cargoRow', 'moneyRow', d, 'height')} onFontChange={d => updateStyle('cargoRow', 'moneyRow', d, 'fontSize')} />
                </div>

                {/* Tourist Section (Display Only) */}
                <div className="flex gap-4 relative group" style={{ height: `${getRowStyle('touristRow', 'moneyRow').height}px` }}>
                    <div className="w-1/4 bg-indigo-600 text-white rounded-3xl border-[3px] border-slate-900 flex flex-col items-center justify-center shadow-xl">
                        <span className="font-black text-3xl">قسم السياحي</span>
                    </div>
                    <div className="flex-1 bg-slate-50 border-[3px] border-slate-900 rounded-3xl flex items-center relative overflow-hidden shadow-inner">
                        <div className="bg-slate-200 w-24 h-full flex items-center justify-center border-l-[3px] border-slate-900 font-sans font-black text-indigo-600 text-xl uppercase">Atm</div>
                        <div className="w-full h-full flex items-center justify-center font-black font-sans text-slate-800" style={{ fontSize: `${getRowStyle('touristRow', 'moneyRow').fontSize}rem` }}>
                            {values.touristAtm}
                        </div>
                        <div className="absolute top-1 right-2 text-[8px] font-bold text-slate-400 opacity-40">AUTO-CALC</div>
                    </div>
                    <div className="flex-1 bg-slate-50 border-[3px] border-slate-900 rounded-3xl flex items-center relative overflow-hidden shadow-inner">
                        <div className="bg-slate-200 w-24 h-full flex items-center justify-center border-l-[3px] border-slate-900 font-sans font-black text-emerald-600 text-xl uppercase">Cash</div>
                        <div className="w-full h-full flex items-center justify-center font-black font-sans text-slate-800" style={{ fontSize: `${getRowStyle('touristRow', 'moneyRow').fontSize}rem` }}>
                            {values.touristCash}
                        </div>
                        <div className="absolute top-1 right-2 text-[8px] font-bold text-slate-400 opacity-40">AUTO-CALC</div>
                    </div>
                    <RowControls currentHeight={getRowStyle('touristRow', 'moneyRow').height} currentFont={getRowStyle('touristRow', 'moneyRow').fontSize} onHeightChange={d => updateStyle('touristRow', 'moneyRow', d, 'height')} onFontChange={d => updateStyle('touristRow', 'moneyRow', d, 'fontSize')} />
                </div>

                {/* Online Section */}
                <div className="flex gap-4 relative group" style={{ height: `${getRowStyle('onlineRow', 'moneyRow').height}px` }}>
                    <div className="w-1/4 bg-sky-600 text-white rounded-3xl border-[3px] border-slate-900 flex flex-col items-center justify-center shadow-xl">
                        <div className="flex items-center gap-2">
                             <Globe size={20} />
                             <span className="font-black text-3xl">قسم الأونلاين</span>
                        </div>
                    </div>
                    <div className="flex-1 bg-white border-[3px] border-slate-900 rounded-3xl flex items-center relative overflow-hidden shadow-sm focus-within:ring-4 focus-within:ring-indigo-500/20">
                        <div className="bg-slate-100 w-24 h-full flex items-center justify-center border-l-[3px] border-slate-900 font-black text-slate-500 text-[11px] leading-tight text-center px-1">عدد سيارات<br/>الأونلاين</div>
                        <input 
                            type="text" 
                            tabIndex={7}
                            value={values.onlineCarsCount} 
                            onChange={e => handleTextChange('onlineCarsCount', e.target.value)} 
                            className="w-full h-full bg-transparent text-center font-black font-sans text-slate-800 outline-none focus:bg-slate-50" 
                            style={{ fontSize: `${getRowStyle('onlineRow', 'moneyRow').fontSize}rem` }} 
                            placeholder="0" 
                        />
                    </div>
                    <div className="flex-1 bg-sky-50 border-[3px] border-slate-900 rounded-3xl flex items-center relative overflow-hidden shadow-sm focus-within:ring-4 focus-within:ring-indigo-500/20">
                        <div className="bg-sky-100 w-24 h-full flex items-center justify-center border-l-[3px] border-slate-900 font-black text-sky-600 text-[11px] leading-tight text-center px-1">إجمالي مبلغ<br/>الأونلاين</div>
                        <input 
                            type="text" 
                            tabIndex={8}
                            value={values.onlineTotalAmount} 
                            onChange={e => handleTextChange('onlineTotalAmount', e.target.value)} 
                            className="w-full h-full bg-transparent text-center font-black font-sans text-sky-800 outline-none focus:bg-sky-100/50" 
                            style={{ fontSize: `${getRowStyle('onlineRow', 'moneyRow').fontSize}rem` }} 
                            placeholder="0" 
                        />
                    </div>
                    <RowControls currentHeight={getRowStyle('onlineRow', 'moneyRow').height} currentFont={getRowStyle('onlineRow', 'moneyRow').fontSize} onHeightChange={d => updateStyle('onlineRow', 'moneyRow', d, 'height')} onFontChange={d => updateStyle('onlineRow', 'moneyRow', d, 'fontSize')} />
                </div>

                <div className="flex gap-6 mt-4">
                    <div className="bg-slate-900 border-[3px] border-slate-900 rounded-[40px] p-6 flex justify-between items-center flex-1 relative group shadow-2xl" style={{ height: `${getRowStyle('totalCars', 'logistic').height}px` }}>
                        <div className="w-20 h-20 bg-white/10 rounded-[32px] text-white flex items-center justify-center shrink-0">
                            <Coins size={48}/>
                        </div>
                        <div className="flex flex-col items-end w-full">
                            <span className="text-sm font-black text-slate-400 uppercase mb-1">إجمالي السيارات (سياحي+شحن)</span>
                            <span className="font-black font-sans text-white text-right" style={{ fontSize: `${getRowStyle('totalCars', 'logistic').fontSize}rem` }}>{totalCarsCount}</span>
                        </div>
                        <RowControls currentHeight={getRowStyle('totalCars', 'logistic').height} currentFont={getRowStyle('totalCars', 'logistic').fontSize} onHeightChange={d => updateStyle('totalCars', 'logistic', d, 'height')} onFontChange={d => updateStyle('totalCars', 'logistic', d, 'fontSize')} />
                    </div>

                    <div className="bg-white border-[3px] border-slate-900 rounded-[40px] p-6 flex justify-between items-center flex-1 relative group shadow-sm focus-within:ring-4 focus-within:ring-indigo-500/20" style={{ height: `${getRowStyle('carsT', 'logistic').height}px` }}>
                        <div className="w-20 h-20 bg-indigo-50 rounded-[32px] text-indigo-600 flex items-center justify-center shrink-0">
                            <Car size={48}/>
                        </div>
                        <div className="flex flex-col items-start w-full">
                            <span className="text-sm font-black text-slate-400 uppercase mb-1">سيارات سياحي</span>
                            <input type="text" tabIndex={9} value={values.carsTourist} onChange={e => handleTextChange('carsTourist', e.target.value)} className="w-full bg-transparent font-black font-sans text-slate-900 outline-none text-right pr-2 focus:bg-indigo-50/30 rounded-xl" style={{ fontSize: `${getRowStyle('carsT', 'logistic').fontSize}rem` }} placeholder="0" />
                        </div>
                        <RowControls currentHeight={getRowStyle('carsT', 'logistic').height} currentFont={getRowStyle('carsT', 'logistic').fontSize} onHeightChange={d => updateStyle('carsT', 'logistic', d, 'height')} onFontChange={d => updateStyle('carsT', 'logistic', d, 'fontSize')} />
                    </div>

                    <div className="bg-white border-[3px] border-slate-900 rounded-[40px] p-6 flex justify-between items-center flex-1 relative group shadow-sm focus-within:ring-4 focus-within:ring-indigo-500/20" style={{ height: `${getRowStyle('carsC', 'logistic').height}px` }}>
                        <div className="w-20 h-20 bg-emerald-50 rounded-[32px] text-emerald-600 flex items-center justify-center shrink-0">
                            <Truck size={48}/>
                        </div>
                        <div className="flex flex-col items-start w-full">
                            <span className="text-sm font-black text-slate-400 uppercase mb-1">سيارات شحن</span>
                            <input type="text" tabIndex={10} value={values.carsCargo} onChange={e => handleTextChange('carsCargo', e.target.value)} className="w-full bg-transparent font-black font-sans text-slate-900 outline-none text-right pr-2 focus:bg-emerald-50/30 rounded-xl" style={{ fontSize: `${getRowStyle('carsC', 'logistic').fontSize}rem` }} placeholder="0" />
                        </div>
                        <RowControls currentHeight={getRowStyle('carsC', 'logistic').height} currentFont={getRowStyle('carsC', 'logistic').fontSize} onHeightChange={d => updateStyle('carsC', 'logistic', d, 'height')} onFontChange={d => updateStyle('carsC', 'logistic', d, 'fontSize')} />
                    </div>
                </div>
            </div>

            <div className="mt-12 pt-8 border-t-2 border-slate-100 flex justify-end items-end">
                <div className="text-center w-[400px]">
                    <div className="border-b-[4px] border-slate-900 w-full mb-4"></div>
                    <p className="text-3xl font-black text-slate-900">{systemSettings.defaultManagerName}</p>
                    <p className="text-xs font-black text-indigo-600 uppercase mt-2">مسئول شفت العمليات المعتمد</p>
                </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default DailyClosingDemo;
