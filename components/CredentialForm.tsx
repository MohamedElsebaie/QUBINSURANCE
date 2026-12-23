import React, { useState, useEffect } from 'react';
import { translations } from '../utils/translations';
import { Printer, Save, Plus, Trash2, Search, Copy, Check, Eye, EyeOff, Edit, X, KeyRound, User, Phone, FileText } from 'lucide-react';
import { useToast } from './ToastProvider';
import { printElement } from '../utils/printHelper';
import useAppStore from '../store/useAppStore';

interface CredentialRow {
  id: string;
  sequence: number;
  name: string;
  user: string;
  pass: string;
  phone: string;
  notes: string;
}

const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

const CredentialForm: React.FC = () => {
  const { employees, lang, onSaveDocument, initialData, user } = useAppStore(state => ({
      employees: state.allEmployees,
      lang: state.lang,
      onSaveDocument: state.handleSaveDocument,
      initialData: state.initialFormData,
      user: state.user
  }));

  const t = translations[lang].credentialForm;
  const { showToast } = useToast();
  const isRTL = lang === 'ar';

  const [rows, setRows] = useState<CredentialRow[]>(initialData?.rows || [
    { id: generateId(), sequence: 1, name: '', user: '', pass: '', phone: '', notes: '' }
  ]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showPass, setShowPass] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialData?.rows) setRows(initialData.rows);
  }, [initialData]);

  const addRow = () => {
    setRows([...rows, { id: generateId(), sequence: rows.length + 1, name: '', user: '', pass: '', phone: '', notes: '' }]);
  };

  const removeRow = (id: string) => {
    if (rows.length > 1) setRows(rows.filter(r => r.id !== id));
  };

  const updateRow = (id: string, field: keyof CredentialRow, value: string) => {
    setRows(rows.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const togglePass = (id: string) => {
    setShowPass(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      showToast(`${label} ${isRTL ? 'نسخ' : 'Copied'}`);
    });
  };

  const filteredRows = rows.filter(r => 
    r.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    r.user.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSaveToArchive = async () => {
    if (user?.isOfflineMode) {
      showToast(isRTL ? "⚠️ لا يمكن الحفظ في وضع المعاينة" : "⚠️ Cannot save in Preview Mode", "info");
      return;
    }
    if (onSaveDocument) {
      await onSaveDocument({
        type: 'CredentialForm',
        title: `Credentials - ${new Date().toLocaleDateString()}`,
        date: new Date().toISOString(),
        data: { rows }
      });
      showToast(isRTL ? 'تم الحفظ في الأرشيف' : 'Saved to archive');
    }
  };

  if (!user) return null;

  return (
    <div className="space-y-6 animate-fade-in pb-10">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-purple-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
            <KeyRound size={24} />
          </div>
          <div>
            <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
            <p className="text-slate-500 font-medium">{t.subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text" 
              placeholder={t.searchPlaceholder} 
              value={searchTerm} 
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-sm font-bold outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
          <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-slate-50 shadow-sm"><Save size={18} className="text-emerald-600" /><span>{t.saveToArchive}</span></button>
          <button onClick={() => printElement('printable-credentials')} className="bg-slate-900 text-white px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-black"><Printer size={18} /><span>{isRTL ? 'طباعة' : 'Print'}</span></button>
          <button onClick={addRow} className="bg-purple-600 text-white px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-purple-700 shadow-lg shadow-purple-600/20"><Plus size={18} /><span>{t.addRow}</span></button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-[32px] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div id="printable-credentials" className="overflow-x-auto">
          <table className="w-full text-sm text-center">
            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-black uppercase text-[10px] tracking-widest border-b">
              <tr>
                <th className="p-4 w-12">{t.colSeq}</th>
                <th className="p-4 text-right">{t.colName}</th>
                <th className="p-4">{t.colUser}</th>
                <th className="p-4">{t.colPass}</th>
                <th className="p-4">{t.colPhone}</th>
                <th className="p-4">{t.colNotes}</th>
                <th className="p-4 w-16 print:hidden"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRows.map((row, idx) => (
                <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
                  <td className="p-4 font-bold text-slate-400">{idx + 1}</td>
                  <td className="p-4 text-right">
                    <input 
                      type="text" 
                      value={row.name} 
                      onChange={e => updateRow(row.id, 'name', e.target.value)}
                      className="bg-transparent border-none outline-none font-bold text-slate-800 dark:text-white w-full text-right"
                      placeholder="..."
                    />
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                      <input 
                        type="text" 
                        value={row.user} 
                        onChange={e => updateRow(row.id, 'user', e.target.value)}
                        className="bg-transparent border-none outline-none font-bold text-indigo-600 dark:text-indigo-400 text-center"
                        placeholder="username"
                      />
                      <button onClick={() => handleCopy(row.user, t.colUser)} className="p-1 text-slate-300 hover:text-indigo-500 print:hidden"><Copy size={14}/></button>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                      <input 
                        type={showPass[row.id] ? "text" : "password"}
                        value={row.pass} 
                        onChange={e => updateRow(row.id, 'pass', e.target.value)}
                        className="bg-transparent border-none outline-none font-bold text-slate-800 dark:text-white text-center w-24"
                        placeholder="••••••••"
                      />
                      <button onClick={() => togglePass(row.id)} className="p-1 text-slate-300 hover:text-slate-600 print:hidden">
                        {showPass[row.id] ? <EyeOff size={14}/> : <Eye size={14}/>}
                      </button>
                      <button onClick={() => handleCopy(row.pass, t.colPass)} className="p-1 text-slate-300 hover:text-indigo-500 print:hidden"><Copy size={14}/></button>
                    </div>
                  </td>
                  <td className="p-4">
                    <input 
                      type="text" 
                      value={row.phone} 
                      onChange={e => updateRow(row.id, 'phone', e.target.value)}
                      className="bg-transparent border-none outline-none font-bold text-slate-600 dark:text-slate-400 text-center font-sans"
                      placeholder="974..."
                    />
                  </td>
                  <td className="p-4">
                    <input 
                      type="text" 
                      value={row.notes} 
                      onChange={e => updateRow(row.id, 'notes', e.target.value)}
                      className="bg-transparent border-none outline-none font-medium text-slate-500 dark:text-slate-400 text-center"
                      placeholder="..."
                    />
                  </td>
                  <td className="p-4 print:hidden">
                    <button onClick={() => removeRow(row.id)} className="p-2 text-slate-300 hover:text-rose-600 transition-colors"><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default CredentialForm;
