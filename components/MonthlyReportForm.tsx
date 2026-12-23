
import React, { useState, useMemo, useEffect } from 'react';
import { Employee, AttendanceRecord, AttendanceStatus, AnnualLeaveRequest, SavedDocument, SystemSettings } from '../types';
import { translations } from '../utils/translations';
import { Printer, Upload, Image as ImageIcon, Calendar, Save, FileSpreadsheet, FileText, Lock, Minus, Plus, Type } from 'lucide-react';
import { printElement } from '../utils/printHelper';

interface MonthlyReportFormProps {
  employees: Employee[];
  records: AttendanceRecord[];
  annualLeaves: AnnualLeaveRequest[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  dateRange: { from: string; to: string };
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings: SystemSettings;
}

const SHIFT_MANAGERS_LIST = ['حسين محمد', 'محمد السباعي', 'منتصر النعيم'];

const MonthlyReportForm: React.FC<MonthlyReportFormProps> = ({ employees, records, annualLeaves, lang, logoUrl, onLogoUpload, dateRange, onSaveDocument, initialData, systemSettings }) => {
  const t = translations[lang].monthlyReport;
  const isRTL = lang === 'ar';
  const [logoSize, setLogoSize] = useState(100);
  
  const [manualPresentCounts, setManualPresentCounts] = useState<Record<string, string>>({});
  const [manualNotes, setManualNotes] = useState<Record<string, string>>({});
  
  const normalizeFontSize = (val: any) => {
      const num = parseFloat(val);
      if (isNaN(num)) return 1;
      return num > 5 ? num / 16 : num;
  };

  const [fontSize, setFontSize] = useState(normalizeFontSize(initialData?.fontSize || 1));
  const [fontFamily, setFontFamily] = useState(initialData?.fontFamily || "'Cairo', sans-serif");

  const [snapshotData, setSnapshotData] = useState<any[] | null>(null);
  const [isSnapshot, setIsSnapshot] = useState(false);

  const currentLogo = systemSettings.logoUrl || logoUrl;

  useEffect(() => {
    if (initialData) {
        if (initialData.manualPresentCounts) setManualPresentCounts(initialData.manualPresentCounts);
        if (initialData.manualNotes) setManualNotes(initialData.manualNotes);
        if (initialData.fontSize) setFontSize(normalizeFontSize(initialData.fontSize));
        if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
        if (initialData.reportSnapshot) {
            setSnapshotData(initialData.reportSnapshot);
            setIsSnapshot(true);
        }
    } else {
        setIsSnapshot(false);
        setSnapshotData(null);
    }
  }, [initialData]);

  const liveReportData = useMemo(() => {
    try {
        return employees.map(emp => {
            const empRecords = records.filter(r => r.employeeId === emp.id && r.date >= dateRange.from && r.date <= dateRange.to);
            const stats = { 
                sick: empRecords.filter(r => r.status === AttendanceStatus.SICK).length, 
                casual: empRecords.filter(r => r.status === AttendanceStatus.CASUAL).length, 
                mission: empRecords.filter(r => r.status === AttendanceStatus.MISSION).length, 
                deduction: empRecords.filter(r => r.status === AttendanceStatus.DEDUCTION).length, 
                present: empRecords.filter(r => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.LATE).length
            };
            
            const exceptionRecords = empRecords.filter(r => r.status !== AttendanceStatus.PRESENT && r.status !== AttendanceStatus.VACATION);
            
            exceptionRecords.sort((a, b) => {
              if (a.status !== b.status) {
                return a.status.localeCompare(b.status);
              }
              return a.date.localeCompare(b.date);
            });

            const notesList = exceptionRecords.map(r => {
                const d = new Date(r.date + 'T12:00:00');
                if (isNaN(d.getTime())) return '';
                const dayName = d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'short' });
                const dateStr = d.toLocaleDateString('en-GB', {day: '2-digit', month: '2-digit'});
                return `${translations[lang].attendance.statuses[r.status] || r.status} (${dayName} ${dateStr})`;
            }).filter(Boolean);

            return { ...emp, id: emp.id, name: emp.name, stats, autoNotes: notesList.join('، ') };
        });
    } catch(e) { return []; }
  }, [employees, records, dateRange, lang]);

  const displayData = isSnapshot && snapshotData ? snapshotData : liveReportData;

  const handleSaveToArchive = () => { 
      if (onSaveDocument) { 
          const snapshotToSave = displayData.map((emp: any) => ({
              ...emp,
              finalNotes: manualNotes[emp.id] !== undefined ? manualNotes[emp.id] : emp.autoNotes
          }));
          onSaveDocument({ type: 'MonthlyReport', title: `Monthly Report - ${dateRange.from}`, date: new Date().toISOString(), data: { manualPresentCounts, manualNotes, dateRange, reportSnapshot: snapshotToSave, fontSize, fontFamily } }); 
          alert(lang === 'ar' ? 'تم الحفظ في الأرشيف' : 'Saved to Archive'); 
      } 
  };

  const handleExportExcel = () => {
    const element = document.getElementById('printable-report-area');
    if (!element) return;

    const clone = element.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('.print-hidden, button, input[type="range"]').forEach(el => el.remove());

    clone.querySelectorAll('input').forEach(input => {
      const val = (input as HTMLInputElement).value || '';
      const span = document.createElement('span');
      span.innerText = val;
      if (input.parentNode) input.parentNode.replaceChild(span, input);
    });

    const htmlContent = clone.innerHTML;
    const template = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Cairo', sans-serif; direction: rtl; }
          table { border-collapse: collapse; width: 100%; border: 1px solid #000; }
          td, th { border: 1px solid #000; padding: 10px; text-align: center; font-weight: bold; }
          .bg-slate-100 { background-color: #f1f5f9 !important; }
          .bg-sky-50 { background-color: #f0f9ff !important; }
        </style>
      </head>
      <body>
        <div dir="rtl">${htmlContent}</div>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff', template], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Monthly_Report_${dateRange.from}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };
  
  return (
    <div className="animate-fade-in space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4 print:hidden">
        <div>
            <h2 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                {t.title}
                {isSnapshot && <span className="bg-amber-100 text-amber-700 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1"><Lock size={10}/> نسخة أرشيفية</span>}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">{t.subtitle}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-200">
                <div className="flex items-center bg-white dark:bg-slate-900 rounded-xl p-1 shadow-sm">
                    <button onClick={() => setFontSize(prev => Math.max(0.4, prev - 0.05))} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500"><Minus size={14} /></button>
                    <span className="w-10 text-center font-black text-[10px] text-indigo-600">{Math.round(fontSize * 100)}%</span>
                    <button onClick={() => setFontSize(prev => Math.min(2, prev + 0.05))} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-500"><Plus size={14} /></button>
                </div>
                <select value={fontFamily} onChange={(e) => setFontFamily(e.target.value)} className="bg-white dark:bg-slate-900 border-none rounded-xl px-3 py-1.5 text-xs font-bold shadow-sm outline-none cursor-pointer">
                    <option value="'Cairo', sans-serif">Cairo</option>
                    <option value="'Tajawal', sans-serif">Tajawal</option>
                    <option value="'Amiri', serif">Amiri</option>
                    <option value="Arial, sans-serif">Arial Body CS</option>
                    <option value="'Aptos (Body)', sans-serif">Aptos (Body)</option>
                </select>
          </div>

          <div className="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-900/20 px-3 py-2 rounded-xl mr-2 font-bold text-xs text-indigo-600"><Calendar size={16} /><span>{dateRange.from} ➔ {dateRange.to}</span></div>
          {!isSnapshot && (<button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-3 py-2 rounded-xl flex items-center gap-2 font-bold text-sm shadow-sm transition-all"><Save size={18} className="text-indigo-600" /><span>أرشفة</span></button>)}
          
          <button onClick={handleExportExcel} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold text-sm shadow-lg transition-all active:scale-95">
            <FileSpreadsheet size={18} />
            <span>تصدير إكسل</span>
          </button>

          <div className="flex bg-indigo-600 rounded-lg shadow-lg overflow-hidden">
                <button onClick={() => printElement('printable-report-area', 'landscape')} className="px-4 py-2 text-white hover:bg-indigo-700 font-bold border-r border-indigo-500 transition-colors"><span>أفقي</span></button>
                <button onClick={() => printElement('printable-report-area', 'portrait')} className="px-4 py-2 text-white hover:bg-indigo-700 font-bold transition-colors"><span>رأسي</span></button>
          </div>
        </div>
      </div>

      <div className="bg-slate-100 dark:bg-slate-800/50 p-4 md:p-8 rounded-[40px] overflow-x-auto flex justify-center shadow-inner">
        <div id="printable-report-area" className="bg-white text-black shadow-2xl relative box-border rounded-sm overflow-visible" style={{ width: '297mm', minHeight: '210mm', fontFamily: fontFamily, fontSize: `${fontSize}rem` }} dir="rtl">
          <div className="flex-1 m-2 border-[6px] border-double border-slate-950 p-8 flex flex-col h-full bg-white">
            <div className="flex justify-between items-start mb-6 border-b-4 border-slate-950 pb-6">
              <div className="text-right pt-2">
                <h2 className="text-2xl font-black text-black leading-tight">{systemSettings.companyNameAr}</h2>
                <h3 className="text-lg font-bold font-sans text-black">{systemSettings.companyNameEn}</h3>
                <p className="text-sm font-bold text-slate-500 mt-1">{systemSettings.branchNameAr}</p>
              </div>
              <div className="text-center pt-2">
                <h1 className="text-3xl font-black mb-2 text-black">تقرير شهري عن الحضور والإنصراف</h1>
                <div className="inline-block border-b-4 border-indigo-600 pb-1 px-8">
                  <h3 className="text-2xl font-black text-slate-800" dir="ltr">{dateRange.from} / {dateRange.to}</h3>
                </div>
              </div>
              <div className="text-left flex flex-col items-center">
                  <div className="relative group">
                    {currentLogo ? <img src={currentLogo} alt="Logo" style={{ width: `${logoSize}px` }} className="object-contain max-h-24" /> : <div className="w-24 h-24 border-4 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center text-xs text-slate-300 font-black cursor-pointer print:hidden"><ImageIcon size={28} className="mb-1" /><span>Logo</span></div>}
                    <label htmlFor="logo-upload-report" className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer rounded-3xl transition-opacity print:hidden">
                        <Upload className="text-white" />
                        <input id="logo-upload-report" type="file" accept="image/*" className="hidden" onChange={onLogoUpload} />
                    </label>
                  </div>
                  {currentLogo && <input type="range" min="50" max="250" value={logoSize} onChange={(e) => setLogoSize(Number(e.target.value))} className="w-20 mt-2 print:hidden cursor-pointer" />}
              </div>
            </div>
            
            <table className="w-full border-collapse border-[3px] border-black text-sm table-fixed">
                <thead>
                    <tr className="bg-slate-100 text-black h-12">
                        <th className="border-2 border-black p-1 w-10 font-black">م</th>
                        <th className="border-2 border-black p-1 w-48 font-black text-right pr-4">{t.colName}</th>
                        <th className="border-2 border-black p-1 w-14 font-black">{t.colPresent}</th>
                        <th className="border-2 border-black p-1 w-14 font-black">{t.colDeduction}</th>
                        <th className="border-2 border-black p-1 w-14 font-black">{t.colCasual}</th>
                        <th className="border-2 border-black p-1 w-14 font-black">{t.colSick}</th>
                        <th className="border-2 border-black p-1 w-24 font-black">{t.colMission}</th>
                        <th className="border-2 border-black p-1 font-black">{t.colNotes}</th>
                    </tr>
                </thead>
                <tbody className="bg-white">
                    {displayData.map((emp: any, index: number) => (
                        <tr key={index} className="text-center h-14 hover:bg-slate-50 transition-colors">
                            <td className="border-2 border-black p-1 font-bold text-slate-400 bg-slate-50/30">{index + 1}</td>
                            <td className="border-2 border-black p-1 text-right pr-4 font-black text-black text-lg">{emp.name}</td>
                            <td className="border-2 border-black p-0 bg-sky-50">
                                <input 
                                    type="text" 
                                    value={manualPresentCounts[emp.id] ?? emp.stats.present} 
                                    onChange={(e) => setManualPresentCounts(p => ({...p, [emp.id]: e.target.value}))} 
                                    className="w-full h-full text-center bg-transparent outline-none font-black text-indigo-700 text-lg" 
                                />
                            </td>
                            <td className="border-2 border-black p-1 font-bold text-rose-600 text-lg">{emp.stats.deduction || '-'}</td>
                            <td className="border-2 border-black p-1 font-bold text-orange-600 text-lg">{emp.stats.casual || '-'}</td>
                            <td className="border-2 border-black p-1 font-bold text-pink-600 text-lg">{emp.stats.sick || '-'}</td>
                            <td className="border-2 border-black p-1 font-bold text-violet-600 text-lg">{emp.stats.mission || '-'}</td>
                            <td className="border-2 border-black p-0 font-black text-[11px] text-right px-3 text-slate-600 leading-tight">
                                {isSnapshot ? emp.finalNotes : (manualNotes[emp.id] ?? emp.autoNotes)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            
            <div className="flex justify-around items-end mt-auto pt-16 text-center">
                {SHIFT_MANAGERS_LIST.map((name, i) => (
                    <div key={i} className="w-1/3 flex flex-col items-center">
                        <p className="font-black text-lg mb-12 text-black">يعتمد / مشرف الشفت</p>
                        <div className="w-full relative">
                            <p className="font-black text-2xl text-slate-900 mb-2 whitespace-nowrap">{name}</p>
                            <div className="border-b-[3px] border-black border-dotted w-4/5 mx-auto"></div>
                        </div>
                    </div>
                ))}
            </div>
          </div>
        </div>
      </div>
      <style>{`
        #printable-report-area input { -webkit-text-fill-color: black !important; }
        @media screen {
            #printable-report-area { color: black !important; }
            #printable-report-area * { color: inherit; }
        }
      `}</style>
    </div>
  );
};

export default React.memo(MonthlyReportForm);
