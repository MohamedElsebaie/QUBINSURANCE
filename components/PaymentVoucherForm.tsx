
import React, { useState, useEffect } from 'react';
import { translations } from '../utils/translations';
import { Printer, Upload, Image as ImageIcon, Save, CheckCircle, FileText, Banknote, UserCheck, CreditCard, ArrowRightLeft, Users, User, Hash, Info, Sparkles, X, Minus, Plus, Type } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { Employee, SavedDocument, SystemSettings } from '../types';
import { useToast } from './ToastProvider';

const convertNumberToArabicWords = (n: number): string => {
  if (n === 0) return "";
  const units = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة"];
  const teens = ["عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
  const tens = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
  const hundreds = ["", "مائة", "مائتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة"];
  const convertGroup = (num: number): string => {
    let res = "";
    const h = Math.floor(num / 100);
    const remainder = num % 100;
    const t = Math.floor(remainder / 10);
    const u = remainder % 10;
    if (h > 0) { res += hundreds[h]; if (remainder > 0) res += " و"; }
    if (remainder > 0) { if (remainder < 10) { res += units[remainder]; } else if (remainder < 20) { res += teens[remainder - 10]; } else { res += units[u]; if (u > 0 && t > 0) res += " و"; res += tens[t]; } }
    return res;
  };
  let words = "";
  const millions = Math.floor(n / 1000000);
  let remainder = n % 1000000;
  if (millions > 0) { words += convertGroup(millions) + " مليون"; if (remainder > 0) words += " و"; }
  const thousands = Math.floor(remainder / 1000);
  remainder = remainder % 1000;
  if (thousands > 0) { if (thousands === 1) words += "ألف"; else if (thousands === 2) words += "ألفان"; else if (thousands >= 3 && thousands <= 10) words += convertGroup(thousands) + " آلاف"; else words += convertGroup(thousands) + " ألف"; if (remainder > 0) words += " و"; }
  if (remainder > 0) { words += convertGroup(remainder); }
  return words + " ريال قطري لا غير";
};

const generateId = () => { if (typeof crypto !== 'undefined' && crypto.randomUUID) { return crypto.randomUUID(); } return Date.now().toString(36) + Math.random().toString(36).substring(2); };

interface PaymentVoucherFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings: SystemSettings;
}

type VoucherType = 'staff' | 'customer';

const PaymentVoucherForm: React.FC<PaymentVoucherFormProps> = ({ employees, lang, logoUrl, onLogoUpload, onSaveDocument, initialData, systemSettings }) => {
  const t = translations[lang].paymentVoucher;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const [voucherType, setVoucherType] = useState<VoucherType>(initialData?.voucherType || 'customer');
  const [logoSize, setLogoSize] = useState(100);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [docNo, setDocNo] = useState('');
  const [amount, setAmount] = useState('');
  const [amountWords, setAmountWords] = useState('');
  const [payTo, setPayTo] = useState('');
  const [description, setDescription] = useState('');
  const [shiftManager, setShiftManager] = useState('');
  const [selectedEmpId, setSelectedEmpId] = useState('');
  
  // Font settings
  const [fontSize, setFontSize] = useState(1);
  const [fontFamily, setFontFamily] = useState("'Cairo', sans-serif");

  useEffect(() => {
    if (initialData) {
        if (initialData.voucherType) setVoucherType(initialData.voucherType);
        if (initialData.date) setDate(initialData.date);
        if (initialData.docNo) setDocNo(initialData.docNo);
        if (initialData.amount) setAmount(initialData.amount);
        if (initialData.amountWords) setAmountWords(initialData.amountWords);
        if (initialData.payTo) setPayTo(initialData.payTo);
        if (initialData.description) setDescription(initialData.description);
        if (initialData.selectedEmpId) setSelectedEmpId(initialData.selectedEmpId);
        if (initialData.fontSize) setFontSize(initialData.fontSize);
        if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
    }
  }, [initialData]);

  useEffect(() => {
    if (voucherType === 'staff' && selectedEmpId) {
        const emp = employees.find(e => e.id === selectedEmpId);
        if (emp) setPayTo(emp.name);
    }
  }, [selectedEmpId, voucherType, employees]);

  const selectedEmp = employees.find(e => e.id === selectedEmpId);

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (/^\d*\.?\d*$/.test(val)) {
        setAmount(val);
        const num = parseFloat(val);
        if (!isNaN(num)) { setAmountWords(convertNumberToArabicWords(Math.floor(num))); } else { setAmountWords(''); }
    }
  };

  const handleSaveAndPost = () => {
    const finalName = selectedEmp ? selectedEmp.name : payTo;
    const isDocNoRequired = voucherType === 'customer';
    if (!amount || !finalName || (isDocNoRequired && !docNo)) { 
        showToast(isRTL ? 'يرجى تعبئة الحقول الأساسية' : 'Please fill required fields', 'error'); 
        return; 
    }
    
    try {
        const STORAGE_KEY = 'ae_bills_due_data';
        const existingDataStr = localStorage.getItem(STORAGE_KEY);
        let data = existingDataStr ? JSON.parse(existingDataStr) : { rows: [], fromDate: '', toDate: '' };
        if (!Array.isArray(data.rows)) { data.rows = []; }
        
        const newBill = { 
            id: generateId(), 
            date: date, 
            docNo: voucherType === 'staff' ? (isRTL ? 'سند موظف' : 'Staff Voucher') : docNo, 
            employeeId: selectedEmpId || '', 
            employeeName: finalName, 
            status: description || (voucherType === 'staff' ? (isRTL ? 'مستحقات موظف' : 'Staff Dues') : ''), 
            amount: amount 
        };
        
        data.rows.push(newBill);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        
        if (onSaveDocument) { 
            onSaveDocument({ 
                type: 'PaymentVoucher', 
                title: `${voucherType === 'staff' ? 'Staff' : 'Customer'} Voucher - ${finalName}`, 
                date: date, 
                employeeName: finalName, 
                data: { date, docNo, amount, amountWords, payTo, description, shiftManager, selectedEmpId, voucherType, fontSize, fontFamily } 
            }); 
        }
        
        showToast(isRTL ? `تم ترحيل السند للفواتير: ${finalName}` : `Posted to bills: ${finalName}`);
    } catch (e) { 
        showToast(isRTL ? 'حدث خطأ في النظام' : 'System error', 'error'); 
    }
  };

  const handleArchiveOnly = () => {
    if(onSaveDocument) { 
        const finalName = selectedEmp ? selectedEmp.name : payTo;
        onSaveDocument({ 
            type: 'PaymentVoucher', 
            title: `${voucherType === 'staff' ? 'سند موظف' : 'سند عميل'} - ${finalName}`, 
            date, 
            employeeName: finalName, 
            data: { date, docNo, amount, amountWords, payTo, description, shiftManager, selectedEmpId, voucherType, fontSize, fontFamily } 
        }); 
        showToast(isRTL ? 'تم الحفظ في الأرشيف' : 'Archived'); 
    }
  };

  return (
    <div className="animate-in fade-in duration-500 space-y-8 pb-10" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Luxury Header Section */}
      <div className={`relative overflow-hidden bg-gradient-to-r ${voucherType === 'staff' ? 'from-indigo-900 to-slate-900' : 'from-slate-900 to-indigo-900'} p-6 rounded-[32px] shadow-2xl text-white transition-all duration-700`}>
        <div className="relative z-10 flex flex-col xl:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-5">
            <div className={`w-14 h-14 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20 shadow-inner`}>
               {voucherType === 'staff' ? <Users size={32} className="text-amber-400" /> : <Banknote size={32} className="text-indigo-300" />}
            </div>
            <div>
              <h2 className="text-2xl font-black tracking-tight">
                  {voucherType === 'staff' ? (isRTL ? 'سند صرف موظفين' : 'Staff Voucher') : (isRTL ? 'سند صرف عملاء' : 'Customer Voucher')}
              </h2>
              <p className="text-indigo-200/70 font-medium text-xs">
                  {voucherType === 'staff' ? 'Internal Operational Voucher' : 'External Customer Transaction'}
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center justify-center gap-3">
            {/* Font Control */}
            <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md p-1.5 rounded-2xl border border-white/10">
                <div className="flex items-center bg-white/10 rounded-xl p-1 shadow-inner">
                    <button onClick={() => setFontSize(prev => Math.max(0.5, prev - 0.05))} className="p-1.5 hover:bg-white/20 rounded-lg text-white"><Minus size={14} /></button>
                    <span className="w-10 text-center font-black text-[10px] text-white">{Math.round(fontSize * 100)}%</span>
                    <button onClick={() => setFontSize(prev => Math.min(2, prev + 0.05))} className="p-1.5 hover:bg-white/20 rounded-lg text-white"><Plus size={14} /></button>
                </div>
                <select value={fontFamily} onChange={(e) => setFontFamily(e.target.value)} className="bg-white/10 border-none rounded-xl px-3 py-1.5 text-xs font-black text-white outline-none cursor-pointer">
                    <option value="'Cairo', sans-serif" className="text-black">Cairo</option>
                    <option value="'Tajawal', sans-serif" className="text-black">Tajawal</option>
                    <option value="'Amiri', serif" className="text-black">Amiri</option>
                    <option value="'Almarai', sans-serif" className="text-black">Almarai</option>
                    <option value="'Changa', sans-serif" className="text-black">Changa</option>
                    <option value="'El Messiri', sans-serif" className="text-black">El Messiri</option>
                    <option value="'Aref Ruqaa', serif" className="text-black">Aref Ruqaa</option>
                    <option value="sans-serif" className="text-black">System</option>
                    <option value="'Aptos (Body)', sans-serif" className="text-black">Aptos</option>
                </select>
            </div>

            <div className="bg-white/10 backdrop-blur-md p-1 rounded-2xl flex border border-white/10">
                <button onClick={() => setVoucherType('staff')} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${voucherType === 'staff' ? 'bg-amber-50 text-white shadow-lg' : 'text-white/60 hover:text-white'}`}><Users size={14} /><span>{isRTL ? 'سند موظف' : 'Staff'}</span></button>
                <button onClick={() => setVoucherType('customer')} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${voucherType === 'customer' ? 'bg-indigo-600 text-white shadow-lg' : 'text-white/60 hover:text-white'}`}><User size={14} /><span>{isRTL ? 'سند عميل' : 'Customer'}</span></button>
            </div>
            <button onClick={handleArchiveOnly} className="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white px-5 py-2.5 rounded-2xl font-bold border border-white/10 transition-all flex items-center gap-2 text-sm"><Save size={18} className="text-emerald-400" /><span className="hidden sm:inline">{t.saveToArchive}</span></button>
            <button onClick={handleSaveAndPost} className="bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2.5 rounded-2xl font-black shadow-lg transition-all flex items-center gap-2 text-sm active:scale-95"><ArrowRightLeft size={18} /><span>{isRTL ? 'ترحيل للفواتير' : 'Post'}</span></button>
            <div className="flex bg-indigo-600 p-1 rounded-2xl shadow-xl border border-indigo-500/50">
                <button onClick={() => printElement('printable-form', 'landscape')} className="px-4 py-2 text-white hover:bg-indigo-700 font-black rounded-xl transition-all flex items-center gap-2 border-r border-indigo-500/30 text-xs"><Printer size={16} /><span>{isRTL ? 'أفقي' : 'L'}</span></button>
                <button onClick={() => printElement('printable-form', 'portrait')} className="px-4 py-2 text-white hover:bg-indigo-700 font-black rounded-xl transition-all text-xs"><span>{isRTL ? 'رأسي' : 'P'}</span></button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Settings Panel */}
        <div className="lg:col-span-1 space-y-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[24px] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
                <h3 className="font-black text-slate-800 dark:text-white flex items-center gap-2 border-b border-slate-50 dark:border-slate-800 pb-4 text-sm">
                    <CreditCard size={18} className="text-indigo-500" />
                    {isRTL ? 'بيانات السند' : 'Voucher Details'}
                </h3>
                <div className="space-y-4">
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">التاريخ</label>
                        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold outline-none focus:ring-2 focus:ring-indigo-500 text-sm" />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">{voucherType === 'staff' ? 'الموظف' : 'المستفيد'}</label>
                        <div className="relative">
                            {voucherType === 'staff' ? (
                                <select value={selectedEmpId} onChange={(e) => setSelectedEmpId(e.target.value)} className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold outline-none appearance-none cursor-pointer text-sm">
                                    <option value="">-- اختر موظف --</option>
                                    {employees.map(emp => (<option key={emp.id} value={emp.id}>{emp.name}</option>))}
                                </select>
                            ) : (
                                <input type="text" value={payTo} onChange={(e) => setPayTo(e.target.value)} placeholder="الاسم..." className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold outline-none text-sm" />
                            )}
                        </div>
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">المبلغ (أرقام)</label>
                        <input type="text" value={amount} onChange={handleAmountChange} placeholder="0.00" className="w-full px-4 py-2.5 bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-800 rounded-xl font-black text-emerald-600 text-lg outline-none" />
                    </div>
                    {voucherType === 'customer' && (
                        <div className="space-y-1 animate-in slide-in-from-top-2">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">رقم الوثيقة</label>
                            <input type="text" value={docNo} onChange={(e) => setDocNo(e.target.value)} placeholder="00000" className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-bold outline-none text-sm" />
                        </div>
                    )}
                </div>
            </div>
            <div className={`p-5 rounded-[24px] text-white shadow-xl transition-all duration-500 ${voucherType === 'staff' ? 'bg-indigo-600' : 'bg-slate-800'}`}>
                <p className="text-[10px] font-bold opacity-80 uppercase tracking-widest mb-1 flex items-center gap-1"><Sparkles size={12}/> التفقيط</p>
                <p className="font-black text-sm leading-relaxed">{amountWords || '---'}</p>
            </div>
        </div>

        {/* Studio View */}
        <div className="lg:col-span-3">
            <div className="bg-slate-200/50 dark:bg-slate-950 p-4 md:p-8 rounded-[40px] shadow-inner flex justify-center overflow-x-auto min-h-[800px]">
                <div id="printable-form" className="bg-white text-black shadow-2xl relative box-border transform origin-top transition-all duration-500" style={{ width: '210mm', minHeight: '297mm', fontFamily: fontFamily, fontSize: `${fontSize}rem` }} dir="rtl">
                  <div className={`flex-1 m-2 border-4 border-double p-8 flex flex-col transition-colors duration-500 ${voucherType === 'staff' ? 'border-indigo-900' : 'border-black'}`}>
                    
                    {/* Official Header */}
                    <div className="flex justify-between items-start mb-6 border-b-2 border-black pb-4">
                      <div className="text-right pt-2">
                        <h2 className="text-lg font-bold">المكتب القطري الموحد للتأمين</h2>
                        <h3 className="text-base text-gray-600 font-sans">Unified Qatari Insurance Bureau</h3>
                        <p className="text-[10px] font-bold text-slate-400 mt-0.5">منفذ أبو سمرة الحدودي</p>
                      </div>
                      <div className="text-center pt-6">
                        <h1 className={`text-3xl font-black tracking-tight ${voucherType === 'staff' ? 'text-indigo-900' : 'text-black'}`}>
                            {voucherType === 'staff' ? 'سند صرف موظفين' : 'سند صرف عملاء'}
                        </h1>
                        <div className={`h-1 w-24 mx-auto mt-2 rounded-full ${voucherType === 'staff' ? 'bg-amber-400' : 'bg-indigo-600'}`}></div>
                      </div>
                      <div className="text-left flex flex-col items-center">
                          {logoUrl ? (
                              <img src={logoUrl} alt="Logo" style={{ width: `${logoSize}px` }} className="object-contain max-h-20" />
                          ) : (
                              <div className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center text-[10px] text-gray-400 font-bold">
                                  <ImageIcon size={18} />
                                  <span>شعار</span>
                              </div>
                          )}
                      </div>
                    </div>

                    <div className="flex justify-between items-center mb-8 px-4">
                        <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-400 uppercase text-[10px]">Voucher ID:</span>
                            <span className="font-sans font-black text-base">#{docNo || '---'}</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <span className="font-bold text-base">التاريخ:</span>
                            <div className="border-b-2 border-slate-200 px-4 py-0.5 font-sans font-black text-lg">{date}</div>
                        </div>
                    </div>

                    {/* Main Content Box */}
                    <div className="flex border-4 border-black mb-10 mx-4 rounded-xl overflow-hidden shadow-sm">
                        <div className={`${voucherType === 'staff' ? 'w-full' : 'w-1/2'} border-l-4 border-black`}>
                            <div className="border-b-4 border-black p-2 text-center font-black text-lg bg-slate-100 flex items-center justify-center gap-2">
                                {voucherType === 'staff' ? <Users size={18} /> : <User size={18} />}
                                <span>{voucherType === 'staff' ? 'إسم الموظف المستحق' : 'يصرف للسيد / العميل'}</span>
                            </div>
                            <div className="p-4 h-16 flex items-center justify-center font-black text-2xl text-indigo-900">
                                {selectedEmp ? selectedEmp.name : (payTo || "....................................")}
                            </div>
                        </div>
                        {voucherType === 'customer' && (
                            <div className="w-1/2">
                                <div className="border-b-4 border-black p-2 text-center font-black text-lg bg-slate-100 flex items-center justify-center gap-2">
                                    <Hash size={18} />
                                    <span>رقم الوثيقة</span>
                                </div>
                                <div className="p-4 h-16 flex items-center justify-center font-black text-3xl text-slate-800 font-sans tracking-widest">
                                    {docNo || "-------"}
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="px-4 space-y-8">
                        <div className="flex items-center gap-6">
                            <div className="flex items-center gap-4 bg-slate-50 p-5 rounded-2xl border-2 border-slate-200 flex-1 relative overflow-hidden">
                                <span className="text-lg font-black text-slate-500 whitespace-nowrap">مبلغ وقدره:</span>
                                <div className="flex-1 text-center font-sans font-black text-4xl text-emerald-700 tracking-tighter">
                                    {amount ? parseFloat(amount).toLocaleString(undefined, { minimumFractionDigits: 2 }) : "0.00"}
                                </div>
                                <span className="text-lg font-black text-slate-900 ml-4">ريال قطري</span>
                                <div className="absolute right-0 top-0 h-full w-2 bg-emerald-500"></div>
                            </div>
                        </div>

                        <div className="flex items-start gap-6">
                            <div className="w-32 pt-2 flex flex-col">
                                <span className="font-black text-lg text-slate-800">المبلغ كتابة:</span>
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Amount in Words</span>
                            </div>
                            <div className="flex-1 bg-slate-50/50 p-4 rounded-2xl border-2 border-dashed border-slate-300 min-h-[50px]">
                                <p className="text-lg font-black text-slate-700 leading-relaxed">
                                    {amountWords || "................................................................................................................"}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-6">
                            <div className="w-32 flex flex-col">
                                <span className="font-black text-lg text-slate-800">وذلك قيمة:</span>
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Description</span>
                            </div>
                            <div className="flex-1 border-b-2 border-dotted border-slate-400 pb-1">
                                <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="سبب الصرف..." className="w-full bg-transparent outline-none font-black text-xl text-slate-800" />
                            </div>
                        </div>
                    </div>

                    <div className="mt-auto px-12 pt-16 pb-8 flex justify-between items-end">
                        <div className="text-center w-64">
                            <h3 className="font-black text-lg text-slate-400 mb-8 uppercase tracking-widest">توقيع المستلم</h3>
                            <div className="border-t-2 border-slate-900 pt-3 w-full">
                                <span className="font-black text-xl text-slate-800 truncate block">
                                    {selectedEmp ? selectedEmp.name : (payTo || "............................")}
                                </span>
                            </div>
                        </div>
                        
                        <div className="text-center w-72">
                            <div className={`p-3 rounded-2xl mb-4 border-2 ${voucherType === 'staff' ? 'bg-indigo-50 border-indigo-200' : 'bg-slate-50 border-slate-200'}`}>
                                <h3 className="font-black text-lg text-indigo-950">يعتمد / مشرف الشفت</h3>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Authorized Supervisor</p>
                            </div>
                            <input type="text" value={shiftManager || systemSettings.defaultManagerName} onChange={(e) => setShiftManager(e.target.value)} className="w-full text-center bg-transparent border-none outline-none font-black text-2xl text-slate-900" placeholder="الاسم..." />
                        </div>
                    </div>
                  </div>
                </div>
            </div>
        </div>
      </div>
      
      <style>{`
        @media print {
            body { background: white !important; }
            #printable-form { box-shadow: none !important; border: none !important; margin: 0 !important; width: 100% !important; padding: 0 !important; }
            input::placeholder { color: transparent !important; }
            .bg-slate-50 { background-color: #f8fafc !important; -webkit-print-color-adjust: exact; }
            .bg-indigo-50 { background-color: #eef2ff !important; -webkit-print-color-adjust: exact; }
            .bg-slate-100 { background-color: #f1f5f9 !important; -webkit-print-color-adjust: exact; }
            .text-indigo-900 { color: #1e1b4b !important; }
            .text-emerald-700 { color: #047857 !important; }
            .border-black { border-color: #000000 !important; }
            .border-indigo-900 { border-color: #1e1b4b !important; }
            input { color: #000000 !important; }
        }
      `}</style>
    </div>
  );
};

export default React.memo(PaymentVoucherForm);
