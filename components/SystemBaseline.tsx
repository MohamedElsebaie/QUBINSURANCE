
import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../firebaseConfig';
import { collection, onSnapshot, query, limit, orderBy, addDoc, QuerySnapshot, DocumentData } from "firebase/firestore";
import { 
    Activity, Database, Cpu, ShieldCheck, RefreshCw, 
    AlertCircle, CheckCircle2, History, Anchor, Wifi, 
    Save, HardDrive, Clock, ShieldAlert, Award, Loader2,
    GitCommitVertical, ArrowRight, X, GitCompareArrows
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { UserAccount, BaselineSnapshot, SystemSettings } from '../types';
import { safeStringify } from '../services/geminiService';

const HealthCard = ({ icon: Icon, title, status, subtext, color }: any) => (
  <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col gap-4 group hover:shadow-md transition-all">
    <div className="flex justify-between items-start">
        <div className={`p-3 rounded-2xl ${color} bg-opacity-10 text-opacity-100 group-hover:scale-110 transition-transform`}>
            <Icon size={24} />
        </div>
        <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
          status === 'Active' || status === 'Online' 
            ? 'bg-emerald-100 text-emerald-700' 
            : status.includes('Connecting') || status.includes('Preview')
              ? 'bg-amber-100 text-amber-700 animate-pulse'
              : 'bg-rose-100 text-rose-700 animate-pulse'
        }`}>
            {status}
        </div>
    </div>
    <div>
        <h4 className="font-black text-slate-800 dark:text-white text-lg">{title}</h4>
        <p className="text-slate-500 text-xs font-bold mt-1">{subtext}</p>
    </div>
  </div>
);

const DiffItem = ({ label, valA, valB }: { label: string, valA: any, valB: any }) => {
    const areDifferent = safeStringify(valA) !== safeStringify(valB);
    return (
        <div className={`p-3 rounded-xl border-2 ${areDifferent ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-100'}`}>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
            <div className="flex items-center justify-between font-mono font-bold text-sm">
                <span className="text-rose-600">{valB}</span>
                <ArrowRight size={14} className="text-slate-300 mx-2" />
                <span className="text-emerald-600">{valA}</span>
            </div>
        </div>
    );
};

interface SystemBaselineProps {
  lang: 'en' | 'ar';
  user: UserAccount;
  systemSettings: SystemSettings;
}

const SystemBaseline: React.FC<SystemBaselineProps> = ({ lang, user, systemSettings }) => {
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const [dbStatus, setDbStatus] = useState(isRTL ? 'جاري الاتصال...' : 'Connecting...');
  const [dataCount, setDataCount] = useState(0);
  const [employeeCount, setEmployeeCount] = useState(0);
  const [baselines, setBaselines] = useState<BaselineSnapshot[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  
  // New state for advanced features
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [comparisonIds, setComparisonIds] = useState<string[]>([]);

  useEffect(() => {
    if (user?.isOfflineMode) {
        setDbStatus(isRTL ? 'Offline (Preview)' : 'Offline (Preview)');
        return;
    }
    
    const unsubDocs = onSnapshot(collection(db, "archived_documents"), { includeMetadataChanges: true }, (s: QuerySnapshot<DocumentData>) => {
        setDbStatus(s.metadata.fromCache ? (isRTL ? 'Offline (Cache)' : 'Offline (Cache)') : 'Active');
        setDataCount(s.size);
    }, (err: any) => { if (err.code === 'permission-denied') setDbStatus('Unauthorized'); else setDbStatus('Offline (Error)'); });

    const unsubEmps = onSnapshot(collection(db, "employees"), (s: QuerySnapshot<DocumentData>) => setEmployeeCount(s.size), err => {});

    const q = query(collection(db, "system_baselines"), orderBy("timestamp", "desc"), limit(10));
    const unsubBaselines = onSnapshot(q, (s: QuerySnapshot<DocumentData>) => {
        setBaselines(s.docs.map(d => ({ id: d.id, ...d.data() } as BaselineSnapshot)));
    }, err => {});

    return () => { unsubDocs(); unsubEmps(); unsubBaselines(); };
  }, [isRTL, user?.isOfflineMode]);

  const handleCreateBaseline = async () => {
    if (user.isOfflineMode) {
      showToast(isRTL ? "⚠️ لا يمكن الحفظ في وضع المعاينة" : "⚠️ Cannot save in Preview Mode", "info");
      return;
    }
    
    setIsSaving(true);
    try {
        const snapshot: Omit<BaselineSnapshot, 'id'> = {
            timestamp: new Date().toISOString(),
            version: "2.8.8",
            createdBy: { uid: user.uid, name: user.displayName },
            creationType: 'MANUAL',
            reason: reason,
            data: {
                docCount: dataCount,
                empCount: employeeCount,
                financials: { safeBalance: 125000, excessCustodyBalance: 15000 }, // Simulated data
                settingsSnapshot: {
                    companyNameAr: systemSettings.companyNameAr,
                    branchNameAr: systemSettings.branchNameAr,
                    defaultManagerName: systemSettings.defaultManagerName
                }
            }
        };
        await addDoc(collection(db, "system_baselines"), snapshot);
        showToast(isRTL ? "✅ تم تثبيت نقطة استقرار جديدة" : "New baseline committed", "success");
        setIsModalOpen(false);
        setReason('');
    } catch (e) {
        console.error("Baseline Commit Failed:", e);
        showToast(isRTL ? "❌ فشل التثبيت" : "Commit failed", "error");
    } finally {
        setIsSaving(false);
    }
  };

  const handleToggleComparison = (id: string) => {
      setComparisonIds(prev => {
          if (prev.includes(id)) return prev.filter(i => i !== id);
          if (prev.length >= 2) return [prev[1], id]; // Keep last and add new
          return [...prev, id];
      });
  };

  const comparisonSnapshots = useMemo(() => {
    if (comparisonIds.length !== 2) return null;
    const [idA, idB] = comparisonIds;
    const snapA = baselines.find(b => b.id === idA);
    const snapB = baselines.find(b => b.id === idB);
    if (!snapA || !snapB) return null;
    // A is newer, B is older
    return snapA.timestamp > snapB.timestamp ? { newer: snapA, older: snapB } : { newer: snapB, older: snapA };
  }, [comparisonIds, baselines]);

  return (
    <div className="space-y-8 animate-fade-in pb-20" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="bg-gradient-to-r from-slate-900 to-indigo-950 p-10 rounded-[50px] text-white relative overflow-hidden shadow-2xl border-b-8 border-indigo-500/20">
            <div className="relative z-10 flex flex-col lg:flex-row justify-between items-center gap-8">
                <div className="flex items-center gap-6">
                    <div className="w-24 h-24 bg-white/10 backdrop-blur-xl rounded-[35px] flex items-center justify-center border border-white/20 shadow-2xl rotate-3">
                        <Anchor size={48} className="text-indigo-400" />
                    </div>
                    <div className="space-y-1">
                        <h2 className="text-4xl font-black tracking-tighter">{isRTL ? 'النقطة الثابتة للنظام' : 'System Fixed Point'}</h2>
                        <p className="text-indigo-200/60 font-medium text-lg italic">{isRTL ? 'المرجع التقني للاستقرار وضمان استمرارية العمل' : 'Technical Reference for Stability & Continuity'}</p>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <button onClick={() => setIsModalOpen(true)} className="bg-indigo-600 hover:bg-indigo-500 text-white px-10 py-4 rounded-[24px] font-black text-lg flex items-center gap-3 shadow-xl shadow-indigo-600/30 transition-all active:scale-95 disabled:opacity-50">
                        <ShieldCheck size={24} />
                        <span>{isRTL ? 'تثبيت النقطة الحالية' : 'Commit Current Point'}</span>
                    </button>
                </div>
            </div>
            <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-indigo-500/10 rounded-full blur-[100px]"></div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <HealthCard icon={Database} title="Cloud Engine" status={dbStatus} subtext={`${dataCount} documents`} color="text-indigo-600 bg-indigo-600" />
            <HealthCard icon={Cpu} title="AI Cognition" status="Active" subtext="Gemini-3-Flash" color="text-violet-600 bg-violet-600" />
            <HealthCard icon={Wifi} title="Connectivity" status={navigator.onLine ? 'Online' : 'Offline'} subtext={navigator.onLine ? 'Network Verified' : 'Local Cache'} color="text-sky-600 bg-sky-600" />
            <HealthCard icon={ShieldCheck} title="Integrity" status="Secure" subtext="V2.8.8 Build" color="text-emerald-600 bg-emerald-600" />
        </div>

        {comparisonSnapshots && (
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-2xl animate-in fade-in zoom-in-95">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-3"><GitCompareArrows size={24} className="text-indigo-500" /> {isRTL ? 'مقارنة النقاط الثابتة' : 'Baseline Comparison'}</h3>
                    <button onClick={() => setComparisonIds([])}><X size={20} /></button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <DiffItem label="Document Count" valA={comparisonSnapshots.newer.data.docCount} valB={comparisonSnapshots.older.data.docCount} />
                    <DiffItem label="Employee Count" valA={comparisonSnapshots.newer.data.empCount} valB={comparisonSnapshots.older.data.empCount} />
                    <DiffItem label="System Version" valA={comparisonSnapshots.newer.version} valB={comparisonSnapshots.older.version} />
                </div>
                <div className="mt-4 text-xs font-bold text-slate-400 text-center">
                    {isRTL ? 'مقارنة بين النقطة الأحدث بتاريخ' : 'Comparing newer point from'} {new Date(comparisonSnapshots.newer.timestamp).toLocaleDateString()} {isRTL ? 'والأقدم بتاريخ' : 'vs older from'} {new Date(comparisonSnapshots.older.timestamp).toLocaleDateString()}
                </div>
            </div>
        )}

        <div className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden min-h-[400px]">
          <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <h3 className="font-black text-slate-800 dark:text-white flex items-center gap-3"><History size={20} className="text-indigo-500" /> {isRTL ? 'السجل الزمني للنقاط الثابتة' : 'Baseline History Timeline'}</h3>
              <p className="text-xs font-bold text-slate-400">{isRTL ? 'اختر نقطتين للمقارنة' : 'Select two points to compare'}</p>
          </div>
          <div className="p-8">
              {baselines.map((bl, index) => (
                  <div key={bl.id} className="flex gap-6 group">
                      <div className="flex flex-col items-center">
                          <div className="w-8 h-8 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center border-4 border-white dark:border-slate-900 ring-4 ring-slate-200 dark:ring-slate-700">
                             <GitCommitVertical size={16} className="text-slate-400" />
                          </div>
                          {index < baselines.length - 1 && <div className="w-1 flex-1 bg-slate-200 dark:bg-slate-700 my-2 rounded-full"></div>}
                      </div>
                      <div className="pb-10 flex-1">
                          <div className="flex justify-between items-start">
                              <div>
                                  <p className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">{new Date(bl.timestamp).toLocaleString(isRTL ? 'ar-EG' : 'en-GB')}</p>
                                  <p className="font-black text-lg text-slate-800 dark:text-white mt-1">{isRTL ? 'نقطة استقرار يدوية' : 'Manual Stability Point'}</p>
                                  <p className="text-sm text-slate-500 font-medium italic mt-2 max-w-lg">"{bl.reason}"</p>
                                  <div className="mt-4 flex items-center gap-4 text-xs font-bold text-slate-400">
                                      <span><span className="font-sans">{bl.data.docCount}</span> {isRTL ? 'مستند' : 'Docs'}</span>
                                      <span><span className="font-sans">{bl.data.empCount}</span> {isRTL ? 'موظف' : 'Emps'}</span>
                                      <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-mono">{bl.version}</span>
                                  </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                                  <input type="checkbox" checked={comparisonIds.includes(bl.id)} onChange={() => handleToggleComparison(bl.id)} className="w-5 h-5 accent-indigo-600" />
                                  <span className="text-[10px] font-black text-slate-400 uppercase hidden lg:inline">{isRTL ? 'قارن' : 'Compare'}</span>
                                </label>
                              </div>
                          </div>
                      </div>
                  </div>
              ))}
          </div>
        </div>

        {isModalOpen && (
            <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[1000] flex items-center justify-center p-4 animate-in fade-in">
              <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-[40px] shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
                  <div className="p-8 bg-slate-900 text-white flex justify-between items-center">
                      <div className="flex items-center gap-4">
                          <ShieldCheck size={28} className="text-indigo-400" />
                          <h3 className="text-2xl font-black">{isRTL ? 'تأكيد تثبيت نقطة جديدة' : 'Confirm New Baseline'}</h3>
                      </div>
                      <button onClick={() => setIsModalOpen(false)}><X size={28} /></button>
                  </div>
                  <div className="p-10 space-y-6">
                      <div className="grid grid-cols-3 gap-4 text-center">
                          <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl"><p className="text-xs font-bold text-slate-400">المستندات</p><p className="text-2xl font-black">{dataCount}</p></div>
                          <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl"><p className="text-xs font-bold text-slate-400">الموظفين</p><p className="text-2xl font-black">{employeeCount}</p></div>
                          <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl"><p className="text-xs font-bold text-slate-400">الإصدار</p><p className="text-2xl font-black">2.8.8</p></div>
                      </div>
                      <div className="space-y-2">
                          <label className="text-xs font-black text-slate-400 uppercase px-1">{isRTL ? 'سبب التثبيت (مطلوب)' : 'Reason for Commit (Required)'}</label>
                          <textarea 
                            value={reason}
                            onChange={e => setReason(e.target.value)}
                            placeholder={isRTL ? 'مثال: قبل التحديث الشهري للبيانات المالية...' : 'e.g., Before monthly financial data update...'}
                            className="w-full h-24 p-4 bg-slate-50 dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-2xl font-bold outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all resize-none"
                            required
                          />
                      </div>
                      <div className="flex gap-4 pt-4">
                          <button onClick={() => setIsModalOpen(false)} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold">إلغاء</button>
                          <button onClick={handleCreateBaseline} disabled={isSaving || !reason.trim()} className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl flex items-center justify-center gap-3 active:scale-95 transition-all disabled:opacity-50">
                              {isSaving ? <Loader2 className="animate-spin" /> : <Save />}
                              {isRTL ? 'تأكيد وحفظ النقطة' : 'Confirm & Commit Point'}
                          </button>
                      </div>
                  </div>
              </div>
            </div>
        )}
    </div>
  );
};

export default SystemBaseline;
