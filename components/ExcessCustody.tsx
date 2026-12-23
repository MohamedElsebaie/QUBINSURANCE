
import React, { useState, useEffect, useMemo } from 'react';
import { ExcessTransaction, SavedDocument, SystemSettings, Employee, UserAccount } from '../types';
import { translations } from '../utils/translations';
import { Coins, Plus, Printer, Save, Trash2, Search, Loader2, X, TrendingUp, FileSpreadsheet, FileDown, Edit2 } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { exportToExcel } from '../utils/excelHelper';
import { useToast } from './ToastProvider';
import { db, auth } from '../firebaseConfig';
import { collection, onSnapshot, query, orderBy, doc, deleteDoc, addDoc, setDoc, writeBatch, QuerySnapshot, DocumentData, getDocs } from "firebase/firestore";

const ExcessCustody: React.FC<{ lang: 'en' | 'ar', systemSettings: SystemSettings, onSaveDocument?: any, employees: Employee[], user: UserAccount }> = ({ lang, systemSettings, onSaveDocument, employees, user }) => {
  const isRTL = lang === 'ar';
  const t = translations[lang].excess;
  const { showToast } = useToast();

  const [transactions, setTransactions] = useState<ExcessTransaction[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBaseModal, setShowBaseModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [startingBalance, setStartingBalance] = useState(0);
  const [newBaseValue, setNewBaseValue] = useState('0');

  useEffect(() => {
    if (user.isOfflineMode || !auth.currentUser) return;
    
    const q = query(collection(db, "excess_custody"), orderBy("date", "desc"));
    const unsub = onSnapshot(q, (s: QuerySnapshot<DocumentData>) => {
        const fetched = s.docs.map(d => ({ 
            ...d.data(), 
            id: d.id // Force correct ID
        } as ExcessTransaction));
        setTransactions(fetched);
    }, (error) => {
        console.error("Excess Custody Error:", error);
    });

    const unsubSet = onSnapshot(doc(db, "system", "excess_settings"), (s) => { 
        if(s.exists()){ 
            const data = s.data() as any; 
            setStartingBalance(data.startingBalance || 0); 
            setNewBaseValue(String(data.startingBalance || 0)); 
        } 
    }, (error) => {
        console.error("Excess Settings Error:", error);
    });
    
    return () => { unsub(); unsubSet(); };
  }, [user.isOfflineMode]);

  const statsByCurrency = useMemo(() => {
    const stats: Record<string, { total: number }> = { QAR: { total: startingBalance }, SAR: { total: 0 }, AED: { total: 0 }, OMR: { total: 0 }, KWD: { total: 0 }, BHD: { total: 0 } };
    transactions.forEach(tx => { 
        if (stats[tx.currency]) {
            stats[tx.currency].total += Number(tx.amount); 
        }
    });
    return stats;
  }, [transactions, startingBalance]);

  const [formData, setFormData] = useState<Partial<ExcessTransaction>>({ date: new Date().toISOString().split('T')[0], customerName: '', docNo: '', employeeName: '', amount: 0, currency: 'QAR', type: 'CASH' });

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const newId = Math.random().toString(36).substr(2, 9);
    const newTx = { 
        ...formData, 
        id: newId, 
        createdAt: new Date().toISOString() 
    } as ExcessTransaction;

    setTransactions(prev => [newTx, ...prev]);
    setFormData({ ...formData, amount: 0, customerName: '', docNo: '' });
    setShowAddModal(false);

    if (user.isOfflineMode) {
        setIsLoading(false);
        showToast(isRTL ? "⚠️ تم الحفظ محلياً" : "⚠️ Saved locally");
        return;
    }

    try { 
        await setDoc(doc(db, "excess_custody", newId), newTx);
        showToast(isRTL ? "✅ تم الحفظ سحابياً" : "✅ Saved to cloud"); 
    }
    catch (err) { 
        console.error(err);
        showToast("Error saving to cloud", "error"); 
    } 
    finally { 
        setIsLoading(false); 
    }
  };

  const handleUpdateStartingBalance = async (e: React.FormEvent) => {
      e.preventDefault();
      const val = parseFloat(newBaseValue);
      if (isNaN(val)) return;

      setStartingBalance(val);
      setShowBaseModal(false);

      if (!user.isOfflineMode) {
          try {
              await setDoc(doc(db, "system", "excess_settings"), { startingBalance: val }, { merge: true });
              showToast(isRTL ? "✅ تم تحديث الرصيد الافتتاحي" : "✅ Opening balance updated");
          } catch (e) {
              console.error(e);
              showToast("Error updating balance", "error");
          }
      }
  };

  const handleDelete = async (id: string) => {
    if (!id) return;
    
    if (window.confirm(isRTL ? "هل أنت متأكد من حذف هذه العملية؟" : "Delete this transaction?")) {
        setTransactions(prev => prev.filter(t => t.id !== id));

        if (user.isOfflineMode) {
            showToast(isRTL ? "✅ تم الحذف محلياً" : "✅ Deleted locally");
            return;
        }

        try {
            await deleteDoc(doc(db, "excess_custody", id));
            showToast(isRTL ? "✅ تم الحذف" : "✅ Deleted");
        } catch (error) {
            console.error("Delete Error:", error);
            showToast(isRTL ? "فشل الحذف" : "Delete failed", "error");
        }
    }
  };

  const performClearAll = async () => {
      if (transactions.length === 0) return;
      
      setTransactions([]);
      setShowClearConfirm(false);

      if (!user.isOfflineMode) {
          setIsLoading(true);
          try {
              const q = query(collection(db, "excess_custody"));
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

  const handleExportExcel = () => {
    exportToExcel('printable-excess-report', `Excess_Custody_Ledger`);
    showToast(isRTL ? '✅ تم تصدير ملف Excel' : '✅ Exported to Excel');
  };

  const filtered = transactions.filter(tx => tx.customerName.toLowerCase().includes(searchTerm.toLowerCase()) || (tx.docNo && tx.docNo.toLowerCase().includes(searchTerm.toLowerCase())));

  return (
    <div className="space-y-8 animate-fade-in pb-12" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="bg-slate-900 text-white p-8 rounded-[40px] shadow-2xl flex flex-col lg:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-6">
                <div className="w-16 h-16 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-xl"><Coins size={36} /></div>
                <div><h2 className="text-2xl font-black">{t.title}</h2><p className="text-slate-400 text-sm">{t.subtitle}</p></div>
            </div>
            <div className="flex gap-3">
                <button onClick={() => setShowClearConfirm(true)} className="bg-rose-500/20 hover:bg-rose-600 text-rose-200 hover:text-white px-4 py-3 rounded-2xl font-black flex items-center gap-2 transition-all border border-rose-500/30">
                    <Trash2 size={20} />
                </button>
                <button onClick={handleExportExcel} className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-lg transition-all active:scale-95"><FileSpreadsheet size={18} /><span>Excel</span></button>
                <button onClick={() => printElement('printable-excess-report', 'landscape')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-lg transition-all active:scale-95"><FileDown size={18} /><span>PDF</span></button>
                <button onClick={() => setShowAddModal(true)} className="bg-white text-slate-900 px-8 py-3 rounded-2xl font-black flex items-center gap-2 hover:scale-105 transition-all"><Plus size={20} /><span>{t.newEntry}</span></button>
            </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {Object.entries(statsByCurrency).map(([curr, data]) => (
                <div key={curr} className="bg-white dark:bg-slate-900 p-5 rounded-[28px] border shadow-sm flex flex-col items-center relative group hover:border-indigo-200 transition-colors">
                    <span className="text-[10px] font-black text-slate-400 uppercase mb-1">{curr}</span>
                    <h4 className="text-xl font-black font-sans">{(data as { total: number }).total.toLocaleString()}</h4>
                    {curr === 'QAR' && (
                        <button 
                            onClick={() => setShowBaseModal(true)} 
                            className="absolute top-2 right-2 p-2 bg-slate-100 hover:bg-indigo-100 text-slate-400 hover:text-indigo-600 rounded-full opacity-60 hover:opacity-100 transition-all shadow-sm"
                            title={isRTL ? "تعديل الرصيد الافتتاحي" : "Edit Opening Balance"}
                        >
                            <Edit2 size={14} />
                        </button>
                    )}
                </div>
            ))}
        </div>

        <div id="printable-excess-report" className="bg-white dark:bg-slate-900 rounded-[40px] border overflow-hidden shadow-sm">
            <div className="p-6 bg-slate-50 border-b flex flex-col md:flex-row justify-between items-center gap-4">
                <h3 className="font-black flex items-center gap-2"><TrendingUp size={20} /> {isRTL ? 'كشف الزيادات' : 'Excess Ledger'}</h3>
                <input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="بحث..." className="px-4 py-2 bg-white border rounded-xl font-bold text-sm w-80 outline-none focus:ring-2 focus:ring-indigo-500" />
            </div>
            <table className="w-full text-sm text-center">
                <thead className="bg-slate-50 text-slate-500 font-black uppercase text-[10px] border-b">
                    <tr><th className="p-5">{t.date}</th><th className="p-5 text-right">{t.customer}</th><th className="p-5">{t.docNo}</th><th className="p-5">{t.type}</th><th className="p-5">{t.amount}</th><th className="p-5 print:hidden"></th></tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                    {filtered.map(tx => (
                        <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-5 font-sans font-bold text-slate-400">{tx.date}</td>
                            <td className="p-5 text-right font-black">{tx.customerName}</td>
                            <td className="p-5 font-mono text-xs">#{tx.docNo}</td>
                            <td className="p-5"><span className="px-2 py-1 rounded text-[10px] font-black bg-amber-100">{tx.type}</span></td>
                            <td className="p-5 font-black text-lg text-emerald-600">{tx.amount.toLocaleString()} <span className="text-[10px] opacity-40">{tx.currency}</span></td>
                            <td className="p-5 print:hidden">
                                <button 
                                    onClick={() => handleDelete(tx.id!)} 
                                    className="p-2 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-full transition-all"
                                    title={isRTL ? "حذف" : "Delete"}
                                >
                                    <Trash2 size={18}/>
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>

        {showAddModal && (
            <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[1000] flex items-center justify-center p-4">
                <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-[40px] shadow-2xl border overflow-hidden animate-in zoom-in-95">
                    <div className="bg-slate-900 p-8 text-white flex justify-between items-center"><h3 className="font-black text-2xl">تسجيل زيادة</h3><button onClick={() => setShowAddModal(false)}><X size={28} /></button></div>
                    <form onSubmit={handleAdd} className="p-10 space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1"><label className="text-xs font-black">التاريخ</label><input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full px-5 py-3.5 bg-slate-50 border rounded-2xl font-bold" required /></div>
                            <div className="space-y-1"><label className="text-xs font-black">المبلغ</label><input type="number" step="0.01" value={formData.amount} onChange={e => setFormData({...formData, amount: parseFloat(e.target.value)})} className="w-full px-5 py-3.5 bg-emerald-50 border-2 rounded-2xl font-black text-2xl text-emerald-700" required /></div>
                        </div>
                        <div className="space-y-1"><label className="text-xs font-black">اسم العميل</label><input type="text" value={formData.customerName} onChange={e => setFormData({...formData, customerName: e.target.value})} className="w-full px-5 py-3.5 bg-slate-50 border rounded-2xl font-bold" required /></div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1"><label className="text-xs font-black">العملة</label><select value={formData.currency} onChange={e => setFormData({...formData, currency: e.target.value as any})} className="w-full px-5 py-3.5 bg-slate-50 border rounded-2xl font-bold"><option value="QAR">ريال قطري</option><option value="SAR">ريال سعودي</option><option value="AED">درهم إماراتي</option></select></div>
                            <div className="space-y-1"><label className="text-xs font-black">النوع</label><select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as any})} className="w-full px-5 py-3.5 bg-slate-50 border rounded-2xl font-bold"><option value="CASH">نقدي</option><option value="ATM">بطاقة</option></select></div>
                        </div>
                        <button type="submit" disabled={isLoading} className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black shadow-xl transition-all flex items-center justify-center gap-2 disabled:opacity-70">
                            {isLoading ? <Loader2 className="animate-spin" /> : <Save />} 
                            {isRTL ? 'حفظ' : 'Save'}
                        </button>
                    </form>
                </div>
            </div>
        )}

        {showBaseModal && (
            <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md z-[1000] flex items-center justify-center p-4">
               <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[32px] shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95">
                  <div className="bg-slate-800 p-6 text-white flex justify-between items-center"><h3 className="font-bold">{isRTL ? 'تعديل الرصيد الافتتاحي (QAR)' : 'Edit Opening Balance (QAR)'}</h3><button onClick={() => setShowBaseModal(false)}><X size={20} /></button></div>
                  <form onSubmit={handleUpdateStartingBalance} className="p-8 space-y-6">
                     <div className="space-y-1"><label className="text-xs font-bold text-slate-400">الرصيد الافتتاحي الجديد</label><input type="number" value={newBaseValue} onChange={e => setNewBaseValue(e.target.value)} className="w-full px-5 py-3 bg-slate-50 dark:bg-slate-800 border rounded-xl font-black text-xl" required /></div>
                     <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-lg">{isRTL ? 'حفظ' : 'Save'}</button>
                  </form>
               </div>
            </div>
        )}

        {showClearConfirm && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
                <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center border border-slate-200 animate-in zoom-in-95">
                    <div className="w-20 h-20 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-6"><Trash2 size={48} /></div>
                    <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">مسح سجل الزيادات؟</h3>
                    <p className="text-sm text-slate-500 mb-8">سيتم حذف جميع سجلات الزيادات نهائياً.</p>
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

export default ExcessCustody;
