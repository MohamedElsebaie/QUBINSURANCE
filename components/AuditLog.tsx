import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebaseConfig';
import { collection, query, onSnapshot, orderBy, limit, getDocs, writeBatch, doc, QuerySnapshot, DocumentData } from "firebase/firestore";
import { AuditRecord } from '../types';
// Added ShieldAlert to fix 'Cannot find name ShieldAlert' error
import { History, Search, Filter, ShieldCheck, Save, Trash2, LogIn, FileSearch2, Clock, User, HardDrive, RotateCcw, Loader2, X, AlertTriangle, ShieldAlert } from 'lucide-react';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';

const AuditLog: React.FC = () => {
  const { lang, user } = useAppStore(state => ({ lang: state.lang, user: state.user }));
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isClearing, setIsClearing] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    if (!user || user.isOfflineMode || !auth.currentUser) {
        setIsInitialLoading(false);
        return;
    }

    // Role Guard: Only Admins should listen to audit logs
    if (user.role !== 'Admin') {
        setAccessDenied(true);
        setIsInitialLoading(false);
        return;
    }

    const q = query(collection(db, "system_audit"), orderBy("timestamp", "desc"), limit(100));
    
    const unsubscribe = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
        setLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AuditRecord)));
        setIsInitialLoading(false);
        setAccessDenied(false);
    }, (error) => {
        if (error.code === 'permission-denied') {
            setAccessDenied(true);
            console.warn("Audit Log: Access Denied via Firebase Rules");
        } else {
            console.error("Audit Snapshot Error:", error);
        }
        setIsInitialLoading(false);
    });
    
    return () => unsubscribe();
  }, [user]);

  const handlePerformClear = async () => {
    if (isClearing || !user || user.role !== 'Admin') return;
    
    setShowClearConfirm(false);
    
    if (logs.length === 0) {
        showToast(isRTL ? "⚠️ السجل فارغ بالفعل" : "⚠️ Log is already empty", "info");
        return;
    }

    if (user.isOfflineMode) {
        showToast(isRTL ? "⚠️ لا يمكن مسح السجلات في وضع المعاينة" : "Cannot clear logs in Preview Mode", "error");
        return;
    }

    setIsClearing(true);
    try {
        const snapshot = await getDocs(collection(db, "system_audit"));
        const batch = writeBatch(db);
        snapshot.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        showToast(isRTL ? "✅ تم تصفير سجل العمليات بالكامل" : "✅ Audit log cleared successfully");
    } catch (error) {
        console.error(error);
        showToast(isRTL ? "❌ فشل مسح السجل" : "❌ Failed to clear logs", "error");
    } finally {
        setIsClearing(false);
    }
  };

  const filteredLogs = logs.filter(log => 
    log.details.toLowerCase().includes(searchTerm.toLowerCase()) || 
    log.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.module.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getActionStyle = (action: string) => {
    switch(action) {
        case 'SAVE': return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30';
        case 'DELETE': return 'bg-rose-100 text-rose-700 dark:bg-rose-900/30';
        case 'ANALYSIS': return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30';
        case 'LOGIN': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30';
        default: return 'bg-slate-100 text-slate-700 dark:bg-slate-800';
    }
  };

  const getActionIcon = (action: string) => {
    switch(action) {
        case 'SAVE': return <Save size={14} />;
        case 'DELETE': return <Trash2 size={14} />;
        case 'ANALYSIS': return <FileSearch2 size={14} />;
        case 'LOGIN': return <LogIn size={14} />;
        default: return <ShieldCheck size={14} />;
    }
  };

  if (!user) return null;

  if (accessDenied) {
      return (
          <div className="flex flex-col items-center justify-center h-[500px] text-center p-10 bg-white dark:bg-slate-900 rounded-[40px] border-2 border-dashed border-slate-200">
              <ShieldAlert size={64} className="text-rose-500 mb-6 opacity-20" />
              <h2 className="text-2xl font-black text-slate-800 dark:text-white mb-2">{isRTL ? 'دخول غير مصرح' : 'Access Denied'}</h2>
              <p className="text-slate-500 font-bold max-w-sm">{isRTL ? 'عذراً، هذه الوحدة مخصصة لمدراء النظام فقط لمراجعة سجلات الرقابة.' : 'Sorry, this module is restricted to Administrators for compliance monitoring.'}</p>
          </div>
      );
  }

  return (
    <div className="space-y-6 animate-fade-in pb-20">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
                <h2 className="text-3xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                    <History size={32} className="text-indigo-600" />
                    {isRTL ? 'سجل الرقابة والنظام' : 'System Audit Log'}
                </h2>
                <p className="text-slate-500 font-medium">{isRTL ? 'تتبع كامل لكافة العمليات الحساسة في النظام' : 'Immutable tracking of sensitive system operations'}</p>
            </div>
            
            <div className="flex items-center gap-3 w-full md:w-auto">
                <div className="relative flex-1 md:w-80">
                    <Search className={`absolute top-1/2 -translate-y-1/2 text-slate-400 ${isRTL ? 'right-4' : 'left-4'}`} size={18} />
                    <input 
                        type="text" 
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        placeholder={isRTL ? "بحث في السجلات..." : "Search logs..."}
                        className={`w-full ${isRTL ? 'pr-11' : 'pl-11'} py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl outline-none focus:ring-4 focus:ring-indigo-500/10 font-bold`}
                    />
                </div>
                <button 
                    onClick={() => setShowClearConfirm(true)}
                    disabled={isClearing || user.isOfflineMode}
                    className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-black transition-all border shadow-lg active:scale-95 ${
                        isClearing || user.isOfflineMode
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' 
                        : 'bg-rose-600 text-white border-rose-500 hover:bg-rose-700 shadow-rose-200'
                    }`}
                >
                    {isClearing ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                    <span>{isRTL ? 'تفريغ السجل' : 'Clear All Logs'}</span>
                </button>
            </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-[32px] shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-sm text-center border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px] font-black tracking-widest border-b border-slate-200 dark:border-slate-700">
                        <tr>
                            <th className="p-5">{isRTL ? 'الوقت' : 'Timestamp'}</th>
                            <th className="p-5">{isRTL ? 'المستخدم' : 'User'}</th>
                            <th className="p-5">{isRTL ? 'النوع' : 'Action'}</th>
                            <th className="p-5">{isRTL ? 'الوحدة' : 'Module'}</th>
                            <th className="p-5 text-right">{isRTL ? 'التفاصيل' : 'Operation Details'}</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {isInitialLoading ? (
                            <tr><td colSpan={5} className="p-20 text-center"><Loader2 size={40} className="animate-spin text-indigo-500 mx-auto" /></td></tr>
                        ) : filteredLogs.length > 0 ? filteredLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group">
                                <td className="p-5 font-sans font-bold text-slate-400">
                                    <div className="flex items-center gap-2 justify-center">
                                        <Clock size={14} />
                                        {new Date(log.timestamp).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', {hour: '2-digit', minute:'2-digit', second: '2-digit', day: '2-digit', month: '2-digit'})}
                                    </div>
                                </td>
                                <td className="p-5">
                                    <div className="flex items-center gap-2 justify-center font-black text-slate-700 dark:text-slate-200">
                                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-indigo-500">
                                            <User size={14} />
                                        </div>
                                        {log.userName}
                                    </div>
                                </td>
                                <td className="p-5">
                                    <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[10px] font-black uppercase ${getActionStyle(log.action)}`}>
                                        {getActionIcon(log.action)}
                                        {log.action}
                                    </div>
                                </td>
                                <td className="p-5">
                                    <div className="flex items-center gap-2 justify-center font-bold text-slate-500">
                                        <HardDrive size={14} />
                                        {log.module}
                                    </div>
                                </td>
                                <td className="p-5 text-right font-bold text-slate-800 dark:text-slate-300">
                                    {log.details}
                                </td>
                            </tr>
                        )) : (
                            <tr><td colSpan={5} className="p-20 text-center text-slate-400 font-bold">
                                {isRTL ? 'لا توجد سجلات للعرض حالياً' : 'No logs to display'}
                            </td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>

        {showClearConfirm && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
                <div className="bg-white dark:bg-slate-900 rounded-[40px] shadow-2xl w-full max-sm:w-full max-w-sm p-10 text-center border border-slate-200 animate-in zoom-in-95">
                    <div className="w-24 h-24 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-8 shadow-inner">
                        <AlertTriangle size={48} />
                    </div>
                    <h3 className="text-3xl font-black text-slate-800 dark:text-white mb-4">تفريغ السجل؟</h3>
                    <p className="text-slate-500 font-medium mb-10 leading-relaxed">
                        سيتم حذف كافة سجلات الرقابة والعمليات نهائياً. <span className="text-rose-600 font-black">لا يمكن التراجع.</span>
                    </p>
                    <div className="flex gap-4">
                        <button onClick={() => setShowClearConfirm(false)} className="flex-1 py-4 text-slate-600 bg-slate-100 rounded-2xl font-black transition-colors">إلغاء</button>
                        <button onClick={handlePerformClear} className="flex-1 py-4 text-white bg-rose-600 hover:bg-rose-700 rounded-2xl font-black shadow-lg active:scale-95 transition-all">تأكيد</button>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
};

export default AuditLog;