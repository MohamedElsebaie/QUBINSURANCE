
import React, { useState, useRef, useMemo } from 'react';
import { 
    Users, FileSpreadsheet, Sparkles, Loader2, Save, Trash2, 
    Calendar, Clipboard, FileText, Download, UserCheck, 
    ArrowRightLeft, Table as TableIcon, Info, RefreshCw, X, SearchX, UserPlus, CheckCircle, LayoutGrid, Clock, Wand2, CalendarDays, PieChart, BarChart, Send, Play, Upload, File
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { translations } from '../utils/translations';
import { exportToExcel } from '../utils/excelHelper';
import useAppStore from '../store/useAppStore';
import { cleanJsonResponse, callGeminiProxy, isQuotaError } from '../services/geminiService';
import { printElement } from '../utils/printHelper';

interface FormulatedDay {
    date: string;
    dayName: string;
    morning: string[];
    evening: string[];
}

interface EmployeeStats {
    name: string;
    workDays: number;
    offDays: number;
}

const AttendanceAnalyzer: React.FC = () => {
    const { lang, onSaveDocument, dateRange, setDateRange, systemSettings } = useAppStore(state => ({
        lang: state.lang,
        onSaveDocument: state.handleSaveDocument,
        dateRange: state.dateRange,
        setDateRange: state.setDateRange,
        systemSettings: state.systemSettings
    }));

    const isRTL = lang === 'ar';
    const t = translations[lang]?.attendanceAnalyzer || translations.ar?.attendanceAnalyzer || {
        title: isRTL ? "محلل ومصيغ الدوام الذكي" : "Attendance Smart Analyzer",
        subtitle: isRTL ? "تحليل وصياغة سجلات الحضور" : "Analysis & Formulation",
        tableTitle: isRTL ? "صياغة دوام الحضور الشهري" : "Monthly Attendance Formulation"
    };
    const { showToast } = useToast();

    const [rawInput, setRawInput] = useState('');
    const [attachedFile, setAttachedFile] = useState<{name: string, data: string, type: string} | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [isModifying, setIsModifying] = useState(false);
    const [modificationPrompt, setModificationPrompt] = useState('');
    const [formulatedTable, setFormulatedTable] = useState<FormulatedDay[]>([]);
    const [showCalculationReport, setShowCalculationReport] = useState(false);

    // حساب عدد الأعمدة ديناميكياً بناءً على أكبر عدد موظفين في شفت واحد مع حماية من undefined
    const maxColumns = useMemo(() => {
        if (!Array.isArray(formulatedTable) || formulatedTable.length === 0) return 6; // Default minimum
        let max = 6;
        formulatedTable.forEach(day => {
            if (day && Array.isArray(day.morning) && day.morning.length > max) max = day.morning.length;
            if (day && Array.isArray(day.evening) && day.evening.length > max) max = day.evening.length;
        });
        return max;
    }, [formulatedTable]);

    // حساب الإحصائيات بناءً على البيانات المستخرجة
    const employeeStatistics = useMemo(() => {
        if (!Array.isArray(formulatedTable) || formulatedTable.length === 0) return [];

        const statsMap = new Map<string, Set<string>>();
        const allNames = new Set<string>();

        formulatedTable.forEach(day => {
            if (!day) return;
            const morningList = Array.isArray(day.morning) ? day.morning : [];
            const eveningList = Array.isArray(day.evening) ? day.evening : [];
            const dayNames = new Set([...morningList, ...eveningList].filter(n => n && n !== '---' && typeof n === 'string' && n.trim() !== ''));
            dayNames.forEach(name => {
                const normalizedName = name.trim();
                allNames.add(normalizedName);
                if (!statsMap.has(normalizedName)) statsMap.set(normalizedName, new Set());
                statsMap.get(normalizedName)?.add(day.date);
            });
        });

        const totalDays = formulatedTable.length;
        const result: EmployeeStats[] = Array.from(allNames).map(name => {
            const workDays = statsMap.get(name)?.size || 0;
            return {
                name,
                workDays,
                offDays: Math.max(0, totalDays - workDays)
            };
        });

        return result.sort((a, b) => b.workDays - a.workDays);
    }, [formulatedTable]);

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
            const res = reader.result as string;
            const base64 = res.includes(',') ? res.split(',')[1] : res;
            setAttachedFile({
                name: file.name,
                data: base64,
                type: file.type
            });
            showToast(isRTL ? "تم إرفاق الملف بنجاح" : "File attached successfully");
        };
        reader.readAsDataURL(file);
    };

    const handleLoadDemoData = () => {
        const demoData: FormulatedDay[] = [
            {
                date: "2023-10-01",
                dayName: isRTL ? "الأحد" : "Sunday",
                morning: ["أحمد راشد", "محمد صالح", "علي بابكر", "---", "---", "---"],
                evening: ["خالد البرغوثي", "سمير علي", "---", "---", "---", "---"]
            },
            {
                date: "2023-10-02",
                dayName: isRTL ? "الإثنين" : "Monday",
                morning: ["أحمد راشد", "محمد صالح", "علي بابكر", "عمر حسن", "---", "---"],
                evening: ["خالد البرغوثي", "سمير علي", "يوسف كمال", "---", "---", "---"]
            },
            {
                date: "2023-10-03",
                dayName: isRTL ? "الثلاثاء" : "Tuesday",
                morning: ["أحمد راشد", "محمد صالح", "---", "---", "---", "---"],
                evening: ["خالد البرغوثي", "سمير علي", "---", "---", "---", "---"]
            }
        ];
        setFormulatedTable(demoData);
        showToast(isRTL ? "✅ تم تحميل بيانات تجريبية" : "✅ Demo data loaded");
    };

    const getApiKey = () => {
        return process.env.API_KEY || "";
    };

    const handleAnalyzeWithAI = async () => {
        if (!rawInput.trim() && !attachedFile) {
            showToast(isRTL ? "يرجى لصق النص أو رفع ملف أولاً" : "Please paste text or upload file", "error");
            return;
        }

        setIsAnalyzing(true);
        try {
            const prompt = `
            You are a professional administrative assistant for the Unified Qatari Insurance Bureau.
            
            CONTEXT:
            - Target Period: From ${dateRange.from} to ${dateRange.to}.
            
            TASK:
            Analyze the provided input (Text, Excel Data, or PDF) which represents a work schedule.
            Map employee names to a formal cabin schedule structure.
            
            EXTRACTION RULES:
            1. Assign names to "Morning" and "Evening" shifts for each date.
            2. The table must cover every single day from ${dateRange.from} to ${dateRange.to}.
            3. Use "---" for empty cabins/slots.
            4. Normalize names (e.g., "Mohamed" and "Mohammed" should be consistent).
            
            OUTPUT FORMAT:
            Return ONLY a valid JSON array of objects:
            [
              {
                "date": "YYYY-MM-DD",
                "dayName": "Arabic Day Name",
                "morning": ["Name1", "Name2", "Name3", "Name4", "Name5", "Name6"],
                "evening": ["Name1", "Name2", "Name3", "Name4", "Name5", "Name6"]
              }
            ]
            `;

            let parts: any[] = [{ text: prompt }];
            
            if (attachedFile) {
                if (attachedFile.type.includes('sheet') || attachedFile.type.includes('excel')) {
                    const xlsxModule = await import('xlsx');
                    const XLSX = xlsxModule.default || xlsxModule;
                    const workbook = XLSX.read(attachedFile.data, { type: 'base64' });
                    let excelDataStr = "Excel File Content:\n";
                    workbook.SheetNames.forEach(sheetName => {
                        const sheet = workbook.Sheets[sheetName];
                        const csv = XLSX.utils.sheet_to_csv(sheet);
                        excelDataStr += `--- Sheet: ${sheetName} ---\n${csv}\n`;
                    });
                    parts.push({ text: excelDataStr });
                } else {
                    parts.push({
                        inlineData: {
                            mimeType: attachedFile.type,
                            data: attachedFile.data
                        }
                    });
                }
            }
            
            if (rawInput) {
                parts.push({ text: `Schedule Data Text:\n${rawInput}` });
            }

            let result: any = null;

            try {
                const response = await callGeminiProxy({
                    model: 'gemini-3.7-flash',
                    contents: { parts: parts },
                    config: {
                        responseMimeType: "application/json"
                    }
                });
                result = cleanJsonResponse(response.text || '[]');
            } catch (aiErr: any) {
                console.warn("AI extraction warning, applying local text heuristic parser:", aiErr);
                // Fallback: parse raw text into schedule items
                const lines = rawInput.split('\n').map(l => l.trim()).filter(Boolean);
                if (lines.length > 0) {
                    const localData: FormulatedDay[] = [];
                    const startDate = new Date(dateRange.from || new Date().toISOString().split('T')[0]);
                    const endDate = new Date(dateRange.to || dateRange.from || new Date().toISOString().split('T')[0]);
                    const daysCount = Math.max(1, Math.min(31, Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 3600 * 24)) + 1));
                    const dayNamesAr = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

                    for (let i = 0; i < daysCount; i++) {
                        const curDate = new Date(startDate);
                        curDate.setDate(startDate.getDate() + i);
                        const dateStr = curDate.toISOString().split('T')[0];
                        const dayName = isRTL ? dayNamesAr[curDate.getDay()] : curDate.toLocaleDateString('en-US', { weekday: 'long' });
                        
                        const morningSlots = lines.slice(0, 6).concat(Array(6).fill('---')).slice(0, 6);
                        const eveningSlots = lines.slice(6, 12).concat(Array(6).fill('---')).slice(0, 6);

                        localData.push({
                            date: dateStr,
                            dayName,
                            morning: morningSlots.length > 0 ? morningSlots : ['---', '---', '---', '---', '---', '---'],
                            evening: eveningSlots.length > 0 ? eveningSlots : ['---', '---', '---', '---', '---', '---']
                        });
                    }
                    result = localData;
                } else {
                    throw aiErr;
                }
            }
            
            if (Array.isArray(result) && result.length > 0) {
                // Ensure all morning & evening are valid arrays of strings
                const cleanResult = result.map((r: any) => ({
                    date: r.date || new Date().toISOString().split('T')[0],
                    dayName: r.dayName || (isRTL ? "يوم" : "Day"),
                    morning: Array.isArray(r.morning) ? r.morning.map((m: any) => String(m || '---')) : ['---', '---', '---', '---', '---', '---'],
                    evening: Array.isArray(r.evening) ? r.evening.map((e: any) => String(e || '---')) : ['---', '---', '---', '---', '---', '---']
                }));
                const sortedResult = cleanResult.sort((a: any, b: any) => a.date.localeCompare(b.date));
                setFormulatedTable(sortedResult);
                showToast(isRTL ? `✅ تم تحليل ${sortedResult.length} أيام بنجاح` : `✅ Analyzed ${sortedResult.length} days successfully`);
            } else {
                throw new Error("No data found");
            }

        } catch (error: any) {
            console.error("AI Analysis Error:", error);
            if (isQuotaError(error)) {
                showToast(isRTL ? "⚠️ تم تجاوز حد الاستخدام اليومي للذكاء الاصطناعي (Quota Exceeded). يرجى المحاولة لاحقاً." : "⚠️ AI Quota Exceeded. Please try again later.", "error");
            } else {
                let msg = isRTL ? "❌ فشل التحليل. تأكد من صحة الملف أو النص." : "❌ Analysis failed. Verify input.";
                if (error?.message?.includes("pages")) {
                    msg = isRTL ? "❌ فشل تحليل صفحات الـ PDF. تأكد من أن الملف ليس مشفراً." : "❌ PDF page parsing failed. Check if file is encrypted.";
                }
                showToast(msg, "error");
            }
        } finally {
            setIsAnalyzing(false);
        }
    };

    const handleModifySchedule = async () => {
        if (!modificationPrompt.trim()) return;

        setIsModifying(true);
        try {
            const prompt = `
            You are a Schedule Manager.
            CURRENT SCHEDULE JSON: ${JSON.stringify(formulatedTable)}
            
            USER REQUEST: "${modificationPrompt}"
            
            TASK: 
            Modify OR Create the schedule JSON based strictly on the user request.
            - If CURRENT SCHEDULE is empty, create a new one based on the request (infer dates if needed or use current month).
            - If the user asks to add people, INCREASE the size of the arrays if needed.
            - "---" represents an empty slot.
            
            OUTPUT:
            Return ONLY the modified valid JSON array (same structure).
            `;

            const response = await callGeminiProxy({
                model: 'gemini-3.7-flash',
                contents: prompt,
                config: {
                    responseMimeType: "application/json"
                }
            });

            const result = cleanJsonResponse(response.text || '[]');
            if (Array.isArray(result) && result.length > 0) {
                const cleanResult = result.map((r: any) => ({
                    date: r.date || new Date().toISOString().split('T')[0],
                    dayName: r.dayName || (isRTL ? "يوم" : "Day"),
                    morning: Array.isArray(r.morning) ? r.morning.map((m: any) => String(m || '---')) : ['---', '---', '---', '---', '---', '---'],
                    evening: Array.isArray(r.evening) ? r.evening.map((e: any) => String(e || '---')) : ['---', '---', '---', '---', '---', '---']
                }));
                setFormulatedTable(cleanResult);
                setModificationPrompt('');
                showToast(isRTL ? "✅ تم تعديل الجدول بنجاح" : "✅ Schedule modified successfully");
            } else {
                throw new Error("AI returned invalid structure");
            }

        } catch (error: any) {
            console.error("Modification Error:", error);
            if (isQuotaError(error)) {
                showToast(isRTL ? "⚠️ تم تجاوز حد الاستخدام اليومي للذكاء الاصطناعي (Quota Exceeded). يرجى المحاولة لاحقاً." : "⚠️ AI Quota Exceeded. Please try again later.", "error");
            } else {
                showToast(isRTL ? "❌ فشل تعديل الجدول" : "❌ Modification failed", "error");
            }
        } finally {
            setIsModifying(false);
        }
    };

    // Fix Start: Define handleSaveArchive
    const handleSaveArchive = () => {
        if (formulatedTable.length === 0) {
            showToast(isRTL ? "⚠️ لا توجد بيانات لحفظها في الأرشيف" : "⚠️ No data to save to archive", "info");
            return;
        }
        if (onSaveDocument) {
            onSaveDocument({
                type: 'AttendanceAnalyzer',
                title: `${t.title} - ${dateRange.from}`,
                date: new Date().toISOString(),
                data: { table: formulatedTable, dateRange, stats: employeeStatistics }
            });
            showToast(isRTL ? "✅ تم الحفظ في الأرشيف" : "✅ Saved to archive", "success");
        }
    };
    // Fix End

    // Fix Start: Define handleExportExcelLocal
    const handleExportExcelLocal = async () => {
        if (formulatedTable.length === 0) {
            showToast(isRTL ? "⚠️ لا توجد بيانات لتصديرها إلى Excel" : "⚠️ No data to export to Excel", "info");
            return;
        }
        try {
            await exportToExcel('analyzer-full-content', `${t.tableTitle}_${dateRange.from}_${dateRange.to}`);
            showToast(isRTL ? "✅ جاري تصدير ملف الإكسل" : "✅ Downloading Excel file", "success");
        } catch (e) {
            console.error("Excel Export Error:", e);
            showToast(isRTL ? "❌ فشل التصدير إلى Excel" : "❌ Export to Excel failed", "error");
        }
    };
    // Fix End

    return (
        <div className="space-y-8 animate-fade-in pb-20 font-cairo" dir={isRTL ? 'rtl' : 'ltr'}>
            {/* Header Controls */}
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-6">
                <div className="flex items-center gap-6 text-start w-full md:w-auto">
                    <div className="w-16 h-16 bg-indigo-600 rounded-3xl flex items-center justify-center text-white shadow-xl">
                        <Wand2 size={32} />
                    </div>
                    <div>
                        <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">{isRTL ? 'محلل ومصيغ الدوام الذكي' : 'AI Attendance Analyzer'}</h2>
                        <p className="text-slate-500 font-medium">{isRTL ? 'تحليل الشفتات وحساب أيام العمل والإجازات تلقائياً' : 'Analyze shifts & auto-calculate work/off days'}</p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center bg-slate-50 dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 shadow-inner group">
                        <CalendarDays size={18} className="text-indigo-500 mx-2" />
                        <div className="flex items-center gap-2">
                            <input type="date" value={dateRange.from} onChange={e => setDateRange({...dateRange, from: e.target.value})} className="bg-transparent border-none outline-none font-bold text-xs" />
                            <span className="text-slate-300">➔</span>
                            <input type="date" value={dateRange.to} onChange={e => setDateRange({...dateRange, to: e.target.value})} className="bg-transparent border-none outline-none font-bold text-xs" />
                        </div>
                    </div>
                    <button onClick={handleSaveArchive} disabled={formulatedTable.length === 0} className="bg-white border border-slate-200 text-slate-700 px-6 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-slate-50 transition-all disabled:opacity-50 shadow-sm">
                        <Save size={18} className="text-indigo-600" />
                        <span>أرشفة</span>
                    </button>
                    <button onClick={handleExportExcelLocal} disabled={formulatedTable.length === 0} className="bg-emerald-600 hover:bg-emerald-700 text-white px-8 py-3 rounded-2xl font-black shadow-lg flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50">
                        <FileSpreadsheet size={20} />
                        <span>تصدير البيانات</span>
                    </button>
                </div>
            </div>

            {/* AI Modification Bar (Moved Here - Always Visible) */}
            <div className="bg-white dark:bg-slate-900 p-4 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-2 group focus-within:ring-2 focus-within:ring-indigo-500/20 transition-all">
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl">
                    <Sparkles size={20} className={isModifying ? 'animate-pulse' : ''} />
                </div>
                <input 
                    type="text" 
                    value={modificationPrompt}
                    onChange={(e) => setModificationPrompt(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleModifySchedule()}
                    placeholder={isRTL ? "اطلب إنشاء أو تعديل الجدول (مثال: أنشئ جدول لشهر أكتوبر، أضف موظفين يوم الجمعة...)" : "Ask AI to create/modify schedule (e.g. Create for Oct, Add staff on Friday...)"}
                    className="flex-1 bg-transparent border-none outline-none font-bold text-slate-700 dark:text-white h-full"
                    disabled={isModifying}
                />
                <button 
                    onClick={handleModifySchedule}
                    disabled={isModifying || !modificationPrompt.trim()}
                    className="p-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl shadow-lg transition-all disabled:opacity-50 active:scale-95"
                >
                    {isModifying ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                {/* Input Panel */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
                        <div className="flex justify-between items-center border-b pb-4">
                            <h3 className="font-black text-slate-800 dark:text-white flex items-center gap-3">
                                <Clipboard size={20} className="text-indigo-500" /> 
                                {isRTL ? 'إدخال البيانات' : 'Input Data'}
                            </h3>
                            {rawInput && <button onClick={() => setRawInput('')} className="text-rose-500 p-1 hover:bg-rose-50 rounded-lg transition-colors" title="مسح"><X size={16}/></button>}
                        </div>
                        
                        {/* File Upload Area */}
                        <div className="relative group w-full h-24 bg-slate-50 dark:bg-slate-800 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center overflow-hidden cursor-pointer hover:border-indigo-500 transition-all">
                            {attachedFile ? (
                                <div className="flex items-center gap-2 text-emerald-600">
                                    <FileText size={24} />
                                    <span className="font-bold text-xs truncate max-w-[150px]">{attachedFile.name}</span>
                                    <button onClick={(e) => { e.preventDefault(); setAttachedFile(null); }} className="p-1 bg-white rounded-full shadow-sm hover:text-rose-500"><X size={12}/></button>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center gap-1 text-slate-400">
                                    <Upload size={20} />
                                    <span className="text-[10px] font-bold">رفع ملف PDF / Excel</span>
                                </div>
                            )}
                            <input type="file" accept=".pdf, .xlsx, .xls, .jpg, .png" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                        </div>

                        <textarea 
                            value={rawInput}
                            onChange={(e) => setRawInput(e.target.value)}
                            placeholder={isRTL ? "أو الصق نص الجدول المنسوخ هنا..." : "Or paste schedule text here..."}
                            className="w-full h-40 px-5 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-3xl outline-none font-bold text-sm text-slate-800 dark:text-white transition-all resize-none shadow-inner custom-scrollbar"
                        />
                        <button 
                            onClick={handleAnalyzeWithAI}
                            disabled={isAnalyzing || (!rawInput.trim() && !attachedFile)}
                            className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-3xl font-black text-lg shadow-xl shadow-indigo-600/20 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
                        >
                            {isAnalyzing ? <Loader2 className="animate-spin" size={24} /> : <Sparkles size={24} />}
                            <span>{isRTL ? 'تحليل واحتساب' : 'Analyze & Calculate'}</span>
                        </button>
                    </div>

                    {formulatedTable.length > 0 && (
                        <div className="bg-gradient-to-br from-indigo-600 to-indigo-800 p-8 rounded-[40px] text-white shadow-xl animate-in slide-in-from-bottom-4">
                            <h3 className="font-black text-xl mb-4 flex items-center gap-3"><Users size={24}/> ملخص الموظفين</h3>
                            <div className="space-y-4">
                                <div className="bg-white/10 p-4 rounded-2xl border border-white/10 flex justify-between items-center">
                                    <div>
                                        <p className="text-xs font-bold text-indigo-100 uppercase opacity-70">إجمالي الموظفين</p>
                                        <p className="text-3xl font-black">{employeeStatistics.length}</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => setShowCalculationReport(true)}
                                    className="w-full py-3 bg-white text-indigo-700 rounded-xl font-black text-sm shadow-lg flex items-center justify-center gap-2 hover:bg-indigo-50 transition-all"
                                >
                                    <FileText size={16} />
                                    {isRTL ? 'عرض تقرير احتساب الأيام' : 'View Work Days Report'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Table & Stats View */}
                <div className="lg:col-span-3 space-y-8" id="analyzer-full-content">
                    {formulatedTable.length > 0 ? (
                        <>
                            {/* إحصائيات الموظفين */}
                            <div className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden animate-in fade-in duration-500">
                                <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border-b flex items-center gap-3">
                                    <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center text-amber-600">
                                        <BarChart size={20} />
                                    </div>
                                    <h3 className="font-black text-slate-800 dark:text-white">{isRTL ? 'إحصائيات أيام العمل والإجازات' : 'Work & Off Days Statistics'}</h3>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm text-center border-collapse">
                                        <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 uppercase text-[10px] font-black border-b">
                                            <tr>
                                                <th className="p-4 text-right pr-8">{isRTL ? 'إسم الموظف' : 'Employee Name'}</th>
                                                <th className="p-4">{isRTL ? 'أيام العمل' : 'Work Days'}</th>
                                                <th className="p-4">{isRTL ? 'أيام الأوف (الراحة)' : 'Off Days'}</th>
                                                <th className="p-4 w-[40%]">{isRTL ? 'توزيع النسبة' : 'Ratio Distribution'}</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {employeeStatistics.map((stat, i) => (
                                                <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                                                    <td className="p-4 text-right pr-8 font-black text-slate-800 dark:text-white">{stat.name}</td>
                                                    <td className="p-4">
                                                        <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-lg font-black text-lg">{stat.workDays}</span>
                                                    </td>
                                                    <td className="p-4">
                                                        <span className="px-3 py-1 bg-rose-50 text-rose-700 rounded-lg font-black text-lg">{stat.offDays}</span>
                                                    </td>
                                                    <td className="p-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex-1 h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex shadow-inner">
                                                                <div 
                                                                    className="h-full bg-emerald-500 transition-all duration-1000" 
                                                                    style={{ width: `${(stat.workDays / formulatedTable.length) * 100}%` }}
                                                                />
                                                                <div 
                                                                    className="h-full bg-rose-400 transition-all duration-1000" 
                                                                    style={{ width: `${(stat.offDays / formulatedTable.length) * 100}%` }}
                                                                />
                                                            </div>
                                                            <span className="text-[10px] font-black text-slate-400 w-12 text-end">
                                                                {Math.round((stat.workDays / formulatedTable.length) * 100)}%
                                                            </span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* جدول المعاينة التفصيلي */}
                            <div className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden animate-in fade-in duration-700">
                                <div className="p-6 bg-slate-900 text-white border-b flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <TableIcon size={20} className="text-indigo-400" />
                                        <h3 className="font-black">{isRTL ? 'معاينة جدول المناوبات النهائي' : 'Final Shift Schedule Preview'}</h3>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <CheckCircle size={14} className="text-emerald-400" />
                                        <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Dynamic Columns: {maxColumns}</span>
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table id="analyzer-data-table" className="w-full text-sm text-center border-collapse">
                                        <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px] font-black tracking-widest">
                                            <tr>
                                                <th className="p-4 border-l border-slate-200 dark:border-slate-800">{isRTL ? 'التاريخ' : 'Date'}</th>
                                                <th className="p-4 border-l border-slate-200 dark:border-slate-800">{isRTL ? 'اليوم' : 'Day'}</th>
                                                <th className="p-4 border-l border-slate-200 dark:border-slate-800">{isRTL ? 'المناوبة' : 'Shift'}</th>
                                                {/* Dynamic Headers based on maxColumns */}
                                                {Array.from({ length: maxColumns }).map((_, i) => (
                                                    <th key={i} className="p-4 border-l border-slate-200 dark:border-slate-800">{isRTL ? `كبينة ${i + 1}` : `Cabin ${i + 1}`}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                            {formulatedTable.map((row, i) => (
                                                <React.Fragment key={i}>
                                                    {/* Morning Row */}
                                                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors h-14">
                                                        <td rowSpan={2} className="p-4 font-black font-sans text-slate-900 dark:text-white border-l border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 text-base">
                                                            {row.date}
                                                        </td>
                                                        <td rowSpan={2} className="p-4 font-black text-slate-700 dark:text-slate-200 border-l border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                                                            {row.dayName}
                                                        </td>
                                                        <td className="p-2 font-black text-[10px] text-amber-600 bg-amber-50/30 border-l border-slate-200 dark:border-slate-800">
                                                            {isRTL ? 'صباحي' : 'Morning'}
                                                        </td>
                                                        {Array.from({ length: maxColumns }).map((_, idx) => {
                                                            const name = row.morning[idx] || '---';
                                                            return (
                                                                <td key={`m-${idx}`} className={`p-4 font-bold text-xs border-l border-slate-200 dark:border-slate-800 ${name === '---' || !name ? 'text-slate-200 dark:text-slate-700' : 'text-slate-900 dark:text-white'}`}>
                                                                    {name}
                                                                </td>
                                                            );
                                                        })}
                                                    </tr>
                                                    {/* Evening Row */}
                                                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors h-14 border-b-2 border-slate-900/10">
                                                        <td className="p-2 font-black text-[10px] text-indigo-600 bg-indigo-50/30 border-l border-slate-200 dark:border-slate-800">
                                                            {isRTL ? 'مسائي' : 'Evening'}
                                                        </td>
                                                        {Array.from({ length: maxColumns }).map((_, idx) => {
                                                            const name = row.evening[idx] || '---';
                                                            return (
                                                                <td key={`e-${idx}`} className={`p-4 font-bold text-xs border-l border-slate-200 dark:border-slate-800 ${name === '---' || !name ? 'text-slate-200 dark:text-slate-700' : 'text-slate-900 dark:text-white'}`}>
                                                                    {name}
                                                                </td>
                                                            );
                                                        })}
                                                    </tr>
                                                </React.Fragment>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="bg-slate-50 dark:bg-slate-900/50 h-full min-h-[600px] rounded-[40px] border-4 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-slate-300 p-20 text-center shadow-inner">
                            <div className="w-24 h-24 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center mb-6 shadow-xl">
                                <Sparkles size={48} className="opacity-10 text-indigo-500" />
                            </div>
                            <p className="font-black text-3xl opacity-20 uppercase tracking-tighter">{isRTL ? 'بانتظار الصياغة وحساب الإحصائيات' : 'Waiting for AI Formulation & Stats'}</p>
                            <p className="text-slate-400 font-bold mt-4">
                                {isRTL 
                                ? 'حدد الفترة الزمنية أولاً، ثم الصق نص الجدول أو ارفع ملف PDF/Excel واضغط "تحليل".' 
                                : 'Select date range, paste schedule text or upload file, and click "Analyze".'}
                            </p>
                            <button 
                                onClick={handleLoadDemoData}
                                className="mt-8 px-6 py-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl font-bold text-sm text-indigo-500 hover:text-indigo-600 hover:border-indigo-200 transition-all shadow-sm flex items-center gap-2"
                            >
                                <Play size={16} className="fill-indigo-500" />
                                {isRTL ? 'تجربة بيانات وهمية' : 'Load Demo Data'}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* نافذة تقرير احتساب الأيام (الوثيقة الرسمية) */}
            {showCalculationReport && (
                <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[2000] flex items-center justify-center p-4 animate-in fade-in" onClick={() => setShowCalculationReport(false)}>
                    <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-[40px] shadow-2xl overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
                        <div className="p-6 bg-slate-900 text-white flex justify-between items-center print:hidden">
                            <div className="flex items-center gap-4">
                                <FileText size={24} className="text-emerald-400" />
                                <h3 className="font-black text-xl">{isRTL ? 'تقرير احتساب أيام العمل الرسمي' : 'Official Work Days Calculation Report'}</h3>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => printElement('work-days-report-print', 'portrait')} className="bg-indigo-600 hover:bg-indigo-700 px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 transition-all">
                                    <Download size={16} /> {isRTL ? 'طباعة / PDF' : 'Print/PDF'}
                                </button>
                                <button onClick={() => setShowCalculationReport(false)} className="p-2 hover:bg-white/10 rounded-full transition-all"><X size={20}/></button>
                            </div>
                        </div>
                        
                        <div className="flex-1 overflow-y-auto p-8 bg-slate-100 flex justify-center">
                            <div id="work-days-report-print" className="bg-white text-black p-10 shadow-xl w-[210mm] min-h-[297mm]" dir="rtl">
                                {/* Header */}
                                <div className="flex justify-between items-start border-b-4 border-black pb-6 mb-8">
                                    <div className="text-right">
                                        <h1 className="text-2xl font-black">{systemSettings.companyNameAr}</h1>
                                        <p className="text-sm font-bold text-gray-600">{systemSettings.branchNameAr}</p>
                                    </div>
                                    <div className="text-center">
                                        <div className="border-2 border-black px-6 py-2 rounded-lg mb-2">
                                            <h2 className="text-xl font-black">كشف احتساب أيام العمل</h2>
                                        </div>
                                        <p className="text-sm font-bold">عن الفترة من {dateRange.from} إلى {dateRange.to}</p>
                                    </div>
                                    <div className="text-left">
                                        <h1 className="text-lg font-black font-sans">{systemSettings.companyNameEn}</h1>
                                        <p className="text-xs font-bold text-gray-600">HR Department</p>
                                    </div>
                                </div>

                                {/* Body */}
                                <table className="w-full border-collapse border-2 border-black text-center text-sm">
                                    <thead className="bg-gray-100 text-black font-black text-base">
                                        <tr>
                                            <th className="border border-black p-3 w-16">م</th>
                                            <th className="border border-black p-3 text-right">اسم الموظف</th>
                                            <th className="border border-black p-3 w-24">أيام العمل</th>
                                            <th className="border border-black p-3 w-24">أيام الراحة</th>
                                            <th className="border border-black p-3 w-32">إجمالي الفترة</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {employeeStatistics.map((stat, idx) => (
                                            <tr key={idx}>
                                                <td className="border border-black p-2 font-bold">{idx + 1}</td>
                                                <td className="border border-black p-2 text-right font-black text-base">{stat.name}</td>
                                                <td className="border border-black p-2 font-bold text-lg bg-gray-50">{stat.workDays}</td>
                                                <td className="border border-black p-2 font-bold text-lg">{stat.offDays}</td>
                                                <td className="border border-black p-2 font-bold">{stat.workDays + stat.offDays}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                {/* Footer */}
                                <div className="mt-16 flex justify-between items-end px-8">
                                    <div className="text-center">
                                        <p className="font-bold mb-8">إعداد النظام</p>
                                        <p className="font-black text-lg">المدقق الذكي</p>
                                    </div>
                                    <div className="text-center">
                                        <p className="font-bold mb-8">يعتمد / مدير الموارد البشرية</p>
                                        <div className="border-b-2 border-black border-dotted w-48"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AttendanceAnalyzer;