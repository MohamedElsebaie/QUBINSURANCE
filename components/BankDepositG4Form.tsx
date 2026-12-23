
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SavedDocument, SystemSettings } from '../types';
import { translations } from '../utils/translations';
import { Printer, Save, Upload, Image as ImageIcon, FileText, Download, Loader2, Landmark, Calendar, ChevronRight, ChevronLeft, ShieldCheck, AlertCircle, Type, Minus, Plus } from 'lucide-react';
import { printElement } from '../utils/printHelper';

interface BankDepositG4FormProps {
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
      <button type="button" onClick={() => setIsOpen(!isOpen)} className="flex items-center justify-center h-full w-full bg-white hover:bg-slate-50 transition-all border border-slate-200 rounded-lg group px-2 print:border-none">
        <Calendar size={18} className="ml-2 text-indigo-500 group-hover:scale-110 transition-transform print:hidden" />
        <span className="text-lg font-black text-slate-800 font-sans print:text-black">{validDate.toISOString().split('T')[0]}</span>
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

const BankDepositG4Form: React.FC<BankDepositG4FormProps> = ({ lang, onSaveDocument, initialData, logoUrl, onLogoUpload, savedDocuments, systemSettings }) => {
  const isRTL = lang === 'ar';
  const [closingDayDate, setClosingDayDate] = useState(new Date().toISOString().split('T')[0]);
  const [depositDate, setDepositDate] = useState(new Date().toISOString().split('T')[0]);
  const [logoSize, setLogoSize] = useState(systemSettings.logoSize);
  const [isImporting, setIsImporting] = useState(false);
  
  const [fontSize, setFontSize] = useState(1);
  const [fontFamily, setFontFamily] = useState("'Cairo', sans-serif");

  const [amounts, setAmounts] = useState<Record<string, string>>({
    'QAR': '0', 'SAR': '0', 'AED': '0', 'OMR': '0', 'KWD': '0', 'BHD': '0', 'USD': '0'
  });

  const currencyLabels: Record<string, { en: string, symbol: string, ar: string }> = {
    'QAR': { en: 'QATARI RIYAL', symbol: 'QAR', ar: 'ريال قطري' },
    'SAR': { en: 'SAUDI RIYAL', symbol: 'SAR', ar: 'ريال سعودي' },
    'AED': { en: 'EMIRATES DIRHAM', symbol: 'AED', ar: 'درهم إماراتي' },
    'OMR': { en: 'OMANI RIYAL', symbol: 'OMR', ar: 'ريال عماني' },
    'KWD': { en: 'KUWAITI DINAR', symbol: 'KWD', ar: 'دينار كويتي' },
    'BHD': { en: 'BAHRAINI DINAR', symbol: 'BHD', ar: 'دينار بحريني' },
    'USD': { en: 'DOLLAR', symbol: 'USD', ar: 'دولار أمريكي' }
  };

  useEffect(() => {
    if (initialData) {
      if (initialData.closingDayDate) setClosingDayDate(initialData.closingDayDate);
      if (initialData.depositDate) setDepositDate(initialData.depositDate);
      if (initialData.amounts) setAmounts(initialData.amounts);
      if (initialData.logoSize) setLogoSize(initialData.logoSize);
      if (initialData.fontSize) setFontSize(initialData.fontSize);
      if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
    }
  }, [initialData]);

  const getDayName = (dStr: string) => {
    const d = new Date(dStr);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('ar-EG', { weekday: 'long' });
  };

  const handleImportFromReceipt = () => {
    setIsImporting(true);
    try {
        const draftStr = localStorage.getItem('ae_money_receipt_draft_v2');
        if (!draftStr) { alert(isRTL ? 'لا توجد بيانات محفوظة' : 'No data found'); setIsImporting(false); return; }
        const draft = JSON.parse(draftStr);
        const sourceData = draft.values;
        const draftDate = draft.date;
        if (!sourceData) { alert(isRTL ? 'بيانات المسودة غير صالحة' : 'Invalid data'); setIsImporting(false); return; }

        const SMALL_RATES: Record<string, number> = { 'SAR': 0.90, 'AED': 0.90, 'OMR': 9.00, 'KWD': 10.5, 'BHD': 9.00 };
        let smallDenomTotalQAR = 0;
        ['SAR', 'AED', 'OMR', 'KWD', 'BHD'].forEach(code => { 
            const ded = parseFloat(sourceData[code]?.deduction) || 0; 
            smallDenomTotalQAR += ded * (SMALL_RATES[code] || 0); 
        });
        smallDenomTotalQAR = Math.round(smallDenomTotalQAR);

        const newAmounts = { ...amounts };
        const currencies = ['QAR', 'SAR', 'AED', 'OMR', 'KWD', 'BHD', 'USD'];
        currencies.forEach(code => {
            const amt = parseFloat(sourceData[code]?.amount) || 0;
            const ded = parseFloat(sourceData[code]?.deduction) || 0;
            if (code === 'QAR') {
                const netValue = amt + smallDenomTotalQAR;
                newAmounts[code] = String(Number(netValue.toFixed(2)));
            } else {
                const netValue = amt - ded;
                newAmounts[code] = netValue > 0 ? String(Number(netValue.toFixed(2))) : '0';
            }
        });
        setAmounts(newAmounts);
        if (draftDate) setClosingDayDate(draftDate);
        alert(isRTL ? `✅ تم استيراد المبالغ` : `✅ Imported`);
    } catch (error) { console.error(error); } finally { setIsImporting(false); }
  };

  const handleSaveToArchive = () => {
    if (onSaveDocument) {
      onSaveDocument({ type: 'BankDepositG4', title: `Bank Deposit G4 - ${closingDayDate}`, date: new Date().toISOString(), data: { closingDayDate, depositDate, amounts, logoSize, fontSize, fontFamily } });
      alert(lang === 'ar' ? 'تم الحفظ في الأرشيف' : 'Saved to Archive');
    }
  };

  return (
    <div className="animate-fade-in space-y-8" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-6 print:hidden">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl flex items-center justify-center text-indigo-600">
            <Landmark size={32} />
          </div>
          <div>
            <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">إيداع البنك G4</h2>
            <p className="text-slate-500 font-medium">قالب طباعة عالي الدقة</p>
          </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center bg-white dark:bg-slate-900 rounded-xl p-1 shadow-sm">
                    <button onClick={() => setFontSize(prev => Math.max(0.5, prev - 0.05))} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500" title="تصغير الخط"><Minus size={14} /></button>
                    <span className="w-10 text-center font-black text-[10px] text-indigo-600">{Math.round(fontSize * 100)}%</span>
                    <button onClick={() => setFontSize(prev => Math.min(2, prev + 0.05))} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500" title="تكبير الخط"><Plus size={14} /></button>
                </div>
                <select 
                    value={fontFamily} 
                    onChange={(e) => setFontFamily(e.target.value)}
                    className="bg-white dark:bg-slate-900 border-none rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-white outline-none shadow-sm cursor-pointer"
                >
                    <option value="'Cairo', sans-serif">خط Cairo</option>
                    <option value="'Tajawal', sans-serif">خط Tajawal</option>
                    <option value="'Amiri', serif">خط Amiri</option>
                    <option value="'Almarai', sans-serif">Almarai</option>
                    <option value="'Changa', sans-serif">Changa</option>
                    <option value="'El Messiri', sans-serif">El Messiri</option>
                    <option value="'Aref Ruqaa', serif">Aref Ruqaa</option>
                    <option value="sans-serif">خط النظام</option>
                    <option value="'Aptos (Body)', sans-serif">Aptos (Body)</option>
                </select>
          </div>

          <button onClick={handleImportFromReceipt} disabled={isImporting} className="bg-blue-600 text-white hover:bg-blue-700 px-5 py-3 rounded-2xl font-bold shadow-lg text-sm transition-all flex items-center gap-2 disabled:opacity-50">
            {isImporting ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
            <span>{isRTL ? 'استيراد' : 'Import'}</span>
          </button>
          <button onClick={handleSaveToArchive} className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-5 py-3 rounded-2xl font-bold border border-emerald-200 text-sm transition-all flex items-center gap-2 shadow-sm"><Save size={18}/> <span>{isRTL ? 'أرشفة' : 'Archive'}</span></button>
          <button onClick={() => printElement('printable-form', 'portrait')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-2xl font-black text-sm shadow-xl shadow-indigo-600/20 flex items-center gap-2 transition-all"><Printer size={20}/><span>طباعة</span></button>
        </div>
      </div>

      <div className="bg-slate-200 dark:bg-slate-800/20 p-4 md:p-10 rounded-[40px] flex justify-center overflow-x-auto shadow-inner">
        <div id="printable-form" className="bg-white text-slate-900 shadow-[0_35px_60px_-15px_rgba(0,0,0,0.3)] relative box-border overflow-visible print:shadow-none print:m-0" style={{ width: '210mm', minHeight: '297mm', fontFamily: fontFamily, fontSize: `${fontSize}rem` }} dir="rtl">
          <div className="flex-1 m-4 border-[8px] border-double border-indigo-900 p-6 flex flex-col bg-white rounded-sm overflow-visible print:m-0 print:border-4 print:p-4 print:h-auto">
            
            <div className="flex justify-between items-center px-4 py-4 border-b-4 border-indigo-900 mb-6 print:mb-4 print:py-2 print:border-black">
                <div className="text-right">
                    <h1 className="text-2xl font-black text-indigo-900 leading-tight print:text-black print:text-xl">{systemSettings.companyNameAr}</h1>
                    <p className="text-sm font-bold text-slate-500 print:text-slate-600">{systemSettings.branchNameAr}</p>
                </div>
                <div className="text-center">
                    <div className="bg-white border-[3px] border-indigo-900 text-indigo-900 px-8 py-2 rounded-xl mb-1 shadow-sm shadow-indigo-100 print:px-4 print:py-1">
                        <h2 className="text-2xl font-black uppercase tracking-tight print:text-xl">إيداع البنك G4</h2>
                    </div>
                    <div className="bg-white border border-amber-500 text-indigo-950 px-4 py-1.5 rounded-full font-black text-[12px] print:text-black print:border-black print:py-0.5">
                        عمل يوم {getDayName(closingDayDate)}
                    </div>
                </div>
                <div className="text-left">
                    <h1 className="text-xl font-bold text-indigo-900 font-sans print:text-black print:text-lg">{systemSettings.companyNameEn}</h1>
                    <p className="text-xs font-bold text-slate-400 font-sans text-left print:text-slate-500">{systemSettings.branchNameEn}</p>
                </div>
            </div>

            <div className="w-[90%] mx-auto bg-white mb-10 p-5 rounded-2xl relative overflow-visible print:shadow-none print:mb-6 shadow-[0_10px_40px_-15px_rgba(79,70,229,0.3)] print:p-2">
                <div className="absolute inset-1.5 border-[4px] border-indigo-900 rounded-xl"></div>
                <div className="relative z-10 flex flex-col items-center justify-center py-2 px-6">
                    <div className="flex items-center gap-3 mb-2">
                        <ShieldCheck size={20} className="text-indigo-600 print:hidden animate-pulse" />
                        <span className="text-[12px] font-black text-indigo-900 uppercase tracking-[0.4em] print:text-black">OFFICIAL BANK ACCOUNT NUMBER</span>
                    </div>
                    <div className="w-full flex items-center justify-center">
                        <span className="font-sans font-black text-[33px] tracking-[0.1em] leading-none text-indigo-950 whitespace-nowrap block print:text-black print:text-2xl" dir="ltr">0229 / 0170677-9 / 001 / 0010 / 000</span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 border-[3px] border-indigo-900 rounded-2xl overflow-visible mb-8 bg-white shadow-sm shadow-indigo-50 print:bg-white print:border-black print:rounded-none print:mb-6">
                <div className="p-4 border-l-[3px] border-indigo-900 flex flex-col items-center print:border-black print:p-2">
                    <span className="text-[11px] font-black text-indigo-900 uppercase mb-2 print:text-black">تاريخ الإيداع (Deposit Date)</span>
                    <div className="h-14 w-full print:h-8"><ProfessionalDatePicker date={depositDate} onChange={setDepositDate} lang={lang} /></div>
                </div>
                <div className="p-4 flex flex-col items-center print:p-2">
                    <span className="text-[11px] font-black text-indigo-900 uppercase mb-2 print:text-black">تاريخ الإغلاق (Closing Day)</span>
                    <div className="h-14 w-full print:h-8"><ProfessionalDatePicker date={closingDayDate} onChange={setClosingDayDate} lang={lang} /></div>
                </div>
            </div>

            <div className="flex-1">
                <div className="flex bg-white border-y-[5px] border-indigo-900 text-indigo-900 text-center font-black h-16 items-center rounded-none overflow-hidden shadow-md shadow-indigo-100/50 print:shadow-none print:text-black print:h-14 print:border-y-2">
                    <div className="w-[60%] border-l-[3px] border-indigo-900/10 h-full flex items-center justify-center text-xl uppercase tracking-tight print:text-xl">نوع العملة (CURRENCY TYPE)</div>
                    <div className="w-[40%] h-full flex items-center justify-center text-xl bg-slate-50/50 print:bg-white uppercase tracking-tight print:text-xl">المبلغ الإجمالي (AMOUNT)</div>
                </div>
                <div className="border-x-[3px] border-b-[3px] border-indigo-900 rounded-b-2xl overflow-hidden bg-white print:border-black print:bg-white print:rounded-none">
                    {Object.entries(currencyLabels).map(([code, labels], idx) => (
                        <div key={code} className={`flex h-16 group transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/20'} border-b border-indigo-900/5 print:border-black last:border-none print:h-20 print:bg-white`}>
                            <div className="w-[60%] border-l-[3px] border-indigo-900/5 flex items-center justify-between px-8 bg-white print:border-black">
                                <div className="flex flex-col text-right">
                                    <span className="font-black text-xl text-slate-800 leading-none print:text-black print:text-xl">{labels.ar}</span>
                                    <span className="text-[11px] font-bold text-indigo-400 font-sans tracking-wider mt-1 print:text-slate-500 print:text-[10px]">{labels.en}</span>
                                </div>
                                <span className="bg-indigo-50 text-indigo-700 min-w-[75px] h-9 flex items-center justify-center rounded-xl font-black text-sm font-sans border border-indigo-100 shadow-sm shadow-indigo-200/50 print:bg-white print:text-black print:border-slate-300 print:h-8 print:min-w-[70px] print:text-sm">{labels.symbol}</span>
                            </div>
                            <div className="w-[40%] bg-white p-0 relative">
                                <input 
                                    type="text" 
                                    value={amounts[code]} 
                                    onChange={(e) => setAmounts(prev => ({...prev, [code]: e.target.value}))}
                                    className="w-full h-full text-center font-black text-3xl outline-none bg-transparent font-sans text-indigo-950 focus:bg-indigo-50/30 focus:shadow-inner transition-all print:text-black print:text-3xl" 
                                    placeholder="0"
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="mt-10 py-8 px-12 flex justify-end items-end border-t-2 border-indigo-900/10 print:border-black print:mt-4 print:py-4 print:pt-2">
                <div className="text-center w-80">
                    <h3 className="font-black text-lg text-indigo-900 mb-6 border-b-[4px] border-indigo-900 inline-block px-10 rounded-sm print:text-black print:border-black uppercase tracking-tighter print:mb-2 print:text-base">مشرف الشفت</h3>
                    <div className="relative"><p className="text-3xl font-black text-slate-800 print:text-black print:text-lg">{systemSettings.defaultManagerName}</p></div>
                </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 0; }
          body { background: white !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          #printable-form { box-shadow: none !important; border: none !important; margin: 0 !important; width: 100% !important; height: auto !important; min-height: auto !important; transform: scale(0.95); transform-origin: top center; }
          input::placeholder { color: transparent !important; }
          .bg-indigo-50 { background-color: #eef2ff !important; -webkit-print-color-adjust: exact; }
          input { color: #000000 !important; font-weight: 900 !important; -webkit-text-fill-color: black !important; }
        }
      `}</style>
    </div>
  );
};

export default BankDepositG4Form;
