import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SavedDocument, SystemSettings } from '../types';
import { translations } from '../utils/translations';
import { Printer, Save, RotateCcw, AlertTriangle, Calendar, ChevronLeft, ChevronRight, Upload, Image as ImageIcon, FileText, Banknote, Landmark, Wallet, X, LayoutGrid, Database } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';

interface MoneyReceiptFormProps {
  lang: 'en' | 'ar';
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  savedDocuments?: SavedDocument[];
  systemSettings: SystemSettings;
}

const ProfessionalDatePicker = ({ date, onChange, lang }: { date: string; onChange: (d: string) => void; lang: 'en' | 'ar' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const validDate = useMemo(() => { const d = new Date(date); return isNaN(d.getTime()) ? new Date() : d; }, [date]);
  const [currentMonth, setCurrentMonth] = useState(new Date(validDate.getFullYear(), validDate.getMonth(), 1));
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
      <button type="button" onClick={() => setIsOpen(!isOpen)} className="flex items-center justify-center h-full w-full bg-white hover:bg-slate-50 transition-all border border-slate-200 rounded-lg group"><Calendar size={20} className="ml-2 text-indigo-500"/><span className="text-xl font-black text-slate-800 font-sans">{validDate.toISOString().split('T')[0]}</span></button>
      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 z-[500] w-80 animate-in zoom-in-95 ${isRTL ? 'right-0' : 'left-0'}`}>
          <div className="flex justify-between items-center mb-4"><button type="button" onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth()-1)))} className="p-2 hover:bg-slate-100 rounded-xl"><ChevronRight size={20} className={isRTL ? "" : "rotate-180"} /></button><span className="font-bold">{monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}</span><button type="button" onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth()+1)))} className="p-2 hover:bg-slate-100 rounded-xl"><ChevronLeft size={20} className={isRTL ? "" : "rotate-180"} /></button></div>
          <div className="grid grid-cols-7 gap-1">{Array.from({ length: startDay }).map((_, i) => <div key={i} />)}{Array.from({ length: daysInMonth }).map((_, i) => (<button key={i+1} onClick={() => handleDayClick(i+1)} className="h-9 w-9 rounded-lg text-sm flex items-center justify-center font-bold hover:bg-indigo-50">{i+1}</button>))}</div>
        </div>
      )}
    </div>
  );
};

const MoneyReceiptForm: React.FC<MoneyReceiptFormProps> = ({ lang, onSaveDocument: propOnSaveDocument, initialData, logoUrl, onLogoUpload, savedDocuments, systemSettings }) => {
  const t = translations[lang].moneyReceipt;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  // Direct access to store for reliable saving
  const saveToStore = useAppStore(state => state.handleSaveDocument);
  
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedDay, setSelectedDay] = useState('');
  const [values, setValues] = useState<Record<string, { amount: string, deduction: string }>>({ 'QAR': { amount: '', deduction: '' }, 'SAR': { amount: '', deduction: '' }, 'AED': { amount: '', deduction: '' }, 'OMR': { amount: '', deduction: '' }, 'KWD': { amount: '', deduction: '' }, 'BHD': { amount: '', deduction: '' }, 'USD': { amount: '', deduction: '' } });
  const [atmWithdrawal, setAtmWithdrawal] = useState('');

  const RATES: Record<string, number> = { 'QAR': 1, 'SAR': 0.90, 'AED': 0.90, 'OMR': 9.00, 'KWD': 10.5, 'BHD': 9.00, 'USD': 3.50 };
  const SMALL_RATES: Record<string, number> = { 'SAR': 0.90, 'AED': 0.90, 'OMR': 9.00, 'KWD': 10.5, 'BHD': 9.00 };

  useEffect(() => { 
    if (initialData) { 
        setDate(initialData.date); 
        setValues(initialData.values); 
        setAtmWithdrawal(initialData.atmWithdrawal); 
        setSelectedDay(initialData.selectedDay); 
    } 
  }, [initialData]);

  // تحديث المسودة في الذاكرة المحلية تلقائياً
  useEffect(() => {
    const draft = { date, values, atmWithdrawal, selectedDay, updatedAt: Date.now() };
    localStorage.setItem('ae_money_receipt_draft_v2', JSON.stringify(draft));
  }, [date, values, atmWithdrawal, selectedDay]);

  const smallDenomTotalQAR = useMemo(() => { 
    let total = 0; 
    ['SAR', 'AED', 'OMR', 'KWD', 'BHD'].forEach(code => { total += (parseFloat(values[code].deduction) || 0) * (SMALL_RATES[code] || 0); }); 
    // تطبيق قاعدة 7.45 تصبح 7 و 7.5 تصبح 8
    return Math.round(total); 
  }, [values]);

  const calculatedRows = useMemo(() => { 
    return ['QAR', 'SAR', 'AED', 'OMR', 'KWD', 'BHD', 'USD'].map(code => { 
      const amt = parseFloat(values[code].amount) || 0; 
      const ded = parseFloat(values[code].deduction) || 0; 
      const rate = RATES[code]; 
      let net = code === 'QAR' ? amt + smallDenomTotalQAR : amt - ded; 
      return { code, net, rate, final: net * rate, arabicName: code === 'QAR' ? 'ريال قطري' : code === 'SAR' ? 'ريال سعودي' : code === 'AED' ? 'درهم اماراتي' : code === 'OMR' ? 'ريال عماني' : code === 'KWD' ? 'دينار كويتي' : code === 'BHD' ? 'دينار بحريني' : 'دولار' }; 
    }); 
  }, [values, smallDenomTotalQAR]);

  const grandTotalCash = calculatedRows.reduce((sum, r) => sum + r.final, 0);
  const finalGrandTotal = grandTotalCash + (parseFloat(atmWithdrawal) || 0);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const current = e.target as HTMLInputElement;
      const isAmount = current.classList.contains('receipt-amount');
      const parentRow = current.closest('.receipt-row');
      const nextRow = parentRow?.nextElementSibling as HTMLElement;
      
      if (nextRow && nextRow.classList.contains('receipt-row')) {
          const selector = isAmount ? '.receipt-amount' : '.receipt-deduction';
          const nextInput = nextRow.querySelector(selector) as HTMLInputElement;
          if (nextInput) {
              nextInput.focus();
              nextInput.select();
          }
      } else if (!nextRow) {
          const atmInput = document.querySelector('.receipt-atm-input') as HTMLInputElement;
          if (atmInput) {
              atmInput.focus();
              atmInput.select();
          }
      }
    }
  };

  const handleSaveToArchive = () => {
      const docPayload = { 
          type: 'MoneyReceiptForm' as const, 
          title: `Money Receipt - ${date}`, 
          date: new Date().toISOString(), 
          data: { date, values, atmWithdrawal, selectedDay } 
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
    <div className="animate-in fade-in duration-500 space-y-8" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-6 print:hidden">
        <div className="flex items-center gap-5"><div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-2xl flex items-center justify-center text-white shadow-lg"><LayoutGrid size={32} /></div><div><h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">{t.title}</h2><p className="text-slate-500 font-medium">{t.subtitle}</p></div></div>
        <div className="flex gap-3">
          <button onClick={handleSaveToArchive} className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-6 py-3 rounded-2xl font-bold flex items-center gap-2 transition-all"><Save size={18}/><span>{isRTL ? 'أرشفة السجل' : 'Archive'}</span></button>
          <button onClick={() => printElement('printable-form', 'landscape')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-2xl font-black shadow-xl flex items-center gap-2 transform active:scale-95 transition-all"><Printer size={20}/><span>{isRTL ? 'طباعة' : 'Print'}</span></button>
        </div>
      </div>

      <div className="bg-slate-200/50 dark:bg-slate-950 p-10 rounded-[48px] shadow-inner flex justify-center overflow-x-auto min-h-[800px]">
        <div id="printable-form" className="bg-white text-slate-900 shadow-2xl relative box-border overflow-visible" style={{ width: '297mm', minHeight: '210mm', fontFamily: "'Cairo', 'Inter', sans-serif" }} dir="rtl">
          <div className="flex-1 m-4 border-[8px] border-double border-indigo-900 p-4 flex flex-col h-full bg-white rounded-sm overflow-visible">
            <div className="flex justify-between items-center px-4 py-4 border-b-4 border-indigo-900 mb-2">
                <div className="text-right"><h1 className="text-2xl font-black text-indigo-900 leading-tight">المكتب الموحد القطري للتأمين</h1><p className="text-sm font-bold text-slate-500">منفذ أبو سمرة الحدودي</p></div>
                <div className="text-center"><div className="bg-indigo-900 text-white px-8 py-2 rounded-xl"><h2 className="text-3xl font-black uppercase tracking-tight">ملخص إستلام المبالغ</h2></div></div>
                <div className="text-left"><h1 className="text-xl font-bold text-indigo-900 font-sans">Unified Bureau Insurance</h1></div>
            </div>

            <div className="flex border-b-4 border-indigo-900 h-16 bg-slate-50 overflow-visible rounded-t-lg relative mb-1">
                <div className="w-1/4 border-l-4 border-indigo-900 h-full p-0"><ProfessionalDatePicker date={date} onChange={setDate} lang={lang} /></div>
                <div className="w-1/4 border-l-4 border-indigo-900 h-full"><select value={selectedDay} onChange={(e) => setSelectedDay(e.target.value)} className="w-full h-full text-center font-black text-2xl bg-white outline-none appearance-none cursor-pointer text-indigo-900"><option value="">-- اليوم --</option>{['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'].map(d => <option key={d} value={d}>{d}</option>)}</select></div>
                <div className="flex-1 flex items-center justify-center gap-12 font-black text-2xl text-indigo-900"><span>فترة عمل يوم كامل - نظام 24 ساعة</span></div>
            </div>

            <div className="flex bg-indigo-900 text-white text-center font-black h-14 items-center rounded-b-lg mb-1">
                <div className="w-[20%] border-l border-white/20 h-full flex items-center justify-center text-lg">العملة</div>
                <div className="w-[18%] border-l border-white/20 h-full flex items-center justify-center text-lg">الرصيد/الإجمالي</div>
                <div className="w-[18%] border-l border-white/20 h-full flex items-center justify-center text-lg">{"الخصم < 100"}</div>
                <div className="w-[18%] border-l border-white/20 h-full flex items-center justify-center text-lg">الصافي كاش</div>
                <div className="w-[10%] border-l border-white/20 h-full flex items-center justify-center text-xs">الصرف</div>
                <div className="w-[16%] h-full flex items-center justify-center text-lg bg-indigo-950">المقابل قطري</div>
            </div>

            <div className="flex-1 space-y-1">
              {calculatedRows.map((row, idx) => (
                <div key={row.code} className="receipt-row flex h-12 group transition-colors border border-slate-100 bg-white">
                  <div className="w-[20%] border-l-2 border-indigo-900/10 flex items-center justify-center font-black text-xl text-slate-700 bg-white">{row.arabicName}</div>
                  <div className="w-[18%] border-l-2 border-indigo-900/10 bg-white">
                    <input 
                      type="text" 
                      value={values[row.code].amount} 
                      onFocus={(e) => e.target.select()}
                      onKeyDown={handleKeyDown}
                      onChange={(e) => /^\d*\.?\d*$/.test(e.target.value) && setValues(p => ({...p, [row.code]: {...p[row.code], amount: e.target.value}}))} 
                      className="receipt-amount w-full h-full text-center font-black text-2xl outline-none text-indigo-700 font-sans bg-white" 
                      placeholder="0.00" 
                    />
                  </div>
                  <div className="w-[18%] border-l-2 border-indigo-900/10 flex items-center justify-center bg-white">
                    {row.code === 'QAR' ? 
                      <div className="w-full h-full flex items-center justify-center font-black text-2xl bg-slate-50 text-slate-500">{smallDenomTotalQAR.toLocaleString()}</div> : 
                      <input 
                        type="text" 
                        value={values[row.code].deduction} 
                        onFocus={(e) => e.target.select()}
                        onKeyDown={handleKeyDown}
                        onChange={(e) => /^\d*\.?\d*$/.test(e.target.value) && setValues(p => ({...p, [row.code]: {...p[row.code], deduction: e.target.value}}))} 
                        className="receipt-deduction w-full h-full text-center font-black text-2xl outline-none text-rose-600 font-sans bg-white" 
                        placeholder="0" 
                      />
                    }
                  </div>
                  <div className="w-[18%] border-l-2 border-indigo-900/10 flex items-center justify-center font-black text-xl font-sans bg-white">{row.net.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                  <div className="w-[10%] border-l-2 border-indigo-900/10 flex items-center justify-center font-black text-lg font-sans text-slate-400 bg-white">{row.rate.toFixed(2)}</div>
                  <div className="w-[16%] flex items-center justify-center font-black text-2xl font-sans bg-emerald-50 text-emerald-800">{row.final.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4 h-24">
                <div className="border-4 border-indigo-900 rounded-2xl flex items-center overflow-hidden bg-white shadow-md">
                    <div className="bg-indigo-900 text-white w-32 h-full flex items-center justify-center font-black text-center leading-tight">إجمالي<br/>الـ كاش</div>
                    <div className="flex-1 text-center font-black text-4xl text-indigo-900 font-sans bg-white">{grandTotalCash.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="border-4 border-emerald-600 rounded-2xl flex items-center overflow-hidden bg-white shadow-md">
                    <div className="bg-emerald-600 text-white w-32 h-full flex items-center justify-center font-black text-center leading-tight">السحب الآلي<br/>ATM</div>
                    <div className="flex-1 bg-white">
                      <input 
                        type="text" 
                        value={atmWithdrawal} 
                        onFocus={(e) => e.target.select()}
                        onKeyDown={handleKeyDown}
                        onChange={(e) => /^\d*\.?\d*$/.test(e.target.value) && setAtmWithdrawal(e.target.value)} 
                        className="receipt-atm-input w-full h-full text-center outline-none text-emerald-700 font-black text-5xl font-sans bg-white" 
                        placeholder="0.00" 
                      />
                    </div>
                </div>
            </div>

            <div className="flex mt-4 bg-gradient-to-r from-amber-400 to-amber-500 h-24 border-4 border-indigo-900 shadow-xl rounded-2xl overflow-hidden items-center">
                <div className="flex-1 flex flex-col items-center justify-center text-indigo-950 font-black text-3xl border-l-4 border-indigo-900/20 px-6">
                    <span>إجمالي المبالغ بالريال القطري (النهائي)</span>
                    <span className="text-[10px] uppercase tracking-[0.5em] opacity-60 font-sans">Final Combined Grand Total</span>
                </div>
                <div className="w-[30%] text-indigo-950 font-black text-6xl flex items-center justify-center font-sans pr-4">{finalGrandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            </div>

            <div className="mt-auto py-10 px-16 flex justify-between items-end border-t border-slate-100">
                <div className="text-center w-64"><h3 className="font-bold text-lg text-slate-400 mb-8 uppercase tracking-widest">توقيع المستلم</h3><div className="border-b-2 border-indigo-900/30 pb-2"><span className="text-slate-200">..............................</span></div></div>
                <div className="text-center w-80"><h3 className="font-black text-xl text-indigo-900 mb-6 border-b-2 border-indigo-900 inline-block px-4">مسئول الشفت</h3><p className="text-3xl font-black text-slate-800">{systemSettings.defaultManagerName}</p></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MoneyReceiptForm;