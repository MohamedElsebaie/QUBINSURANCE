
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SavedDocument, Employee, SystemSettings } from '../types';
import { 
    Printer, Save, RotateCcw, FileText, Plus, Trash2, Calendar, 
    ChevronRight, ChevronLeft, Type, Minus, Rows, X, Sparkles, 
    Hash, DollarSign, User, ChevronDown
} from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';

interface DocumentEntry {
  id: string;
  docNo: string;
  amount: string;
  employeeName: string;
}

interface NoteRow { 
  id: string; 
  entries: DocumentEntry[];
  note: string; 
  fontSize?: number;
  minHeight?: number; 
}

interface NotesFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  systemSettings: SystemSettings;
}

const generateId = () => Date.now().toString(36) + Math.random().toString(36).substring(2);

const ProfessionalDatePicker = ({ date, onChange, lang }: { date: string; onChange: (d: string) => void; lang: 'en' | 'ar' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const validDate = useMemo(() => { const d = new Date(date); return isNaN(d.getTime()) ? new Date() : d; }, [date]);
  const [currentMonth, setCurrentMonth] = useState(validDate);
  const containerRef = useRef<HTMLDivElement>(null);
  const isRTL = lang === 'ar';
  
  useEffect(() => { 
    const handleClick = (e: MouseEvent) => { if (containerRef.current && !containerRef.current.contains(e.target as Node)) { setIsOpen(false); } }; 
    document.addEventListener('mousedown', handleClick); 
    return () => document.removeEventListener('mousedown', handleClick); 
  }, []);

  const handleDayClick = (day: number) => { 
    const selectedDate = new Date(currentMonth); 
    selectedDate.setDate(day); 
    onChange(selectedDate.toISOString().split('T')[0]); 
    setIsOpen(false); 
  };

  return (
    <div className="relative h-full" ref={containerRef}>
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center justify-center gap-2 h-full w-full bg-white hover:bg-indigo-50 transition-all font-black text-lg border-b-2 border-indigo-600 border-dotted px-4 py-1 print:border-none">
        <Calendar size={18} className="text-indigo-600 print:hidden" />
        <span className="font-sans">{validDate.toLocaleDateString(isRTL ? 'ar-EG' : 'en-CA')}</span>
      </button>
      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 z-[500] w-80 animate-in zoom-in-95 ${isRTL ? 'right-0' : 'left-0'}`}>
          <div className="flex justify-between items-center mb-4">
            <button onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth()-1)))} className="p-2 hover:bg-slate-100 rounded-xl"><ChevronRight size={20} className={isRTL ? "" : "rotate-180"} /></button>
            <span className="font-black text-slate-800">{currentMonth.getFullYear()}</span>
            <button onClick={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth()+1)))} className="p-2 hover:bg-slate-100 rounded-xl"><ChevronLeft size={20} className={isRTL ? "" : "rotate-180"} /></button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 31 }).map((_, i) => (
              <button key={i+1} onClick={() => handleDayClick(i+1)} className="h-10 w-10 rounded-xl text-sm font-bold hover:bg-indigo-600 hover:text-white transition-all">{i+1}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const NotesForm: React.FC<NotesFormProps> = ({ employees, lang, onSaveDocument, initialData, systemSettings }) => {
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [shiftManager, setShiftManager] = useState(initialData?.shiftManager || systemSettings.defaultManagerName);
  
  const createEmptyEntry = (): DocumentEntry => ({ id: generateId(), docNo: '', amount: '', employeeName: '' });
  const createEmptyNoteRow = (): NoteRow => ({ 
    id: generateId(), 
    entries: [createEmptyEntry()], 
    note: '', 
    fontSize: 1.125,
    minHeight: 120 
  });

  const [rows, setRows] = useState<NoteRow[]>(initialData?.rows || [createEmptyNoteRow()]);

  const handleSaveToArchive = () => {
    if (onSaveDocument) {
        onSaveDocument({ 
            type: 'NotesForm', 
            title: `ملاحظات - ${date}`, 
            date: new Date().toISOString(), 
            data: { date, shiftManager, rows } 
        });
        showToast(isRTL ? '✅ تم الحفظ في الأرشيف' : '✅ Saved to Archive');
    }
  };

  const handleClearAll = () => {
    if (window.confirm(isRTL ? 'هل تريد مسح كافة الملاحظات والبدء من جديد؟' : 'Clear all notes?')) {
        setRows([createEmptyNoteRow()]);
    }
  };

  const addNoteCard = () => {
    setRows(prev => [...prev, createEmptyNoteRow()]);
    showToast(isRTL ? '➕ تمت إضافة بطاقة جديدة' : '➕ New card added');
  };
  
  const removeNoteCard = (id: string) => {
    // حذف البطاقة بالكامل من القائمة
    setRows(prev => {
        if (prev.length > 1) {
            return prev.filter(r => r.id !== id);
        } else {
            // إذا كانت الأخيرة نقوم بتصفيرها فقط
            return [createEmptyNoteRow()];
        }
    });
    showToast(isRTL ? '🗑️ تم مسح الملاحظة بالكامل' : '🗑️ Note cleared');
  };

  const addDocEntry = (noteId: string) => {
    setRows(rows.map(r => r.id === noteId ? { ...r, entries: [...r.entries, createEmptyEntry()] } : r));
  };

  const removeDocEntry = (noteId: string, entryId: string) => {
    setRows(rows.map(r => {
      if (r.id === noteId) {
        if (r.entries.length > 1) {
          return { ...r, entries: r.entries.filter(e => e.id !== entryId) };
        }
      }
      return r;
    }));
  };

  const updateEntry = (noteId: string, entryId: string, field: keyof DocumentEntry, value: string) => {
    setRows(rows.map(r => {
      if (r.id === noteId) {
        return {
          ...r,
          entries: r.entries.map(e => e.id === entryId ? { ...e, [field]: value } : e)
        };
      }
      return r;
    }));
  };

  const updateNoteText = (noteId: string, value: string) => {
    setRows(rows.map(r => r.id === noteId ? { ...r, note: value } : r));
  };

  const updateFontSize = (noteId: string, delta: number) => {
    setRows(rows.map(r => {
      if (r.id === noteId) {
        const currentSize = r.fontSize || 1.125;
        return { ...r, fontSize: Math.max(0.5, Math.min(3, currentSize + delta)) };
      }
      return r;
    }));
  };

  const updateRowHeight = (noteId: string, delta: number) => {
    setRows(rows.map(r => {
      if (r.id === noteId) {
        const currentHeight = r.minHeight || 120;
        return { ...r, minHeight: Math.max(80, Math.min(800, currentHeight + delta)) };
      }
      return r;
    }));
  };

  const handleTextareaInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const target = e.target as HTMLTextAreaElement;
    target.style.height = 'auto';
    target.style.height = `${Math.max(target.scrollHeight, rowHeightForCurrent(target))}px`;
  };

  const rowHeightForCurrent = (el: HTMLTextAreaElement) => {
      return parseInt(el.style.minHeight || '120');
  };

  return (
    <div className="animate-fade-in space-y-8 pb-10 font-cairo" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[35px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-6 sticky top-0 z-50 print:hidden">
        <div className="flex items-center gap-5">
            <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-500/20">
                <FileText size={28} />
            </div>
            <div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{isRTL ? 'ملاحظات العمل اليومية' : 'Daily Work Notes'}</h2>
                <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">Operational Activity Log</p>
            </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
            <button onClick={handleClearAll} className="p-3 bg-rose-50 text-rose-600 rounded-2xl hover:bg-rose-100 border border-rose-100 transition-all shadow-sm" title="تفريغ النموذج"><RotateCcw size={20} /></button>
            <button onClick={addNoteCard} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-2xl font-black text-sm shadow-xl shadow-indigo-500/20 flex items-center gap-2 active:scale-95 transition-all"><Plus size={18} /><span>{isRTL ? 'إضافة بطاقة ملاحظة' : 'Add Note Card'}</span></button>
            <div className="w-px h-8 bg-slate-200 dark:bg-slate-800 mx-2"></div>
            <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 px-6 py-3 rounded-2xl font-bold text-sm hover:bg-slate-50 flex items-center gap-2 transition-all shadow-sm"><Save size={18} className="text-blue-600" /><span>أرشفة</span></button>
            <button onClick={() => printElement('printable-form', 'portrait')} className="bg-slate-900 hover:bg-black text-white px-6 py-3 rounded-2xl font-black text-sm shadow-xl transition-all flex items-center gap-2 active:scale-95"><Printer size={18}/><span>طباعة / PDF</span></button>
        </div>
      </div>

      <div className="bg-slate-200/50 dark:bg-slate-950 p-4 md:p-10 rounded-[48px] flex justify-center shadow-inner min-h-[900px] print:bg-white print:p-0 print:shadow-none print:min-h-0">
        <div id="printable-form" className="bg-white text-slate-900 shadow-2xl relative box-border overflow-visible rounded-sm print:shadow-none print:m-0 print:static" style={{ width: '210mm', minHeight: '297mm', fontFamily: "'Cairo', sans-serif" }} dir="rtl">
            <div className="m-8 p-10 border-[6px] border-double border-slate-900 bg-white min-h-[280mm] flex flex-col print:m-0 print:border-none print:min-h-0">
                
                {/* Official Header */}
                <div className="flex justify-between items-start mb-10 border-b-4 border-slate-900 pb-8">
                    <div className="text-right">
                        <h2 className="text-2xl font-black leading-tight text-slate-900">{systemSettings.companyNameAr}</h2>
                        <h3 className="text-sm font-bold text-slate-500 mt-1 uppercase tracking-wider">{systemSettings.companyNameEn}</h3>
                        <p className="text-xs font-black text-indigo-700 mt-2">{systemSettings.branchNameAr}</p>
                    </div>
                    <div className="flex flex-col items-center">
                        {systemSettings.logoUrl && <img src={systemSettings.logoUrl} style={{ width: '120px' }} className="max-h-24 object-contain mb-2" />}
                        <div className="bg-slate-900 text-white px-8 py-1 rounded-full text-[10px] font-black uppercase tracking-[0.3em]">Official Document</div>
                    </div>
                    <div className="text-left pt-2">
                        <div className="flex flex-col items-end gap-1">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">تاريخ العمل</span>
                            <ProfessionalDatePicker date={date} onChange={setDate} lang={lang} />
                        </div>
                    </div>
                </div>

                <div className="bg-slate-50 border-y-2 border-slate-900 py-4 text-center mb-10 print:bg-white">
                    <h2 className="text-3xl font-black tracking-tight flex items-center justify-center gap-4">
                        <Sparkles className="text-amber-500 print:hidden" size={24} />
                        ملاحظات الـعـمـل الـيـومـيـة
                    </h2>
                </div>

                {/* Notes Container */}
                <div className="space-y-8 flex-1">
                    {rows.map((row, idx) => (
                        <div key={row.id} className="group relative p-8 bg-white border-2 border-slate-100 rounded-[2.5rem] shadow-sm transition-all hover:border-indigo-300 hover:shadow-md break-inside-avoid print:border-slate-900 print:rounded-none">
                            
                            {/* Document Entries */}
                            <div className="space-y-4 mb-6">
                              <div className="flex justify-between items-center mb-2 px-2 print:hidden">
                                <span className="text-[11px] font-black text-indigo-600 uppercase tracking-widest">البيانات المرجعية للوثائق</span>
                                <button onClick={() => addDocEntry(row.id)} className="flex items-center gap-1 text-[10px] font-black text-white bg-emerald-500 hover:bg-emerald-600 px-4 py-2 rounded-full shadow-sm transition-all active:scale-95">
                                  <Plus size={14} /> إضافة سطر جديد للموظف
                                </button>
                              </div>

                              {row.entries.map((entry, eIdx) => (
                                <div key={entry.id} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_1.5fr_40px] gap-4 items-end animate-in slide-in-from-right-2 print:grid-cols-3 print:gap-2">
                                  <div className="space-y-2">
                                      {eIdx === 0 && <label className="text-[11px] font-black text-slate-400 uppercase px-1">رقم الوثيقة</label>}
                                      <input value={entry.docNo} onChange={e => updateEntry(row.id, entry.id, 'docNo', e.target.value)} className="w-full bg-slate-50/80 border-none focus:ring-2 focus:ring-indigo-500/20 outline-none px-5 py-4 font-black text-lg text-slate-900 rounded-2xl print:bg-transparent" placeholder="00000" />
                                  </div>
                                  <div className="space-y-2">
                                      {eIdx === 0 && <label className="text-[11px] font-black text-slate-400 uppercase px-1">المبلغ</label>}
                                      <input value={entry.amount} onChange={e => updateEntry(row.id, entry.id, 'amount', e.target.value)} className="w-full bg-slate-50/80 border-none focus:ring-2 focus:ring-emerald-500/20 outline-none px-5 py-4 font-black text-lg text-emerald-700 rounded-2xl print:bg-transparent" placeholder="0.00" />
                                  </div>
                                  <div className="space-y-2">
                                      {eIdx === 0 && <label className="text-[11px] font-black text-slate-400 uppercase px-1">الموظف المعني</label>}
                                      <div className="relative group/select">
                                          <select value={entry.employeeName} onChange={e => updateEntry(row.id, entry.id, 'employeeName', e.target.value)} className="w-full bg-slate-50/80 border-none focus:ring-2 focus:ring-indigo-500/20 outline-none px-5 py-4 font-black text-base text-slate-800 rounded-2xl appearance-none cursor-pointer print:bg-transparent">
                                              <option value="">-- اختر --</option>
                                              {employees.map(e => <option key={e.id} value={e.name}>{e.name}</option>)}
                                          </select>
                                          <ChevronDown size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none print:hidden" />
                                      </div>
                                  </div>
                                  <div className="pb-2 print:hidden">
                                    {row.entries.length > 1 && <button onClick={() => removeDocEntry(row.id, entry.id)} className="p-2 text-rose-300 hover:text-rose-600 rounded-xl transition-all"><Trash2 size={18} /></button>}
                                  </div>
                                </div>
                              ))}
                            </div>
                            
                            {/* Note Textarea with Toolbar */}
                            <div className="space-y-2 border-t border-slate-50 pt-4 print:border-slate-900">
                                <div className="flex justify-between items-center px-1 mb-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <FileText size={12} className="text-indigo-500 print:hidden"/> 
                                        تفاصيل الملاحظة / الإجراء المتخذ
                                    </label>
                                    
                                    <div className="flex items-center gap-3 print:hidden">
                                        {/* زر حذف البطاقة - يظهر ابتداءً من البطاقة الثانية */}
                                        {rows.length > 1 && (
                                            <button 
                                                onClick={() => removeNoteCard(row.id)} 
                                                className="p-2 bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white rounded-xl transition-all shadow-sm active:scale-90"
                                                title="حذف هذه الملاحظة بالكامل"
                                            >
                                                <Trash2 size={18} />
                                            </button>
                                        )}

                                        <div className="w-px h-6 bg-slate-200 mx-1"></div>

                                        {/* حجم الخط */}
                                        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                                            <button onClick={() => updateFontSize(row.id, 0.1)} className="p-1 hover:bg-white rounded text-indigo-600 transition-all"><Plus size={12}/></button>
                                            <span className="text-[9px] font-black text-slate-400 px-1 border-x border-slate-200"><Type size={10} /></span>
                                            <button onClick={() => updateFontSize(row.id, -0.1)} className="p-1 hover:bg-white rounded text-indigo-600 transition-all"><Minus size={12}/></button>
                                        </div>
                                        
                                        {/* الارتفاع */}
                                        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                                            <button onClick={() => updateRowHeight(row.id, 40)} className="p-1 hover:bg-white rounded text-indigo-600 transition-all"><Plus size={12}/></button>
                                            <span className="text-[9px] font-black text-slate-400 px-1 border-x border-slate-200"><Rows size={10} /></span>
                                            <button onClick={() => updateRowHeight(row.id, -40)} className="p-1 hover:bg-white rounded text-indigo-600 transition-all"><Minus size={12}/></button>
                                        </div>
                                    </div>
                                </div>
                                <textarea 
                                    value={row.note} 
                                    onChange={e => updateNoteText(row.id, e.target.value)} 
                                    onInput={handleTextareaInput}
                                    className="w-full border-none rounded-2xl outline-none resize-none text-right font-bold text-slate-800 p-6 bg-slate-50/30 shadow-inner leading-relaxed transition-all focus:ring-2 focus:ring-indigo-500/10 focus:bg-white print:p-0 print:min-h-0 print:bg-transparent print:text-black" 
                                    style={{ 
                                      fontSize: `${row.fontSize || 1.125}rem`,
                                      minHeight: `${row.minHeight || 120}px` 
                                    }}
                                    placeholder="اكتب تفاصيل الملاحظة هنا..." 
                                />
                            </div>
                        </div>
                    ))}
                </div>

                {/* Footer Signature */}
                <div className="mt-20 pt-6 border-t border-slate-100 flex justify-end px-10 print:mt-10 print:pt-4">
                    <div className="text-center min-w-[200px] space-y-1">
                        <p className="font-black text-lg text-slate-900">مسؤول الشفت</p>
                        <div className="relative inline-block w-full">
                            <input value={shiftManager} onChange={e => setShiftManager(e.target.value)} className="w-full text-center bg-transparent border-none outline-none font-black text-xl text-slate-900 focus:text-indigo-600 transition-colors print:text-black print:text-lg" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
      </div>
      
      <style>{`
        #printable-form textarea { overflow: hidden; }
        @media print {
            @page { size: A4 portrait; margin: 0; }
            html, body { margin: 0 !important; padding: 0 !important; height: auto !important; }
            body { background: white !important; }
            body > *:not(#root), header, nav, .print:hidden { display: none !important; }
            #printable-form { box-shadow: none !important; border: none !important; margin: 0 !important; width: 100% !important; display: block !important; position: static !important; }
            input, select, textarea { border: none !important; background: transparent !important; -webkit-appearance: none; color: black !important; }
        }
      `}</style>
    </div>
  );
};

export default React.memo(NotesForm);
