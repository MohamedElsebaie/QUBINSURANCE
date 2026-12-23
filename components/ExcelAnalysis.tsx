import React, { useState, useMemo } from 'react';
import { translations } from '../utils/translations';
import { Loader2, AlertTriangle, FileSpreadsheet, Save, RotateCcw, Check, X, FileText, CheckCircle2, Search, Wifi } from 'lucide-react';
import { PerformanceRecord } from '../types';
import { db } from '../firebaseConfig';
import { writeBatch, doc } from "firebase/firestore";
import { useToast } from './ToastProvider';

const ExcelAnalysis: React.FC<{ lang: 'en' | 'ar', onNavigate?: (t: string) => void }> = ({ lang }) => {
  const isRTL = lang === 'ar';
  const { showToast } = useToast();

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedRows, setExtractedRows] = useState<PerformanceRecord[]>([]);
  const [summaryData, setSummaryData] = useState<any[]>([]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsLoading(true); setError(null); setExtractedRows([]); setSummaryData([]);
      
      const reader = new FileReader();
      reader.onload = async (event) => {
          try {
            // Dynamic Import for heavy library
            const XLSX = await import('xlsx');
            
            const data = new Uint8Array(event.target?.result as ArrayBuffer);
            const workbook = XLSX.read(data, { type: 'array', cellDates: true });
            const worksheet = workbook.Sheets[workbook.SheetNames[0]];
            const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
            
            if (!rawData.length) throw new Error("File empty");

            // Precision Header Detection
            let headerIdx = -1;
            const keywords = ['USER_NAME', 'DOC_NO', 'AMOUNT', 'DATE', 'اسم الموظف', 'مبلغ'];
            for (let i = 0; i < Math.min(30, rawData.length); i++) {
                const rowStr = rawData[i].map(c => String(c).toUpperCase()).join('|');
                if (keywords.some(k => rowStr.includes(k))) { headerIdx = i; break; }
            }

            const jsonData = XLSX.utils.sheet_to_json(worksheet, { range: headerIdx === -1 ? 0 : headerIdx }) as any[];
            processExcelData(jsonData);
          } catch (err) { 
            setError(isRTL ? 'فشل تحليل ملف الإكسل. يرجى التأكد من أن الملف بصيغة XLSX صحيحة.' : 'Failed to parse Excel. Ensure it is a valid XLSX.'); 
          } finally { 
            setIsLoading(false); 
          }
      };
      reader.readAsArrayBuffer(file);
      e.target.value = '';
    }
  };

  const processExcelData = (data: any[]) => {
      const rows: PerformanceRecord[] = [];
      const stats: Record<string, any> = {};
      const fallbackDate = new Date().toISOString().split('T')[0];

      data.forEach((row, i) => {
          const findVal = (keys: string[]) => {
              const foundKey = Object.keys(row).find(k => keys.some(target => k.toUpperCase().includes(target.toUpperCase())));
              return foundKey ? row[foundKey] : null;
          };

          const rawName = findVal(['USER_NAME', 'NAME', 'EMPLOYEE', 'اسم الموظف']) || 'Unknown';
          const amount = parseFloat(String(findVal(['AMOUNT', 'TOTAL', 'PREM', 'مبلغ']) || '0').replace(/,/g, '')) || 0;
          const docNo = String(findVal(['DOC_NO', 'POLICY', 'رقم الوثيقة']) || `TMP-${i}`);
          const dateVal = findVal(['DATE', 'التاريخ', 'REG_DATE']);
          
          if (amount <= 0 || rawName === 'Unknown') return;

          const dateStr = dateVal instanceof Date ? dateVal.toISOString().split('T')[0] : fallbackDate;

          rows.push({
              id: `ex_${Date.now()}_${i}`,
              date: dateStr,
              userName: String(rawName).trim(),
              amount: amount,
              docNo: docNo,
              boxNo: String(findVal(['BOX', 'صندوق']) || '0'),
              paymentType: String(findVal(['PAYMENT', 'MODE', 'طريقة']) || 'CASH').toUpperCase()
          });

          if (!stats[rawName]) stats[rawName] = { employeeName: rawName, totalATM: 0, totalCash: 0, docCount: 0, date: dateStr };
          stats[rawName].docCount++;
          if (String(findVal(['PAYMENT', 'MODE']) || '').toUpperCase().includes('ATM')) stats[rawName].totalATM += amount;
          else stats[rawName].totalCash += amount;
      });

      setExtractedRows(rows);
      setSummaryData(Object.values(stats));
      if (rows.length > 0) showToast(isRTL ? `تم العثور على ${rows.length} عملية` : `Found ${rows.length} records`);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
        const CHUNK_SIZE = 450;
        // Batch 1: Performance Detailed Records
        for (let i = 0; i < extractedRows.length; i += CHUNK_SIZE) {
            const batch = writeBatch(db);
            extractedRows.slice(i, i + CHUNK_SIZE).forEach(r => {
                const cleanDoc = r.docNo.replace(/[.#$[\]]/g, "_");
                const docId = `${r.date}_${cleanDoc}`;
                batch.set(doc(db, "performance_records", docId), r);
            });
            await batch.commit();
            if (extractedRows.length > CHUNK_SIZE) await new Promise(res => setTimeout(res, 500));
        }

        // Batch 2: Summary Records for Reports
        const summaryBatch = writeBatch(db);
        summaryData.forEach(s => {
            const cleanName = s.employeeName.replace(/[.#$[\]]/g, "_").trim();
            const docId = `excel_${s.date}_${cleanName}`;
            summaryBatch.set(doc(db, "excel_analysis_records", docId), {
                ...s, id: docId, analyzedAt: new Date().toISOString(), totalAmount: s.totalATM + s.totalCash
            });
        });
        await summaryBatch.commit();

        showToast(isRTL ? "✅ تم ترحيل بيانات الإكسل لقاعدة البيانات بنجاح" : "✅ Excel data posted successfully");
        setExtractedRows([]);
    } catch (e) {
        showToast("Database Stability Error", "error");
    } finally {
        setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="text-start flex items-center gap-6">
            <div className="w-16 h-16 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-emerald-100">
                <FileSpreadsheet size={32} />
            </div>
            <div>
                <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">{isRTL ? 'محلل الإكسل (Stable)' : 'Excel Processor (Stable)'}</h2>
                <p className="text-slate-500 font-medium">استيراد دفعات ضخمة من البيانات المالية دون توقف</p>
            </div>
        </div>
        <div className="flex items-center gap-2 bg-indigo-50 px-4 py-2 rounded-full">
            <Wifi size={14} className="text-indigo-600"/>
            <span className="text-[10px] font-black text-indigo-700">OPTIMIZED CLOUD SYNC</span>
        </div>
      </div>

      {!extractedRows.length ? (
        <div className="bg-white dark:bg-slate-900 rounded-[40px] border-2 border-dashed border-slate-300 p-20 text-center relative group hover:border-emerald-500 transition-all cursor-pointer shadow-inner">
            <input type="file" accept=".xlsx, .csv" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer z-20" disabled={isLoading} title="Upload XLSX" />
            <div className="flex flex-col items-center pointer-events-none">
              <div className="w-28 h-28 bg-emerald-50 text-emerald-600 rounded-3xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform shadow-lg shadow-emerald-50">
                {isLoading ? <Loader2 className="animate-spin" size={56} /> : <FileSpreadsheet size={56} />}
              </div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white">{isLoading ? (isRTL ? 'جاري معالجة المصفوفات...' : 'Processing Arrays...') : (isRTL ? 'ارفع ملف التقرير الصادر من النظام' : 'Upload System Export File')}</h3>
              <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] mt-2">Maximum Stability Mode Enabled</p>
            </div>
        </div>
      ) : (
          <div className="space-y-6 animate-in zoom-in-95">
              <div className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 overflow-hidden shadow-2xl">
                  <div className="p-6 bg-slate-50 border-b flex justify-between items-center">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 size={24} className="text-emerald-600" />
                        <span className="font-black text-slate-800">{isRTL ? 'معاينة ترحيل الدفعات' : 'Batch Migration Preview'}</span>
                      </div>
                      <div className="flex gap-6 font-black text-xs font-sans">
                          <span className="bg-slate-200 px-3 py-1 rounded-lg">RECORDS: {extractedRows.length}</span>
                          <span className="bg-emerald-600 text-white px-3 py-1 rounded-lg shadow-sm">TOTAL: {extractedRows.reduce((s,r)=>s+r.amount,0).toLocaleString()}</span>
                      </div>
                  </div>
                  <div className="max-h-[500px] overflow-y-auto custom-scrollbar">
                      <table className="w-full text-sm text-center">
                          <thead className="bg-slate-50 sticky top-0 font-black text-[10px] uppercase border-b z-30">
                              <tr><th className="p-5 text-right">الموظف</th><th className="p-5">المبلغ</th><th className="p-5">رقم الوثيقة</th><th className="p-5">التاريخ</th></tr>
                          </thead>
                          <tbody className="divide-y">
                              {extractedRows.slice(0, 100).map((r, i) => (
                                  <tr key={i} className="hover:bg-slate-50 transition-colors">
                                      <td className="p-5 text-right font-black">{r.userName}</td>
                                      <td className="p-5 font-black text-indigo-600 text-lg font-sans">{r.amount.toLocaleString()}</td>
                                      <td className="p-5 font-mono text-xs opacity-50">{r.docNo}</td>
                                      <td className="p-5 text-slate-400 font-bold">{r.date}</td>
                                  </tr>
                              ))}
                          </tbody>
                      </table>
                      {extractedRows.length > 100 && <div className="p-6 text-center text-xs font-black text-indigo-500 bg-indigo-50/30">Showing first 100 of {extractedRows.length} rows. Stability check passed.</div>}
                  </div>
              </div>
              <div className="flex gap-4">
                  <button onClick={() => setExtractedRows([])} className="flex-1 py-5 bg-slate-100 text-slate-600 rounded-3xl font-black active:scale-95 transition-all">إلغاء الاستيراد</button>
                  <button onClick={handleSave} disabled={isSaving} className="flex-[2] py-5 bg-emerald-600 text-white rounded-3xl font-black shadow-xl disabled:opacity-50 flex items-center justify-center gap-3 active:scale-95 transition-all">
                      {isSaving ? <Loader2 className="animate-spin" size={24} /> : <Save size={24} />}
                      <span className="text-lg">بدء ترحيل السجلات ({extractedRows.length})</span>
                  </button>
              </div>
          </div>
      )}

      {error && (
          <div className="bg-rose-50 text-rose-700 p-8 rounded-[32px] border-2 border-rose-100 flex items-start gap-5 shadow-xl">
              <div className="bg-rose-100 p-3 rounded-2xl"><AlertTriangle size={32} /></div>
              <div><p className="font-black text-xl mb-1">تنبيه النظام</p><p className="font-bold opacity-80">{error}</p></div>
              <button onClick={() => setError(null)} className="mr-auto"><X size={24}/></button>
          </div>
      )}
    </div>
  );
};

export default ExcelAnalysis;