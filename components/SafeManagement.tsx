
import React, { useState, useEffect, useMemo } from 'react';
import { SafeTransaction, SavedDocument, SystemSettings, Employee, UserAccount } from '../types';
import { translations } from '../utils/translations';
import { 
    Vault, Banknote, Plus, 
    Printer, Save, Trash2, 
    X, Search, Edit2, RotateCcw, Loader2, Calculator, FileSpreadsheet, FileDown
} from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { exportToExcel } from '../utils/excelHelper';
import { useToast } from './ToastProvider';
import { db, auth } from '../firebaseConfig';
import { collection, onSnapshot, query, orderBy, setDoc, doc, deleteDoc, writeBatch, QuerySnapshot, DocumentData, getDocs } from "firebase/firestore";

interface SafeManagementProps {
  lang: 'en' | 'ar';
  systemSettings: SystemSettings;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  employees: Employee[];
  user: UserAccount;
}

const SafeManagement: React.FC<SafeManagementProps> = ({ lang, systemSettings, onSaveDocument, initialData, employees, user }) => {
  const isRTL = lang === 'ar';
  const t = translations[lang].safe;
  const { showToast } = useToast();

  const [transactions, setTransactions] = useState<SafeTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBaseModal, setShowBaseModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [startingBalance, setStartingBalance] = useState(50000); 
  const [newBaseValue, setNewBaseValue] = useState('50000');

  useEffect(() => {
    if (user.isOfflineMode || !auth.currentUser) return;

    const q = query(collection(db, "safe_transactions"), orderBy("date", "asc"));
    const unsubTrans = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
        const fetched = snapshot.docs.map(d => ({ 
            ...d.data(), 
            id: d.id // Ensure ID comes from Firestore Doc ID
        } as SafeTransaction));
        setTransactions(fetched);
    }, (error) => {
        console.error("Safe Transactions Error:", error);
    });

    const unsubSettings = onSnapshot(doc(db, "system", "safe_settings"), (s) => {
        if (s.exists()) {
            const data = s.data();
            const base = (data as any).startingBalance || 50000;
            setStartingBalance(base);
            setNewBaseValue(String(base));
        }
    }, (error) => {
        console.error("Safe Settings Error:", error);
    });

    return () => { unsubTrans(); unsubSettings(); };
  }, [user.isOfflineMode]);

  const { totalIn, totalOut, netBalance, historyWithBalance } = useMemo(() => {
    let running = startingBalance;
    let tIn = 0;
    let tOut = 0;
    const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
    const history = sorted.map(t => {
        const amt = Number(t.amount) || 0;
        if (t.type === 'IN') {
            tIn += amt;
            running += amt;
        } else {
            tOut += amt;
            running -= amt;
        }
        return { ...t, runningBalance: running };
    });
    return { 
        totalIn: tIn, 
        totalOut: tOut, 
        netBalance: running,
        historyWithBalance: [...history].reverse()
    };
  }, [transactions, startingBalance]);

  const [formData, setFormData] = useState<Partial<SafeTransaction>>({
    date: new Date().toISOString().split('T')[0],
    type: 'IN',
    category: 'العهدة الأساسية',
    description: '',
    reference: '',
    amount: 0,
    recordedBy: systemSettings.defaultManagerName
  });

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.amount || !formData.description) return;
    
    // Generate ID locally
    const newId = Math.random().toString(36).substr(2, 9);

    const newTx: SafeTransaction = {
        id: newId,
        date: formData.date || '',
        type: formData.type || 'IN',
        category: formData.category || '',
        description: formData.description || '',
        reference: formData.reference || '',
        amount: Number(formData.amount),
        recordedBy: formData.recordedBy || ''
    };

    setTransactions(prev => [...prev, newTx]);
    setShowAddModal(false);
    setFormData(prev => ({ ...prev, amount: 0, description: '', reference: '' }));

    if (!user.isOfflineMode) {
        setIsLoading(true);
        try {
            await setDoc(doc(db, "safe_transactions", newId), { ...newTx, createdAt: new Date().toISOString() });
            showToast(isRTL ? "✅ تم حفظ الحركة" : "✅ Saved");
        } catch (err) {
            console.error("Cloud Error", err);
            showToast("Cloud Error", "error");
        } finally {
            setIsLoading(false);
        }
    } else {
        showToast(isRTL ? "⚠️ تم الحفظ محلياً" : "⚠️ Saved locally");
    }
  };

  const handleUpdateStartingBalance = async (e: React.FormEvent) => {
      e.preventDefault();
      const val = parseFloat(newBaseValue);
      if (isNaN(val)) return;

      setStartingBalance(val);
      setShowBaseModal(false);

      if (!user.isOfflineMode) {
          setIsLoading(true);
          try {
              await setDoc(doc(db, "system", "safe_settings"), {
                  startingBalance: val,
                  updatedAt: new Date().toISOString()
              }, { merge: true });
              showToast(isRTL ? "✅ تم تحديث الرصيد الافتتاحي" : "✅ Base updated");
          } catch (err) {
              showToast("Error", "error");
          } finally {
              setIsLoading(false);
          }
      }
  };

  const performDeleteRow = async (id: string) => {
    if (window.confirm(isRTL ? "هل أنت متأكد من حذف هذه الحركة؟" : "Delete this transaction?")) {
        // Optimistic update
        setTransactions(prev => prev.filter(t => t.id !== id));
        
        if (!user.isOfflineMode) {
            try {
                await deleteDoc(doc(db, "safe_transactions", id));
                showToast(isRTL ? "✅ تم الحذف" : "✅ Deleted");
            } catch (error) {
                console.error("Delete Error", error);
                showToast(isRTL ? "فشل الحذف من السحابة" : "Cloud delete failed", "error");
            }
        }
    }
  };

  const performClearAll = async () => {
      if (transactions.length === 0) return;
      
      // Optimistic Clear
      setTransactions([]);
      setShowClearConfirm(false);

      if (!user.isOfflineMode) {
          setIsLoading(true);
          try {
              // Delete in batches of 500 (Firestore limit)
              const q = query(collection(db, "safe_transactions"));
              const snapshot = await getDocs(q);
              
              const batch = writeBatch(db);
              snapshot.docs.forEach((doc) => {
                  batch.delete(doc.ref);
              });
              
              await batch.commit();
              showToast(isRTL ? "✅ تم مسح السجل بالكامل" : "✅ Ledger cleared");
          } catch (error) {
              console.error("Batch Delete Error", error);
              showToast("Error clearing data", "error");
          } finally {
              setIsLoading(false);
          }
      } else {
          showToast(isRTL ? "تم المسح محلياً" : "Cleared locally");
      }
  };

  const filteredHistory = useMemo(() => {
      return historyWithBalance.filter(t => 
        t.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
        (t.reference && t.reference.toLowerCase().includes(searchTerm.toLowerCase()))
      );
  }, [historyWithBalance, searchTerm]);

  const handleExportExcelLocal = () => {
    exportToExcel('printable-safe-report', `Safe_Ledger_${new Date().toISOString().split('T')[0]}`);
    showToast(isRTL ? '✅ تم تصدير الإكسل' : '✅ Excel exported');
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Header Section */}
      <div className="bg-slate-900 text-white p-8 rounded-[40px] shadow-2xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-6">
                <div className="w-20 h-20 bg-amber-500 rounded-[28px] flex items-center justify-center shadow-xl">
                    <Vault size={40} className="text-white" />
                </div>
                <div>
                    <h2 className="text-3xl font-black tracking-tight text-white">{t.title}</h2>
                    <p className="text-slate-400 font-medium">{t.subtitle}</p>
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
                <button onClick={() => setShowClearConfirm(true)} className="bg-rose-500/20 hover:bg-rose-600 text-rose-200 hover:text-white px-4 py-3.5 rounded-2xl font-black flex items-center gap-2 transition-all border border-rose-500/30">
                    <Trash2 size={20} />
                </button>
                <button onClick={handleExportExcelLocal} className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3.5 rounded-2xl font-black flex items-center gap-2 shadow-xl transition-all">
                    <FileSpreadsheet size={20} />
                    <span>حفظ Excel</span>
                </button>
                <button onClick={() => printElement('printable-safe-report', 'landscape')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3.5 rounded-2xl font-black flex items-center gap-2 shadow-xl transition-all">
                    <FileDown size={20} />
                    <span>حفظ PDF</span>
                </button>
                <button onClick={() => setShowAddModal(true)} className="bg-white text-slate-900 px-8 py-3.5 rounded-2xl font-black flex items-center gap-2 shadow-xl hover:scale-105 transition-all">
                    <Plus size={20} />
                    <span>{t.newEntry}</span>
                </button>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col gap-4 group">
            <div className="flex justify-between items-center">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t.mainBalance}</span>
                <button onClick={() => setShowBaseModal(true)} className="p-2 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 text-indigo-500 rounded-lg transition-colors opacity-100 group-hover:opacity-100"><Edit2 size={16}/></button>
            </div>
            <div className="flex items-end gap-2">
                <h3 className="text-3xl font-black font-sans text-slate-800 dark:text-white">{startingBalance.toLocaleString()}</h3>
                <span className="text-xs font-bold text-slate-400 mb-1">QAR</span>
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col gap-4">
            <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">{t.totalInflows}</span>
            <div className="flex items-end gap-2"><h3 className="text-3xl font-black font-sans text-emerald-600">+{totalIn.toLocaleString()}</h3><span className="text-xs font-bold text-slate-400 mb-1">QAR</span></div>
          </div>
          <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col gap-4">
            <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest">{t.totalOutflows}</span>
            <div className="flex items-end gap-2"><h3 className="text-3xl font-black font-sans text-rose-600">-{totalOut.toLocaleString()}</h3><span className="text-xs font-bold text-slate-400 mb-1">QAR</span></div>
          </div>
          <div className="bg-indigo-600 p-6 rounded-[32px] shadow-xl flex flex-col gap-4">
            <span className="text-[10px] font-black text-indigo-100 uppercase tracking-widest">{t.netBalance}</span>
            <div className="flex items-end gap-2 text-white"><h3 className="text-4xl font-black font-sans">{netBalance.toLocaleString()}</h3><span className="text-xs font-bold opacity-60 mb-1">QAR</span></div>
          </div>
      </div>

      <div id="printable-safe-report" className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden min-h-[500px]">
        <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border-b flex flex-col md:flex-row justify-between items-center gap-4">
            <h3 className="font-black text-slate-800 dark:text-white">{isRTL ? 'كشف حركات الخزنة' : 'Safe Ledger'}</h3>
            <div className="relative w-full md:w-80">
                <Search className={`absolute top-1/2 -translate-y-1/2 text-slate-400 ${isRTL ? 'right-4' : 'left-4'}`} size={16} />
                <input 
                    type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                    placeholder={isRTL ? "بحث..." : "Search..."} 
                    className="w-full pr-10 pl-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
            </div>
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-sm text-center border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 uppercase text-[10px] font-black border-b">
                    <tr><th className="p-5">{t.date}</th><th className="p-5">{t.type}</th><th className="p-5 text-right">{t.description}</th><th className="p-5">{t.ref}</th><th className="p-5">{t.amount}</th><th className="p-5 bg-indigo-50/50 dark:bg-indigo-900/10 text-indigo-700 font-black">{t.runningBalance}</th><th className="p-5 print:hidden"></th></tr>
                </thead>
                <tbody className="divide-y">
                    {filteredHistory.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="p-5 font-sans font-bold text-slate-400">{row.date}</td>
                            <td className="p-5"><span className={`px-3 py-1 rounded-lg text-[10px] font-black ${row.type === 'IN' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{row.type === 'IN' ? t.in : t.out}</span></td>
                            <td className="p-5 text-right font-black text-slate-700 dark:text-slate-200">{row.description}</td>
                            <td className="p-5 font-mono text-xs text-slate-400">#{row.reference}</td>
                            <td className={`p-5 font-black text-lg font-sans ${row.type === 'IN' ? 'text-emerald-600' : 'text-rose-600'}`}>{row.amount.toLocaleString()}</td>
                            <td className="p-5 font-black text-lg font-sans bg-indigo-50/20 text-indigo-800 dark:text-indigo-300">{row.runningBalance.toLocaleString()}</td>
                            <td className="p-5 print:hidden">
                                <button onClick={() => performDeleteRow(row.id)} className="p-2 text-slate-300 hover:text-rose-600 rounded-full hover:bg-rose-50 transition-colors">
                                    <Trash2 size={18} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[1000] flex items-center justify-center p-4">
           <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-[40px] shadow-2xl overflow-hidden border border-slate-200">
              <div className="bg-slate-900 p-8 text-white flex justify-between items-center"><h3 className="font-black text-2xl">{t.newEntry}</h3><button onClick={() => setShowAddModal(false)}><X size={28} /></button></div>
              <form onSubmit={handleAddTransaction} className="p-10 space-y-6">
                <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-1"><label className="text-xs font-black text-slate-400">التاريخ</label><input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800 border rounded-2xl font-bold" required /></div>
                    <div className="space-y-1"><label className="text-xs font-black text-slate-400">النوع</label><select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})} className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800 border rounded-2xl font-bold"><option value="IN">توريد (IN)</option><option value="OUT">صرف (OUT)</option></select></div>
                </div>
                <div className="space-y-1"><label className="text-xs font-black text-slate-400">المبلغ</label><input type="number" step="0.01" value={formData.amount} onChange={e => setFormData({...formData, amount: parseFloat(e.target.value)})} className="w-full px-5 py-3.5 bg-emerald-50 border-2 border-emerald-100 rounded-2xl font-black text-2xl text-emerald-700" required /></div>
                <div className="space-y-1"><label className="text-xs font-black text-slate-400">البيان</label><input type="text" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full px-5 py-3.5 bg-slate-50 border rounded-2xl font-bold" placeholder="..." required /></div>
                <div className="flex gap-4 pt-6"><button type="button" onClick={() => setShowAddModal(false)} className="flex-1 py-4 bg-slate-100 rounded-2xl font-bold">إلغاء</button><button type="submit" className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl">حفظ الحركة</button></div>
              </form>
           </div>
        </div>
      )}

      {showBaseModal && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[1000] flex items-center justify-center p-4">
           <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[32px] shadow-2xl border border-slate-200 overflow-hidden">
              <div className="bg-slate-800 p-6 text-white flex justify-between items-center"><h3 className="font-bold">{t.editBase}</h3><button onClick={() => setShowBaseModal(false)}><X size={20} /></button></div>
              <form onSubmit={handleUpdateStartingBalance} className="p-8 space-y-6">
                 <div className="space-y-1"><label className="text-xs font-bold text-slate-400">الرصيد الافتتاحي الجديد</label><input type="number" value={newBaseValue} onChange={e => setNewBaseValue(e.target.value)} className="w-full px-5 py-3 bg-slate-50 dark:bg-slate-800 border rounded-xl font-black text-xl" required /></div>
                 <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-lg">حفظ الأساس</button>
              </form>
           </div>
        </div>
      )}

      {showClearConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center border border-slate-200 animate-in zoom-in-95">
             <div className="w-20 h-20 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-6"><Trash2 size={48} /></div>
             <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">مسح سجل الخزنة؟</h3>
             <p className="text-sm text-slate-500 mb-8">سيتم حذف جميع الحركات المسجلة نهائياً.</p>
             <div className="flex gap-3">
               <button type="button" onClick={() => setShowClearConfirm(false)} className="flex-1 py-3 text-sm font-bold text-slate-600 bg-slate-100 rounded-xl">إلغاء</button>
               <button type="button" onClick={performClearAll} className="flex-1 py-3 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-lg shadow-rose-200">تأكيد المسح</button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SafeManagement;
