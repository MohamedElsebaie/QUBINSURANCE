import React, { useState } from 'react';
import { Upload, Loader2, FileSearch2, Save, X, Trash2, Zap, Table as TableIcon, FileText, Truck, LayoutGrid } from 'lucide-react';
import { db } from '../firebaseConfig';
import { writeBatch, doc } from "firebase/firestore";
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';

// Removed static import: import mammoth from 'mammoth';

interface ShiftRecord {
    id: string;
    date: string;
    employeeName: string;
    atm: number;
    cash: number;
    totalAmount: number;
    isCargo: boolean;
    isSummary: boolean;
}

const cleanAndNormalizeNumbers = (text: string): string => {
  if (!text) return '0';
  let s = text.trim();
  const arabicDigits = [/٠/g, /١/g, /٢/g, /٣/g, /٤/g, /٥/g, /٦/g, /٧/g, /٨/g, /٩/g];
  for (let i = 0; i < 10; i++) {
    s = s.replace(arabicDigits[i], i.toString());
  }
  return s.replace(/[^\d.-]/g, '');
};

const normalizeText = (text: string): string => {
  return text
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, '');
};

const WordAnalysis: React.FC = () => {
  const lang = useAppStore(state => state.lang);
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const [loadingType, setLoadingType] = useState<'summary' | 'cargo' | null>(null);
  const [summaryRecord, setSummaryRecord] = useState<ShiftRecord | null>(null);
  const [cargoRecord, setCargoRecord] = useState<ShiftRecord | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, targetType: 'summary' | 'cargo') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoadingType(targetType);
    
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const arrayBuffer = event.target?.result as ArrayBuffer;
        
        // Dynamic Import
        const mammothModule = await import('mammoth');
        // Handle default export if present
        const mammoth = mammothModule.default || mammothModule;

        const result = await mammoth.convertToHtml({ arrayBuffer });
        parseWordTable(result.value, targetType);
      } catch (err: any) {
        showToast(isRTL ? "فشل قراءة الملف" : "Read Error", "error");
        setLoadingType(null);
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const parseWordTable = (html: string, targetType: 'summary' | 'cargo') => {
    const parser = new DOMParser();
    const docDom = parser.parseFromString(html, 'text/html');
    const tables = docDom.querySelectorAll('table');
    
    const bodyText = docDom.body.textContent || "";
    const dateMatch = bodyText.match(/(\d{4}[-/]\d{1,2}[-/]\d{1,2})|(\d{1,2}[-/]\d{1,2}[-/]\d{4})/);
    const detectedDate = dateMatch ? dateMatch[0].replace(/\//g, '-') : new Date().toISOString().split('T')[0];

    let totalCash = 0;
    let totalATM = 0;
    let foundAnyData = false;

    tables.forEach((table) => {
        const rows = Array.from(table.querySelectorAll('tr'));
        if (rows.length < 2) return;

        let amountColIdx = -1;
        const keywords = ['قطري', 'qar', 'qatari', 'المبلغ', 'qrt'];
        
        for (let i = 0; i < Math.min(10, rows.length); i++) {
            const cells = Array.from(rows[i].querySelectorAll('td'));
            for (let j = 0; j < cells.length; j++) {
                const txt = normalizeText(cells[j].textContent || "");
                if (keywords.some(k => txt.includes(k))) {
                    amountColIdx = j;
                    break;
                }
            }
            if (amountColIdx !== -1) break;
        }

        const finalIdx = amountColIdx !== -1 ? amountColIdx : 2;

        rows.forEach((row) => {
            const cells = Array.from(row.querySelectorAll('td'));
            if (cells.length <= finalIdx) return;

            const idRaw = (cells[0]?.textContent || "").trim();
            const nameRaw = (cells[1]?.textContent || "").trim();
            const amountRaw = cleanAndNormalizeNumbers(cells[finalIdx]?.textContent || "0");
            
            const val = parseFloat(amountRaw);
            if (isNaN(val) || val === 0) return;

            const normId = idRaw.replace(/[^\d]/g, '');
            const normName = normalizeText(nameRaw);

            if (normName.includes('اجمالي') || normName.includes('total') || normName.includes('sum')) return;

            if (normId === '99') {
                totalATM += val;
                foundAnyData = true;
            } else if (normId !== '' && parseInt(normId) > 0 && parseInt(normId) < 99) {
                totalCash += val;
                foundAnyData = true;
            }
        });
    });

    if (foundAnyData) {
        const record: ShiftRecord = {
            id: `${targetType.toUpperCase()}_${Date.now()}`,
            date: detectedDate,
            employeeName: targetType === 'summary' ? "إجمالي المكتب العام" : "إجمالي قسم الشحن",
            atm: totalATM,
            cash: totalCash,
            totalAmount: totalCash + totalATM,
            isCargo: targetType === 'cargo',
            isSummary: targetType === 'summary'
        };

        if (targetType === 'summary') setSummaryRecord(record);
        else setCargoRecord(record);
        
        showToast(isRTL ? "✅ تم استخراج البيانات بنجاح" : "Success");
    } else {
        showToast(isRTL ? "❌ لم يتم العثور على بيانات صالحة في الملف المرفوع" : "No valid data found", "error");
    }
    setLoadingType(null);
  };

  const handleSaveToDatabase = async () => {
    setIsSaving(true);
    try {
      const batch = writeBatch(db);
      const recordsToSave = [summaryRecord, cargoRecord].filter(Boolean) as ShiftRecord[];
      
      recordsToSave.forEach(r => {
        const docId = `${r.isCargo ? 'car' : 'sum'}_fixed_${r.date}`;
        batch.set(doc(db, "word_analysis_records", docId), {
          ...r, fileDate: r.date, totalATM: r.atm, totalCash: r.cash, analyzedAt: new Date().toISOString()
        });
      });

      await batch.commit();
      showToast(isRTL ? '✅ تم ترحيل البيانات' : '✅ Migration success');
      setSummaryRecord(null);
      setCargoRecord(null);
    } catch (e: any) { showToast(e.message, "error"); } finally { setIsSaving(false); }
  };

  return (
    <div className="space-y-8 animate-fade-in pb-20" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex items-center gap-6 text-start">
            <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-xl">
                <FileSearch2 size={32} />
            </div>
            <div>
                <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">{isRTL ? 'محلل ملفات الورد (v10.0)' : 'Word Analyzer (v10.0)'}</h2>
                <p className="text-slate-500 font-medium">دعم كامل لكافة تنسيقات الجداول ومعرفات الصفوف الصارمة</p>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-4">
              <h3 className="font-black text-xl px-4 flex items-center gap-2"><LayoutGrid className="text-amber-500" /> 1. تقرير الملخص اليومي</h3>
              {!summaryRecord ? (
                  <div className="bg-white dark:bg-slate-900 rounded-[40px] border-2 border-dashed border-amber-200 p-12 text-center relative group hover:border-amber-500 transition-all cursor-pointer shadow-sm flex flex-col items-center justify-center min-h-[220px]">
                    <input type="file" accept=".docx" onChange={(e) => handleFileChange(e, 'summary')} className="absolute inset-0 opacity-0 cursor-pointer z-20" disabled={!!loadingType} />
                    {loadingType === 'summary' ? <Loader2 className="animate-spin text-amber-500" size={48} /> : (
                        <div className="flex flex-col items-center pointer-events-none">
                            <FileText size={48} className="text-amber-300 mb-4 group-hover:scale-110 transition-transform"/>
                            <p className="text-slate-500 font-black">ارفع ملف "الملخص اليومي العام"</p>
                        </div>
                    )}
                  </div>
              ) : (
                  <div className="bg-amber-50 border-2 border-amber-200 p-8 rounded-[40px] relative animate-in zoom-in-95">
                      <button onClick={() => setSummaryRecord(null)} className="absolute top-4 left-4 p-2 bg-white text-rose-500 rounded-full shadow-sm"><X size={20}/></button>
                      <div className="grid grid-cols-2 gap-4">
                          <div className="bg-white p-5 rounded-2xl border border-amber-100 text-center">
                              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">إجمالي الكاش (1-98)</p>
                              <p className="text-2xl font-black text-emerald-600 font-sans">{summaryRecord.cash.toLocaleString()}</p>
                          </div>
                          <div className="bg-white p-5 rounded-2xl border border-amber-100 text-center">
                              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">إجمالي الـ ATM (99)</p>
                              <p className="text-2xl font-black text-indigo-600 font-sans">{summaryRecord.atm.toLocaleString()}</p>
                          </div>
                      </div>
                  </div>
              )}
          </div>

          <div className="space-y-4">
              <h3 className="font-black text-xl px-4 flex items-center gap-2"><Truck className="text-emerald-500" /> 2. تقرير قسم الشحن</h3>
              {!cargoRecord ? (
                  <div className="bg-white dark:bg-slate-900 rounded-[40px] border-2 border-dashed border-emerald-200 p-12 text-center relative group hover:border-emerald-500 transition-all cursor-pointer shadow-sm flex flex-col items-center justify-center min-h-[220px]">
                    <input type="file" accept=".docx" onChange={(e) => handleFileChange(e, 'cargo')} className="absolute inset-0 opacity-0 cursor-pointer z-20" disabled={!!loadingType} />
                    {loadingType === 'cargo' ? <Loader2 className="animate-spin text-emerald-500" size={48} /> : (
                        <div className="flex flex-col items-center pointer-events-none">
                            <Truck size={48} className="text-emerald-300 mb-4 group-hover:scale-110 transition-transform"/>
                            <p className="text-slate-500 font-black">ارفع ملف "قسم الشحن"</p>
                        </div>
                    )}
                  </div>
              ) : (
                  <div className="bg-emerald-50 border-2 border-emerald-200 p-8 rounded-[40px] relative animate-in zoom-in-95">
                      <button onClick={() => setCargoRecord(null)} className="absolute top-4 left-4 p-2 bg-white text-rose-500 rounded-full shadow-sm"><X size={20}/></button>
                      <div className="grid grid-cols-2 gap-4">
                          <div className="bg-white p-5 rounded-2xl border border-emerald-100 text-center">
                              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">كاش الشحن (1-98)</p>
                              <p className="text-2xl font-black text-emerald-600 font-sans">{cargoRecord.cash.toLocaleString()}</p>
                          </div>
                          <div className="bg-white p-5 rounded-2xl border border-emerald-100 text-center">
                              <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">ATM الشحن (99)</p>
                              <p className="text-2xl font-black text-indigo-600 font-sans">{cargoRecord.atm.toLocaleString()}</p>
                          </div>
                      </div>
                  </div>
              )}
          </div>
      </div>

      {(summaryRecord || cargoRecord) && (
          <div className="animate-in slide-in-from-bottom-8 duration-700">
              <div className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 overflow-hidden shadow-2xl">
                  <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
                      <span className="font-black flex items-center gap-2"><TableIcon size={20} className="text-amber-400" /> البيانات المستخرجة للمراجعة</span>
                      <div className="flex items-center gap-2"><Zap size={14} className="text-amber-400 animate-pulse"/> <span className="text-[10px] font-bold uppercase">Strict ID Separation Logic Active</span></div>
                  </div>
                  <div className="overflow-x-auto">
                      <table className="w-full text-sm text-center">
                          <thead className="bg-slate-50 text-slate-500 font-black border-b uppercase text-[10px]">
                              <tr><th className="p-5 text-right">المصدر</th><th className="p-5">CASH</th><th className="p-5">ATM</th><th className="p-5">الإجمالي</th></tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                              {summaryRecord && (
                                  <tr className="bg-amber-50/20 font-bold">
                                      <td className="p-5 text-right flex items-center gap-3 font-black"><LayoutGrid className="text-amber-500" size={16}/> {summaryRecord.employeeName}</td>
                                      <td className="p-5 font-sans text-xl text-emerald-700 font-black">{summaryRecord.cash.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                                      <td className="p-5 font-sans text-xl text-indigo-700 font-black">{summaryRecord.atm.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                                      <td className="p-5 font-sans text-xl text-slate-900 bg-amber-50/30 font-black">{summaryRecord.totalAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                                  </tr>
                              )}
                              {cargoRecord && (
                                  <tr className="bg-emerald-50/20 font-bold">
                                      <td className="p-5 text-right flex items-center gap-3 font-black"><Truck className="text-emerald-500" size={16}/> {cargoRecord.employeeName}</td>
                                      <td className="p-5 font-sans text-xl text-emerald-700 font-black">{cargoRecord.cash.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                                      <td className="p-5 font-sans text-xl text-indigo-700 font-black">{cargoRecord.atm.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                                      <td className="p-5 font-sans text-xl text-slate-900 bg-emerald-50/30 font-black">{cargoRecord.totalAmount.toLocaleString(undefined, {minimumFractionDigits: 2})}</td>
                                  </tr>
                              )}
                          </tbody>
                      </table>
                  </div>
              </div>

              <div className="mt-8 flex gap-5">
                  <button onClick={() => { setSummaryRecord(null); setCargoRecord(null); }} className="flex-1 py-5 bg-slate-100 text-slate-600 rounded-3xl font-black hover:bg-slate-200 transition-all">إلغاء</button>
                  <button onClick={handleSaveToDatabase} disabled={isSaving} className="flex-[2] py-5 bg-indigo-600 text-white rounded-3xl font-black shadow-xl flex items-center justify-center gap-4 transition-all hover:scale-[1.02] disabled:opacity-50">
                      {isSaving ? <Loader2 className="animate-spin" /> : <Save size={24} />}
                      <span className="text-xl">ترحيل البيانات للنماذج المعتمدة</span>
                  </button>
              </div>
          </div>
      )}
    </div>
  );
};

export default WordAnalysis;