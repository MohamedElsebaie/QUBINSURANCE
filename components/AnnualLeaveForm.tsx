
import React, { useState, useEffect, useMemo } from 'react';
import { Employee, AnnualLeaveRequest, SavedDocument } from '../types';
import { translations } from '../utils/translations';
import { Printer, Upload, Image as ImageIcon, Save, FileSpreadsheet, FileDown, Calendar, Minus, Plus } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { exportToExcel } from '../utils/excelHelper';
import { useToast } from './ToastProvider';

interface AnnualLeaveFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
}

const AnnualLeaveForm: React.FC<AnnualLeaveFormProps> = ({ employees, lang, logoUrl, onLogoUpload, onSaveDocument, initialData }) => {
  const t = translations[lang].annualLeave;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [logoSize, setLogoSize] = useState(110);
  const [manualDuration, setManualDuration] = useState<string>('');

  const [fontSize, setFontSize] = useState<number>(initialData?.fontSize || 1);
  const [fontFamily, setFontFamily] = useState(initialData?.fontFamily || "'Cairo', sans-serif");

  useEffect(() => {
    if (initialData) {
      if (initialData.selectedEmpId) setSelectedEmpId(initialData.selectedEmpId);
      if (initialData.startDate) setStartDate(initialData.startDate);
      if (initialData.endDate) setEndDate(initialData.endDate);
      if (initialData.manualDuration) setManualDuration(initialData.manualDuration);
      if (initialData.fontSize) setFontSize(initialData.fontSize);
      if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
    }
  }, [initialData]);

  const selectedEmp = employees.find(e => e.id === selectedEmpId);

  const calculatedDuration = useMemo(() => {
    const s = new Date(startDate); const e = new Date(endDate);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return 0;
    const diffTime = e.getTime() - s.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays > 0 ? diffDays : 0;
  }, [startDate, endDate]);

  useEffect(() => { setManualDuration(String(calculatedDuration)); }, [calculatedDuration]);

  const handleSaveToArchive = () => {
    if (onSaveDocument) {
      onSaveDocument({
        type: 'AnnualLeave',
        title: `Annual Leave - ${selectedEmp?.name || 'Unknown'}`,
        date: new Date().toISOString(),
        employeeName: selectedEmp?.name,
        data: { selectedEmpId, startDate, endDate, duration: manualDuration, fontSize, fontFamily }
      });
      showToast(isRTL ? '✅ تم حفظ الطلب في الأرشيف' : '✅ Saved to Archive');
    }
  };

  const handleExportExcel = () => {
    exportToExcel('printable-leave-form', `Annual_Leave_${selectedEmp?.name || 'Staff'}`);
    showToast(isRTL ? '✅ تم تصدير ملف Excel' : '✅ Exported to Excel');
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-[32px] shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-4 print:hidden">
        <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg"><Calendar size={24} /></div>
            <div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
                <p className="text-slate-500 text-xs font-medium">{t.subtitle}</p>
            </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-2 justify-end">
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200 shadow-sm">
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
          <button onClick={handleExportExcel} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-xs transition-all shadow-md active:scale-95"><FileSpreadsheet size={16} /><span>Excel</span></button>
          <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-xs transition-all shadow-sm"><Save size={16} className="text-blue-600" /><span>أرشفة</span></button>
          <button onClick={() => printElement('printable-leave-form', 'portrait')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-xs shadow-md transition-all active:scale-95"><FileDown size={16} /><span>PDF</span></button>
        </div>
      </div>

      <div className="bg-slate-200/50 p-4 md:p-10 rounded-[48px] flex justify-center overflow-x-auto shadow-inner">
        <div id="printable-leave-form" className="bg-white text-slate-950 shadow-2xl relative flex flex-col" style={{ width: '210mm', height: '296mm', fontFamily: fontFamily, fontSize: `${fontSize}rem` }} dir="rtl">
          <div className="flex-1 m-6 border-[6px] border-double border-slate-900 p-8 flex flex-col justify-between h-full">
            
            <div>
              <div className="flex justify-between items-start mb-8 border-b-4 border-slate-900 pb-4">
                <div className="text-right">
                  <h2 className="text-2xl font-black leading-tight">المكتب الموحد القطري للتأمين</h2>
                  <h3 className="text-lg text-slate-600 font-sans font-bold">Unified Qatari Insurance Bureau</h3>
                </div>
                <div className="text-center pt-2">
                  <div className="bg-slate-900 text-white px-8 py-2 rounded-xl mb-2">
                    <h1 className="text-3xl font-black uppercase">طلب إجازة سنوية</h1>
                  </div>
                </div>
              </div>
              
              <div className="space-y-1 mb-8 mt-4 px-4">
                <div className="flex justify-between items-center text-xl font-black text-slate-900">
                    <span>السيد / مدير عام المكتب الموحد القطري للتأمين</span>
                    <span className="font-bold">المحترم</span>
                </div>
                <div className="flex justify-between items-center text-xl font-black text-slate-900">
                    <span>السيد / مدير الشؤون الإدارية</span>
                    <span className="font-bold">المحترم</span>
                </div>
              </div>
              
              <div className="text-xl font-black mb-8 px-4 text-center underline underline-offset-8">تحية طيبة وبعد ،،،،،،</div>
            </div>

            <div className="w-full text-xl leading-loose font-bold space-y-8 px-4 flex-1 flex flex-col justify-center">
              <div className="flex items-center gap-4 flex-wrap">
                <span>أرجو التكرم بالموافقة على منحي إجازة سنوية للموظف /</span>
                <div className="flex-1 border-b-2 border-slate-400 border-dotted relative">
                    <select value={selectedEmpId} onChange={(e) => setSelectedEmpId(e.target.value)} className="w-full bg-transparent border-none outline-none font-black text-2xl text-indigo-900 appearance-none cursor-pointer print:hidden"><option value="">-- اختر موظف --</option>{employees.map(emp => (<option key={emp.id} value={emp.id}>{emp.name}</option>))}</select>
                    <div className="hidden print:block text-2xl font-black text-indigo-900 absolute bottom-0 right-0 w-full">{selectedEmp?.name || "...................................................."}</div>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-10 bg-slate-50 p-6 rounded-3xl border-2 border-slate-100 print:bg-transparent print:border-none">
                <div className="flex flex-col gap-3">
                  <span>اعتباراً من تاريخ:</span>
                  <div className="border-b-2 border-black pb-1">
                    <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full text-center bg-transparent border-none outline-none font-sans font-black text-2xl" />
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <span>إلى تاريخ:</span>
                  <div className="border-b-2 border-black pb-1">
                    <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full text-center bg-transparent border-none outline-none font-sans font-black text-2xl" />
                  </div>
                </div>
              </div>
              
              <div className="flex items-center justify-center gap-6 py-4 border-y-2 border-slate-100 print:border-none">
                <span>ولمدة إجمالية قدرها:</span>
                <div className="bg-[#ffeb3b] border-2 border-black px-8 py-2 rounded-xl print:bg-transparent print:border-b-2 print:border-t-0 print:border-x-0 print:rounded-none">
                  <input type="text" value={manualDuration} onChange={(e) => setManualDuration(e.target.value)} className="w-24 bg-transparent border-none outline-none text-center font-sans font-black text-4xl" />
                </div>
                <span className="text-xl font-black">يوماً فقط لا غير.</span>
              </div>
              
              <div className="pt-4"><p className="text-center italic font-bold">وتفضلوا بقبول فائق الاحترام والتقدير ،،،</p></div>
            </div>

            <div className="flex justify-between items-end mt-4 px-8 pb-4 font-black">
              <div className="text-center w-64">
                <p className="text-xl mb-12">المدير العام</p>
                <div className="border-b-2 border-black border-dotted w-full"></div>
              </div>
              <div className="text-center w-64">
                <p className="text-xl mb-12">مدير الشؤون الإدارية</p>
                <div className="border-b-2 border-black border-dotted w-full"></div>
              </div>
            </div>

          </div>
        </div>
      </div>
      <style>{`
        @media print {
            @page { size: A4 portrait; margin: 0; }
            body { background: white !important; }
            #printable-leave-form { width: 210mm !important; height: 296mm !important; box-shadow: none !important; margin: 0 !important; }
            input { color: black !important; -webkit-text-fill-color: black !important; }
            select { color: black !important; -webkit-text-fill-color: black !important; }
            .bg-slate-900 { background-color: transparent !important; color: black !important; border: 2px solid black !important; }
            .text-white { color: black !important; }
            .border-slate-900 { border-color: black !important; }
            .text-indigo-900 { color: black !important; }
        }
      `}</style>
    </div>
  );
};

export default React.memo(AnnualLeaveForm);
