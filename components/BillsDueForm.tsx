
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Employee, SavedDocument, SystemSettings } from '../types';
import { translations } from '../utils/translations';
// Added Minus to the lucide-react import
import { 
  Printer, Save, RotateCcw, FileText, FileSpreadsheet, 
  Plus, Minus, Trash2, Calendar, ChevronRight, ChevronLeft, 
  Settings2, ListChecks, TrendingUp, Banknote, 
  Maximize2, Minimize2, Type, AlignLeft, AlignCenter, AlignRight,
  UserCheck, Search, Download
} from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';

interface BillRow { 
  id: string; 
  date: string; 
  docNo: string; 
  employeeId: string; 
  employeeName: string; 
  status: string; 
  amount: string; 
}

interface BillsDueFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings: SystemSettings;
}

const generateId = () => { 
  if (typeof crypto !== 'undefined' && crypto.randomUUID) { return crypto.randomUUID(); } 
  return Date.now().toString(36) + Math.random().toString(36).substring(2); 
};

const RowControls = ({ currentHeight, currentFont, onHeightChange, onFontChange }: { currentHeight: number, currentFont: number, onHeightChange: (d: number) => void, onFontChange: (d: number) => void }) => (
    <div className="absolute left-0 top-0 h-full flex items-center gap-1 pl-1 opacity-0 group-hover:opacity-100 transition-all duration-300 bg-white/90 backdrop-blur-md print:hidden border-r border-slate-200 z-[60] -translate-x-1 group-hover:translate-x-0">
        <div className="flex flex-col gap-1 p-0.5 bg-slate-50 rounded border border-slate-100">
            <button onClick={(e) => { e.stopPropagation(); onHeightChange(5); }} className="p-1 hover:bg-indigo-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Maximize2 size={10} /></button>
            <button onClick={(e) => { e.stopPropagation(); onHeightChange(-5); }} className="p-1 hover:bg-indigo-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Minimize2 size={10} /></button>
        </div>
        <div className="flex flex-col gap-1 p-0.5 bg-slate-50 rounded border border-slate-100">
            <button onClick={(e) => { e.stopPropagation(); onFontChange(0.1); }} className="p-1 hover:bg-emerald-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Plus size={10} /></button>
            <button onClick={(e) => { e.stopPropagation(); onFontChange(-0.1); }} className="p-1 hover:bg-emerald-600 hover:text-white rounded text-slate-600 bg-white border border-slate-200 transition-colors"><Minus size={10} /></button>
        </div>
    </div>
);

const ProfessionalDatePicker = ({ date, onChange, lang, fontSize }: { date: string; onChange: (d: string) => void; lang: 'en' | 'ar', fontSize?: string }) => {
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

  return (
    <div className="relative h-full w-full" ref={containerRef}>
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center justify-center gap-2 h-full w-full bg-white hover:bg-slate-50 transition-all border border-slate-200 rounded-lg group px-2">
        <Calendar size={18} className="text-indigo-500 print:hidden" />
        <span className="font-sans text-slate-800 font-black" style={{ fontSize: fontSize || '1.1rem' }}>{validDate.toISOString().split('T')[0]}</span>
      </button>
      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 z-[500] w-80 animate-in zoom-in-95 ${isRTL ? 'right-0' : 'left-0'}`}>
           <div className="flex justify-between items-center mb-4">
            <button onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))} className="p-1 hover:bg-slate-100 rounded transition-colors"><ChevronRight size={20} className={isRTL ? "" : "rotate-180"} /></button>
            <span className="font-bold text-slate-700">{currentMonth.getFullYear()}</span>
            <button onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))} className="p-1 hover:bg-slate-100 rounded transition-colors"><ChevronLeft size={20} className={isRTL ? "" : "rotate-180"} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 31 }).map((_, i) => {
              const day = i + 1;
              const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
              if (d.getMonth() !== currentMonth.getMonth()) return null;
              return (<button key={day} onClick={() => handleDayClick(day)} className="h-9 w-9 rounded-lg text-sm font-bold hover:bg-indigo-50">{day}</button>);
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const SHIFT_MANAGERS_LIST = ['حسين محمد', 'محمد السباعي', 'منتصر النعيم'];

export default function BillsDueForm({ employees, lang, onSaveDocument, initialData, systemSettings }: BillsDueFormProps) {
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  const [fromDate, setFromDate] = useState(new Date().toISOString().split('T')[0]);
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [rowStyles, setRowStyles] = useState<Record<string, { height: number, fontSize: number }>>({});
  const [globalFontScale, setGlobalFontScale] = useState(1.1);
  const [fontFamily, setFontFamily] = useState("'Cairo', sans-serif");
  const [textAlign, setTextAlign] = useState<'right' | 'center' | 'left'>('right');

  const createDefaultRow = (seq: number): BillRow => ({ 
    id: generateId(), date: '', docNo: '', employeeId: '', employeeName: '', status: '', amount: '' 
  });
  
  const [rows, setRows] = useState<BillRow[]>(Array(10).fill(null).map((_, i) => createDefaultRow(i + 1)));

  useEffect(() => {
    if (initialData) {
      if (initialData.fromDate) setFromDate(initialData.fromDate);
      if (initialData.toDate) setToDate(initialData.toDate);
      if (initialData.rows) setRows(initialData.rows);
      if (initialData.globalFontScale) setGlobalFontScale(initialData.globalFontScale);
      if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
      if (initialData.textAlign) setTextAlign(initialData.textAlign);
      if (initialData.rowStyles) setRowStyles(initialData.rowStyles);
    }
  }, [initialData]);

  const updateRow = (id: string, field: keyof BillRow, value: string) => {
    setRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const addRow = () => setRows([...rows, createDefaultRow(rows.length + 1)]);
  const removeRow = (id: string) => rows.length > 1 && setRows(rows.filter(r => r.id !== id));

  const totalAmount = useMemo(() => rows.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0), [rows]);

  const updateStyle = (id: string, delta: number, type: 'height' | 'fontSize') => {
      setRowStyles(prev => {
          const current = prev[id] || { height: 45, fontSize: 1.1 };
          const next = { ...current };
          if (type === 'height') next.height = Math.max(30, current.height + delta);
          else next.fontSize = Math.max(0.5, current.fontSize + delta);
          return { ...prev, [id]: next };
      });
  };

  const handleSaveToArchive = () => {
      if (onSaveDocument) {
          onSaveDocument({
              type: 'BillsDue',
              title: `فواتير مستحقة - ${fromDate}`,
              date: new Date().toISOString(),
              data: { fromDate, toDate, rows, globalFontScale, fontFamily, textAlign, rowStyles }
          });
          showToast(isRTL ? '✅ تم الحفظ في الأرشيف' : '✅ Saved to Archive');
      }
  };

  return (
    <div className="animate-in fade-in duration-500 space-y-8 pb-10" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900 to-indigo-900 p-8 rounded-[40px] shadow-2xl text-white print:hidden">
        <div className="relative z-10 flex flex-col xl:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20 shadow-inner">
               <ListChecks size={36} className="text-indigo-300" />
            </div>
            <div>
              <h2 className="text-3xl font-black tracking-tight">{translations[lang].sidebar.billsDue}</h2>
              <p className="text-indigo-200/70 font-medium text-xs font-sans uppercase tracking-[0.2em]">Financial Obligations Tracker</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button onClick={() => setRows(Array(10).fill(null).map((_, i) => createDefaultRow(i + 1)))} className="p-3 bg-white/10 hover:bg-rose-500 rounded-2xl border border-white/10 transition-all"><RotateCcw size={20}/></button>
            <button onClick={handleSaveToArchive} className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-2xl font-black shadow-lg transition-all flex items-center gap-2 active:scale-95 text-sm"><Save size={18} /><span>أرشفة</span></button>
            <button onClick={() => printElement('printable-bills', 'landscape')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-2xl font-black transition-all flex items-center gap-2 text-sm shadow-xl"><Printer size={18} /><span>طباعة</span></button>
            <button onClick={addRow} className="bg-white text-indigo-900 px-6 py-3 rounded-2xl font-black shadow-lg transition-all flex items-center gap-2 text-sm hover:bg-indigo-50 active:scale-95"><Plus size={20} /><span>إضافة صف</span></button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="lg:col-span-1 space-y-6 print:hidden">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
                <h3 className="font-black text-slate-800 dark:text-white flex items-center gap-2 border-b border-slate-50 dark:border-slate-800 pb-4"><Settings2 size={20} className="text-indigo-500" /> التحكم بالتنسيق</h3>
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">من تاريخ</label>
                            <div className="h-12"><ProfessionalDatePicker date={fromDate} onChange={setFromDate} lang={lang} fontSize="0.9rem" /></div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">إلى تاريخ</label>
                            <div className="h-12"><ProfessionalDatePicker date={toDate} onChange={setToDate} lang={lang} fontSize="0.9rem" /></div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">محاذاة نصوص الجدول</label>
                        <div className="flex bg-slate-50 dark:bg-slate-800 p-1 rounded-xl border border-slate-200">
                            <button onClick={() => setTextAlign('left')} className={`flex-1 py-2 rounded-lg transition-all ${textAlign === 'left' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}><AlignLeft size={18} className="mx-auto"/></button>
                            <button onClick={() => setTextAlign('center')} className={`flex-1 py-2 rounded-lg transition-all ${textAlign === 'center' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}><AlignCenter size={18} className="mx-auto"/></button>
                            <button onClick={() => setTextAlign('right')} className={`flex-1 py-2 rounded-lg transition-all ${textAlign === 'right' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-400'}`}><AlignRight size={18} className="mx-auto"/></button>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">نوع الخط</label>
                        <select value={fontFamily} onChange={(e) => setFontFamily(e.target.value)} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 rounded-xl font-bold text-sm outline-none">
                            <option value="'Cairo', sans-serif">Cairo (Standard)</option>
                            <option value="'Tajawal', sans-serif">Tajawal (Modern)</option>
                            <option value="'Amiri', serif">Amiri (Classic)</option>
                            <option value="'Aptos (Body)', sans-serif">Aptos (Body)</option>
                        </select>
                    </div>
                </div>
            </div>
            
            <div className="bg-slate-900 p-8 rounded-[32px] shadow-xl text-white flex flex-col gap-2 border-b-8 border-indigo-600">
                <div className="flex items-center gap-3"><div className="p-2 bg-white/10 rounded-lg"><TrendingUp size={20} className="text-emerald-400"/></div><span className="text-[10px] font-black uppercase tracking-widest opacity-60">إجمالي الفواتير</span></div>
                <p className="font-black text-4xl font-sans" dir="ltr">{totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })} <span className="text-sm opacity-40">QAR</span></p>
            </div>
        </div>

        <div className="lg:col-span-3">
            <div className="bg-slate-200/50 dark:bg-slate-950 p-4 md:p-10 rounded-[48px] shadow-inner flex flex-col items-center overflow-x-auto min-h-[900px]">
                <div id="printable-bills" className="bg-white text-slate-900 shadow-2xl relative box-border overflow-visible rounded-xl" style={{ width: '297mm', minHeight: '210mm', fontFamily: fontFamily }} dir="rtl">
                  <div className="flex-1 m-4 border-[10px] border-double border-indigo-900 p-6 flex flex-col h-full bg-white rounded-sm overflow-visible gap-2">
                    
                    <div className="flex justify-between items-center px-4 py-4 border-b-4 border-indigo-900 mb-4">
                        <div className="text-right">
                            <h1 className="text-2xl font-black text-indigo-900 leading-tight">{systemSettings.companyNameAr}</h1>
                            <p className="text-sm font-bold text-slate-500">{systemSettings.branchNameAr}</p>
                        </div>
                        <div className="text-center flex flex-col items-center">
                            <div className="bg-indigo-900 text-white px-10 py-2 rounded-xl mb-1 shadow-lg">
                                <h2 className="text-3xl font-black uppercase tracking-tighter">فواتير مستحقة الدفع</h2>
                            </div>
                            <div className="flex items-center gap-3 bg-slate-50 px-6 py-1 rounded-full border border-slate-100 font-black text-sm">
                                <span>من: <span className="font-sans text-indigo-600">{fromDate}</span></span>
                                <span className="text-slate-300">|</span>
                                <span>إلى: <span className="font-sans text-indigo-600">{toDate}</span></span>
                            </div>
                        </div>
                        <div className="text-left">
                            <h1 className="text-xl font-bold text-indigo-900 font-sans">{systemSettings.companyNameEn}</h1>
                            <p className="text-xs font-bold text-slate-400 font-sans">Operations Division</p>
                        </div>
                    </div>

                    <div className="flex bg-indigo-900 text-white text-center font-black h-12 items-center rounded-lg mb-1 shadow-md overflow-hidden">
                        <div className="w-[5%] border-l border-white/20 h-full flex items-center justify-center text-lg">م</div>
                        <div className="w-[12%] border-l border-white/20 h-full flex items-center justify-center text-lg">التاريخ</div>
                        <div className="w-[12%] border-l border-white/20 h-full flex items-center justify-center text-lg">رقم الوثيقة</div>
                        <div className="w-[28%] border-l border-white/20 h-full flex items-center justify-center text-lg">الموظف المعني</div>
                        <div className="w-[28%] border-l border-white/20 h-full flex items-center justify-center text-lg">البيان / التفاصيل</div>
                        <div className="w-[15%] h-full flex items-center justify-center text-lg bg-indigo-950">المبلغ (QAR)</div>
                    </div>

                    <div className="space-y-0.5 flex-1 overflow-visible">
                      {rows.map((row, idx) => {
                        const style = rowStyles[row.id] || { height: 45, fontSize: 1.1 };
                        return (
                          <div key={row.id} className={`flex group transition-colors border border-slate-100 relative ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}`} style={{ height: `${style.height}px` }}>
                            <div className="w-[5%] border-l-2 border-indigo-900/10 flex items-center justify-center font-black text-sm text-slate-300">{idx + 1}</div>
                            
                            <div className="w-[12%] border-l-2 border-indigo-900/10 p-0 relative">
                                <input type="date" value={row.date} onChange={(e) => updateRow(row.id, 'date', e.target.value)} className="w-full h-full bg-transparent text-center font-black font-sans outline-none text-xs" />
                            </div>

                            <div className="w-[12%] border-l-2 border-indigo-900/10 p-0 relative">
                                <input type="text" value={row.docNo} onChange={(e) => updateRow(row.id, 'docNo', e.target.value)} className="w-full h-full bg-transparent text-center font-black font-sans outline-none text-indigo-600" placeholder="---" />
                            </div>

                            <div className="w-[28%] border-l-2 border-indigo-900/10 p-0 relative">
                                <select 
                                    value={row.employeeId} 
                                    onChange={(e) => {
                                        const emp = employees.find(emp => emp.id === e.target.value);
                                        if (emp) {
                                            updateRow(row.id, 'employeeId', emp.id);
                                            updateRow(row.id, 'employeeName', emp.name);
                                        }
                                    }} 
                                    className="w-full h-full bg-transparent px-3 font-black outline-none appearance-none cursor-pointer print:hidden"
                                    style={{ textAlign, fontSize: `${style.fontSize}rem` }}
                                >
                                    <option value="">-- اختر موظف --</option>
                                    {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                                </select>
                                <div className="hidden print:flex w-full h-full items-center px-4 font-black" style={{ justifyContent: textAlign === 'center' ? 'center' : textAlign === 'left' ? 'flex-start' : 'flex-end', fontSize: `${style.fontSize}rem` }}>
                                    {row.employeeName}
                                </div>
                            </div>

                            <div className="w-[28%] border-l-2 border-indigo-900/10 p-0 relative">
                                <input 
                                    type="text" 
                                    value={row.status} 
                                    onChange={(e) => updateRow(row.id, 'status', e.target.value)} 
                                    className="w-full h-full bg-transparent px-3 outline-none font-bold text-slate-500 italic" 
                                    style={{ textAlign, fontSize: `${style.fontSize - 0.2}rem` }}
                                    placeholder="..." 
                                />
                            </div>

                            <div className="w-[15%] p-0 relative bg-emerald-50/20 group-hover:bg-emerald-50 transition-colors">
                                <input 
                                    type="text" 
                                    value={row.amount} 
                                    onChange={(e) => updateRow(row.id, 'amount', e.target.value)} 
                                    className="w-full h-full bg-transparent text-center font-black font-sans text-xl text-emerald-700 outline-none" 
                                    placeholder="0.00" 
                                />
                            </div>

                            <RowControls currentHeight={style.height} currentFont={style.fontSize} onHeightChange={d => updateStyle(row.id, d, 'height')} onFontChange={d => updateStyle(row.id, d, 'fontSize')} />
                            
                            <button onClick={() => removeRow(row.id)} className="absolute -left-10 top-1/2 -translate-y-1/2 p-2 text-rose-300 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition-all print:hidden">
                                <Trash2 size={16} />
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex bg-slate-900 text-white h-16 items-center shadow-2xl rounded-xl mt-4 border-4 border-indigo-900">
                        <div className="flex-1 flex items-center justify-center">
                            <div className="flex items-center gap-4">
                                <Banknote className="text-amber-400" />
                                <span className="text-lg font-black tracking-[0.4em] opacity-40">OBLIGATION TOTAL SUMMARY</span>
                            </div>
                        </div>
                        <div className="w-[15%] h-full flex items-center justify-center font-black text-3xl font-sans bg-emerald-600 text-white shadow-inner">
                            {totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>
                    </div>

                    <div className="mt-12 py-10 px-16 flex justify-between items-end border-t border-slate-100 overflow-visible">
                        {SHIFT_MANAGERS_LIST.map((name, idx) => (
                            <div key={idx} className="text-center w-64 group/sign">
                                <h3 className="font-black text-xs text-indigo-900 mb-6 border-b-2 border-indigo-900 inline-block px-4 transition-all group-hover/sign:px-8">مسئول الشفت</h3>
                                <p className="text-xl font-black text-slate-800 font-amiri whitespace-nowrap">{name}</p>
                            </div>
                        ))}
                    </div>
                  </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
}
