
import React, { useState, useEffect } from 'react';
import { Employee, SavedDocument } from '../types';
import { translations } from '../utils/translations';
import { Printer, Upload, Image as ImageIcon, Plus, Trash2, Save, RotateCcw, AlertTriangle, FileSpreadsheet, FileText, Minus, Plus as PlusIcon, Type, Calculator, X, Users } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';

interface OvertimeRow {
  id: string;
  employeeId: string;
  employeeName: string;
  shiftType: string;
  basicSalary: string;
  totalHours: string;
  overtimeAmount: string;
}

interface OvertimeFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
}

const SHIFT_MANAGERS_LIST = ['حسين محمد', 'محمد السباعي', 'منتصر النعيم'];

const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

const TableInput = ({ value, onChange, className="", readOnly=false, placeholder="" }: any) => (
  <input 
    type="text" 
    value={value || ''} 
    onChange={onChange}
    readOnly={readOnly}
    placeholder={placeholder}
    dir="auto" 
    className={`w-full h-full bg-transparent text-center outline-none border-none p-0.5 font-extrabold text-black ${className}`} 
  />
);

const OvertimeForm: React.FC<OvertimeFormProps> = ({ employees, lang, logoUrl, onLogoUpload, onSaveDocument, initialData }) => {
  const t = translations[lang].overtime;
  const { showToast } = useToast();
  const isRTL = lang === 'ar';
  const [logoSize, setLogoSize] = useState(100);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  
  const [showCalculator, setShowCalculator] = useState(false);
  const [calcSalary, setCalcSalary] = useState('');
  const [calcHours, setCalcHours] = useState('');
  const [calcResult, setCalcResult] = useState<string | null>(null);

  const [fontSize, setFontSize] = useState<number>(initialData?.fontSize || 1);
  const [fontFamily, setFontFamily] = useState(initialData?.fontFamily || "'Cairo', sans-serif");

  const STORAGE_KEY = 'ae_overtime_data_simple';

  const loadSavedData = () => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
         const parsed = JSON.parse(saved);
         if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch (e) { console.error("Failed to load overtime data", e); }
    return null;
  };

  const savedData = loadSavedData();

  const [fromDate, setFromDate] = useState(savedData?.fromDate || "");
  const [toDate, setToDate] = useState(savedData?.toDate || "");
  const [periodText, setPeriodText] = useState(savedData?.periodText || "..................");
  
  const createDefaultRow = (): OvertimeRow => ({ 
    id: generateId(), employeeId: '', employeeName: '', shiftType: 'صباحية', basicSalary: '0', totalHours: '0', overtimeAmount: '0.00',
  });
  const [rows, setRows] = useState<OvertimeRow[]>(Array.isArray(savedData?.rows) ? savedData.rows : [createDefaultRow()]);
  
  useEffect(() => {
    if (initialData) {
        if (initialData.fromDate) setFromDate(initialData.fromDate);
        if (initialData.toDate) setToDate(initialData.toDate);
        if (initialData.periodText) setPeriodText(initialData.periodText);
        if (Array.isArray(initialData.rows)) setRows(initialData.rows);
        if (initialData.fontSize) setFontSize(initialData.fontSize);
        if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
    }
  }, [initialData]);

  const handleSaveData = () => {
    try {
        const dataToSave = { fromDate, toDate, periodText, rows, fontSize, fontFamily };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
        showToast(lang === 'ar' ? 'تم حفظ البيانات بنجاح!' : 'Data saved successfully!');
    } catch (e) { showToast(lang === 'ar' ? 'فشل الحفظ: المساحة ممتلئة' : 'Save failed', 'error'); }
  };

  const handleSaveToArchive = () => {
    if (onSaveDocument) {
        onSaveDocument({
            type: 'TotalOvertime',
            title: `${t.title} (${fromDate} - ${toDate})`,
            date: new Date().toISOString(),
            data: { fromDate, toDate, periodText, rows, fontSize, fontFamily }
        });
        showToast(lang === 'ar' ? 'تم الحفظ في الأرشيف' : 'Saved to Archive');
    }
  };

  const handleExportExcel = () => {
    const element = document.getElementById('printable-form');
    if (!element) return;
    const clone = element.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.print-hidden, button, input[type="range"], .group-hover\\:opacity-100').forEach(el => el.remove());
    clone.querySelectorAll('input').forEach(input => {
      const span = document.createElement('span');
      span.innerText = input.value;
      if (input.parentNode) input.parentNode.replaceChild(span, input);
    });
    const template = `<html><head><meta charset="utf-8"></head><body>${clone.innerHTML}</body></html>`;
    const blob = new Blob(['\ufeff', template], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Total_Overtime.xls`;
    link.click();
  };

  const addRow = () => setRows([...rows, createDefaultRow()]);

  const addAllEmployees = () => {
    const existingIds = new Set(rows.map(r => r.employeeId));
    const newEmployees = employees.filter(e => !existingIds.has(e.id));
    
    if (newEmployees.length === 0) {
        showToast(lang === 'ar' ? 'جميع الموظفين مضافون بالفعل' : 'All employees already added', 'info');
        return;
    }

    const newRows = newEmployees.map(emp => ({
      ...createDefaultRow(),
      employeeId: emp.id,
      employeeName: emp.name
    }));

    setRows(prev => {
        if (prev.length === 1 && prev[0].employeeId === '') {
            return newRows;
        }
        return [...prev, ...newRows];
    });
    showToast(lang === 'ar' ? `تمت إضافة ${newEmployees.length} موظف` : `Added ${newEmployees.length} employees`);
  };

  const removeRow = (id: string) => { if (rows.length > 1) setRows(rows.filter(r => r.id !== id)); };
  
  const updateRowField = (id: string, field: keyof OvertimeRow, value: any) => {
    setRows(prevRows => prevRows.map(r => {
        if (r.id === id) {
            const updatedRow = { ...r, [field]: value };
            const basicSalary = parseFloat(updatedRow.basicSalary) || 0;
            const totalHours = parseFloat(updatedRow.totalHours) || 0;
            if (basicSalary > 0 && totalHours > 0) {
                const hourlyRate = (basicSalary / 30) / 8; 
                updatedRow.overtimeAmount = (hourlyRate * totalHours * 1.5).toFixed(2);
            } else updatedRow.overtimeAmount = '0.00';
            return updatedRow;
        }
        return r;
    }));
  };

  const handleEmployeeSelect = (rowId: string, empId: string) => {
    const emp = employees.find(e => e.id === empId);
    if (emp) setRows(prevRows => prevRows.map(r => r.id === rowId ? { ...r, employeeId: empId, employeeName: emp.name } : r));
  };

  const calculateQuickOvertime = () => {
    const salary = parseFloat(calcSalary);
    const hours = parseFloat(calcHours);
    if (!isNaN(salary) && !isNaN(hours)) {
      const result = (salary / 30 / 8) * hours * 1.5;
      setCalcResult(result.toFixed(2));
    } else {
      setCalcResult(null);
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-4">
        <div><h2 className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight">{t.title}</h2><p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">{t.subtitle}</p></div>
        <div className="flex flex-wrap items-center gap-3 justify-end">
            <button onClick={() => setShowCalculator(true)} className="bg-amber-100 hover:bg-amber-200 text-amber-700 px-4 py-2.5 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm">
                <Calculator size={18} />
                <span className="hidden sm:inline">الحاسبة</span>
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
                    <option value="'Almarai', sans-serif">Almarai</option>
                    <option value="'Changa', sans-serif">Changa</option>
                    <option value="'El Messiri', sans-serif">El Messiri</option>
                    <option value="'Aref Ruqaa', serif">Aref Ruqaa</option>
                    <option value="Arial, sans-serif">Arial Body CS</option>
                    <option value="'Aptos (Body)', sans-serif">Aptos (Body)</option>
                </select>
            </div>

            <button onClick={() => setShowClearConfirm(true)} className="p-3 bg-rose-50 text-rose-600 rounded-2xl hover:bg-rose-100 border border-rose-100 transition-all"><RotateCcw size={18} /></button>
            <button onClick={handleSaveData} className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm"><Save size={18} className="text-emerald-600" /><span>حفظ مسودة</span></button>
            <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm"><Save size={18} className="text-indigo-600" /><span>أرشفة</span></button>
            <button onClick={handleExportExcel} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm"><FileSpreadsheet size={18} /><span>إكسل</span></button>
            <button onClick={addAllEmployees} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm" title={isRTL ? "إضافة جميع الموظفين" : "Add All Employees"}>
                <Users size={18} />
                <span className="hidden lg:inline">{isRTL ? "إضافة الكل" : "Add All"}</span>
            </button>
            <button onClick={addRow} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all"><PlusIcon size={18} /></button>
        </div>
      </div>

      <div className="bg-slate-100 dark:bg-slate-800/50 p-4 md:p-8 rounded-2xl overflow-x-auto flex justify-center">
        <div id="printable-form" className="relative box-border" style={{ width: '297mm', minHeight: '210mm', fontFamily: fontFamily, fontSize: `${fontSize}rem` }} dir="rtl">
          <div className="bg-white text-black shadow-xl box-border flex flex-col h-full m-2 border-4 border-double border-black p-4">
              <div className="flex justify-between items-start mb-4">
                <div className="text-right"><h2 className="text-lg font-black text-black">المكتب الموحد القطري للتأمين</h2><h3 className="text-base text-gray-700 font-bold font-sans">Unified Qatari Insurance Bureau</h3></div>
                <div className="text-left"><div className="relative group inline-block">{logoUrl ? (<img src={logoUrl} alt="Logo" style={{ width: `${logoSize}px` }} className="object-contain max-h-24" />) : (<div className="w-24 h-24 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center text-xs text-gray-400 font-bold cursor-pointer hover:bg-gray-50"><ImageIcon size={20} className="mb-1" /><span>رفع الشعار</span></div>)}<label className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer rounded-lg print:hidden"><Upload className="text-white" /><input type="file" accept="image/*" className="hidden" onChange={onLogoUpload} /></label></div></div>
              </div>
              <div className="mb-4 font-black text-lg text-center border-b-2 border-black pb-2 flex items-center justify-center">
                <span>كشف ساعات العمل الإضافي للموظفين عن</span>
                <input type="text" className="w-40 text-center font-black border-b border-dotted border-black mx-2 outline-none bg-transparent" value={periodText} onChange={(e) => setPeriodText(e.target.value)} />
                <span className="mx-2">في الفتره من</span><input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-32 text-center font-black border-b border-dotted border-black mx-2 outline-none bg-transparent" /><span className="mx-2">الي</span><input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-32 text-center font-black border-b border-dotted border-black mx-2 outline-none bg-transparent" />
              </div>
              <table className="w-full border-collapse border border-black text-xs text-center table-fixed">
                <thead><tr className="bg-white border-b-2 border-black"><th className="border border-black p-1 w-[30%] text-base font-black">اسم الموظف</th><th className="border border-black p-1 w-[15%] text-base font-black">نوع المناوبة</th><th className="border border-black p-1 w-[15%] text-base font-black">اساسي الراتب</th><th className="border border-black p-1 w-[15%] text-base font-black">عدد الساعات الكلي</th><th className="border border-black p-1 w-[25%] text-base font-black">مبلغ العمل الاضافي</th></tr></thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={row.id} className="relative group"><td className="border border-black p-0 h-10 relative"><select className="w-full h-full bg-transparent outline-none appearance-none px-1 font-extrabold cursor-pointer print:hidden text-base" value={row.employeeId} onChange={(e) => handleEmployeeSelect(row.id, e.target.value)}><option value="">-- اختر --</option>{employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select><div className="hidden print:flex w-full h-full items-center justify-center absolute inset-0 text-base font-extrabold">{row.employeeName || "................"}</div></td><td className="border border-black p-0 relative"><select className="w-full h-full bg-transparent outline-none appearance-none text-center font-extrabold cursor-pointer print:hidden text-base" value={row.shiftType} onChange={(e) => updateRowField(row.id, 'shiftType', e.target.value)}><option value="صباحية">صباحية</option><option value="مسائية">مسائية</option></select><div className="hidden print:flex w-full h-full items-center justify-center absolute inset-0 text-base font-extrabold">{row.shiftType}</div></td><td className="border border-black p-0"><TableInput className="text-base" value={row.basicSalary} onChange={(e: any) => updateRowField(row.id, 'basicSalary', e.target.value)} /></td><td className="border border-black p-0"><TableInput className="text-base" value={row.totalHours} onChange={(e: any) => updateRowField(row.id, 'totalHours', e.target.value)} /></td><td className="border border-black p-0 bg-slate-50"><TableInput className="text-base" value={row.overtimeAmount} readOnly={true} /></td></tr>
                    ))}
                </tbody>
              </table>
              <div className="flex justify-between items-end mt-auto pt-8 px-4">
                  {SHIFT_MANAGERS_LIST.map((name, i) => (
                      <div key={i} className="text-center w-64"><p className="font-bold text-sm mb-2">مسئول الشفت</p><p className="font-extrabold text-lg min-w-[140px] pb-1 border-b border-black border-dotted whitespace-nowrap">{name}</p></div>
                  ))}
              </div>
          </div>
        </div>
      </div>

      {showCalculator && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4 animate-in fade-in zoom-in-95">
          <div className="bg-white dark:bg-slate-900 rounded-[40px] shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-800">
             <div className="p-8 bg-amber-500 text-white flex justify-between items-center">
                <h3 className="text-2xl font-black flex items-center gap-3">
                   <Calculator size={28} />
                   <span>حاسبة الإضافي المعتمدة</span>
                </h3>
                <button onClick={() => setShowCalculator(false)} className="hover:rotate-90 transition-transform"><X size={28} /></button>
             </div>
             <div className="p-10 space-y-8">
                <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">الراتب الأساسي (QAR)</label>
                    <input 
                      type="number" 
                      value={calcSalary} 
                      onChange={(e) => setCalcSalary(e.target.value)} 
                      className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 rounded-2xl font-black text-2xl outline-none focus:border-amber-500 transition-all" 
                      placeholder="0.00"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">إجمالي ساعات الإضافي</label>
                    <input 
                      type="number" 
                      value={calcHours} 
                      onChange={(e) => setCalcHours(e.target.value)} 
                      className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 rounded-2xl font-black text-2xl outline-none focus:border-amber-500 transition-all" 
                      placeholder="0"
                    />
                </div>
                
                <button 
                  onClick={calculateQuickOvertime} 
                  className="w-full py-5 bg-amber-500 hover:bg-amber-600 text-white rounded-[28px] font-black text-xl shadow-xl shadow-amber-200 transition-all transform active:scale-95"
                >
                  حساب المبلغ
                </button>

                {calcResult && (
                  <div className="bg-amber-50 p-6 rounded-[32px] border-2 border-amber-200 text-center animate-bounce-short">
                      <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-1">المبلغ المستحق للإضافي</p>
                      <h4 className="text-5xl font-black text-amber-700 font-sans tracking-tight">{calcResult} <span className="text-xl">QAR</span></h4>
                      <p className="text-[9px] font-bold text-amber-500/60 mt-2 uppercase tracking-widest">Calculated: (Base/30/8) * Hours * 1.5</p>
                  </div>
                )}
             </div>
             <div className="px-10 pb-10">
                <button onClick={() => setShowCalculator(false)} className="w-full py-4 font-black text-slate-500 bg-slate-100 rounded-2xl hover:bg-slate-200 transition-all">إغلاق</button>
             </div>
          </div>
        </div>
      )}

      {showClearConfirm && (<div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"><div className="bg-white dark:bg-slate-900 rounded-2xl p-6 text-center max-w-sm"><h3 className="text-xl font-bold mb-4">تفريغ الجدول</h3><div className="flex gap-3"><button onClick={() => setShowClearConfirm(false)} className="flex-1 py-2 bg-slate-100 rounded-xl">إلغاء</button><button onClick={() => { setRows([createDefaultRow()]); setShowClearConfirm(false); }} className="flex-1 py-2 text-white bg-rose-600 rounded-xl">تفريغ</button></div></div></div>)}
    </div>
  );
};

export default OvertimeForm;
