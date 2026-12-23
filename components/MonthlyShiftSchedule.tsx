
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ShiftDayData, SavedDocument, SystemSettings, Employee, UserAccount } from '../types';
import { Printer, Save, Calendar, Sun, Moon, RefreshCw, Loader2, CalendarDays, Sparkles, Layout, Minus, Plus, Cloud, Monitor, Upload, Users, Truck, Copy, Trash2, X, Phone, MessageCircle } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';
import { GoogleGenAI, Type } from "@google/genai";
import { db, auth } from '../firebaseConfig';
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { normalizeName } from '../utils/translations';

interface MonthlyShiftScheduleProps {
  lang: 'en' | 'ar';
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings: SystemSettings;
  employees: Employee[];
  user: UserAccount;
}

const sanitizeArray = (arr: any[] | undefined, expectedLength: number): string[] => {
    if (!Array.isArray(arr)) {
        return Array(expectedLength).fill('');
    }
    const processed = arr.map(item => {
        if (item === null || item === undefined) return '';
        const str = String(item).trim();
        const emptyIndicators = ['-', '.', 'X', '---', 'ـــ', '..', '...', 'empty', 'فارغ', 'لا يوجد'];
        if (emptyIndicators.includes(str) || str.length === 0) return '';
        return str;
    });
    const result = processed.slice(0, expectedLength);
    while (result.length < expectedLength) {
        result.push('');
    }
    return result;
};

const LOADING_MESSAGES = [
    "جاري قراءة ملف الـ PDF وتجهيز البيانات...",
    "يتم الآن استخراج أسماء الموظفين من الكاونترات...",
    "تحليل توزيع الشفتات الصباحية والمسائية...",
    "مطابقة البيانات مع جدول الكبينات المعتمد...",
    "تجهيز النسخة الرقمية القابلة للتعديل...",
    "لحظات ويصبح الجدول جاهزاً..."
];

const MonthlyShiftSchedule: React.FC<MonthlyShiftScheduleProps> = ({ lang, onSaveDocument, initialData, systemSettings, employees, user }) => {
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveTimeoutRef = useRef<any>(null);
  
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [scheduleData, setScheduleData] = useState<ShiftDayData[]>([]);
  const [selectedDay, setSelectedDay] = useState<ShiftDayData | null>(null);

  const [fontSize, setFontSize] = useState(1);
  const [fontFamily, setFontFamily] = useState("'Cairo', sans-serif");

  const docId = `schedule_${currentYear}_${String(currentMonth + 1).padStart(2, '0')}`;

  useEffect(() => {
    let interval: any;
    if (isAnalyzing) {
        interval = setInterval(() => {
            setLoadingMsgIdx((prev) => (prev + 1) % LOADING_MESSAGES.length);
        }, 3000);
    } else {
        setLoadingMsgIdx(0);
    }
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  const generateMonthTemplate = (month: number, year: number) => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const d = new Date(year, month, dayNum);
      const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      return {
        date: dateString,
        dayName: d.toLocaleDateString('ar-EG', { weekday: 'long' }),
        morningShift: { positions: Array(8).fill(''), cargo: ['', ''] },
        eveningShift: { positions: Array(8).fill(''), cargo: ['', ''] }
      };
    });
  };

  useEffect(() => {
    if (user.isOfflineMode || !auth.currentUser) {
        setScheduleData(generateMonthTemplate(currentMonth, currentYear));
        return;
    }

    setIsSyncing(true);
    const unsub = onSnapshot(doc(db, "shift_schedules", docId), (snapshot) => {
        if (snapshot.exists()) {
            const data = snapshot.data() as any;
            if (data && Array.isArray(data.days)) {
                const firestoreDays = data.days;
                const template = generateMonthTemplate(currentMonth, currentYear);
                
                const mergedData = template.map(tDay => {
                    const fDay = firestoreDays.find((d: ShiftDayData) => d && d.date === tDay.date);
                    if (fDay) {
                        return {
                            ...tDay,
                            morningShift: {
                                positions: sanitizeArray(fDay.morningShift?.positions, 8),
                                cargo: sanitizeArray(fDay.morningShift?.cargo, 2)
                            },
                            eveningShift: {
                                positions: sanitizeArray(fDay.eveningShift?.positions, 8),
                                cargo: sanitizeArray(fDay.eveningShift?.cargo, 2)
                            }
                        };
                    }
                    return tDay;
                });
                setScheduleData(mergedData);
            } else {
                setScheduleData(generateMonthTemplate(currentMonth, currentYear));
            }
        } else {
            setScheduleData(generateMonthTemplate(currentMonth, currentYear));
        }
        setIsSyncing(false);
    }, (error) => {
        if (error.code !== 'permission-denied') {
            console.error("Firestore Sync Error:", error);
            showToast(isRTL ? "حدث خطأ أثناء مزامنة البيانات." : "Error syncing data.", "error");
        }
        setScheduleData(generateMonthTemplate(currentMonth, currentYear));
        setIsSyncing(false);
    });
    return () => unsub();
  }, [docId, currentMonth, currentYear, user.isOfflineMode]);

  const debouncedSave = useCallback((newData: ShiftDayData[]) => {
      if (user.isOfflineMode) return;
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

      setIsSaving(true);
      saveTimeoutRef.current = setTimeout(async () => {
          try {
              await setDoc(doc(db, "shift_schedules", docId), { days: newData, lastUpdated: new Date().toISOString() }, { merge: true });
              setIsSaving(false);
          } catch (e) {
              console.error("Save failed", e);
              setIsSaving(false);
          }
      }, 2000);
  }, [docId, user.isOfflineMode]);

  const handleInputChange = (dateStr: string, shiftType: 'morningShift' | 'eveningShift', field: 'positions' | 'cargo', index: number, value: string) => {
    const newData = scheduleData.map(day => {
      if (day.date === dateStr) {
        const updatedShift = { ...day[shiftType] };
        if (field === 'positions') {
          const updatedArr = [...updatedShift.positions];
          updatedArr[index] = value;
          updatedShift.positions = updatedArr;
        } else if (field === 'cargo') {
          const updatedArr = [...(updatedShift.cargo || ['', ''])];
          updatedArr[index] = value;
          updatedShift.cargo = updatedArr;
        }
        return { ...day, [shiftType]: updatedShift };
      }
      return day;
    });
    
    setScheduleData(newData);
    if(selectedDay && selectedDay.date === dateStr) {
      const updatedSelectedDay = newData.find(d => d.date === dateStr);
      if(updatedSelectedDay) setSelectedDay(updatedSelectedDay);
    }
    debouncedSave(newData);
  };

  const handleClearDay = async (dateStr: string) => {
    if (!window.confirm(isRTL ? "هل أنت متأكد من مسح جميع المناوبات لهذا اليوم؟" : "Clear all shifts for this day?")) return;
    
    const newData = scheduleData.map(day => {
      if (day.date === dateStr) {
        return {
          ...day,
          morningShift: { positions: Array(8).fill(''), cargo: ['', ''] },
          eveningShift: { positions: Array(8).fill(''), cargo: ['', ''] }
        };
      }
      return day;
    });
    
    setScheduleData(newData);
    setSelectedDay(null);
    debouncedSave(newData);
  };

  const handleCopyDayDetails = () => {
    if (!selectedDay) return;
    
    let text = `📅 ${selectedDay.date} (${selectedDay.dayName})\n\n`;
    text += `☀️ ${isRTL ? 'الفترة الصباحية' : 'Morning Shift'}:\n`;
    text += `👥 ${isRTL ? 'الكاونترات' : 'Positions'}: ${selectedDay.morningShift.positions.filter(Boolean).join(', ') || (isRTL ? 'فارغ' : 'Empty')}\n`;
    text += `🚚 ${isRTL ? 'الشحن' : 'Cargo'}: ${(selectedDay.morningShift.cargo || []).filter(Boolean).join(', ') || (isRTL ? 'فارغ' : 'Empty')}\n\n`;
    
    text += `🌙 ${isRTL ? 'الفترة المسائية' : 'Evening Shift'}:\n`;
    text += `👥 ${isRTL ? 'الكاونترات' : 'Positions'}: ${selectedDay.eveningShift.positions.filter(Boolean).join(', ') || (isRTL ? 'فارغ' : 'Empty')}\n`;
    text += `🚚 ${isRTL ? 'الشحن' : 'Cargo'}: ${(selectedDay.eveningShift.cargo || []).filter(Boolean).join(', ') || (isRTL ? 'فارغ' : 'Empty')}\n`;

    navigator.clipboard.writeText(text);
    showToast(isRTL ? "✅ تم نسخ تفاصيل اليوم" : "✅ Day details copied");
  };

  const handleCreateDayGroup = () => {
    if (!selectedDay) return;

    const allNames = [
        ...selectedDay.morningShift.positions,
        ...(selectedDay.morningShift.cargo || []),
        ...selectedDay.eveningShift.positions,
        ...(selectedDay.eveningShift.cargo || [])
    ].filter(n => n && n.trim() !== '');

    const uniqueNames = [...new Set(allNames)];

    if (uniqueNames.length === 0) {
        showToast(isRTL ? 'لا يوجد موظفين مسجلين لهذا اليوم' : 'No employees found for this day', 'info');
        return;
    }

    const foundNumbers: string[] = [];
    uniqueNames.forEach(name => {
        const emp = employees.find(e => normalizeName(e.name) === normalizeName(name) || e.name.includes(name) || name.includes(e.name));
        if (emp && emp.phone) {
            foundNumbers.push(emp.phone.replace(/\D/g, ''));
        }
    });

    if (foundNumbers.length > 0) {
        const textToCopy = foundNumbers.join(',');
        navigator.clipboard.writeText(textToCopy);
        showToast(isRTL ? `✅ تم نسخ ${foundNumbers.length} رقم. أنشئ المجموعة في واتساب الآن.` : `✅ Copied ${foundNumbers.length} numbers. Create group in WhatsApp.`);
        setTimeout(() => {
            if (confirm(isRTL ? "هل تريد فتح واتساب ويب؟" : "Open WhatsApp Web?")) {
                window.open('https://web.whatsapp.com/', '_blank');
            }
        }, 1000);
    } else {
        showToast(isRTL ? 'لم يتم العثور على أرقام هواتف للموظفين المسجلين' : 'No phone numbers found for these employees', 'error');
    }
  };

  const monthNamesAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  
  const handleFileAnalysis = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
        showToast(isRTL ? 'يرجى رفع ملف PDF فقط' : 'Please upload a PDF file only', 'error');
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
    }

    setIsAnalyzing(true);
    try {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = async (event) => {
            const result = (event.target?.result as string);
            const base64Data = result.includes(',') ? result.split(',')[1] : result;
            
            if (!base64Data) {
                throw new Error("Invalid base64 conversion");
            }
            
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
            const monthName = monthNamesAr[currentMonth];
            const yearStr = currentYear.toString();

            const prompt = `
            Analyze the provided PDF Shift Schedule for ${monthName} ${yearStr}.
            
            EXTREMELY CRITICAL INSTRUCTIONS:
            1. **GRID PRESERVATION IS ABSOLUTE**: The document is a strict table with cabin numbers 1 to 8.
            2. **EMPTY SLOTS (IMPORTANT)**: If a cell under a cabin number (1-8) is EMPTY, has a dash '-', a dot '.', or 'ـــ', YOU MUST return an empty string "" for that index.
            3. **DO NOT SHIFT NAMES**: Do not collapse the array. Map Cabin 1 to index 0, Cabin 2 to index 1, ..., Cabin 8 to index 7.
            
            Return ONLY a valid JSON array of objects:
            [
              {
                "day_number": 1,
                "morning_names": ["Name1", "", "Name3", "Name4", "", "Name6", "", ""], 
                "morning_cargo": ["Cargo1", ""],
                "evening_names": ["", "Name2", "", "", "Name5", "", "", ""],
                "evening_cargo": ["", "Cargo2"]
              }
            ]
            `;

            const response = await ai.models.generateContent({
                model: 'gemini-3-flash-preview', // Speed optimized
                contents: { 
                    parts: [
                        { inlineData: { mimeType: 'application/pdf', data: base64Data } }, 
                        { text: prompt }
                    ] 
                }
            });

            const textResponse = response.text || '[]';
            const cleaned = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsedData = JSON.parse(cleaned);

            if (Array.isArray(parsedData) && parsedData.length > 0) {
                const newSchedule = generateMonthTemplate(currentMonth, currentYear).map((dayTemplate, index) => {
                    const dayNum = index + 1;
                    const foundData = parsedData.find((d: any) => Number(d.day_number) === dayNum);

                    if (foundData) {
                        return {
                            ...dayTemplate,
                            morningShift: {
                                positions: sanitizeArray(foundData.morning_names, 8),
                                cargo: sanitizeArray(foundData.morning_cargo, 2)
                            },
                            eveningShift: {
                                positions: sanitizeArray(foundData.evening_names, 8),
                                cargo: sanitizeArray(foundData.evening_cargo, 2)
                            }
                        };
                    }
                    return dayTemplate;
                });

                setScheduleData(newSchedule);
                if (!user.isOfflineMode) {
                    await setDoc(doc(db, "shift_schedules", docId), { days: newSchedule, lastUpdated: new Date().toISOString() }, { merge: true });
                }
                showToast(isRTL ? `✅ تم استيراد الجدول بنجاح.` : `✅ Imported schedule.`);
            } else {
                showToast(isRTL ? 'لم يتم العثور على بيانات صالحة.' : 'No valid data found.', 'error');
            }
            setIsAnalyzing(false);
        };
    } catch (error: any) {
        console.error("AI Analysis Error:", error);
        showToast(isRTL ? "❌ حدث خطأ أثناء تحليل الملف." : "❌ Error during file analysis.", 'error');
        setIsAnalyzing(false);
    } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
    }
};

  return (
    <div className="space-y-8 animate-fade-in pb-12" dir="rtl">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-6 print:hidden">
            <div className="flex items-center gap-5">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-white shadow-xl ${isSyncing ? 'bg-amber-500 animate-pulse' : 'bg-indigo-600'}`}>
                    {isSyncing ? <Cloud size={32} /> : <CalendarDays size={32} />}
                </div>
                <div>
                    <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{isRTL ? 'جدول المناوبات السحابي' : 'Cloud Shift Manager'}</h2>
                    {isSaving && <p className="text-xs text-emerald-600 font-bold animate-pulse">جاري الحفظ التلقائي...</p>}
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 justify-end">
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 p-2 rounded-xl border border-slate-200">
                    <select value={currentMonth} onChange={(e) => setCurrentMonth(parseInt(e.target.value))} className="bg-transparent font-black text-sm outline-none px-2 text-indigo-600 cursor-pointer">
                        {monthNamesAr.map((m, i) => <option key={i} value={i}>{m}</option>)}
                    </select>
                     <select value={currentYear} onChange={(e) => setCurrentYear(parseInt(e.target.value))} className="bg-transparent font-black text-sm outline-none px-2 text-indigo-600 cursor-pointer">
                        {[...Array(3).keys()].map(i => new Date().getFullYear() -1 + i).map(year => <option key={year} value={year}>{year}</option>)}
                    </select>
                </div>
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
                    </select>
                </div>
                <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isAnalyzing}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-lg transition-all active:scale-95 text-sm"
                >
                    {isAnalyzing ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                    <span>{isRTL ? 'استيراد PDF' : 'Import PDF'}</span>
                </button>
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept=".pdf"
                    onChange={handleFileAnalysis}
                />
                <button onClick={() => printElement('monthly-schedule-print', 'landscape')} className="bg-slate-700 hover:bg-slate-800 text-white px-5 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-lg transition-all active:scale-95 text-sm">
                    <Printer size={18} />
                    <span>طباعة</span>
                </button>
            </div>
        </div>

        <div className="bg-slate-100 dark:bg-slate-950 p-4 md:p-10 rounded-[48px] shadow-inner flex justify-center overflow-x-auto min-h-[900px] relative">
            {isAnalyzing && (
                <div className="absolute inset-0 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-8 text-center rounded-[48px]">
                    <div className="w-20 h-20 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-6"></div>
                    <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">{isRTL ? 'جاري التحليل الذكي...' : 'AI Processing...'}</h3>
                    <p className="text-indigo-600 font-bold text-lg animate-pulse max-w-md">{LOADING_MESSAGES[loadingMsgIdx]}</p>
                </div>
            )}
            {isSyncing ? (
                <div className="flex flex-col items-center justify-center gap-4 text-slate-400">
                    <Loader2 size={64} className="animate-spin text-indigo-500" />
                    <p className="font-black text-xl">جاري الاتصال بالسحابة...</p>
                </div>
            ) : (
                <div id="monthly-schedule-print" className="bg-white text-black shadow-2xl relative box-border rounded-xl p-8" style={{ width: '297mm', minHeight: '210mm', fontFamily: fontFamily, fontSize: `${fontSize}rem` }}>
                    <table className="w-full border-collapse border-2 border-black text-center">
                        <thead className="bg-slate-100 text-slate-900 font-black h-12">
                            <tr className="border-b-2 border-black">
                                <th className="border-l border-black w-24">التاريخ</th>
                                <th className="border-l border-black w-20">الفترة</th>
                                {Array.from({length: 8}).map((_, i) => <th key={i} className="border-l border-slate-300 text-[10px]">ك {i+1}</th>)}
                                <th className="border-l-2 border-black w-48 bg-slate-200">الشحن</th>
                            </tr>
                        </thead>
                        <tbody>
                            {scheduleData.map((day, idx) => (
                                <React.Fragment key={idx}>
                                    <tr onClick={() => setSelectedDay(day)} className="border-b border-slate-300 h-10 hover:bg-slate-50 transition-colors cursor-pointer">
                                        <td rowSpan={2} className="border-l-2 border-black font-black bg-slate-50 text-black p-0 border-b-2 text-xl">{idx + 1}</td>
                                        <td className="border-l border-black bg-amber-50/50 text-amber-900 text-[9px] font-black uppercase border-b">صباحي</td>
                                        {day.morningShift.positions.map((pos, i) => (
                                            <td key={i} className="border-l border-slate-300 p-0 bg-white border-b">
                                                <input type="text" value={pos} onChange={e => handleInputChange(day.date, 'morningShift', 'positions', i, e.target.value)} className="w-full h-full text-center bg-transparent outline-none font-bold !text-black text-xs" />
                                            </td>
                                        ))}
                                        <td className="border-l-2 border-black p-0 bg-emerald-50 border-b">
                                            <div className="flex h-full">
                                               <input type="text" value={(day.morningShift.cargo || [])[0] || ''} onChange={e => handleInputChange(day.date, 'morningShift', 'cargo', 0, e.target.value)} className="w-1/2 h-full text-center bg-transparent outline-none font-bold !text-black text-xs border-r border-slate-200" />
                                               <input type="text" value={(day.morningShift.cargo || [])[1] || ''} onChange={e => handleInputChange(day.date, 'morningShift', 'cargo', 1, e.target.value)} className="w-1/2 h-full text-center bg-transparent outline-none font-bold !text-black text-xs" />
                                            </div>
                                        </td>
                                    </tr>
                                    <tr onClick={() => setSelectedDay(day)} className="border-b-2 border-black h-10 hover:bg-slate-50 transition-colors cursor-pointer">
                                        <td className="border-l border-black bg-indigo-50/50 text-indigo-900 text-[9px] font-black uppercase">مسائي</td>
                                        {day.eveningShift.positions.map((pos, i) => (
                                            <td key={i} className="border-l border-slate-300 p-0 bg-white">
                                                <input type="text" value={pos} onChange={e => handleInputChange(day.date, 'eveningShift', 'positions', i, e.target.value)} className="w-full h-full text-center bg-transparent outline-none font-bold !text-black text-xs" />
                                            </td>
                                        ))}
                                        <td className="border-l-2 border-black p-0 bg-emerald-50">
                                            <div className="flex h-full">
                                               <input type="text" value={(day.eveningShift.cargo || [])[0] || ''} onChange={e => handleInputChange(day.date, 'eveningShift', 'cargo', 0, e.target.value)} className="w-1/2 h-full text-center bg-transparent outline-none font-bold !text-black text-xs border-r border-slate-200" />
                                               <input type="text" value={(day.eveningShift.cargo || [])[1] || ''} onChange={e => handleInputChange(day.date, 'eveningShift', 'cargo', 1, e.target.value)} className="w-1/2 h-full text-center bg-transparent outline-none font-bold !text-black text-xs" />
                                            </div>
                                        </td>
                                    </tr>
                                </React.Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>

        {selectedDay && (
            <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-[1000] flex items-center justify-center p-4 animate-in fade-in" dir="rtl" onClick={() => setSelectedDay(null)}>
                <div className="bg-white dark:bg-slate-900 w-full max-w-4xl rounded-[40px] shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95" onClick={e => e.stopPropagation()}>
                    <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                        <div>
                            <h3 className="font-black text-2xl text-slate-800 dark:text-white">لوحة تحكم اليوم: {new Date(selectedDay.date + 'T12:00:00').toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</h3>
                            <p className="font-mono text-xs text-slate-400">{selectedDay.date}</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <button onClick={handleCreateDayGroup} className="p-3 bg-green-50 dark:bg-green-900/20 rounded-xl text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/40 border border-green-200 dark:border-green-800 shadow-sm transition-all" title={isRTL ? "مجموعة اتصال اليوم" : "Day Contact Group"}>
                                <MessageCircle size={18} />
                            </button>
                            <button onClick={handleCopyDayDetails} className="p-3 bg-white dark:bg-slate-700 rounded-xl text-slate-500 hover:text-indigo-600 border border-slate-200 dark:border-slate-700 shadow-sm"><Copy size={18} /></button>
                            <button onClick={() => handleClearDay(selectedDay.date)} className="p-3 bg-white dark:bg-slate-700 rounded-xl text-slate-500 hover:text-rose-600 border border-slate-200 dark:border-slate-700 shadow-sm"><Trash2 size={18} /></button>
                            <button onClick={() => setSelectedDay(null)} className="p-3 bg-white dark:bg-slate-700 rounded-xl text-slate-500 hover:text-black border border-slate-200 dark:border-slate-700 shadow-sm"><X size={18} /></button>
                        </div>
                    </div>
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-px bg-slate-100 dark:bg-slate-800 overflow-y-auto">
                        <div className="bg-white dark:bg-slate-900 p-8 space-y-6">
                            <h4 className="font-black text-xl text-amber-600 flex items-center gap-3"><Sun size={24} /> الفترة الصباحية</h4>
                            <div className="space-y-3">
                                <label className="text-xs font-bold text-slate-400 flex items-center gap-2"><Users size={14}/> الكاونترات (1-8)</label>
                                {selectedDay.morningShift.positions.map((pos, i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <span className="w-8 h-8 text-xs flex items-center justify-center font-black bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-400">{i + 1}</span>
                                        <input type="text" value={pos} onChange={e => handleInputChange(selectedDay.date, 'morningShift', 'positions', i, e.target.value)} className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800/50 border rounded-lg font-bold outline-none focus:ring-2 focus:ring-amber-500 text-black" />
                                    </div>
                                ))}
                            </div>
                            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                                <label className="text-xs font-bold text-slate-400 flex items-center gap-2"><Truck size={14}/> الشحن</label>
                                {(selectedDay.morningShift.cargo || ['', '']).slice(0, 2).map((pos, i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <span className="w-8 h-8 text-xs flex items-center justify-center font-black bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-400">{i + 1}</span>
                                        <input type="text" value={pos} onChange={e => handleInputChange(selectedDay.date, 'morningShift', 'cargo', i, e.target.value)} className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800/50 border rounded-lg font-bold outline-none focus:ring-2 focus:ring-amber-500 text-black" />
                                    </div>
                                ))}
                            </div>
                        </div>
                        <div className="bg-white dark:bg-slate-900 p-8 space-y-6">
                            <h4 className="font-black text-xl text-indigo-600 flex items-center gap-3"><Moon size={24} /> الفترة المسائية</h4>
                            <div className="space-y-3">
                                <label className="text-xs font-bold text-slate-400 flex items-center gap-2"><Users size={14}/> الكاونترات (1-8)</label>
                                {selectedDay.eveningShift.positions.map((pos, i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <span className="w-8 h-8 text-xs flex items-center justify-center font-black bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-400">{i + 1}</span>
                                        <input type="text" value={pos} onChange={e => handleInputChange(selectedDay.date, 'eveningShift', 'positions', i, e.target.value)} className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800/50 border rounded-lg font-bold outline-none focus:ring-2 focus:ring-indigo-500 text-black" />
                                    </div>
                                ))}
                            </div>
                            <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                                <label className="text-xs font-bold text-slate-400 flex items-center gap-2"><Truck size={14}/> الشحن</label>
                                {(selectedDay.eveningShift.cargo || ['', '']).slice(0, 2).map((pos, i) => (
                                    <div key={i} className="flex items-center gap-3">
                                        <span className="w-8 h-8 text-xs flex items-center justify-center font-black bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-400">{i + 1}</span>
                                        <input type="text" value={pos} onChange={e => handleInputChange(selectedDay.date, 'eveningShift', 'cargo', i, e.target.value)} className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800/50 border rounded-lg font-bold outline-none focus:ring-2 focus:ring-indigo-500 text-black" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};

export default React.memo(MonthlyShiftSchedule);
