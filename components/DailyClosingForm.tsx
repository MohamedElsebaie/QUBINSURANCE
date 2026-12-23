import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SavedDocument, WordAnalysisRecord, SystemSettings } from '../types';
import { translations } from '../utils/translations';
import { Printer, Save, RotateCcw, Calendar, ChevronRight, ChevronLeft, Car, Truck, Download, Loader2, Layout, Sparkles, CheckCircle2, AlertTriangle, Calculator, X } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { db } from '../firebaseConfig';
import { collection, query, getDocs } from "firebase/firestore";
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';

interface DailyClosingFormProps {
  lang: 'en' | 'ar';
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings: SystemSettings;
}

const normalizeDateForMatching = (dateStr: string): string => {
    if (!dateStr) return '';
    try {
        const clean = dateStr.trim().replace(/\//g, '-').replace(/[^\d-]/g, '');
        const parts = clean.split('-');
        if (parts.length !== 3) return dateStr.trim();
        let d: Date;
        if (parts[0].length === 4) d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 12);
        else d = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]), 12);
        if (isNaN(d.getTime())) return dateStr.trim();
        return d.toISOString().split('T')[0];
    } catch { return dateStr.trim(); }
};

const ProfessionalDatePicker = ({ date, onChange, lang }: { date: string; onChange: (d: string) => void; lang: 'en' | 'ar' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const validDate = useMemo(() => { const d = new Date(date); return isNaN(d.getTime()) ? new Date() : d; }, [date]);
  const [currentMonth, setCurrentMonth] = useState(validDate);
  const containerRef = useRef<HTMLDivElement>(null);
  const isRTL = lang === 'ar';

  useEffect(() => {
    const handleClick = (e: MouseEvent) => { if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false); };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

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
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center justify-center h-full w-full bg-white hover:bg-slate-50 transition-all font-black text-2xl border-b-2 border-slate-100 group">
        <Calendar size={24} className="ml-2 text-indigo-500 group-hover:scale-110 transition-transform print:hidden" />
        <span className="font-sans text-slate-900 tracking-tight">{validDate.toISOString().split('T')[0]}</span>
      </button>
      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 z-[500] w-80 animate-in zoom-in-95 ${isRTL ? 'right-0' : 'left-0'}`}>
          <div className="flex justify-between items-center mb-4"><button onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))} className="p-1.5 hover:bg-slate-100 rounded transition-colors"><ChevronRight size={20} className={isRTL ? "" : "rotate-180"} /></button><span className="font-bold text-slate-700">{monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}</span><button onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))} className="p-1 hover:bg-slate-100 rounded transition-colors"><ChevronLeft size={20} className={isRTL ? "" : "rotate-180"} /></button></div>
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

const DailyClosingForm: React.FC<DailyClosingFormProps> = ({ lang, onSaveDocument: propOnSaveDocument, initialData, systemSettings }) => {
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  // Direct access to store for reliable saving
  const saveToStore = useAppStore(state => state.handleSaveDocument);
  
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [closingTitle, setClosingTitle] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const [values, setValues] = useState<Record<string, string>>({
    totalAtm: '0.00', totalCash: '0.00',
    cargoAtm: '0.00', cargoCash: '0.00',
    touristAtm: '0.00', touristCash: '0.00',
    carsTourist: '0', carsCargo: '0',
    note1: '', note2: '', note3: ''
  });

  const getDayName = (dStr: string) => { 
    const d = new Date(dStr); 
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('ar-EG', { weekday: 'long' }); 
  };
  
  useEffect(() => {
    if (!initialData && !closingTitle) {
      setClosingTitle(`إغلاق عمل يوم ${getDayName(date)}`);
    }
  }, [date]);

  useEffect(() => {
    if (initialData) {
      if (initialData.date) setDate(initialData.date);
      if (initialData.values) setValues(initialData.values);
      if (initialData.closingTitle) setClosingTitle(initialData.closingTitle);
    }
  }, [initialData]);

  const handleValueChange = (key: string, val: string) => {
    if (val === '' || /^\d*\.?\d*$/.test(val)) {
        setValues(prev => {
            const next = { ...prev, [key]: val };
            
            const tAtm = parseFloat(next.totalAtm) || 0;
            const cAtm = parseFloat(next.cargoAtm) || 0;
            const tCash = parseFloat(next.totalCash) || 0;
            const cCash = parseFloat(next.cargoCash) || 0;
            
            next.touristAtm = (tAtm - cAtm).toFixed(2);
            next.touristCash = (tCash - cCash).toFixed(2);
            
            return next;
        });
    }
  };

  const grandTotal = (parseFloat(values.totalAtm) || 0) + (parseFloat(values.totalCash) || 0);
  const totalCars = (parseInt(values.carsTourist) || 0) + (parseInt(values.carsCargo) || 0);

  const handleImport = async () => {
    setIsImporting(true);
    try {
        const targetDate = normalizeDateForMatching(date);
        const wordColl = collection(db, "word_analysis_records");
        const wordSnap = await getDocs(wordColl);
        
        const dayRecords = wordSnap.docs
            .map(d => d.data() as WordAnalysisRecord)
            .filter(r => normalizeDateForMatching(r.fileDate) === targetDate);

        if (dayRecords.length === 0) {
            showToast(isRTL ? "⚠️ لم يتم العثور على بيانات لهذا التاريخ" : "No records found", "error");
            return;
        }

        const summaryDoc = dayRecords.find(r => !r.isCargo && r.totalAmount > 0);
        const cargoDoc = dayRecords.find(r => r.isCargo);

        if (summaryDoc) {
            const tAtm = Number(summaryDoc.totalATM) || 0;
            const tCash = Number(summaryDoc.totalCash) || 0;
            const cAtm = cargoDoc ? Number(cargoDoc.totalATM) : 0;
            const cCash = cargoDoc ? Number(cargoDoc.totalCash) : 0;

            setValues(prev => ({
                ...prev,
                totalAtm: tAtm.toFixed(2),
                totalCash: tCash.toFixed(2),
                cargoAtm: cAtm.toFixed(2),
                cargoCash: cCash.toFixed(2),
                touristAtm: (tAtm - cAtm).toFixed(2),
                touristCash: (tCash - cCash).toFixed(2)
            }));
            showToast(isRTL ? "✅ تم استيراد وتطبيق المعادلات بنجاح" : "Imported successfully");
        }
    } catch (e) { showToast("Error", "error"); } finally { setIsImporting(false); }
  };

  const handleSaveToArchive = () => {
      const docPayload = { 
          type: 'DailyClosingForm' as const, 
          title: `إغلاق يوم - ${date}`, 
          date, 
          data: { values, closingTitle } 
      };

      if (saveToStore) {
          saveToStore(docPayload);
          showToast(isRTL ? '✅ تم الحفظ في الأرشيف' : '✅ Saved to Archive', 'success');
      } else if (propOnSaveDocument) {
          propOnSaveDocument(docPayload);
          showToast(isRTL ? '✅ تم الحفظ في الأرشيف' : 'Saved to Archive', 'success');
      }
  };

  return (
    <div className="animate-in fade-in duration-500 space-y-6">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-4 print:hidden">
        <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl">
                <Layout size={32} />
            </div>
            <div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">الإغلاق النهائي (نظام العمليات)</h2>
                <p className="text-slate-500 text-sm font-medium">سياحي = إجمالي - شحن</p>
            </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap justify-end">
            <button onClick={handleImport} disabled={isImporting} className="bg-blue-600 text-white px-6 py-3 rounded-2xl font-black shadow-lg flex items-center gap-2 active:scale-95 disabled:opacity-50">
                {isImporting ? <Loader2 size={18} className="animate-spin"/> : <Sparkles size={18}/>}
                <span>استيراد ذكي</span>
            </button>
            <button onClick={() => setShowClearConfirm(true)} className="p-3 bg-rose-50 text-rose-600 rounded-2xl hover:bg-rose-100 border border-rose-100"><RotateCcw size={20}/></button>
            <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 px-6 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-slate-50"><Save size={18} className="text-indigo-600"/><span>أرشفة</span></button>
            <button onClick={() => printElement('printable-closing', 'landscape')} className="bg-slate-900 text-white px-8 py-3 rounded-2xl font-black shadow-xl flex items-center gap-2 hover:bg-black">
                <Printer size={18}/>
                <span>طباعة</span>
            </button>
        </div>
      </div>

      {showClearConfirm && (
          <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[1000] flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 rounded-[32px] p-8 text-center max-w-sm w-full border border-slate-200">
                  <h3 className="text-2xl font-black mb-2">تفريغ البيانات؟</h3>
                  <p className="text-slate-500 mb-8 font-medium">سيتم مسح كافة القيم المسجلة في الجدول.</p>
                  <div className="flex gap-3">
                      <button onClick={() => setShowClearConfirm(false)} className="flex-1 py-4 bg-slate-100 rounded-2xl font-bold">إلغاء</button>
                      <button onClick={() => { setValues({ totalAtm: '0.00', totalCash: '0.00', cargoAtm: '0.00', cargoCash: '0.00', touristAtm: '0.00', touristCash: '0.00', carsTourist: '0', carsCargo: '0', note1: '', note2: '', note3: '' }); setShowClearConfirm(false); }} className="flex-1 py-4 bg-rose-600 text-white rounded-2xl font-black shadow-lg">تأكيد المسح</button>
                  </div>
              </div>
          </div>
      )}

      <div className="bg-slate-200/50 dark:bg-slate-950 p-6 md:p-10 rounded-[48px] shadow-inner flex justify-center overflow-x-auto min-h-[900px]">
        <div id="printable-closing" className="bg-white text-slate-900 shadow-2xl relative box-border overflow-visible rounded-xl" style={{ width: '297mm', minHeight: '210mm', fontFamily: "'Cairo', 'Inter', sans-serif" }} dir="rtl">
          <div className="flex-1 m-4 p-4 flex flex-col h-full bg-white gap-6 overflow-visible">
            
            <div className="flex justify-between items-center px-4 py-4 border-b-[6px] border-slate-900">
                <div className="text-right">
                    <h1 className="text-2xl font-black text-slate-900 leading-tight">{systemSettings.companyNameAr}</h1>
                    <p className="text-sm font-bold text-slate-500">{systemSettings.branchNameAr}</p>
                </div>
                <div className="bg-slate-900 text-white px-12 py-3 rounded-2xl shadow-lg">
                    <h2 className="text-3xl font-black uppercase tracking-tight font-sans">DAILY CLOSING REPORT</h2>
                </div>
                <div className="text-left">
                    <h1 className="text-xl font-bold text-slate-900 font-sans">{systemSettings.companyNameEn}</h1>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 border-[3px] border-slate-900 rounded-2xl h-24 overflow-hidden relative group">
                    <input type="text" value={closingTitle} onChange={e => setClosingTitle(e.target.value)} className="w-full h-full bg-transparent text-center outline-none font-black text-3xl text-slate-900 px-6" />
                </div>
                <div className="bg-white border-[3px] border-slate-900 rounded-2xl h-24 overflow-visible relative group">
                    <ProfessionalDatePicker date={date} onChange={setDate} lang={lang} />
                </div>
            </div>

            <div className="bg-amber-400 border-[4px] border-slate-900 rounded-[32px] p-2 flex items-center h-32 relative group shadow-xl">
                <div className="w-[30%] flex flex-col items-center justify-center border-l-4 border-slate-900/10 text-slate-900">
                    <span className="text-sm font-black uppercase tracking-widest">Grand Total</span>
                    <span className="text-3xl font-black">الإجمالي الكلي</span>
                </div>
                <div className="flex-1 flex items-center justify-center gap-6">
                    <span className="text-5xl font-sans font-black text-slate-900/30">QAR</span>
                    <span className="text-7xl font-black font-sans">{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
                <div className="bg-[#e2efda] border-[4px] border-slate-900 rounded-3xl p-3 flex items-center h-28">
                    <div className="w-1/3 text-center border-l-2 border-slate-900/10">
                        <span className="font-black text-xl">إجمالي الـ ATM</span>
                    </div>
                    <div className="flex-1">
                        <input type="text" value={values.totalAtm} onChange={e => handleValueChange('totalAtm', e.target.value)} className="w-full h-full bg-transparent text-center font-black text-5xl font-sans outline-none text-indigo-900" placeholder="0.00" />
                    </div>
                </div>
                <div className="bg-[#e2efda] border-[4px] border-slate-900 rounded-3xl p-3 flex items-center h-28">
                    <div className="w-1/3 text-center border-l-2 border-slate-900/10">
                        <span className="font-black text-xl">إجمالي الـ CASH</span>
                    </div>
                    <div className="flex-1">
                        <input type="text" value={values.totalCash} onChange={e => handleValueChange('totalCash', e.target.value)} className="w-full h-full bg-transparent text-center font-black text-5xl font-sans outline-none text-emerald-900" placeholder="0.00" />
                    </div>
                </div>
            </div>

            <div className="flex flex-col border-[4px] border-slate-900 rounded-[40px] overflow-hidden bg-slate-50">
                <div className="flex h-24 border-b-4 border-slate-900 bg-indigo-600 text-white">
                    <div className="w-1/4 flex items-center justify-center font-black text-3xl border-l-4 border-white/20 uppercase tracking-tight">قسم السياحي</div>
                    <div className="flex-1 flex items-center justify-center border-l-4 border-white/20 relative">
                        <span className="absolute left-6 font-black font-sans text-white/40 text-xl">CASH</span>
                        <span className="text-5xl font-black font-sans">{values.touristCash}</span>
                    </div>
                    <div className="flex-1 flex items-center justify-center relative">
                        <span className="absolute left-6 font-black font-sans text-white/40 text-xl">ATM</span>
                        <span className="text-5xl font-black font-sans">{values.touristAtm}</span>
                    </div>
                </div>
                <div className="flex h-24 bg-white">
                    <div className="w-1/4 flex items-center justify-center font-black text-3xl border-l-4 border-slate-900 uppercase tracking-tight bg-emerald-600 text-white">قسم الشحن</div>
                    <div className="flex-1 flex items-center justify-center border-l-4 border-slate-100 relative group">
                        <span className="absolute left-6 font-black font-sans text-slate-200 text-xl print:hidden">CASH</span>
                        <input type="text" value={values.cargoCash} onChange={e => handleValueChange('cargoCash', e.target.value)} className="w-full h-full bg-transparent text-center outline-none font-black text-5xl font-sans text-slate-800" />
                    </div>
                    <div className="flex-1 flex items-center justify-center relative group">
                        <span className="absolute left-6 font-black font-sans text-slate-200 text-xl print:hidden">ATM</span>
                        <input type="text" value={values.cargoAtm} onChange={e => handleValueChange('cargoAtm', e.target.value)} className="w-full h-full bg-transparent text-center outline-none font-black text-5xl font-sans text-slate-800" />
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-3 gap-6 h-32">
                <div className="bg-slate-900 text-white rounded-[32px] border-[3px] border-slate-900 flex items-center justify-between px-8 relative overflow-hidden group">
                    <div className="relative z-10 flex flex-col"><span className="text-[10px] font-black opacity-50">TOTAL VEHICLES</span><span className="text-5xl font-black font-sans">{totalCars}</span></div>
                    <div className="bg-white/10 p-4 rounded-2xl"><Calculator size={32} /></div>
                </div>
                <div className="bg-white border-[3px] border-slate-900 rounded-[32px] flex items-center justify-between px-8 relative group">
                    <div className="flex flex-col"><span className="text-[10px] font-black text-slate-400">TOURIST CARS</span><input type="text" value={values.carsTourist} onChange={e => handleValueChange('carsTourist', e.target.value)} className="bg-transparent font-black text-5xl font-sans outline-none w-24" /></div>
                    <div className="bg-indigo-50 text-indigo-500 p-4 rounded-2xl group-hover:scale-110 transition-transform"><Car size={32}/></div>
                </div>
                <div className="bg-white border-[3px] border-slate-900 rounded-[32px] flex items-center justify-between px-8 relative group">
                    <div className="flex flex-col"><span className="text-[10px] font-black text-slate-400">CARGO CARS</span><input type="text" value={values.carsCargo} onChange={e => handleValueChange('carsCargo', e.target.value)} className="bg-transparent font-black text-5xl font-sans outline-none w-24" /></div>
                    <div className="bg-emerald-50 text-emerald-500 p-4 rounded-2xl group-hover:scale-110 transition-transform"><Truck size={32}/></div>
                </div>
            </div>

            <div className="mt-auto py-10 px-16 flex justify-between items-end border-t-2 border-slate-100">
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

export default DailyClosingForm;