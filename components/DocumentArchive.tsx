import React, { useState } from 'react';
import { Archive, Search, Trash2, Eye, Calendar, FileText, User, Loader2, RotateCcw, Download, Printer } from 'lucide-react';
import { translations } from '../utils/translations';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';
import { SavedDocument } from '../types';
import { safeStringify } from '../services/geminiService';

const DocumentArchive: React.FC = () => {
  const { documents, lang, deleteDocument, clearSavedDocuments, loadDocument, mapDocTypeToTab, mapDocTypeToOrientation } = useAppStore(state => ({
    documents: state.savedDocuments,
    lang: state.lang,
    deleteDocument: state.handleDeleteDocument,
    clearSavedDocuments: state.handleClearSavedDocuments,
    loadDocument: state.handleLoadDocument,
    mapDocTypeToTab: state.mapDocTypeToTab,
    mapDocTypeToOrientation: state.mapDocTypeToOrientation,
  }));
  
  const t = translations[lang].archive;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isClearingAll, setIsClearingAll] = useState(false);

  const filteredDocs = documents.filter(doc => 
    doc.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (doc.employeeName && doc.employeeName.toLowerCase().includes(searchTerm.toLowerCase()))
  ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleDeleteClick = async (e: React.MouseEvent, docId: string) => {
      e.preventDefault();
      e.stopPropagation();
      
      if (deletingId) return;

      const confirmMessage = lang === 'ar' 
        ? `⚠️ هل أنت متأكد من حذف المستند نهائياً؟` 
        : '⚠️ Are you sure you want to permanently delete this document?';

      if (window.confirm(confirmMessage)) {
          setDeletingId(docId);
          try {
              await deleteDocument(docId);
              showToast(isRTL ? 'تم الحذف' : 'Deleted');
          } catch (error: any) {
              showToast(isRTL ? `فشل الحذف: ${error.message}` : `Delete failed: ${error.message}`, 'error');
          } finally {
              setDeletingId(null);
          }
      }
  };

  const handleClearAllClick = async () => {
    if (documents.length === 0) return;
    
    if (window.confirm(lang === 'ar' ? '🚨 تحذير: سيتم مسح كافة المستندات في الأرشيف نهائياً. هل أنت متأكد؟' : '🚨 Warning: Clear ALL archived documents?')) {
        setIsClearingAll(true);
        try {
            await clearSavedDocuments();
            showToast(isRTL ? 'تم مسح الأرشيف' : 'Archive cleared');
        } catch (error: any) {
            showToast(isRTL ? `فشل المسح: ${error.message}` : `Clear failed: ${error.message}`, 'error');
        } finally {
            setIsClearingAll(false);
        }
    }
  };
  
  const handleExportAll = () => {
    if (documents.length === 0) {
      showToast(isRTL ? "الأرشيف فارغ، لا يوجد بيانات لتصديرها." : "Archive is empty, nothing to export.", "info");
      return;
    }

    const jsonString = safeStringify(documents, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    
    const dateStr = new Date().toISOString().split('T')[0];
    a.download = `QUBI_Archive_Export_${dateStr}.json`;
    a.href = url;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(isRTL ? "✅ بدأ تنزيل بيانات الأرشيف..." : "✅ Archive data export started...");
  };
  
  const handlePrint = (docToPrint: SavedDocument) => {
    const key = `print-data-${Date.now()}`;
    localStorage.setItem(key, safeStringify(docToPrint)); 
    const targetTab = mapDocTypeToTab(docToPrint.type);
    const orientation = mapDocTypeToOrientation(docToPrint.type);
    if (!targetTab) {
        showToast(isRTL ? 'نوع المستند غير قابل للطباعة' : 'Document type not printable', 'error');
        return;
    }
    window.open(`/?tab=${targetTab}&print=true&orientation=${orientation}&dataKey=${key}`, '_blank');
  };

  return (
    <div className="animate-fade-in space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1">{t.subtitle}</p>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
                <Search className={`absolute top-3 text-slate-400 ${isRTL ? 'right-3' : 'left-3'}`} size={18} />
                <input 
                    type="text" 
                    placeholder={translations[lang].attendance.searchPlaceholder}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className={`w-full py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 ${isRTL ? 'pr-10 pl-4' : 'pl-10 pr-4'} font-medium`}
                />
            </div>
            <button 
                onClick={handleExportAll}
                disabled={documents.length === 0}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-xl text-sm font-bold hover:bg-blue-100 transition-all border border-blue-100 dark:border-blue-900/30 disabled:opacity-50"
            >
                <Download size={18} />
                <span className="hidden sm:inline">{lang === 'ar' ? 'تنزيل كل البيانات' : 'Download All Data'}</span>
            </button>
            <button 
                onClick={handleClearAllClick}
                disabled={isClearingAll || documents.length === 0}
                className="flex items-center gap-2 px-4 py-2.5 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-xl text-sm font-bold hover:bg-rose-100 transition-all border border-rose-100 dark:border-rose-900/30 disabled:opacity-50"
            >
                {isClearingAll ? <Loader2 size={18} className="animate-spin" /> : <RotateCcw size={18} />}
                <span className="hidden sm:inline">{lang === 'ar' ? 'مسح الكل' : 'Clear All'}</span>
            </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden min-h-[450px]">
        {filteredDocs.length > 0 ? (
          <div className="overflow-x-auto">
             <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                   <tr>
                      <th className="px-6 py-4 text-start font-bold text-slate-600 dark:text-slate-300">{t.type}</th>
                      <th className="px-6 py-4 text-start font-bold text-slate-600 dark:text-slate-300">{t.ref}</th>
                      <th className="px-6 py-4 text-start font-bold text-slate-600 dark:text-slate-300">{t.date}</th>
                      <th className="px-6 py-4 text-center font-bold text-slate-600 dark:text-slate-300">{t.actions}</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                   {filteredDocs.map(doc => (
                      <tr key={doc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors group">
                         <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                               <div className="p-2 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg text-indigo-600 dark:text-indigo-400">
                                  <FileText size={18} />
                               </div>
                               <span className="font-bold text-slate-700 dark:text-slate-200">
                                  {(t.types as any)[doc.type] || doc.type}
                                </span>
                            </div>
                         </td>
                         <td className="px-6 py-4">
                            <div className="min-w-0">
                               <p className="font-bold text-slate-800 dark:text-white truncate">{doc.title}</p>
                               {doc.employeeName && (
                                  <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                                     <User size={12} />
                                     <span className="font-medium">{doc.employeeName}</span>
                                  </div>
                               )}
                            </div>
                         </td>
                         <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-slate-500 font-medium">
                               <Calendar size={14} className="text-slate-400" />
                               <span>{new Date(doc.createdAt).toLocaleDateString('en-GB')} {new Date(doc.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                            </div>
                         </td>
                         <td className="px-6 py-4">
                            <div className="flex items-center justify-center gap-2">
                               <button 
                                  onClick={() => loadDocument(doc)}
                                  className="flex items-center gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold hover:bg-slate-100 transition-all border border-slate-200 dark:border-slate-700"
                               >
                                  <Eye size={16} />
                                  <span>{lang === 'ar' ? 'عرض' : 'View'}</span>
                               </button>

                               <button
                                  onClick={(e) => { e.stopPropagation(); handlePrint(doc); }}
                                  className="flex items-center gap-2 px-3 py-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-all border border-emerald-100 dark:border-emerald-900/30"
                                  title={lang === 'ar' ? 'طباعة أو حفظ كملف PDF' : 'Print or Save as PDF'}
                                >
                                   <Printer size={16} />
                                   <span>{lang === 'ar' ? 'طباعة/PDF' : 'Print/PDF'}</span>
                               </button>

                               <button 
                                  type="button"
                                  onClick={(e) => handleDeleteClick(e, doc.id)}
                                  disabled={deletingId === doc.id}
                                  className={`p-2.5 rounded-xl transition-all border shadow-sm ${
                                    deletingId === doc.id 
                                    ? 'bg-slate-100 text-slate-400 cursor-wait border-slate-200' 
                                    : 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white border-rose-100 dark:border-rose-900/30 cursor-pointer'
                                  }`}
                                  title={t.delete}
                               >
                                  {deletingId === doc.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                               </button>
                            </div>
                         </td>
                      </tr>
                   ))}
                </tbody>
             </table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-96 text-slate-400">
             <div className="p-6 bg-slate-50 dark:bg-slate-800/50 rounded-full mb-4">
                <Archive size={64} className="opacity-20" />
             </div>
             <p className="text-lg font-bold text-slate-500 dark:text-slate-400">{t.noDocs}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default DocumentArchive;