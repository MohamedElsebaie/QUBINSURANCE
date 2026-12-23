
import React, { useState, useEffect } from 'react';
import { Employee, SavedDocument } from '../types';
import { translations } from '../utils/translations';
import { Printer, Upload, Image as ImageIcon, Save, FileSpreadsheet, FileDown, Minus, Plus, UserCheck } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { exportToExcel } from '../utils/excelHelper';
import { useToast } from './ToastProvider';

interface WorkResumptionFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
}

const CheckOption = ({ label, num }: { label: string, num: string }) => (
  <div className="flex items-center gap-2 mb-2"><span className="font-bold">{num} –</span><span className="font-bold whitespace-nowrap min-w-[100px]">{label}</span><span className="font-bold">(</span><input type="text" className="w-8 text-center bg-transparent border-none outline-none font-bold text-slate-800" /><span className="font-bold">)</span></div>
);

const WorkResumptionForm: React.FC<WorkResumptionFormProps> = ({ employees, lang, logoUrl, onLogoUpload, onSaveDocument, initialData }) => {
  const t = translations[lang].workResumption;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [fontSize, setFontSize] = useState<number>(initialData?.fontSize || 1);
  const [fontFamily, setFontFamily] = useState(initialData?.fontFamily || "'Cairo', sans-serif");

  useEffect(() => {
    if (initialData) {
        if (initialData.selectedEmpId) setSelectedEmpId(initialData.selectedEmpId);
        if (initialData.fontSize) setFontSize(initialData.fontSize);
        if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
    }
  }, [initialData]);

  const selectedEmp = employees.find(e => e.id === selectedEmpId);

  const handleSaveToArchive = () => {
    if (onSaveDocument) {
        onSaveDocument({
            type: 'WorkResumption',
            title: `Work Resumption - ${selectedEmp?.name || 'Unknown'}`,
            date: new Date().toISOString(),
            employeeName: selectedEmp?.name,
            data: { selectedEmpId, fontSize, fontFamily }
        });
        showToast(isRTL ? '✅ تم الحفظ في الأرشيف' : '✅ Saved to Archive');
    }
  };

  const handleExportExcel = () => {
    exportToExcel('printable-form', `Work_Resumption_${selectedEmp?.name || 'Staff'}`);
    showToast(isRTL ? '✅ تم تصدير ملف Excel' : '✅ Exported to Excel');
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4 print:hidden">
        <div><h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t.title}</h2><p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">{t.subtitle}</p></div>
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
          <button onClick={() => printElement('printable-form', 'portrait')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-xs transition-all shadow-md active:scale-95"><FileDown size={16} /><span>PDF</span></button>
        </div>
      </div>

      <div className="bg-slate-100 dark:bg-slate-800/50 p-4 md:p-10 rounded-[40px] overflow-x-auto flex justify-center shadow-inner">
        <div id="printable-form" className="bg-white text-black shadow-xl relative flex flex-col" style={{ width: '210mm', minHeight: '297mm', fontFamily: fontFamily, fontSize: `${fontSize}rem` }} dir="rtl">
          <div className="flex-1 m-2 border-4 border-double border-black p-10 flex flex-col h-full">
            <div className="flex justify-between items-start mb-6 border-b-2 border-black pb-2">
              <div className="text-right pt-2"><h2 className="text-lg font-bold">المكتب الموحد القطري للتأمين</h2><h3 className="text-base text-gray-600 font-sans">Unified Qatari Insurance Bureau</h3></div>
              {logoUrl && <img src={logoUrl} className="h-16 object-contain" />}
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

            <div className="text-center font-black text-xl mb-10 mt-6 underline underline-offset-8">الموضوع / مباشــرة عمــل</div>
            <div className="w-full text-xl leading-relaxed font-bold space-y-8 px-4">
              <div className="flex items-center flex-wrap gap-2"><span>يرجى العلم ان الموظف /</span>
                <select value={selectedEmpId} onChange={e => setSelectedEmpId(e.target.value)} className="border-none outline-none font-black text-indigo-700 bg-transparent print:hidden"><option value="">-- اختر موظف --</option>{employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
                <span className="hidden print:inline border-b border-black px-4">{selectedEmp?.name || "...................................."}</span>
              </div>
              <div className="flex items-center gap-2"><span>قد باشر عمله إعتباراً من تاريخ :</span><span className="border-b border-black w-48 text-center">{new Date().toLocaleDateString('ar-EG')}</span></div>
              <div className="mt-8 pr-4 space-y-3"><CheckOption num="1" label="إجازة سنوية" /><CheckOption num="2" label="إجازة مرضية" /><CheckOption num="3" label="إجازة طارئة" /></div>
              <div className="mt-auto flex justify-between pt-20 font-black">
                <div className="text-center w-1/3"><p className="mb-10">توقيع الموظف</p><div className="border-b border-black"></div></div>
                <div className="text-center w-1/3"><p className="mb-10">مسؤول الشفت</p><div className="border-b border-black"></div></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(WorkResumptionForm);
