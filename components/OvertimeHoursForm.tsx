
import React, { useState, useEffect, useMemo } from 'react';
import { Employee, SavedDocument, SystemSettings, UserAccount } from '../types';
import { translations } from '../utils/translations';
import { Printer, Upload, Image as ImageIcon, Plus, Trash2, Save, RotateCcw, AlertTriangle, FileSpreadsheet, Calculator, X, Clock, Banknote, FileText, Calendar, Settings2, Sparkles, Layout, Minus, Plus as PlusIcon, Type, Users, Copy, ChevronDown, ArrowDownWideNarrow } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';

interface OvertimeRow {
  id: string;
  employeeId: string;
  employeeName: string;
  shiftType: string;
  days: string[];
  totalHours: number;
}

interface DateHeader {
  dayName: string;
  dateString: string;
}

interface OvertimeHoursFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings: SystemSettings;
  user: UserAccount;
}

const SHIFT_MANAGERS_LIST = ['حسين محمد', 'محمد السباعي', 'منتصر النعيم'];

const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

const parseAnyNumber = (str: any): number => {
  if (str === null || str === undefined) return 0;
  const stringVal = String(str);
  const cleanStr = stringVal.replace(/[^0-9.]/g, '');
  const num = parseFloat(cleanStr);
  return isNaN(num) ? 0 : num;
};

const OvertimeHoursForm: React.FC<OvertimeHoursFormProps> = ({ employees, lang, logoUrl, onLogoUpload, onSaveDocument, initialData, systemSettings, user }) => {
  const t = translations[lang].overtimeHours;
  const calcT = translations[lang].overtimeCalculator;
  const { showToast } = useToast();
  const isRTL = lang === 'ar';

  const [fromDate, setFromDate] = useState(initialData?.fromDate || "");
  const [toDate, setToDate] = useState(initialData?.toDate || "");
  const [periodText, setPeriodText] = useState(initialData?.periodText || "");
  
  const [dates, setDates] = useState<DateHeader[]>([]);
  const [logoSize, setLogoSize] = useState(80);

  // إعدادات الخط
  const [fontSize, setFontSize] = useState<number>(initialData?.fontSize || 1);
  const [fontFamily, setFontFamily] = useState(initialData?.fontFamily || "'Cairo', sans-serif");

  // Hours Calculator State
  const [showCalculator, setShowCalculator] = useState(false);
  const [calcStart, setCalcStart] = useState("08:00");
  const [calcEnd, setCalcEnd] = useState("18:00");
  const [stdHours, setStdHours] = useState("8");
  const [calcResult, setCalcResult] = useState<{ total: number, overtime: number } | null>(null);
  
  const createDefaultRow = (daysLength: number): OvertimeRow => ({ 
    id: generateId(), employeeId: '', employeeName: '', shiftType: 'صباحية', days: Array(daysLength).fill(''), totalHours: 0
  });
  
  const [rows, setRows] = useState<OvertimeRow[]>(initialData?.rows || [createDefaultRow(31)]);

  // ربط الفترة الزمنية بالعنوان تلقائياً عند تغيير التواريخ
  useEffect(() => {
    if (fromDate && !initialData?.periodText) {
      const start = new Date(fromDate);
      if (!isNaN(start.getTime())) {
        const monthName = start.toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' });
        setPeriodText(isRTL ? `كشف ساعات العمل الإضافي عن شهر ${monthName}` : `Overtime Hours for ${monthName}`);
      }
    }
  }, [fromDate, isRTL, initialData]);

  useEffect(() => {
    if (!fromDate || !toDate) {
      setDates(Array(31).fill({ dayName: '', dateString: '' }));
      return;
    }
    const start = new Date(fromDate);
    const end = new Date(toDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return;

    const newDateHeaders: DateHeader[] = [];
    const curr = new Date(start);
    curr.setHours(12, 0, 0, 0);
    const endCopy = new Date(end);
    endCopy.setHours(12, 0, 0, 0);

    while (curr <= endCopy) {
       newDateHeaders.push({ 
         dayName: curr.toLocaleDateString(isRTL ? 'ar-EG' : 'en-US', { weekday: 'short' }), 
         dateString: String(curr.getDate()).padStart(2, '0')
       });
       curr.setDate(curr.getDate() + 1);
       if (newDateHeaders.length > 31) break; 
    }
    setDates(newDateHeaders);

    setRows(prevRows => prevRows.map(row => {
        let newDays = [...row.days];
        const targetLen = newDateHeaders.length;
        if (targetLen > newDays.length) newDays = [...newDays, ...Array(targetLen - newDays.length).fill('')];
        else if (targetLen < newDays.length) newDays = newDays.slice(0, targetLen);
        return { ...row, days: newDays, totalHours: newDays.reduce((acc, currVal) => acc + parseAnyNumber(currVal), 0) };
    }));
  }, [fromDate, toDate, isRTL]);

  useEffect(() => {
    if (initialData) {
        if (initialData.fontSize) setFontSize(initialData.fontSize);
        if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
    }
  }, [initialData]);

  const addRow = () => {
    setRows([...rows, createDefaultRow(dates.length || 31)]);
    showToast(isRTL ? 'تمت إضافة صف جديد' : 'Row added');
  };

  const addAllEmployees = () => {
    const existingIds = new Set(rows.map(r => r.employeeId));
    const newEmployees = employees.filter(e => !existingIds.has(e.id));
    
    if (newEmployees.length === 0) {
        showToast(isRTL ? 'جميع الموظفين مضافون بالفعل' : 'All employees already added', 'info');
        return;
    }

    const newRows = newEmployees.map(emp => ({
      ...createDefaultRow(dates.length || 31),
      employeeId: emp.id,
      employeeName: emp.name
    }));

    setRows((prev) => {
        if (prev.length === 1 && prev[0].employeeId === '') {
            return newRows;
        }
        return [...prev, ...newRows];
    });
    showToast(isRTL ? `تمت إضافة ${newEmployees.length} موظف` : `Added ${newEmployees.length} employees`);
  };

  const removeRow = (id: string) => {
    if (rows.length > 1) {
      setRows(rows.filter(r => r.id !== id));
    }
  };

  const updateRow = (id: string, field: keyof OvertimeRow | 'day', value: string, dayIndex?: number) => {
    setRows(prevRows => prevRows.map(row => {
      if (row.id === id) {
        if (field === 'day' && dayIndex !== undefined) {
          const newDays = [...row.days];
          newDays[dayIndex] = value;
          const totalHours = newDays.reduce((acc, val) => acc + parseAnyNumber(val), 0);
          return { ...row, days: newDays, totalHours };
        } else if (field === 'employeeId') {
            const emp = employees.find(e => e.id === value);
            return { ...row, employeeId: value, employeeName: emp ? emp.name : '' };
        } else {
          return { ...row, [field]: value };
        }
      }
      return row;
    }));
  };

  const calculateHours = () => {
      // Simple duration calculation
      const start = new Date(`2000-01-01T${calcStart}`);
      const end = new Date(`2000-01-01T${calcEnd}`);
      if (end < start) end.setDate(end.getDate() + 1); // Handle overnight
      const diffMs = end.getTime() - start.getTime();
      const totalHours = diffMs / (1000 * 60 * 60);
      const std = parseFloat(stdHours) || 0;
      const overtime = Math.max(0, totalHours - std);
      setCalcResult({ total: parseFloat(totalHours.toFixed(2)), overtime: parseFloat(overtime.toFixed(2)) });
  };

  const handleSaveToArchive = () => {
    if (onSaveDocument) {
        onSaveDocument({
            type: 'OvertimeHours',
            title: `${t.title} (${fromDate} - ${toDate})`,
            date: new Date().toISOString(),
            data: { fromDate, toDate, periodText, rows, fontSize, fontFamily }
        });
        showToast(isRTL ? '✅ تم الحفظ في الأرشيف' : '✅ Saved to Archive');
    }
  };

  const handleExportExcel = () => {
      // Mock implementation using existing pattern in other components
      // Real implementation would utilize xlsx lib or utils/excelHelper
      const element = document.getElementById('printable-overtime-hours');
      if (!element) return;
      // ... logic to export HTML table to Excel ...
      showToast(isRTL ? '✅ جاري التصدير (محاكاة)' : '✅ Exporting (Mock)');
  };

  return (
    <div className="animate-fade-in space-y-6">
        {/* Toolbar */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-4 print:hidden">
            <div>
                <h2 className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
                <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">{t.subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 justify-end">
                <button onClick={() => setShowCalculator(true)} className="bg-amber-100 hover:bg-amber-200 text-amber-700 px-4 py-2.5 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm">
                    <Calculator size={18} />
                    <span className="hidden sm:inline">{calcT.title}</span>
                </button>

                <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200">
                    <div className="flex items-center bg-white dark:bg-slate-900 rounded-xl p-1 shadow-sm">
                        <button onClick={() => setFontSize(prev => Math.max(0.5, prev - 0.05))} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500"><Minus size={14} /></button>
                        <span className="w-10 text-center font-black text-[10px] text-indigo-600">{Math.round(fontSize * 100)}%</span>
                        <button onClick={() => setFontSize(prev => Math.min(2, prev + 0.05))} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500"><Plus size={14} /></button>
                    </div>
                    <select value={fontFamily} onChange={(e) => setFontFamily(e.target.value)} className="bg-white dark:bg-slate-900 border-none rounded-xl px-3 py-1.5 text-xs font-bold shadow-sm outline-none cursor-pointer">
                        <option value="'Cairo', sans-serif">Cairo</option>
                        <option value="'Tajawal', sans-serif">Tajawal</option>
                        <option value="'Amiri', serif">Amiri</option>
                        <option value="Arial, sans-serif">Arial</option>
                    </select>
                </div>

                <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm"><Save size={18} className="text-indigo-600" /><span>{isRTL ? 'أرشفة' : 'Archive'}</span></button>
                <button onClick={() => printElement('printable-overtime-hours', 'landscape')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm"><Printer size={18} /><span>{isRTL ? 'طباعة' : 'Print'}</span></button>
                <button onClick={addAllEmployees} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm" title={isRTL ? "إضافة جميع الموظفين" : "Add All Employees"}>
                    <Users size={18} />
                    <span className="hidden lg:inline">{isRTL ? "إضافة الكل" : "Add All"}</span>
                </button>
                <button onClick={addRow} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all"><PlusIcon size={18} /></button>
            </div>
        </div>

        {/* Main Form Content */}
        <div className="bg-slate-100 dark:bg-slate-800/50 p-4 md:p-8 rounded-2xl overflow-x-auto flex justify-center">
            <div id="printable-overtime-hours" className="bg-white text-black shadow-xl relative box-border p-6" style={{ width: '297mm', minHeight: '210mm', fontFamily: fontFamily, fontSize: `${fontSize}rem` }} dir="rtl">
                
                {/* Header */}
                <div className="flex justify-between items-start mb-6 border-b-2 border-black pb-2">
                    <div className="text-right">
                        <h2 className="text-lg font-black">{systemSettings.companyNameAr}</h2>
                        <h3 className="text-base text-gray-600 font-bold font-sans">{systemSettings.companyNameEn}</h3>
                    </div>
                    <div className="text-center pt-2">
                        <h1 className="text-2xl font-black underline underline-offset-8 mb-2">كشف ساعات العمل الإضافي</h1>
                        <div className="flex items-center justify-center gap-2 text-sm font-bold mt-2">
                            <span>الفترة من:</span>
                            <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="bg-transparent border-b border-dotted border-black w-32 text-center outline-none !text-black" />
                            <span>إلى:</span>
                            <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="bg-transparent border-b border-dotted border-black w-32 text-center outline-none !text-black" />
                        </div>
                    </div>
                    <div className="text-left">
                        {/* Logo placeholder */}
                        {logoUrl ? <img src={logoUrl} alt="Logo" style={{ width: `${logoSize}px` }} className="object-contain" /> : <div className="w-20 h-20 border border-dashed border-gray-300 flex items-center justify-center text-xs text-gray-400">Logo</div>}
                    </div>
                </div>

                {/* Table */}
                <table className="w-full border-collapse border border-black text-center text-[10px]">
                    <thead>
                        <tr className="bg-gray-100">
                            <th rowSpan={2} className="border border-black p-1 w-8">م</th>
                            <th rowSpan={2} className="border border-black p-1 min-w-[120px]">اسم الموظف</th>
                            <th rowSpan={2} className="border border-black p-1 w-16">المناوبة</th>
                            {dates.map((d, i) => (
                                <th key={i} className="border border-black p-0 w-6">
                                    <div className="flex flex-col">
                                        <span>{d.dateString}</span>
                                        <span className="text-[8px] font-normal">{d.dayName}</span>
                                    </div>
                                </th>
                            ))}
                            <th rowSpan={2} className="border border-black p-1 w-12 bg-gray-200">الإجمالي</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, idx) => (
                            <tr key={row.id} className="h-8">
                                <td className="border border-black p-0">{idx + 1}</td>
                                <td className="border border-black p-0 relative group">
                                    <select 
                                        value={row.employeeId} 
                                        onChange={e => updateRow(row.id, 'employeeId', e.target.value)} 
                                        className="w-full h-full bg-transparent outline-none appearance-none px-1 font-bold cursor-pointer print:hidden text-right text-xs !text-black"
                                    >
                                        <option value="">-- اختر --</option>
                                        {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                                    </select>
                                    <div className="hidden print:flex w-full h-full items-center justify-start px-1 absolute inset-0 text-xs font-bold bg-white text-black">
                                        {row.employeeName}
                                    </div>
                                    <button onClick={() => removeRow(row.id)} className="absolute left-0 top-0 h-full px-1 text-red-500 opacity-0 group-hover:opacity-100 print:hidden transition-opacity">
                                        <Trash2 size={12} />
                                    </button>
                                </td>
                                <td className="border border-black p-0">
                                    <select 
                                        value={row.shiftType} 
                                        onChange={e => updateRow(row.id, 'shiftType', e.target.value)}
                                        className="w-full h-full bg-transparent outline-none appearance-none text-center font-bold cursor-pointer print:hidden text-xs !text-black"
                                    >
                                        <option value="صباحي">صباحي</option>
                                        <option value="مسائي">مسائي</option>
                                    </select>
                                    <div className="hidden print:flex w-full h-full items-center justify-center absolute inset-0 text-xs font-bold bg-white text-black">
                                        {row.shiftType}
                                    </div>
                                </td>
                                {dates.map((_, dayIdx) => (
                                    <td key={dayIdx} className="border border-black p-0">
                                        <input 
                                            type="text" 
                                            value={row.days[dayIdx] || ''} 
                                            onChange={e => updateRow(row.id, 'day', e.target.value, dayIdx)}
                                            className="w-full h-full text-center bg-transparent outline-none font-bold text-xs p-0 !text-black"
                                        />
                                    </td>
                                ))}
                                <td className="border border-black p-0 bg-gray-50 font-black text-xs text-black">
                                    {row.totalHours > 0 ? row.totalHours : ''}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {/* Footer Signatures */}
                <div className="flex justify-between items-end mt-8 pt-4 px-4">
                    {SHIFT_MANAGERS_LIST.map((name, i) => (
                        <div key={i} className="text-center w-40">
                            <p className="font-bold text-xs mb-4">مسئول الشفت</p>
                            <p className="font-black text-sm border-b border-black border-dotted pb-1">{name}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>

        {/* Calculator Modal */}
        {showCalculator && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
                <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-sm border border-slate-200 dark:border-slate-800 p-6 animate-in zoom-in-95">
                    <div className="flex justify-between items-center mb-6 border-b pb-4 dark:border-slate-700">
                        <h3 className="font-black text-lg text-slate-800 dark:text-white flex items-center gap-2"><Calculator size={20} className="text-amber-500"/> {calcT.title}</h3>
                        <button onClick={() => setShowCalculator(false)}><X size={20} className="text-slate-400"/></button>
                    </div>
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div><label className="text-xs font-bold text-slate-500 mb-1 block">{calcT.startTime}</label><input type="time" value={calcStart} onChange={e => setCalcStart(e.target.value)} className="w-full bg-slate-50 border rounded-lg px-2 py-2 text-sm font-bold" /></div>
                            <div><label className="text-xs font-bold text-slate-500 mb-1 block">{calcT.endTime}</label><input type="time" value={calcEnd} onChange={e => setCalcEnd(e.target.value)} className="w-full bg-slate-50 border rounded-lg px-2 py-2 text-sm font-bold" /></div>
                        </div>
                        <div><label className="text-xs font-bold text-slate-500 mb-1 block">{calcT.standardHours}</label><input type="number" value={stdHours} onChange={e => setStdHours(e.target.value)} className="w-full bg-slate-50 border rounded-lg px-2 py-2 text-sm font-bold" /></div>
                        <button onClick={calculateHours} className="w-full bg-indigo-600 text-white py-3 rounded-xl font-black text-sm shadow-lg hover:bg-indigo-700 transition-all">{calcT.calculate}</button>
                        
                        {calcResult && (
                            <div className="bg-slate-50 rounded-xl p-4 mt-4 text-center border border-slate-200">
                                <div className="grid grid-cols-2 gap-4">
                                    <div><p className="text-xs text-slate-400 font-bold uppercase">{calcT.totalDuration}</p><p className="text-xl font-black text-slate-800">{calcResult.total} hrs</p></div>
                                    <div><p className="text-xs text-slate-400 font-bold uppercase">{calcT.overtimeResult}</p><p className="text-xl font-black text-emerald-600">{calcResult.overtime} hrs</p></div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};

export default OvertimeHoursForm;
