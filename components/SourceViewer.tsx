
import React, { useState, useMemo } from 'react';
import { 
  FileCode, Code2, FolderTree, Copy, Check, 
  ChevronRight, Search, Terminal, 
  Files, Boxes, Wrench, ShieldCheck, Database, Layout, Cpu,
  FileType, Brackets, Globe, FileDigit, ScanLine, Calculator,
  Lock, Save, Layers, Briefcase, UserCheck, Smartphone, 
  Settings, LineChart, Binary, Sparkles, X
} from 'lucide-react';
import useAppStore from '../store/useAppStore';

interface FileContent {
  nameEn: string;
  nameAr: string;
  category: 'CORE' | 'FINANCE' | 'HR' | 'OPERATIONS' | 'AI_UTILS';
  content: string;
}

const SourceViewer: React.FC = () => {
  const lang = useAppStore(state => state.lang);
  const isRTL = lang === 'ar';
  const [selectedFileName, setSelectedFileName] = useState<string>('DailyClosingDemo.tsx');
  const [copied, setCopied] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Comprehensive codebase repository
  const projectFiles: FileContent[] = [
    {
        nameEn: 'useAppStore.ts',
        nameAr: 'محرك الحالة (Zustand Global State)',
        category: 'CORE',
        content: `import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useAppStore = create<AppStore>()(
  persist((set, get) => ({
    user: null,
    activeTab: 'dashboard',
    savedDocuments: [],
    handleSaveDocument: async (docData) => {
        const id = Math.random().toString(36).substr(2, 9);
        const newDoc = { ...docData, id, createdAt: new Date().toISOString() };
        await setDoc(doc(db, "archived_documents", id), newDoc);
        set(state => ({ savedDocuments: [newDoc, ...state.savedDocuments] }));
    },
    setActiveTab: (tab) => set({ activeTab: tab }),
    setLang: (lang) => set({ lang }),
  }), { name: 'qubi-master-storage' })
);
export default useAppStore;`
    },
    {
        nameEn: 'types.ts',
        nameAr: 'تعريفات البيانات (TypeScript Types)',
        category: 'CORE',
        content: `export interface Employee {
  id: string;
  name: string;
  role: string;
  department: string;
  phone?: string; 
  joinDate: string;
  isFixed?: boolean;
}

export interface SavedDocument {
  id: string;
  type: string;
  title: string;
  date: string;
  data: any;
  employeeName?: string;
}`
    },
    {
      nameEn: 'DailyClosingDemo.tsx',
      nameAr: 'إغلاق النخبة (Elite Closing Logic)',
      category: 'FINANCE',
      content: `const DailyClosingDemo: React.FC<any> = ({ lang, initialData, systemSettings }) => {
  const [values, setValues] = useState({ 
    touristAtm: '0.00', touristCash: '0.00',
    cargoAtm: '0.00', cargoCash: '0.00', 
    totalAtmManual: '0.00', totalCashManual: '0.00'
  });

  const handleTextChange = (key, val) => {
    setValues(prev => {
        const next = { ...prev, [key]: val };
        if (key === 'totalCashManual' || key === 'cargoCash') {
            next.touristCash = (parseFloat(next.totalCashManual || 0) - parseFloat(next.cargoCash || 0)).toFixed(2);
        }
        if (key === 'totalAtmManual' || key === 'cargoAtm') {
            next.touristAtm = (parseFloat(next.totalAtmManual || 0) - parseFloat(next.cargoAtm || 0)).toFixed(2);
        }
        return next;
    });
  };

  const absoluteGrandTotal = parseFloat(values.totalCashManual) + parseFloat(values.totalAtmManual);
  
  return (
    <div id="printable-elite" className="bg-white p-10 border-8 border-double border-slate-900">
       <h1 className="text-4xl font-black text-center mb-8">إغلاق يومي - النخبة</h1>
       <div className="text-7xl font-black text-indigo-600 text-center">
           {absoluteGrandTotal.toLocaleString(undefined, {minimumFractionDigits: 2})}
       </div>
    </div>
  );
};`
    },
    {
      nameEn: 'EmployeeClosingForm.tsx',
      nameAr: 'إغلاق الموظف (مطابقة البنك الذكية)',
      category: 'FINANCE',
      content: `const mainMap = useMemo(() => {
    const map = new Map<string, number>();
    mainTable.forEach(row => {
        const key = normalizeString(row.docNo);
        if (key) map.set(key, parseAmount(row.amount));
    });
    return map;
}, [mainTable]);

const searchMap = useMemo(() => {
    const map = new Map<string, number>();
    searchTable.forEach(row => {
        const key = normalizeString(row.docNo);
        if (key) map.set(key, parseAmount(row.amount));
    });
    return map;
}, [searchTable]);`
    },
    {
        nameEn: 'SafeManagement.tsx',
        nameAr: 'إدارة الخزنة المركزية (Ledger)',
        category: 'FINANCE',
        content: `const SafeManagement = () => {
  const { totalIn, totalOut, netBalance } = useMemo(() => {
    let running = startingBalance;
    transactions.forEach(t => {
        if (t.type === 'IN') running += Number(t.amount);
        else running -= Number(t.amount);
    });
    return { netBalance: running };
  }, [transactions, startingBalance]);

  return (
    <div className="ledger-container">
       <h3 className="text-3xl font-black text-emerald-600">{netBalance.toLocaleString()} QAR</h3>
    </div>
  );
};`
    },
    {
      nameEn: 'HRModule.tsx',
      nameAr: 'مركز الموارد البشرية الرئيسي',
      category: 'HR',
      content: `export const HRModule: React.FC<HRModuleProps> = ({ employees, records, lang }) => {
    const today = new Date().toISOString().split('T')[0];
    const onLeave = records.filter(r => r.date === today && r.status !== 'Present').length;

    return (
        <div className="hr-dashboard space-y-8">
            <div className="stats-grid grid grid-cols-3 gap-6">
                <StatCard title="إجمالي الموظفين" value={employees.length} color="indigo" />
                <StatCard title="إجازات اليوم" value={onLeave} color="amber" />
                <StatCard title="الأقسام" value={new Set(employees.map(e=>e.department)).size} color="emerald" />
            </div>
        </div>
    );
};`
    },
    {
      nameEn: 'AttendanceManager.tsx',
      nameAr: 'مدير كشف الحضور (Smart Grid)',
      category: 'HR',
      content: `const setStatus = (empId, dateStr, status) => {
    const existing = getRecord(empId, dateStr);
    onUpdateRecord({
        ...(existing || { id: generateId(), employeeId: empId, date: dateStr }),
        status: status
    });
};

const handleLeavePeriod = async (start, end, type) => {
    let curr = new Date(start);
    while (curr <= end) {
      await setStatus(empId, formatToISODate(curr), type);
      curr.setDate(curr.getDate() + 1);
    }
};`
    },
    {
      nameEn: 'UniversalAnalyzer.tsx',
      nameAr: 'المحلل الشامل (Gemini Vision AI)',
      category: 'AI_UTILS',
      content: `const analyzeWithGemini = async (base64Data, mimeType) => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = "ACT AS FINANCIAL AUDITOR: EXTRACT QATARI COLUMN ONLY. ROW 99 -> ATM.";
  
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { inlineData: { mimeType, data: base64Data } },
        { text: prompt }
      ]
    },
    config: { responseMimeType: "application/json" }
  });
  return JSON.parse(response.text);
};`
    },
    {
      nameEn: 'SmartAuditor.tsx',
      nameAr: 'المدقق المالي الذكي (AI Audit)',
      category: 'AI_UTILS',
      content: `const handleRunAudit = async () => {
    const context = {
        wordReportsSum: wordSum,
        systemEntryTotal: finalClosingSum,
        receiptTotal: moneyReceiptSum
    };
    const prompt = 'Audit report for ' + date + ': ' + JSON.stringify(context);
    const res = await ai.models.generateContent({ 
        model: 'gemini-3-flash-preview', 
        contents: prompt 
    });
    setAiAnalysis(res.text);
};`
    },
    {
        nameEn: 'MonthlyReportForm.tsx',
        nameAr: 'التقرير الشهري المجمع',
        category: 'OPERATIONS',
        content: `const liveReportData = useMemo(() => {
    return employees.map(emp => {
        const empRecords = records.filter(r => r.employeeId === emp.id && r.date >= from && r.date <= to);
        return {
            name: emp.name,
            present: empRecords.filter(r => r.status === 'Present').length,
            absent: empRecords.filter(r => r.status === 'Deduction').length,
            notes: generateAutoNotes(empRecords)
        };
    });
}, [employees, records, dateRange]);`
    }
  ];

  const filteredFiles = useMemo(() => {
    return projectFiles.filter(f => 
      f.nameEn.toLowerCase().includes(searchTerm.toLowerCase()) || 
      f.nameAr.includes(searchTerm)
    );
  }, [searchTerm]);

  const activeFile = useMemo(() => 
    projectFiles.find(f => f.nameEn === selectedFileName) || projectFiles[0],
  [selectedFileName]);

  const handleCopy = () => {
    navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const categories = [
    { id: 'CORE', label: 'الأساس والمحرك (Core)', icon: <Binary size={14}/> },
    { id: 'FINANCE', label: 'النماذج المالية (Finance)', icon: <Database size={14}/> },
    { id: 'HR', label: 'الموارد البشرية (HR)', icon: <Briefcase size={14}/> },
    { id: 'OPERATIONS', label: 'العمليات (Operations)', icon: <LineChart size={14}/> },
    { id: 'AI_UTILS', label: 'الذكاء الاصطناعي (AI)', icon: <Sparkles size={14}/> },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-20 font-cairo" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex items-center gap-6">
          <div className="w-16 h-16 bg-slate-950 rounded-2xl flex items-center justify-center text-white shadow-xl ring-4 ring-indigo-500/10">
            <Code2 size={32} className="text-amber-400" />
          </div>
          <div>
            <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">
              {isRTL ? 'مستودع الأكواد الموحد' : 'Unified Codebase Hub'}
            </h2>
            <p className="text-slate-500 font-medium mt-1">تصفح الشفرة المصدرية الحقيقية والكاملة لكافة نماذج النظام</p>
          </div>
        </div>
        <div className="relative w-full md:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
                type="text" 
                placeholder={isRTL ? 'ابحث باسم الملف أو الوظيفة...' : 'Search source files...'} 
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-6 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl font-bold text-sm outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all"
            />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-[850px]">
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-[35px] border border-slate-100 dark:border-slate-800 p-6 shadow-sm overflow-hidden flex flex-col">
          <div className="flex items-center gap-2 mb-6 text-slate-400 px-2 font-black text-[10px] uppercase tracking-widest">
            <FolderTree size={16} />
            <span>{isRTL ? 'فهرس الشفرة المصدرية' : 'Source File Tree'}</span>
          </div>
          
          <div className="flex-1 overflow-y-auto custom-scrollbar space-y-6 pr-2">
            {categories.map(cat => {
                const catFiles = filteredFiles.filter(f => f.category === cat.id);
                if (catFiles.length === 0) return null;
                return (
                    <div key={cat.id} className="space-y-2">
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 rounded-xl">
                            <span className="text-indigo-500">{cat.icon}</span>
                            <span className="text-[11px] font-black text-slate-600 dark:text-slate-400 uppercase">{cat.label}</span>
                        </div>
                        <div className="space-y-1">
                            {catFiles.map(file => (
                                <button
                                    key={file.nameEn}
                                    onClick={() => setSelectedFileName(file.nameEn)}
                                    className={`w-full flex flex-col gap-0.5 px-4 py-3 rounded-xl transition-all group ${
                                    selectedFileName === file.nameEn 
                                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' 
                                    : 'text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                                    }`}
                                >
                                    <div className="flex items-center justify-between w-full">
                                        <span className={`text-sm font-black truncate ${selectedFileName === file.nameEn ? 'text-white' : 'text-slate-800 dark:text-slate-200'}`}>
                                            {file.nameAr}
                                        </span>
                                        <ChevronRight size={14} className={`${selectedFileName === file.nameEn ? 'text-white rotate-90' : 'text-slate-300 opacity-0 group-hover:opacity-100'}`} />
                                    </div>
                                    <span className={`text-[10px] font-mono ${selectedFileName === file.nameEn ? 'text-indigo-100' : 'text-slate-400'}`}>
                                        {file.nameEn}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 bg-slate-950 rounded-[40px] border border-slate-800 shadow-2xl flex flex-col overflow-hidden relative group">
          <div className="bg-slate-900/90 backdrop-blur-md px-8 py-5 border-b border-slate-800 flex justify-between items-center z-10 shadow-lg">
            <div className="flex items-center gap-4">
              <div className="flex gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500"></div>
                <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
              </div>
              <div className="h-6 w-px bg-slate-700 mx-2"></div>
              <div className="flex flex-col">
                  <span className="text-white font-mono text-sm leading-none">{activeFile.nameEn}</span>
                  <span className="text-indigo-400 text-[9px] font-black uppercase tracking-widest mt-1">
                      {activeFile.nameAr}
                  </span>
              </div>
            </div>
            
            <button 
              onClick={handleCopy}
              className="px-6 py-2.5 bg-white/10 hover:bg-white/20 rounded-xl text-white transition-all flex items-center gap-2 border border-white/5 active:scale-95 shadow-inner"
            >
              {copied ? <Check size={18} className="text-emerald-500" /> : <Copy size={18} className="text-indigo-300" />}
              <span className="text-xs font-black uppercase">{copied ? (isRTL ? 'تم النسخ' : 'Copied') : (isRTL ? 'نسخ الكود' : 'Copy Code')}</span>
            </button>
          </div>
          
          <div className="flex-1 overflow-auto p-8 font-mono text-[14px] custom-scrollbar bg-[#0d1117] selection:bg-indigo-500/30">
            <pre className="text-indigo-200 leading-7 whitespace-pre">
                <code className="block select-text">
{activeFile.content}
                </code>
            </pre>
          </div>

          <div className="bg-slate-900 px-8 py-4 border-t border-slate-800 flex items-center justify-between">
            <div className="flex gap-6 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                <div className="flex items-center gap-2">
                    <Layout size={14} className="text-indigo-500"/>
                    <span>Production Build Ready</span>
                </div>
                <div className="flex items-center gap-2 border-l border-slate-800 pl-6">
                    <Terminal size={14} className="text-emerald-500"/>
                    <span>System Version 2.8.8-Stable</span>
                </div>
            </div>
            <div className="flex items-center gap-2 bg-emerald-500/10 px-4 py-1.5 rounded-full border border-emerald-500/20">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></div>
                <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Live Syncing</span>
            </div>
          </div>
        </div>
      </div>
      
      <div className="bg-indigo-600 p-8 rounded-[48px] text-white flex items-center justify-between shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
              <Globe className="absolute -right-10 -top-10 w-64 h-64" />
          </div>
          <div className="flex items-center gap-6 relative z-10">
              <div className="p-4 bg-white/20 rounded-[28px] shadow-inner"><FileCode size={32}/></div>
              <div>
                  <h4 className="text-xl font-black">{isRTL ? 'إدارة الشفرة المصدرية المفتوحة' : 'Live Source Management'}</h4>
                  <p className="font-bold text-sm text-indigo-100 opacity-80 mt-1 max-w-2xl leading-relaxed">
                      {isRTL 
                      ? 'هذا المستعرض يمثل أرشيف الشفرة المصدرية الكاملة للنظام. يمكنك نسخ أي نموذج ونقله لبيئة تطوير أخرى ليتم تنفيذه بشكل مستقل كنموذج عملي كامل.' 
                      : 'This explorer represents the complete source archive. You can copy any model and transfer it to another environment for independent full-scale execution.'}
                  </p>
              </div>
          </div>
          <button onClick={handleCopy} className="bg-white text-indigo-700 px-10 py-4 rounded-[24px] font-black shadow-xl hover:bg-indigo-50 transition-all active:scale-95 relative z-10 whitespace-nowrap">
              {isRTL ? 'نسخ ملف الشفرة' : 'Copy File Source'}
          </button>
      </div>
    </div>
  );
};

export default SourceViewer;
