
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Employee, SavedDocument, SystemSettings } from '../types';
import { translations } from '../utils/translations';
import { 
    Printer, Save, Minus, Plus, FileDown, Calendar, ChevronDown, 
    Image as ImageIcon, Info, FileText, Type, Upload, Trash2
} from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';

interface CasualLeaveFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings: SystemSettings;
}

const ProfessionalDatePicker = ({ date, onChange, lang }: { date: string; onChange: (d: string) => void; lang: 'en' | 'ar' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const isRTL = lang === 'ar';

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const handleDayClick = (day: number) => {
    const now = new Date(date);
    const selectedDate = new Date(now.getFullYear(), now.getMonth(), day, 12);
    onChange(selectedDate.toISOString().split('T')[0]);
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block" ref={containerRef}>
      <button 
        type="button"
        onClick={() => setIsOpen(!isOpen)} 
        className="flex items-center gap-1 border-b-2 border-indigo-600 border-dotted px-2 hover:bg-indigo-50 transition-all font-sans font-black text-xl text-indigo-900 print:border-none"
      >
        <span>{date}</span>
        <Calendar size={14} className="text-indigo-600 print:hidden" />
      </button>

      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 z-[500] w-64 animate-in zoom-in-95 ${isRTL ? 'right-0' : 'left-0'}`}>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 31 }).map((_, i) => (
              <button 
                key={i} 
                type="button"
                onClick={() => handleDayClick(i + 1)}
                className="h-8 w-8 rounded-lg text-xs font-bold hover:bg-indigo-600 hover:text-white transition-all"
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const CasualLeaveForm: React.FC<CasualLeaveFormProps> = ({ employees, lang, logoUrl: propLogoUrl, onLogoUpload, onSaveDocument, initialData, systemSettings }) => {
  const t = translations[lang].casualLeave;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [docDate, setDocDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [days, setDays] = useState<number>(1);
  const [reason, setReason] = useState<string>('');
  const [fontSize, setFontSize] = useState(1);
  const [fontFamily, setFontFamily] = useState("'Cairo', sans-serif");
  const [localLogo, setLocalLogo] = useState<string>(systemSettings.logoUrl || propLogoUrl || '');
  const [logoSize, setLogoSize] = useState(systemSettings.logoSize || 120);

  const isDataLoadedRef = useRef(false);

  useEffect(() => {
    if (initialData && !isDataLoadedRef.current) {
        if (initialData.selectedEmpId) setSelectedEmpId(initialData.selectedEmpId);
        if (initialData.docDate) setDocDate(initialData.docDate);
        if (initialData.days) setDays(Number(initialData.days));
        if (initialData.reason) setReason(initialData.reason);
        if (initialData.fontSize) setFontSize(Number(initialData.fontSize));
        if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
        if (initialData.logo) setLocalLogo(initialData.logo);
        if (initialData.logoSize) setLogoSize(Number(initialData.logoSize));
        isDataLoadedRef.current = true;
    }
  }, [initialData]);

  const selectedEmp = useMemo(() => {
    return employees.find(e => e.id === selectedEmpId);
  }, [employees, selectedEmpId]);

  const handleLocalLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLocalLogo(reader.result as string);
        showToast(isRTL ? "✅ تم رفع الشعار بنجاح" : "✅ Logo uploaded");
      };
      reader.readAsDataURL(file);
    }
  };
  
  const handleSaveToArchive = () => {
    if (onSaveDocument) {
        onSaveDocument({
            type: 'CasualLeave',
            title: `إجازة عرضية - ${selectedEmp?.name || 'مستند'}`,
            date: docDate,
            employeeName: selectedEmp?.name,
            data: { selectedEmpId, docDate, days, reason, fontSize, fontFamily, logo: localLogo, logoSize }
        });
        showToast(isRTL ? '✅ تم الحفظ في الأرشيف' : '✅ Saved to Archive');
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      {/* Interactive Toolbar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-slate-900 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm print:hidden">
        <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg"><FileText size={24}/></div>
            <div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
                <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Bureau Documentation Terminal</p>
            </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200">
                <div className="flex items-center bg-white dark:bg-slate-900 rounded-xl p-1 shadow-sm">
                    <button onClick={() => setFontSize(prev => Math.max(0.5, prev - 0.05))} className="p-1.5 hover:bg-slate-100 rounded-lg"><Minus size={14} /></button>
                    <span className="w-10 text-center font-black text-[10px] text-indigo-600">{Math.round(fontSize * 100)}%</span>
                    <button onClick={() => setFontSize(prev => Math.min(2, prev + 0.05))} className="p-1.5 hover:bg-slate-100 rounded-lg"><Plus size={14} /></button>
                </div>
                <div className="h-6 w-px bg-slate-300 mx-1"></div>
                <div className="flex items-center gap-2 px-2">
                    <Type size={14} className="text-slate-400" />
                    <select value={fontFamily} onChange={(e) => setFontFamily(e.target.value)} className="bg-transparent border-none rounded-xl text-xs font-black outline-none cursor-pointer">
                        <option value="'Cairo', sans-serif">Cairo</option>
                        <option value="'Tajawal', sans-serif">Tajawal</option>
                        <option value="'Amiri', serif">Amiri</option>
                        <option value="'Almarai', sans-serif">Almarai</option>
                        <option value="'Changa', sans-serif">Changa</option>
                        <option value="'El Messiri', sans-serif">El Messiri</option>
                        <option value="'Aref Ruqaa', serif">Aref Ruqaa</option>
                        <option value="'Aptos (Body)', sans-serif">Aptos</option>
                    </select>
                </div>
            </div>

            <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 px-5 py-2.5 rounded-2xl font-bold text-sm hover:bg-slate-50 flex items-center gap-2 transition-all"><Save size={18} className="text-blue-600" /><span>أرشفة</span></button>
            <button onClick={() => printElement('printable-form', 'portrait')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-2xl font-black text-sm shadow-xl transition-all flex items-center gap-2 active:scale-95"><Printer size={18}/><span>طباعة / PDF</span></button>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-8">
        <div className="xl:w-80 space-y-4 print:hidden">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">رفع شعار المؤسسة</label>
                    <div className="relative group w-full h-32 bg-slate-50 dark:bg-slate-800 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center overflow-hidden cursor-pointer hover:border-indigo-500 transition-all">
                        {localLogo ? (
                            <img src={localLogo} className="max-w-full max-h-full object-contain p-2" />
                        ) : (
                            <div className="flex flex-col items-center gap-1">
                                <Upload size={24} className="text-slate-300" />
                                <span className="text-[10px] font-bold text-slate-400">اضغط للرفع</span>
                            </div>
                        )}
                        <input type="file" accept="image/*" onChange={handleLocalLogoUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                        {localLogo && <button onClick={(e) => { e.preventDefault(); setLocalLogo(''); }} className="absolute top-2 right-2 p-1 bg-rose-500 text-white rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={12}/></button>}
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">عدد أيام الإجازة</label>
                    <div className="flex items-center bg-slate-50 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-100 dark:border-slate-700">
                        <button onClick={() => setDays(d => Math.max(1, d - 1))} className="w-10 h-10 bg-white dark:bg-slate-900 rounded-xl shadow-sm flex items-center justify-center text-indigo-600 hover:bg-indigo-50"><Minus size={18}/></button>
                        <input type="number" value={days} onChange={e => setDays(Number(e.target.value))} className="flex-1 bg-transparent text-center font-black text-xl outline-none" />
                        <button onClick={() => setDays(d => d + 1)} className="w-10 h-10 bg-white dark:bg-slate-900 rounded-xl shadow-sm flex items-center justify-center text-indigo-600 hover:bg-indigo-50"><Plus size={18}/></button>
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">سبب الإجازة (اختياري)</label>
                    <textarea 
                        value={reason} 
                        onChange={e => setReason(e.target.value)} 
                        placeholder="ذكر السبب يزيد من سرعة اعتماد الطلب..."
                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl font-bold text-sm outline-none resize-none h-24 focus:ring-2 focus:ring-indigo-500/20" 
                    />
                </div>
            </div>
        </div>

        <div className="flex-1 bg-slate-200/50 dark:bg-slate-950 p-4 md:p-8 rounded-[3rem] shadow-inner flex justify-center overflow-x-auto min-h-[1000px]">
            <div id="printable-form" className="bg-white text-slate-900 shadow-2xl relative box-border overflow-hidden flex flex-col casual-leave-printable" style={{ width: '210mm', height: '297mm', maxHeight: '297mm', fontFamily: fontFamily, fontSize: `${fontSize}rem` }} dir="rtl">
              
              <div className="absolute inset-4 border border-slate-100 pointer-events-none rounded-sm"></div>
              <div className="absolute inset-6 border-[3px] border-double border-slate-900 pointer-events-none rounded-sm"></div>

              <div className="flex-1 relative z-10 p-14 flex flex-col h-full overflow-hidden">
                
                <div className="flex justify-between items-start mb-6 border-b-2 border-slate-900 pb-6">
                  <div className="text-right">
                      <h1 className="text-2xl font-black text-slate-900 leading-tight">{systemSettings.companyNameAr}</h1>
                      <h2 className="text-sm font-bold text-slate-500 font-sans tracking-wide mt-1">{systemSettings.companyNameEn}</h2>
                      <p className="text-[10px] font-black text-indigo-700 mt-2">قسم الموارد البشرية - نموذج طلب إجازة</p>
                  </div>
                  <div className="text-center pt-2 flex flex-col items-center">
                      <div className="bg-white rounded-2xl flex items-center justify-center overflow-hidden mb-2" style={{ height: '90px', width: 'auto' }}>
                          {localLogo ? (
                              <img src={localLogo} style={{ width: `${logoSize}px` }} className="max-w-full max-h-full object-contain" />
                          ) : <div className="p-4 border-2 border-dashed border-slate-200 rounded-xl text-slate-300"><ImageIcon size={32}/></div>}
                      </div>
                  </div>
                  <div className="text-left flex flex-col items-end">
                       <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1">تاريخ المستند</p>
                       <ProfessionalDatePicker date={docDate} onChange={setDocDate} lang={lang} />
                  </div>
                </div>

                <div className="space-y-1 mb-8 mt-4">
                    <div className="flex justify-between items-center text-xl font-black text-slate-900">
                        <span>السيد / مدير عام المكتب الموحد القطري للتأمين</span>
                        <span className="font-bold">المحترم</span>
                    </div>
                    <div className="flex justify-between items-center text-xl font-black text-slate-900">
                        <span>السيد / مدير الشؤون الإدارية</span>
                        <span className="font-bold">المحترم</span>
                    </div>
                </div>

                <div className="text-2xl font-black text-center mb-8 tracking-widest font-amiri underline underline-offset-[12px] decoration-slate-300">تحية طيبة وبعد ،،،</div>

                <div className="bg-slate-50 border-y-2 border-slate-900 py-3 text-center mb-10 shadow-sm print:bg-white">
                    <h2 className="text-3xl font-black tracking-tight font-amiri">الموضوع: طلب إجازة عرضية</h2>
                </div>

                <div className="text-2xl leading-[2.2] font-bold text-justify space-y-8 flex-1">
                    <div className="flex items-center flex-wrap gap-x-4">
                        أرجو التكرم بالموافقة على منحي إجازة عرضية لمدة 
                        <span className="inline-flex items-center justify-center min-w-[60px] h-14 bg-amber-50 border-b-4 border-slate-900 text-4xl font-black font-sans px-4 text-indigo-900">({days})</span>
                        أيام فقط لا غير.
                    </div>
                    
                    <div className="flex items-center flex-wrap gap-x-4">
                        وذلك إعتباراً من تاريخ:
                        <ProfessionalDatePicker date={docDate} onChange={setDocDate} lang={lang} />
                    </div>

                    <div className="flex items-end justify-start gap-4 h-16 w-full mt-4">
                        <span className="text-2xl font-black text-slate-800 whitespace-nowrap mb-1">مقدمه لسيادتكم الموظف /</span>
                        <div className="flex-1 border-b-2 border-white relative h-full flex items-end group">
                            <select 
                                value={selectedEmpId} 
                                onChange={(e) => setSelectedEmpId(e.target.value)} 
                                className="w-full bg-transparent border-none outline-none font-black text-3xl text-indigo-900 appearance-none cursor-pointer print:hidden h-full py-0 px-2"
                            >
                                <option value="">-- اختر موظف من القائمة --</option>
                                {employees.map(emp => (<option key={emp.id} value={emp.id}>{emp.name}</option>))}
                            </select>
                            
                            <div className="hidden print:block text-3xl font-black text-black absolute bottom-[-4px] right-0 whitespace-nowrap min-w-[400px]">
                                {selectedEmp?.name || "...................................................................."}
                            </div>
                            
                            <ChevronDown size={24} className="absolute left-2 bottom-1 text-slate-300 print:hidden group-hover:text-indigo-600 transition-colors" />
                        </div>
                    </div>

                    {reason && (
                        <div className="bg-slate-50/50 p-6 rounded-2xl border-r-8 border-indigo-600 italic text-slate-600 text-xl leading-relaxed font-sans shadow-sm mt-4">
                            <span className="font-black not-italic ml-2 text-indigo-900">السبب:</span> {reason}
                        </div>
                    )}
                    
                    <p className="pt-8 text-center text-lg font-black opacity-90 transition-all duration-300" style={{ fontFamily: fontFamily }}>وتفضلوا بقبول فائق الاحترام والتقدير،،،</p>
                </div>

                <div className="mt-auto border-t-2 border-slate-100 pt-8">
                    <div className="flex justify-between items-end px-10 pb-6">
                        <div className="text-center w-72">
                            <p className="text-xl font-black mb-14 text-slate-400 uppercase tracking-widest">توقيع الموظف</p>
                            <div className="border-b-2 border-slate-900 border-dotted w-full"></div>
                        </div>
                        
                        <div className="text-center w-72">
                            <div className="mb-3">
                                <span className="bg-emerald-600 text-white px-8 py-1.5 rounded-full text-lg font-black shadow-lg">لا مانع</span>
                            </div>
                            <p className="text-xl font-black mb-6">يعتمد / مسئول الشفت</p>
                            <div className="border-b-2 border-slate-900 border-dotted w-full h-10 flex items-center justify-center font-black text-2xl text-slate-900">
                                {systemSettings.defaultManagerName}
                            </div>
                        </div>
                    </div>
                </div>
              </div>
            </div>
        </div>
      </div>

      <style>{`
        @media print {
            @page {
                size: A4 portrait;
                margin: 0;
            }
            body {
                margin: 0;
                padding: 0;
                background: white !important;
            }
            #printable-form {
                width: 210mm !important;
                height: 297mm !important;
                max-height: 297mm !important;
                margin: 0 !important;
                padding: 0 !important;
                border: none !important;
                box-shadow: none !important;
                display: flex !important;
                flex-direction: column !important;
                overflow: hidden !important;
                page-break-after: always;
                -webkit-print-color-adjust: exact !important;
            }
            .print-hidden {
                display: none !important;
            }
            input, select, textarea {
                border: none !important;
                background: transparent !important;
                -webkit-appearance: none;
                -moz-appearance: none;
                appearance: none;
                color: black !important;
            }
            * {
                color: black !important;
                border-color: black !important;
            }
        }
      `}</style>
    </div>
  );
};

export default React.memo(CasualLeaveForm);
