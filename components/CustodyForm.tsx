
import React, { useState, useEffect, useMemo } from 'react';
import { SavedDocument } from '../types';
import { translations } from '../utils/translations';
import { Printer, Upload, Image as ImageIcon, Save, Calendar, Clock, FileText, FileSpreadsheet } from 'lucide-react';
import { printElement } from '../utils/printHelper';

interface CustodyFormProps {
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
}

const CustodyForm: React.FC<CustodyFormProps> = ({ lang, logoUrl, onLogoUpload, onSaveDocument, initialData }) => {
  const t = translations[lang].custody;
  const [logoSize, setLogoSize] = useState(100);
  const [locationType, setLocationType] = useState<string>('كابينة');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [cabinNo, setCabinNo] = useState('1');
  const [duration, setDuration] = useState<number>(30);

  useEffect(() => {
    if (initialData) {
        if (initialData.locationType) setLocationType(initialData.locationType);
        if (initialData.startDate) setStartDate(initialData.startDate);
        if (initialData.cabinNo) setCabinNo(initialData.cabinNo);
        if (initialData.duration) setDuration(initialData.duration);
    }
  }, [initialData]);

  const dates = useMemo(() => {
    const arr = [];
    const start = startDate ? new Date(startDate) : new Date();
    for (let i = 0; i < duration; i++) { const d = new Date(start); d.setDate(d.getDate() + i); arr.push(d); }
    return arr;
  }, [startDate, duration]);

  const getAmountsText = () => { if (locationType === 'كابينة') { return "500 ريال قطري + 500 ريال سعودي + 500 درهم إماراتي"; } else { return "1000 ريال قطري + 1000 ريال سعودي + 1000 درهم إماراتي"; } };
  const getLabelText = () => { return locationType === 'الشحن' ? 'عهدة' : 'كابينة'; };
  
  const handleSaveToArchive = () => { if (onSaveDocument) { onSaveDocument({ type: 'CustodyForm', title: `${locationType} - ${locationType === 'كابينة' ? cabinNo : 'General'} (${duration} days)`, date: new Date().toISOString(), data: { locationType, startDate, cabinNo, duration } }); alert(lang === 'ar' ? 'تم الحفظ في الأرشيف' : 'Saved to Archive'); } };

  const handleExportExcel = () => {
    const element = document.getElementById('printable-form');
    if (!element) return;

    const clone = element.cloneNode(true) as HTMLElement;

    // Clean up UI elements that shouldn't be in Excel
    const unwanted = clone.querySelectorAll('.print-hidden, button, input[type="range"]');
    unwanted.forEach(el => el.remove());

    // Replace inputs with text spans
    const inputs = clone.querySelectorAll('input');
    inputs.forEach(input => {
      const span = document.createElement('span');
      span.innerText = input.value;
      span.style.fontWeight = 'bold';
      span.style.textAlign = 'center';
      if (input.parentNode) input.parentNode.replaceChild(span, input);
    });

    // Replace selects with text spans
    const selects = clone.querySelectorAll('select');
    selects.forEach(select => {
      const span = document.createElement('span');
      span.innerText = select.options[select.selectedIndex]?.text || '';
      span.style.fontWeight = 'bold';
      span.style.textAlign = 'center';
      if (select.parentNode) select.parentNode.replaceChild(span, select);
    });

    const template = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Cairo', sans-serif; direction: rtl; }
          table { border-collapse: collapse; width: 100%; }
          td, th { border: 1px solid black; padding: 5px; text-align: center; font-weight: bold; }
          .bg-gray-50 { background-color: #f9fafb; }
        </style>
      </head>
      <body>
        ${clone.innerHTML}
      </body>
      </html>
    `;

    const blob = new Blob([template], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CustodyForm_${locationType}_${startDate}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-4">
        <div><h2 className="text-2xl font-bold text-slate-800 dark:text-white tracking-tight">{t.title}</h2><p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">{t.subtitle}</p></div>
        <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 rounded-xl"><Clock size={18} className="text-indigo-500" /><select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="bg-transparent border-none outline-none font-bold text-slate-800 dark:text-white text-sm cursor-pointer"><option value={7}>أسبوع (7 أيام)</option><option value={30}>شهر (30 يوم)</option></select></div>
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 rounded-xl relative"><Calendar size={18} className="text-indigo-500" /><span className="text-sm font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">تاريخ أول يوم:</span><input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="bg-transparent border-none outline-none font-bold text-slate-800 dark:text-white text-sm cursor-pointer min-w-[130px] font-mono"/></div>
            <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm text-sm"><Save size={18} className="text-indigo-600" /><span>{t.saveToArchive}</span></button>
            <button onClick={handleExportExcel} className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl flex items-center gap-2 font-bold transition-all shadow-sm text-sm"><FileSpreadsheet size={18} /><span>Excel</span></button>
            <div className="flex bg-indigo-600 rounded-lg shadow-lg shadow-indigo-600/20 overflow-hidden">
                <button onClick={() => printElement('printable-form', 'landscape')} className="px-3 py-2 text-white hover:bg-indigo-700 font-bold transition-all flex items-center gap-2 border-r border-indigo-500" title={lang === 'ar' ? 'طباعة أفقي' : 'Print Landscape'}><Printer size={16} /><span>{lang === 'ar' ? 'أفقي' : 'L'}</span></button>
                <button onClick={() => printElement('printable-form', 'portrait')} className="px-3 py-2 text-white hover:bg-indigo-700 font-bold transition-all flex items-center justify-center" title={lang === 'ar' ? 'طباعة رأسي' : 'Print Portrait'}><FileText size={16} /><span>{lang === 'ar' ? 'رأسي' : 'P'}</span></button>
            </div>
        </div>
      </div>

      <div className="bg-slate-100 dark:bg-slate-800/50 p-4 md:p-8 rounded-2xl overflow-x-auto flex justify-center">
        <div id="printable-form" className="bg-white text-black shadow-xl relative box-border" style={{ width: '210mm', minHeight: '297mm', fontFamily: "'Cairo', 'Inter', sans-serif" }} dir="rtl">
          <div className="flex-1 m-2 border-[3px] border-black p-4 flex flex-col h-full">
            <table className="w-full border-collapse border border-black text-center text-sm font-bold table-fixed">
                <thead className="print:table-header-group">
                    <tr><td colSpan={4} className="p-0 border border-black"><div className="flex h-32"><div className="w-1/4 border-l border-black p-2 flex items-center justify-center relative"><div className="relative group w-full h-full flex items-center justify-center">{logoUrl ? (<img src={logoUrl} alt="Logo" style={{ width: `${logoSize}px` }} className="object-contain max-h-28" />) : (<div className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center text-xs text-gray-400 font-bold cursor-pointer hover:bg-gray-50"><ImageIcon size={20} className="mb-1" /><span>شعار</span></div>)}<label className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer rounded-lg print-hidden"><Upload className="text-white" /><input type="file" accept="image/*" className="hidden" onChange={onLogoUpload} /></label></div>{logoUrl && (<div className="absolute -bottom-6 w-24 print:hidden z-10"><input type="range" min="50" max="150" value={logoSize} onChange={(e) => setLogoSize(Number(e.target.value))} className="w-full h-1 bg-gray-200 rounded-lg cursor-pointer" /></div>)}</div><div className="flex-1 flex flex-col"><div className="border-b border-black p-1 text-center bg-gray-50 h-1/4 flex items-center justify-center"><h2 className="text-lg font-bold">المكتب القطري الموحد للتأمين <span className="text-xs font-normal font-sans">ذ.م.م</span></h2></div><div className="border-b border-black p-1 text-center h-1/4 flex items-center justify-center"><h3 className="text-lg font-bold">استلام وتسليم العهدة المالية للكابينة وماكنة السحب الآلي ATM</h3></div><div className="flex-1 flex h-2/4"><div className="flex-1 border-l border-black p-2 flex items-center justify-center text-center font-bold text-sm">{getAmountsText()}</div><div className="w-48 flex"><div className="w-20 border-l border-black flex items-center justify-center bg-white relative">{locationType === 'كابينة' ? (<select value={cabinNo} onChange={(e) => setCabinNo(e.target.value)} className="w-full h-full text-center font-bold text-4xl bg-transparent outline-none appearance-none cursor-pointer p-0 m-0"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option><option value="5">5</option><option value="6">6</option><option value="7">7</option><option value="8">8</option></select>) : (<div className="w-full h-full bg-white"></div>)}</div><div className="flex-1 flex flex-col justify-center bg-gray-50 border-l border-black"><div className="text-center font-bold text-lg border-b border-black h-1/2 flex items-center justify-center">{getLabelText()}</div><div className="h-1/2 relative"><select value={locationType} onChange={(e) => setLocationType(e.target.value)} className="w-full h-full text-center font-bold text-sm bg-transparent outline-none appearance-none cursor-pointer p-0 m-0"><option value="كابينة">كابينة</option><option value="الشحن">الشحن</option></select></div></div></div></div></div></div></td></tr>
                    <tr className="bg-gray-50"><th rowSpan={2} className="border border-black p-1 w-12 text-base align-middle">الرقم</th><th rowSpan={2} className="border border-black p-1 w-24 text-base align-middle">اليوم</th><th colSpan={2} className="border border-black p-1 text-lg">ختم الموظف المستلم</th></tr><tr className="bg-gray-50"><th className="border border-black p-1 text-base h-8">صباحي</th><th className="border border-black p-1 text-base h-8">مسائي</th></tr>
                </thead>
                <tbody>
                    {dates.map((date, index) => {
                        const dateStr = date ? date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
                        const dayName = date ? date.toLocaleDateString('ar-EG', { weekday: 'long' }) : '';
                        return (
                            <tr key={index} className="break-inside-avoid page-break-inside-avoid">
                                <td className="border border-black p-1 text-xl font-bold w-12 bg-white">{index + 1}</td>
                                <td className="border border-black p-0 w-24 bg-white align-middle relative h-40"><div className="flex h-full w-full"><div className="w-1/2 h-full border-l border-black flex items-center justify-center bg-white"><div style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }} className="text-lg font-bold whitespace-nowrap">{dayName}</div></div><div className="w-1/2 h-full flex items-center justify-center bg-white"><div style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }} className="text-sm font-bold font-mono whitespace-nowrap" dir="ltr">{dateStr}</div></div></div></td>
                                <td className="border border-black p-0 h-40 relative"><input type="text" className="w-full h-full bg-transparent text-center font-bold text-lg" /></td><td className="border border-black p-0 h-40 relative"><input type="text" className="w-full h-full bg-transparent text-center font-bold text-lg" /></td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CustodyForm;
