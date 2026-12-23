
import React, { useState, useEffect, useMemo } from 'react';
import { Employee, SavedDocument } from '../types';
import { translations } from '../utils/translations';
import { Printer, Save, RotateCcw, FileSpreadsheet, Download, CheckCircle2, AlertTriangle, Calculator, FileText } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';

interface EmployeeCashClosingFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
}

const EmployeeCashClosingForm: React.FC<EmployeeCashClosingFormProps> = ({ employees, lang, logoUrl, onLogoUpload, onSaveDocument, initialData }) => {
  const t = translations[lang].employeeCashClosing;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  
  // المصفوفة المطابقة تماماً للصورة المرسلة (بترتيبها وأرقامها)
  const getInitialRows = () => [
    { id: 1, currency: 'ريال قطري', amount: '', rate: '1.00', calculated: 0 },
    { id: 3, currency: 'ريال سعودي', amount: '', rate: '0.90', calculated: 0 },
    { id: 7, currency: 'درهم اماراتي', amount: '', rate: '0.90', calculated: 0 },
    { id: 6, currency: 'ريال عماني', amount: '', rate: '9.00', calculated: 0 },
    { id: 5, currency: 'دينار كويتي', amount: '', rate: '10.50', calculated: 0 },
    { id: 4, currency: 'دينار بحريني', amount: '', rate: '9.00', calculated: 0 },
    { id: 2, currency: 'دولار', amount: '', rate: '3.50', calculated: 0 },
    { id: 35, currency: 'يورو', amount: '', rate: '4.00', calculated: 0 },
    { id: 10, currency: 'دينار اردني', amount: '', rate: '5.00', calculated: 0 },
    { id: 99, currency: 'السحب الالي', amount: '', rate: '1.00', calculated: 0 }, 
  ];

  const [rows, setRows] = useState(getInitialRows());
  const [systemTotalAmount, setSystemTotalAmount] = useState(''); 
  const selectedEmp = employees.find(e => e.id === selectedEmpId);

  useEffect(() => { 
    if (initialData) { 
        if(initialData.date) setDate(initialData.date); 
        if(initialData.selectedEmpId) setSelectedEmpId(initialData.selectedEmpId); 
        if(initialData.rows) setRows(initialData.rows); 
        if(initialData.systemTotalAmount) setSystemTotalAmount(initialData.systemTotalAmount); 
    } 
  }, [initialData]);

  const handleRowChange = (id: number, field: 'amount' | 'rate', val: string) => {
    if (val !== '' && !/^\d*\.?\d*$/.test(val)) return;
    setRows(prevRows => prevRows.map(row => {
        if (row.id === id) {
            const amount = field === 'amount' ? parseFloat(val || '0') : parseFloat(row.amount || '0');
            const rate = field === 'rate' ? parseFloat(val || '0') : parseFloat(row.rate || '0');
            return { ...row, [field]: val, calculated: amount * rate };
        }
        return row;
    }));
  };

  const employeeTotal = useMemo(() => rows.reduce((acc, r) => acc + r.calculated, 0), [rows]);
  const sysTotalNum = parseFloat(systemTotalAmount) || 0;
  const difference = employeeTotal - sysTotalNum;

  const handleExportExcel = () => {
    const element = document.getElementById('printable-form');
    if (!element) return;
    const clone = element.cloneNode(true) as HTMLElement;
    
    // تنظيف واجهة التصدير
    clone.querySelectorAll('.print-hidden, button, input[type="range"]').forEach(el => el.remove());
    
    // تحويل المدخلات لنصوص ثابتة
    clone.querySelectorAll('input, select').forEach(input => {
      const val = (input as HTMLInputElement).value || '';
      const span = document.createElement('span');
      span.innerText = val;
      span.style.fontWeight = 'bold';
      if (input.parentNode) input.parentNode.replaceChild(span, input);
    });

    const template = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Cairo', sans-serif; direction: rtl; }
          table { border-collapse: collapse; width: 100%; border: 1px solid #000; }
          td, th { border: 1px solid #000; padding: 10px; text-align: center; font-weight: bold; font-size: 12pt; }
          .bg-sky { background-color: #e0f2fe !important; }
          .bg-gray { background-color: #f3f4f6 !important; }
        </style>
      </head>
      <body>
        <div style="direction: rtl;">${clone.innerHTML}</div>
      </body>
      </html>
    `;
    
    const blob = new Blob(['\ufeff', template], { type: 'application/vnd.ms-excel' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `إيصال_شفت_${selectedEmp?.name || 'موظف'}_${date}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(isRTL ? "✅ تم تصدير ملف الإكسل بنجاح" : "✅ Exported to Excel");
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] shadow-sm border border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 print:hidden">
        <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl">
                <Calculator size={30} />
            </div>
            <div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">إيصال استلام الشفت</h2>
                <p className="text-slate-500 text-sm font-medium">Reconciliation & Receipt Management</p>
            </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap justify-end">
            <button onClick={() => { setSystemTotalAmount(''); setRows(getInitialRows()); }} className="p-3 bg-rose-50 text-rose-600 rounded-2xl hover:bg-rose-100 transition-all border border-rose-100" title="تفريغ"><RotateCcw size={20} /></button>
            <button onClick={handleExportExcel} className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-lg transition-all active:scale-95 text-sm">
                <FileSpreadsheet size={18} />
                <span>تصدير إكسل</span>
            </button>
            <button onClick={() => onSaveDocument?.({ type: 'EmployeeCashClosing', title: `إيصال شفت - ${selectedEmp?.name || '---'}`, date: new Date().toISOString(), employeeName: selectedEmp?.name, data: { date, selectedEmpId, rows, employeeTotal, systemTotalAmount } })} className="bg-white border border-slate-200 text-slate-700 px-5 py-3 rounded-2xl font-bold transition-all shadow-sm text-sm flex items-center gap-2 hover:bg-slate-50"><Save size={18} className="text-indigo-600" /><span>حفظ للأرشيف</span></button>
            <button onClick={() => printElement('printable-form', 'portrait')} className="bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-xl font-black transition-all text-sm flex items-center gap-2 hover:bg-black"><Printer size={18} /><span>طباعة</span></button>
        </div>
      </div>

      <div className="bg-slate-200 dark:bg-slate-950 p-6 md:p-10 rounded-[48px] overflow-x-auto flex justify-center shadow-inner">
        <div id="printable-form" className="bg-white text-black shadow-2xl relative box-border rounded-sm" style={{ width: '210mm', minHeight: '297mm', fontFamily: "'Cairo', 'Inter', sans-serif" }} dir="rtl">
          <div className="p-10 h-full flex flex-col">
            
            {/* عنوان التقرير من الصورة */}
            <div className="mb-6">
                <h3 className="text-lg font-bold text-slate-800">ملخص إستلام المبالغ اليومية</h3>
            </div>

            <table className="w-full border-collapse border-[1.5px] border-black text-center text-sm font-bold">
                <thead className="bg-[#e0f2fe] text-black">
                    <tr className="h-10">
                        <th className="border border-black p-1 w-16 text-base">الرقم</th>
                        <th className="border border-black p-1 w-48 text-base">العملة</th>
                        <th className="border border-black p-1 w-40 text-base">المبلغ</th>
                        <th className="border border-black p-1 w-32 text-base">سعر التحويل</th>
                        <th className="border border-black p-1 w-44 text-base">المبلغ بالقطري</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row) => (
                        <tr key={row.id} className="h-11 hover:bg-slate-50">
                            <td className="border border-black p-1 bg-gray-50 text-base">{row.id}</td>
                            <td className="border border-black p-1 text-right pr-6 text-base">{row.currency}</td>
                            <td className="border border-black p-0">
                                <input 
                                    type="text" 
                                    value={row.amount} 
                                    onChange={(e) => handleRowChange(row.id, 'amount', e.target.value)} 
                                    className="w-full h-full text-center font-bold bg-white focus:bg-yellow-50 outline-none p-1 text-base font-sans" 
                                    placeholder="0"
                                />
                            </td>
                            <td className="border border-black p-0">
                                <input 
                                    type="text" 
                                    value={row.rate} 
                                    onChange={(e) => handleRowChange(row.id, 'rate', e.target.value)} 
                                    className="w-full h-full text-center font-bold bg-gray-50 outline-none p-1 text-base font-sans" 
                                />
                            </td>
                            <td className="border border-black p-1 text-base font-sans">
                                {row.calculated > 0 ? row.calculated.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0.00'}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {/* جدول الخلاصة في الأسفل جهة اليسار كما في الصورة بالضبط */}
            <div className="flex justify-start mt-12">
                <table className="w-[450px] border-collapse border-2 border-black text-lg font-bold">
                    <tbody>
                        <tr className="h-14">
                            <td className="border border-black p-3 text-center w-40 font-sans">{employeeTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td className="border border-black p-3 text-right pr-4 bg-gray-50 w-64">إجمالي المبالغ من الموظفين</td>
                        </tr>
                        <tr className="h-14">
                            <td className="border border-black p-0 text-center font-sans">
                                <input 
                                    type="text" 
                                    value={systemTotalAmount} 
                                    onChange={(e) => { if (e.target.value === '' || /^\d*\.?\d*$/.test(e.target.value)) setSystemTotalAmount(e.target.value); }} 
                                    className="w-full h-full text-center font-bold p-2 outline-none focus:bg-yellow-50 text-xl" 
                                    placeholder="0.00"
                                />
                            </td>
                            <td className="border border-black p-3 text-right pr-4 bg-gray-50">المبلغ الإجمالي حسب النظام</td>
                        </tr>
                        <tr className={`h-14 ${Math.abs(difference) > 0.01 ? 'text-red-700' : 'text-slate-900'}`}>
                            <td className="border border-black p-3 text-center font-sans font-black">
                                ({Math.abs(difference).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                            </td>
                            <td className="border border-black p-3 text-right pr-4 bg-gray-50 flex items-center justify-between">
                                <span className="underline decoration-dotted decoration-red-500">الفرق</span>
                                <AlertTriangle size={18} className="text-red-500 opacity-50" />
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            {/* تذييل الصفحة للمعلومات الإضافية */}
            <div className="mt-auto pt-10 border-t border-slate-100 flex justify-between items-end print:hidden">
                <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Employee Reference</p>
                    <select value={selectedEmpId} onChange={(e) => setSelectedEmpId(e.target.value)} className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 font-bold text-sm outline-none">
                        <option value="">اختر الموظف...</option>
                        {employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                    </select>
                </div>
                <div className="text-center">
                    <CheckCircle2 className="mx-auto text-emerald-500 mb-1" size={24} />
                    <p className="text-[10px] font-black text-slate-400 uppercase">Verified System Output</p>
                </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default EmployeeCashClosingForm;
