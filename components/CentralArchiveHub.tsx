import React, { useState, useRef } from 'react';
import { translations } from '../utils/translations';
import { 
  Archive, Upload, FileText, Save, Tag, Calendar, 
  User, Hash, DollarSign, Image as ImageIcon, CheckCircle2, 
  ShieldCheck, FolderOpen, Layers, Briefcase, FileDigit, Loader2
} from 'lucide-react';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';

const CATEGORIES = {
  FINANCE: ['PaymentVoucher', 'BillsDue', 'MoneyReceiptForm', 'SafeManagement', 'ExcessCustody', 'CashForm', 'DailyFundForm'],
  HR: ['AnnualLeave', 'CasualLeave', 'WorkResumption', 'OvertimeHours', 'EmployeeAppraisal', 'CredentialForm'],
  OPERATIONS: ['DailyClosingForm', 'FinalDailyAmount', 'NotesForm', 'BankDepositG4', 'ShiftSchedule']
};

export const CentralArchiveHub: React.FC = () => {
  const { lang, employees, onSaveDocument, systemSettings } = useAppStore(state => ({
    lang: state.lang,
    employees: state.allEmployees,
    onSaveDocument: state.handleSaveDocument,
    systemSettings: state.systemSettings
  }));

  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const [selectedCategory, setSelectedCategory] = useState<'FINANCE' | 'HR' | 'OPERATIONS'>('FINANCE');
  const [docType, setDocType] = useState<string>('PaymentVoucher');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [employeeId, setEmployeeId] = useState('');
  const [amount, setAmount] = useState('');
  const [refNumber, setRefNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [attachment, setAttachment] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAttachment(reader.result as string);
        showToast(isRTL ? '✅ تم إرفاق الملف بنجاح' : '✅ File attached');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
        showToast(isRTL ? '⚠️ يرجى كتابة عنوان للمستند' : '⚠️ Please enter a title', 'error');
        return;
    }

    setIsSaving(true);
    
    try {
        const selectedEmp = employees.find(e => e.id === employeeId);
        
        const docData = {
            manualEntry: true,
            amount: amount,
            referenceNumber: refNumber,
            notes: notes,
            attachedFile: attachment,
            archivedBy: 'Central Hub',
            timestamp: new Date().toISOString()
        };

        if (onSaveDocument) {
            await onSaveDocument({
                type: docType as any,
                title: title,
                date: date,
                employeeName: selectedEmp?.name || 'عام',
                data: docData
            });
            
            showToast(isRTL ? '✅ تمت الأرشفة المركزية بنجاح' : '✅ Central archiving successful');
            
            // إعادة تعيين الحقول
            setTitle('');
            setAmount('');
            setRefNumber('');
            setNotes('');
            setAttachment(null);
            setEmployeeId('');
        } else {
            throw new Error("Archive handler missing");
        }
    } catch (error) {
        console.error("Save Error:", error);
        showToast(isRTL ? '❌ فشل ترحيل المستند للأرشيف' : '❌ Save failed', 'error');
    } finally {
        setIsSaving(false);
    }
  };

  const getCategoryLabel = (cat: string) => {
      switch(cat) {
          case 'FINANCE': return isRTL ? 'المعاملات المالية' : 'Financial';
          case 'HR': return isRTL ? 'الموارد البشرية' : 'Human Resources';
          case 'OPERATIONS': return isRTL ? 'العمليات والتشغيل' : 'Operations';
          default: return cat;
      }
  };

  const getDocLabel = (type: string) => {
      const translationKey = translations[lang].archive.types as any;
      return translationKey[type] || type;
  };

  return (
    <div className="space-y-8 animate-fade-in pb-20" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 p-8 rounded-[40px] shadow-2xl border border-slate-800 text-white relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-6">
                <div className="w-20 h-20 bg-white/10 backdrop-blur-md rounded-[28px] flex items-center justify-center border border-white/20 shadow-xl">
                    <FolderOpen size={40} className="text-amber-400" />
                </div>
                <div>
                    <h2 className="text-3xl font-black tracking-tight">{isRTL ? 'وحدة الأرشفة المركزية' : 'Central Archiving Hub'}</h2>
                    <p className="text-indigo-200/80 font-medium mt-1">{isRTL ? 'نظام التوثيق الشامل والحفظ الرقمي الموحد' : 'Unified Digital Documentation'}</p>
                </div>
            </div>
            <div className="flex items-center gap-3 bg-black/20 p-2 rounded-2xl border border-white/10 backdrop-blur-sm">
                <ShieldCheck className="text-emerald-400" />
                <span className="text-xs font-bold text-emerald-100">{isRTL ? 'بروتوكول الحفظ الآمن' : 'Secure Protocol Active'}</span>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-6">
              <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-200 dark:border-slate-800 shadow-sm">
                  <h3 className="font-black text-slate-800 dark:text-white mb-6 flex items-center gap-2">
                      <Layers size={20} className="text-indigo-600" />
                      {isRTL ? 'تصنيف المستند' : 'Category'}
                  </h3>
                  <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-6">
                      {(['FINANCE', 'HR', 'OPERATIONS'] as const).map(cat => (
                          <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`flex-1 py-2 rounded-lg text-[10px] font-black transition-all ${selectedCategory === cat ? 'bg-white text-indigo-600 shadow-md' : 'text-slate-500'}`}
                          >
                              {getCategoryLabel(cat)}
                          </button>
                      ))}
                  </div>
                  <div className="grid grid-cols-1 gap-2 max-h-[400px] overflow-y-auto custom-scrollbar pr-2">
                      {CATEGORIES[selectedCategory].map(type => (
                          <button
                            key={type}
                            onClick={() => { setDocType(type); setTitle(getDocLabel(type)); }}
                            className={`flex items-center justify-between p-4 rounded-2xl border transition-all text-start ${docType === type ? 'bg-indigo-50 border-indigo-500 text-indigo-700 ring-1 ring-indigo-500 shadow-inner' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-100 dark:border-slate-800 text-slate-600'}`}
                          >
                              <div className="flex items-center gap-3">
                                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${docType === type ? 'bg-indigo-200 text-indigo-700' : 'bg-white dark:bg-slate-700 text-slate-400'}`}>
                                      <FileText size={14} />
                                  </div>
                                  <span className="font-bold text-sm">{getDocLabel(type)}</span>
                              </div>
                              {docType === type && <CheckCircle2 size={16} className="text-indigo-600" />}
                          </button>
                      ))}
                  </div>
              </div>
          </div>

          <div className="lg:col-span-8">
              <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-200 dark:border-slate-800 shadow-xl relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-2 bg-indigo-600"></div>
                  <div className="flex justify-between items-center mb-8">
                      <h3 className="font-black text-2xl text-slate-800 dark:text-white flex items-center gap-3">
                          <FileDigit size={28} className="text-indigo-600" />
                          {isRTL ? 'بيانات التوثيق' : 'Archiving Form'}
                      </h3>
                      <div className="px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-mono font-bold text-slate-500">{docType}</div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                      <div className="space-y-2 md:col-span-2">
                          <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">الموضوع / العنوان</label>
                          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 rounded-2xl font-black text-lg outline-none focus:ring-4 focus:ring-indigo-500/10 transition-all" />
                      </div>
                      <div className="space-y-2"><label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">تاريخ المستند</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800 border rounded-2xl font-bold" /></div>
                      <div className="space-y-2"><label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">الموظف المعني</label><select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800 border rounded-2xl font-bold outline-none"><option value="">-- عام --</option>{employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name}</option>)}</select></div>
                      <div className="space-y-2"><label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">المبلغ (إن وجد)</label><input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-5 py-3.5 bg-emerald-50/50 dark:bg-emerald-900/10 border border-emerald-100 rounded-2xl font-black text-emerald-700 outline-none" /></div>
                      <div className="space-y-2"><label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">رقم مرجعي</label><input type="text" value={refNumber} onChange={(e) => setRefNumber(e.target.value)} className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800 border rounded-2xl font-bold outline-none" /></div>
                      <div className="space-y-2 md:col-span-2"><label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">التفاصيل</label><textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border rounded-2xl font-bold outline-none min-h-[100px] resize-none" /></div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-slate-800 pt-6 mb-8">
                      <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-[24px] cursor-pointer bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 transition-all group relative overflow-hidden">
                          {attachment ? (
                              <div className="flex items-center gap-4 text-emerald-600 z-10"><CheckCircle2 size={32} /><span className="font-black text-lg">تم إرفاق الملف</span></div>
                          ) : (
                              <div className="flex flex-col items-center justify-center pt-5 pb-6 z-10"><Upload className="w-8 h-8 mb-3 text-slate-400 group-hover:text-indigo-50" /><p className="mb-2 text-sm text-slate-500 font-bold">اضغط لإرفاق صورة المستند</p></div>
                          )}
                          {attachment && <img src={attachment} className="absolute inset-0 w-full h-full object-cover opacity-20" alt="preview" />}
                          <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} />
                      </label>
                  </div>

                  <button 
                    onClick={handleSave} 
                    disabled={isSaving}
                    className="w-full py-5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-[24px] font-black text-lg shadow-xl flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
                  >
                      {isSaving ? <Loader2 className="animate-spin" /> : <Archive size={24} />}
                      <span>{isRTL ? 'حفظ وتوثيق المستند الآن' : 'Save & Archive'}</span>
                  </button>
              </div>
          </div>
      </div>
    </div>
  );
};
