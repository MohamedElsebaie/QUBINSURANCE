
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { SavedDocument } from '../types';
import { translations } from '../utils/translations';
import { 
  Printer, Save, RotateCcw, FileSpreadsheet, Calculator, CheckCircle2, 
  AlertCircle, X, Search, Calendar, ArrowUpDown, Copy, Trash2, 
  FileText, ChevronLeft, ChevronRight, MousePointer2, ChevronDown, 
  Upload, Loader2, FileDown
} from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';

interface DuplicateFormProps {
  lang: 'en' | 'ar';
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
}

interface RowData {
  id: string;
  sequence: number;
  vehicleNo: string;
  chassisNo: string;
  amount: string;
}

const MAX_CAPACITY = 500;

const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

const createEmptyTable = (): RowData[] => {
  return Array.from({ length: MAX_CAPACITY }).map((_, i) => ({
    id: generateId(),
    sequence: i + 1,
    vehicleNo: '',
    chassisNo: '',
    amount: ''
  }));
};

const normalizeString = (str: any): string => {
  if (str === null || str === undefined) return '';
  let s = String(str);
  const persianDigits = [/۰/g, /۱/g, /۲/g, /۳/g, /٤/g, /۵/g, /۶/g, /۷/g, /۸/g, /٩/g];
  const arabicDigits  = [/٠/g, /١/g, /٢/g, /٣/g, /٤/g, /٥/g, /۶/g, /٧/g, /٨/g, /٩/g];
  for (let i = 0; i < 10; i++) {
    s = s.replace(persianDigits[i], i.toString()).replace(arabicDigits[i], i.toString());
  }
  return s.trim().toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, '')
    .replace(/[^\w\u0600-\u06FF]/g, '');   
};

const parseAmount = (str: string): number => {
  if (!str) return 0;
  let s = str;
  const arabicDigits = [/٠/g, /١/g, /٢/g, /٣/g, /٤/g, /٥/g, /٦/g, /٧/g, /٨/g, /٩/g];
  for (let i = 0; i < 10; i++) { s = s.replace(arabicDigits[i], i.toString()); }
  const clean = s.replace(/[^0-9.]/g, '');
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
};

const ProfessionalDatePicker = ({ date, onChange, lang }: { date: string; onChange: (d: string) => void; lang: 'en' | 'ar' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const validDate = useMemo(() => { const d = new Date(date); return isNaN(d.getTime()) ? new Date() : d; }, [date]);
  const [currentMonth, setCurrentMonth] = useState(validDate);
  const containerRef = useRef<HTMLDivElement>(null);
  const isRTL = lang === 'ar';
  
  useEffect(() => { 
    const handleClick = (e: MouseEvent) => { 
        if (containerRef.current && !containerRef.current.contains(e.target as Node)) { setIsOpen(false); } 
    }; 
    document.addEventListener('mousedown', handleClick); 
    return () => document.removeEventListener('mousedown', handleClick); 
  }, []);

  const handleDayClick = (day: number) => { 
      const selectedDate = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day, 12); 
      onChange(selectedDate.toISOString().split('T')[0]); 
      setIsOpen(false); 
  };

  const monthNames = lang === 'ar' ? ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'] : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const weekDays = lang === 'ar' ? ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'] : ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const startDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay(); 
  const adjustedStartDay = (startDay + 1) % 7; 

  return (
    <div className="relative h-full" ref={containerRef}>
      <button onClick={() => setIsOpen(!isOpen)} className="flex items-center justify-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-4 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors">
          <Calendar size={18} className="text-indigo-500"/><span className="font-bold text-slate-800 dark:text-white font-sans">{validDate.toISOString().split('T')[0]}</span><ChevronDown size={16} className="text-slate-400" />
      </button>
      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white rounded-xl shadow-xl border border-gray-300 p-5 z-50 w-80 ${isRTL ? 'right-0' : 'left-0'}`}>
          <div className="flex justify-between items-center mb-4">
              <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))} className="p-1 hover:bg-gray-100 rounded">
                <ChevronRight size={20} className={isRTL ? "" : "rotate-180"} />
              </button>
              <span className="font-bold">{monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}</span>
              <button onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))} className="p-1 hover:bg-gray-100 rounded">
                <ChevronLeft size={20} className={isRTL ? "" : "rotate-180"} />
              </button>
          </div>
          <div className="grid grid-cols-7 gap-1 mb-2 text-center text-xs font-bold text-gray-500 uppercase">{weekDays.map(d => <span key={d}>{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: adjustedStartDay }).map((_, i) => <div key={`empty-${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => { 
                const day = i + 1; 
                const isSelected = validDate.getDate() === day && validDate.getMonth() === currentMonth.getMonth() && validDate.getFullYear() === currentMonth.getFullYear(); 
                return (<button key={day} onClick={() => handleDayClick(day)} className={`h-9 w-9 rounded-lg text-sm flex items-center justify-center font-bold ${isSelected ? 'bg-black text-white' : 'text-gray-700 hover:bg-gray-100'}`}>{day}</button>); 
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const HeaderCell = ({ title, onCopy, onClear, onSelect, isSelected, lang }: { title: string, onCopy: () => void, onClear: () => void, onSelect: () => void, isSelected: boolean, lang: 'en'|'ar' }) => (
  <div onClick={(e) => { e.stopPropagation(); onSelect(); }} className={`flex items-center justify-between px-2 py-1 w-full h-full relative group cursor-pointer select-none transition-all duration-200 ${isSelected ? 'bg-indigo-600 text-white shadow-inner' : 'hover:bg-slate-200'}`} title={lang === 'ar' ? 'اضغط لتحديد العمود بالكامل' : 'Click to select entire column'}>
    <div className="flex items-center gap-2 overflow-hidden">{isSelected && <CheckCircle2 size={14} className="text-white animate-in zoom-in" />}<span className="truncate text-xs font-bold">{title}</span></div>
    <div className={`flex gap-1 ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} transition-opacity`}>
      <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); onCopy(); }} className={`p-1 rounded transition-colors ${isSelected ? 'hover:bg-indigo-500 text-indigo-200 hover:text-white' : 'hover:bg-indigo-100 text-indigo-400 hover:text-indigo-600'}`} title={lang === 'ar' ? 'نسخ العمود' : 'Copy Column'}><Copy size={14} /></button>
      <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClear(); }} className={`p-1 rounded transition-colors ${isSelected ? 'hover:bg-indigo-50 text-indigo-200 hover:text-white' : 'hover:bg-rose-100 text-slate-300 hover:text-rose-600'}`} title={lang === 'ar' ? 'مسح العمود' : 'Clear Column'}><Trash2 size={14} /></button>
    </div>
  </div>
);

const SmartCell = ({ value, colorStatus, onChange, onPaste, onFocus, isColumnSelected, placeholder }: { value: string, colorStatus: 'green' | 'red' | 'none', onChange: (v: string) => void, onPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void, onFocus: () => void, isColumnSelected: boolean, placeholder?: string }) => {
  let bgClass = 'bg-white text-slate-800 focus-within:bg-yellow-50';
  if (isColumnSelected) { bgClass = 'bg-indigo-100 text-indigo-900 font-bold ring-1 ring-inset ring-indigo-300'; } 
  else if (colorStatus === 'green') { bgClass = 'bg-yellow-500 text-black font-extrabold'; } 
  else if (colorStatus === 'red') { bgClass = 'bg-red-600 text-white font-extrabold placeholder-red-200'; }
  
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter') { e.preventDefault(); } };
  
  return (
    <div className={`w-full h-full p-0 relative ${bgClass} transition-colors duration-150`}>
        <textarea 
            value={value} 
            onChange={(e) => onChange(e.target.value)} 
            onPaste={onPaste} 
            onKeyDown={handleKeyDown} 
            onFocus={(e) => { onFocus(); e.target.select(); }} 
            placeholder={placeholder} 
            className={`w-full h-full bg-transparent resize-none outline-none border-none p-2 text-center font-bold text-sm ${isColumnSelected ? 'cursor-default' : ''}`} 
            rows={1} 
            style={{ minHeight: '40px', overflow: 'hidden' }} 
        />
        {!isColumnSelected && colorStatus === 'green' && <CheckCircle2 size={14} className="absolute right-1 top-1 text-black opacity-60 pointer-events-none" />}
        {!isColumnSelected && colorStatus === 'red' && <AlertCircle size={14} className="absolute right-1 top-1 text-white opacity-80 pointer-events-none" />}
    </div>
  );
};

const DuplicateForm: React.FC<DuplicateFormProps> = ({ lang, initialData }) => {
  const t = translations[lang].duplicate;
  const { showToast } = useToast();
  const isRTL = lang === 'ar';
  
  const saveToStore = useAppStore(state => state.handleSaveDocument);
  const setActiveTab = useAppStore(state => state.setActiveTab);

  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [mainTable, setMainTable] = useState<RowData[]>(createEmptyTable());
  const [searchTable, setSearchTable] = useState<RowData[]>(createEmptyTable());
  const [filterText, setFilterText] = useState('');
  const [selectedColumn, setSelectedColumn] = useState<{ isSearchTable: boolean, field: 'vehicleNo' | 'chassisNo' | 'amount' } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [boxNoToSearch, setBoxNoToSearch] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    if (initialData && !isLoaded) {
      const loadTable = (data: any[]): RowData[] => {
        if (!data) return createEmptyTable();
        const loaded = data.map((r: any) => ({ ...r, id: generateId() }));
        const full = [...loaded, ...Array.from({ length: Math.max(0, MAX_CAPACITY - loaded.length) }).map((_, i) => ({ id: generateId(), sequence: loaded.length + i + 1, vehicleNo: '', chassisNo: '', amount: '' }))];
        return full;
      };
      setMainTable(loadTable(initialData.mainTable));
      setSearchTable(loadTable(initialData.searchTable));
      if (initialData.date) setDate(initialData.date);
      setIsLoaded(true);
    }
  }, [initialData, isLoaded]);
  
  const mainDataMap = useMemo(() => {
    const map = new Map<string, { amount: number, found: boolean }>();
    mainTable.forEach(row => {
      const vKey = normalizeString(row.vehicleNo); 
      const cKey = normalizeString(row.chassisNo); 
      const amount = parseAmount(row.amount);
      if (vKey) map.set(`v_${vKey}`, { amount, found: true }); 
      if (cKey) map.set(`c_${cKey}`, { amount, found: true });
    });
    return map;
  }, [mainTable]);

  const searchDataMap = useMemo(() => {
    const map = new Map<string, { amount: number, found: boolean }>();
    searchTable.forEach(row => {
      const vKey = normalizeString(row.vehicleNo); 
      const cKey = normalizeString(row.chassisNo); 
      const amount = parseAmount(row.amount);
      if (vKey) map.set(`v_${vKey}`, { amount, found: true }); 
      if (cKey) map.set(`c_${cKey}`, { amount, found: true });
    });
    return map;
  }, [searchTable]);

  const handleCellChange = useCallback((isSearchTable: boolean, id: string, field: keyof Omit<RowData, 'id' | 'sequence'>, value: string) => {
    const setter = isSearchTable ? setSearchTable : setMainTable;
    setter(prev => prev.map(row => row.id === id ? { ...row, [field]: value } : row));
  }, []);

  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLTextAreaElement>, isSearchTable: boolean, startId: string, field: 'vehicleNo' | 'chassisNo' | 'amount') => {
    const pastedText = e.clipboardData.getData('text');
    if (!pastedText) return;
    if (pastedText.includes('\n') || pastedText.includes('\t')) {
        e.preventDefault(); 
        const lines = pastedText.split(/\r?\n/).filter(line => line.trim() !== ''); 
        const setter = isSearchTable ? setSearchTable : setMainTable;
        setter(prev => { 
            const newTable = [...prev]; 
            const startIndex = newTable.findIndex(r => r.id === startId); 
            if (startIndex === -1) return prev; 
            lines.forEach((line, i) => { 
                const targetIndex = startIndex + i; 
                if (targetIndex >= MAX_CAPACITY) return; 
                const cells = line.split('\t'); 
                let updatedRow = { ...newTable[targetIndex] }; 
                if (field === 'vehicleNo') { 
                    updatedRow.vehicleNo = cells[0]?.trim() || ''; 
                    if (cells.length > 1) updatedRow.chassisNo = cells[1]?.trim() || ''; 
                    if (cells.length > 2) updatedRow.amount = cells[2]?.trim() || ''; 
                } else if (field === 'chassisNo') { 
                    updatedRow.chassisNo = cells[0]?.trim() || ''; 
                    if (cells.length > 1) updatedRow.amount = cells[1]?.trim() || ''; 
                } else if (field === 'amount') { 
                    updatedRow.amount = cells[0]?.trim() || ''; 
                } 
                newTable[targetIndex] = updatedRow; 
            }); 
            return newTable; 
        });
    }
  }, []);

  const handleImportByBoxNo = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!boxNoToSearch.trim()) {
          showToast(isRTL ? '⚠️ يرجى إدخال رقم الصندوق أولاً' : 'Please enter Box Number first', 'error');
          e.target.value = ''; return;
      }
      setIsImporting(true);
      try {
          const XLSX = await import('xlsx');
          const arrayBuffer = await file.arrayBuffer(); 
          const workbook = XLSX.read(arrayBuffer); 
          const sheet = workbook.Sheets[workbook.SheetNames[0]]; 
          const rawData = XLSX.utils.sheet_to_json(sheet, { raw: false });
          
          if (rawData.length === 0) { 
              showToast(isRTL ? 'الملف فارغ' : 'File is empty', 'error'); 
              return; 
          }
          const keys = Object.keys(rawData[0] as object); 
          const boxCol = keys.find(k => /box|صندوق/i.test(k)) || 'BOX_NO'; 
          const plateCol = keys.find(k => /plate|car|vehicle|لوحة/i.test(k)) || 'PLATE_NO'; 
          const chassisCol = keys.find(k => /chassis|base|قاعدة/i.test(k)) || 'CHASSIS_NO'; 
          const amountCol = keys.find(k => /amount|total|prem|مبلغ/i.test(k)) || 'TOTAL_PREM_LOCAL';
          
          const targetBox = normalizeString(boxNoToSearch); 
          const matchedRecords: RowData[] = [];
          
          (rawData as any[]).forEach((row) => { 
              const rowBox = normalizeString(String(row[boxCol] || '')); 
              if (rowBox === targetBox) { 
                  matchedRecords.push({ 
                      id: generateId(), 
                      sequence: 0, 
                      vehicleNo: String(row[plateCol] || ''), 
                      chassisNo: String(row[chassisCol] || ''), 
                      amount: String(row[amountCol] || '') 
                  }); 
              } 
          });
          
          if (matchedRecords.length === 0) { 
              showToast(isRTL ? `❌ لم يتم العثور على سجلات للصندوق رقم ${boxNoToSearch}` : `No records for Box No ${boxNoToSearch}`, 'error'); 
          } else { 
              const newTable = createEmptyTable(); 
              matchedRecords.forEach((rec, i) => { 
                  if (i < MAX_CAPACITY) { 
                      newTable[i] = { ...rec, sequence: i + 1, id: newTable[i].id }; 
                  } 
              }); 
              setSearchTable(newTable); 
              showToast(isRTL ? `✅ تم استيراد ${matchedRecords.length} سجل بنجاح.` : `Imported ${matchedRecords.length} records.`); 
          }
      } catch (err) { 
          console.error(err); 
          showToast(isRTL ? 'حدث خطأ أثناء قراءة الملف' : 'Error reading file', 'error'); 
      } finally { 
          setIsImporting(false); 
          e.target.value = ''; 
      }
  };

  const handleClear = () => { 
      if (window.confirm(isRTL ? 'هل أنت متأكد من تفريغ جميع البيانات؟' : 'Clear all data?')) { 
          setMainTable(createEmptyTable()); 
          setSearchTable(createEmptyTable()); 
          setFilterText(''); 
          setSelectedColumn(null); 
          setBoxNoToSearch(''); 
      } 
  };
  
  const handleClearTable = (isSearchTable: boolean) => { 
      const msg = isSearchTable ? (isRTL ? 'تفريغ جدول البحث؟' : 'Clear Search Table?') : (isRTL ? 'تفريغ جدول الإدخال؟' : 'Clear Input Table?'); 
      if (window.confirm(msg)) { 
          const setter = isSearchTable ? setSearchTable : setMainTable; 
          setter(createEmptyTable()); 
          setSelectedColumn(null); 
      } 
  };
  
  const handleClearColumn = useCallback((isSearchTable: boolean, field: 'vehicleNo' | 'chassisNo' | 'amount') => { 
      const setter = isSearchTable ? setSearchTable : setMainTable; 
      setter(prev => prev.map(row => ({ ...row, [field]: '' }))); 
  }, []);
  
  const handleSort = () => { 
      const sorter = (a: RowData, b: RowData) => { 
          const hasA = a.vehicleNo.trim() || a.chassisNo.trim() || a.amount.trim(); 
          const hasB = b.vehicleNo.trim() || b.chassisNo.trim() || b.amount.trim(); 
          if (!hasA && !hasB) return 0; 
          if (!hasA) return 1; 
          if (!hasB) return -1; 
          return parseAmount(a.amount) - parseAmount(b.amount); 
      }; 
      setMainTable(prev => [...prev].sort(sorter).map((r, i) => ({ ...r, sequence: i + 1 }))); 
      setSearchTable(prev => [...prev].sort(sorter).map((r, i) => ({ ...r, sequence: i + 1 }))); 
  };
  
  const handleCopyColumn = useCallback((isSearchTable: boolean, field: 'vehicleNo' | 'chassisNo' | 'amount') => { 
      const table = isSearchTable ? searchTable : mainTable; 
      const text = table.map(r => r[field]).filter(val => val && val.trim() !== '').join('\n'); 
      navigator.clipboard.writeText(text).then(() => showToast(isRTL ? 'تم النسخ' : 'Copied')); 
  }, [mainTable, searchTable, isRTL]);
  
  const handleSaveToArchive = () => { 
    const cleanMain = mainTable.filter(r => r.vehicleNo.trim() || r.chassisNo.trim() || r.amount.trim()); 
    const cleanSearch = searchTable.filter(r => r.vehicleNo.trim() || r.chassisNo.trim() || r.amount.trim()); 
    
    if (cleanMain.length === 0 && cleanSearch.length === 0) {
        showToast(isRTL ? '⚠️ لا توجد بيانات مسجلة لحفظها' : '⚠️ No data to save', 'error');
        return;
    }

    const docData = { 
        type: 'DuplicateForm' as const, 
        title: `Duplicate Check - ${date}`, 
        date: new Date().toISOString(), 
        data: { date, mainTable: cleanMain, searchTable: cleanSearch } 
    };

    saveToStore(docData);
    showToast(isRTL ? '✅ تم الحفظ في الأرشيف' : '✅ Saved to Archive', 'success');
    if (window.confirm(isRTL ? 'تم الحفظ! هل تريد الانتقال للأرشيف؟' : 'Saved! View in archive?')) {
        setActiveTab('archive');
    }
  };

  useEffect(() => { 
      const handleKeyDown = (e: KeyboardEvent) => { 
          if (e.altKey && !e.ctrlKey && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); handleClearTable(false); return; } 
          if (e.ctrlKey && e.altKey && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); handleClearTable(true); return; } 
          if (selectedColumn && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); handleClearColumn(selectedColumn.isSearchTable, selectedColumn.field); } 
      }; 
      document.addEventListener('keydown', handleKeyDown); 
      return () => document.removeEventListener('keydown', handleKeyDown); 
  }, [selectedColumn, handleClearColumn, isRTL]); 
  
  const handleSelectColumn = (isSearchTable: boolean, field: 'vehicleNo' | 'chassisNo' | 'amount') => { 
      setSelectedColumn({ isSearchTable, field }); 
      if (containerRef.current) { containerRef.current.focus(); } 
  };
  
  const getVisibleRows = (table: RowData[]) => { 
      if (filterText) { return table.filter(r => r.vehicleNo.toLowerCase().includes(filterText.toLowerCase()) || r.chassisNo.toLowerCase().includes(filterText.toLowerCase()) || r.amount.toLowerCase().includes(filterText.toLowerCase())); } 
      let lastIdx = -1; 
      for (let i = table.length - 1; i >= 0; i--) { if (table[i].vehicleNo.trim() || table[i].chassisNo.trim() || table[i].amount.trim()) { lastIdx = i; break; } } 
      const displayCount = Math.max(lastIdx + 20, 50); 
      return table.slice(0, displayCount); 
  };
  
  const visibleMain = getVisibleRows(mainTable); 
  const visibleSearch = getVisibleRows(searchTable); 
  const totalMain = useMemo(() => mainTable.reduce((sum, r) => sum + parseAmount(r.amount), 0), [mainTable]); 
  const totalSearch = useMemo(() => searchTable.reduce((sum, r) => sum + parseAmount(r.amount), 0), [searchTable]); 
  const difference = totalMain - totalSearch;

  return (
    <div ref={containerRef} tabIndex={0} className="animate-fade-in space-y-6 pb-10 outline-none" onClick={() => setSelectedColumn(null)}> 
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-4"><h2 className="text-2xl font-bold text-slate-800 dark:text-white">{t.title}</h2><ProfessionalDatePicker date={date} onChange={setDate} lang={lang} /></div>
        
        <div className="bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2">
            <div className="relative"><input type="text" value={boxNoToSearch} onChange={(e) => setBoxNoToSearch(e.target.value)} placeholder={isRTL ? 'رقم الصندوق...' : 'Box No...'} className="w-32 px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none" /></div>
            <div className="relative">
                <input type="file" id="excel-import-box" className="hidden" accept=".xlsx, .csv" onChange={handleImportByBoxNo} disabled={isImporting} />
                <label 
                    htmlFor="excel-import-box" 
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-sm cursor-pointer transition-all ${isImporting ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md'}`}
                    onClick={(e) => {
                        if (!boxNoToSearch.trim()) {
                            e.preventDefault();
                            showToast(isRTL ? '⚠️ يرجى إدخال رقم الصندوق أولاً' : 'Please enter Box Number first', 'error');
                        }
                    }}
                >
                    {isImporting ? <Loader2 size={16} className="animate-spin" /> : <FileSpreadsheet size={16} />}
                    <span className="hidden sm:inline">{isRTL ? 'استيراد من الإكسل' : 'Import from Excel'}</span>
                </label>
            </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 justify-end">
            {selectedColumn && (<div className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-bold animate-in fade-in slide-in-from-right-4 flex items-center gap-2 shadow-lg"><MousePointer2 size={16} /><span>{isRTL ? 'العمود محدد: اضغط Delete للمسح' : 'Column Selected: Press Delete'}</span></div>)}
            <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="text" value={filterText} onChange={(e) => setFilterText(e.target.value)} placeholder={isRTL ? 'بحث...' : 'Search...'} className="pl-9 pr-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-sm font-bold w-40 focus:w-60 transition-all outline-none" />{filterText && <button onClick={() => setFilterText('')} className="absolute right-2 top-1/2 -translate-y-1/2"><X size={14}/></button>}</div>
            <button onClick={handleSort} className="bg-blue-50 text-blue-600 hover:bg-blue-100 px-3 py-2 rounded-lg font-bold text-sm flex gap-2 border border-blue-200"><ArrowUpDown size={16}/> {isRTL ? 'فرز' : 'Sort'}</button>
            <button onClick={handleClear} className="bg-rose-50 text-rose-600 hover:bg-rose-100 px-3 py-2 rounded-lg font-bold text-sm flex gap-2 border border-rose-200"><RotateCcw size={16}/> {isRTL?'تفريغ':'Clear'}</button>
            <button onClick={() => printElement('printable-form')} className="bg-slate-50 text-slate-600 hover:bg-slate-100 px-3 py-2 rounded-lg font-bold text-sm flex gap-2 border border-slate-200"><FileSpreadsheet size={16}/> Excel</button>
            <button onClick={handleSaveToArchive} className="bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-3 py-2 rounded-lg font-bold text-sm flex gap-2 shadow-sm"><Save size={16}/> {t.saveToArchive}</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4" onClick={e => e.stopPropagation()}><div className="bg-slate-800 text-white p-4 rounded-xl shadow-lg relative overflow-hidden"><div className="absolute right-0 top-0 p-4 opacity-10"><Calculator size={64}/></div><p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">{t.searchTableTitle}</p><span className="text-3xl font-black">{totalSearch.toLocaleString()}</span></div><div className="bg-indigo-600 text-white p-4 rounded-xl shadow-lg relative overflow-hidden"><div className="absolute right-0 top-0 p-4 opacity-10"><Calculator size={64}/></div><p className="text-xs font-bold text-indigo-200 uppercase tracking-widest mb-1">{t.mainTableTitle}</p><span className="text-3xl font-black">{totalMain.toLocaleString()}</span></div><div className={`p-4 rounded-xl border-2 relative overflow-hidden ${Math.abs(difference) < 0.01 ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'}`}><p className="text-xs font-bold uppercase tracking-widest mb-1 opacity-70">الفرق</p><span className="text-3xl font-black">{difference.toLocaleString()}</span><div className="absolute right-4 top-1/2 -translate-y-1/2">{Math.abs(difference) < 0.01 ? <CheckCircle2 size={32} /> : <AlertCircle size={32} />}</div></div></div>

      <div className="bg-slate-100 dark:bg-slate-800/50 p-2 md:p-6 rounded-2xl overflow-x-auto" onClick={e => e.stopPropagation()}>
        <div id="printable-form" className="bg-white mx-auto shadow-xl min-h-[297mm] w-[210mm] p-8 flex flex-col gap-6" dir="rtl">
            <div className="flex justify-between items-end border-b-4 border-slate-800 pb-4">
                <div><h1 className="text-3xl font-black text-slate-900">{t.title}</h1><p className="text-slate-500 font-bold">{t.subtitle}</p></div>
                <div className="text-left font-bold text-lg text-slate-700">Date: {new Date(date).toLocaleDateString('en-GB')}</div>
            </div>
            <div className="flex gap-4 items-start">
                <div className="flex-1 border-2 border-slate-300 rounded-lg overflow-hidden bg-white">
                    <div className="bg-slate-800 text-white text-center py-2 font-bold text-lg relative group">
                        {t.searchTableTitle}
                        <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleClearTable(true); }} className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-red-500 hover:bg-red-600 text-white rounded-lg shadow-md transition-all flex items-center justify-center border border-red-400 z-50 cursor-pointer" title={isRTL ? 'تفريغ الجدول (Ctrl+Alt+Del)' : 'Clear Table'}><Trash2 size={16} /></button>
                    </div>
                    <div className="flex bg-slate-100 text-xs font-bold border-b border-slate-300 py-2 text-slate-600">
                        <div className="w-[8%] text-center border-l border-slate-300">{t.sequence}</div>
                        <div className="w-[36%] border-l border-slate-300"><HeaderCell title={t.vehicleNo} onCopy={() => handleCopyColumn(true, 'vehicleNo')} onClear={() => handleClearColumn(true, 'vehicleNo')} onSelect={() => handleSelectColumn(true, 'vehicleNo')} isSelected={selectedColumn?.isSearchTable === true && selectedColumn?.field === 'vehicleNo'} lang={lang} /></div>
                        <div className="w-[36%] border-l border-slate-300"><HeaderCell title={t.chassisNo} onCopy={() => handleCopyColumn(true, 'chassisNo')} onClear={() => handleClearColumn(true, 'chassisNo')} onSelect={() => handleSelectColumn(true, 'chassisNo')} isSelected={selectedColumn?.isSearchTable === true && selectedColumn?.field === 'chassisNo'} lang={lang} /></div>
                        <div className="w-[20%]"><HeaderCell title={t.amount} onCopy={() => handleCopyColumn(true, 'amount')} onClear={() => handleClearColumn(true, 'amount')} onSelect={() => handleSelectColumn(true, 'amount')} isSelected={selectedColumn?.isSearchTable === true && selectedColumn?.field === 'amount'} lang={lang} /></div>
                    </div>
                    {visibleSearch.map((row) => { 
                        const vKey = normalizeString(row.vehicleNo); 
                        const cKey = normalizeString(row.chassisNo); 
                        const amountVal = parseAmount(row.amount); 
                        let vStatus: 'green' | 'red' | 'none' = 'none'; 
                        let cStatus: 'green' | 'red' | 'none' = 'none'; 
                        let aStatus: 'green' | 'red' | 'none' = 'none'; 
                        if (vKey) vStatus = mainDataMap.has(`v_${vKey}`) ? 'green' : 'red'; 
                        if (cKey) cStatus = mainDataMap.has(`c_${cKey}`) ? 'green' : 'red'; 
                        const matchData = mainDataMap.get(`v_${vKey}`) || mainDataMap.get(`c_${cKey}`); 
                        if (matchData && row.amount) { aStatus = Math.abs(amountVal - matchData.amount) < 0.01 ? 'green' : 'red'; } 
                        return (
                            <div key={row.id} className="flex border-b border-slate-200 last:border-b-0 min-h-[42px]">
                                <div className="w-[8%] flex items-center justify-center text-xs font-bold text-slate-400 bg-slate-50 border-l border-slate-200">{row.sequence}</div>
                                <div className="w-[36%] border-l border-slate-300"><SmartCell value={row.vehicleNo} colorStatus={vStatus} onChange={(v) => handleCellChange(true, row.id, 'vehicleNo', v)} onPaste={(e) => handlePaste(e, true, row.id, 'vehicleNo')} onFocus={() => setSelectedColumn(null)} isColumnSelected={selectedColumn?.isSearchTable === true && selectedColumn?.field === 'vehicleNo'} /></div>
                                <div className="w-[36%] border-l border-slate-200"><SmartCell value={row.chassisNo} colorStatus={cStatus} onChange={(v) => handleCellChange(true, row.id, 'chassisNo', v)} onPaste={(e) => handlePaste(e, true, row.id, 'chassisNo')} onFocus={() => setSelectedColumn(null)} isColumnSelected={selectedColumn?.isSearchTable === true && selectedColumn?.field === 'chassisNo'} /></div>
                                <div className="w-[20%]"><SmartCell value={row.amount} colorStatus={aStatus} onChange={(v) => handleCellChange(true, row.id, 'amount', v)} onPaste={(e) => handlePaste(e, true, row.id, 'amount')} onFocus={() => setSelectedColumn(null)} isColumnSelected={selectedColumn?.isSearchTable === true && selectedColumn?.field === 'amount'} placeholder="0.00" /></div>
                            </div>
                        ); 
                    })}
                    <div className="bg-slate-800 text-white p-3 flex justify-between font-bold text-lg sticky bottom-0"><span>الإجمالي</span><span>{totalSearch.toLocaleString()}</span></div>
                </div>
                <div className="flex-1 border-2 border-slate-300 rounded-lg overflow-hidden bg-white">
                    <div className="bg-indigo-600 text-white text-center py-2 font-bold text-lg relative group">
                        {t.mainTableTitle}
                        <button onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleClearTable(false); }} className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-white hover:bg-slate-100 text-red-600 rounded-lg shadow-md transition-all flex items-center justify-center border border-slate-200 z-50 cursor-pointer" title={isRTL ? 'تفريغ الجدول (Alt+Del)' : 'Clear Table'}><Trash2 size={16} /></button>
                    </div>
                    <div className="flex bg-slate-100 text-xs font-bold border-b border-slate-300 py-2 text-slate-600">
                        <div className="w-[8%] text-center border-l border-slate-300">{t.sequence}</div>
                        <div className="w-[36%] border-l border-slate-300"><HeaderCell title={t.vehicleNo} onCopy={() => handleCopyColumn(false, 'vehicleNo')} onClear={() => handleClearColumn(false, 'vehicleNo')} onSelect={() => handleSelectColumn(false, 'vehicleNo')} isSelected={selectedColumn?.isSearchTable === false && selectedColumn?.field === 'vehicleNo'} lang={lang} /></div>
                        <div className="w-[36%] border-l border-slate-300"><HeaderCell title={t.chassisNo} onCopy={() => handleCopyColumn(false, 'chassisNo')} onClear={() => handleClearColumn(false, 'chassisNo')} onSelect={() => handleSelectColumn(false, 'chassisNo')} isSelected={selectedColumn?.isSearchTable === false && selectedColumn?.field === 'chassisNo'} lang={lang} /></div>
                        <div className="w-[20%]"><HeaderCell title={t.amount} onCopy={() => handleCopyColumn(false, 'amount')} onClear={() => handleClearColumn(false, 'amount')} onSelect={() => handleSelectColumn(false, 'amount')} isSelected={selectedColumn?.isSearchTable === false && selectedColumn?.field === 'amount'} lang={lang} /></div>
                    </div>
                    {visibleMain.map((row) => { 
                        const vKey = normalizeString(row.vehicleNo); 
                        const cKey = normalizeString(row.chassisNo); 
                        const amountVal = parseAmount(row.amount); 
                        let vStatus: 'green' | 'red' | 'none' = 'none'; 
                        let cStatus: 'green' | 'red' | 'none' = 'none'; 
                        let aStatus: 'green' | 'red' | 'none' = 'none'; 
                        if (vKey) vStatus = searchDataMap.has(`v_${vKey}`) ? 'green' : 'red'; 
                        if (cKey) cStatus = searchDataMap.has(`c_${cKey}`) ? 'green' : 'red'; 
                        const matchData = searchDataMap.get(`v_${vKey}`) || searchDataMap.get(`c_${cKey}`); 
                        if (matchData && row.amount) { aStatus = Math.abs(amountVal - matchData.amount) < 0.01 ? 'green' : 'red'; } 
                        return (
                            <div key={row.id} className="flex border-b border-slate-200 last:border-b-0 min-h-[42px]">
                                <div className="w-[8%] flex items-center justify-center text-xs font-bold text-slate-400 bg-slate-50 border-l border-slate-200">{row.sequence}</div>
                                <div className="w-[36%] border-l border-slate-300"><SmartCell value={row.vehicleNo} colorStatus={vStatus} onChange={(v) => handleCellChange(false, row.id, 'vehicleNo', v)} onPaste={(e) => handlePaste(e, false, row.id, 'vehicleNo')} onFocus={() => setSelectedColumn(null)} isColumnSelected={selectedColumn?.isSearchTable === false && selectedColumn?.field === 'vehicleNo'} /></div>
                                <div className="w-[36%] border-l border-slate-200"><SmartCell value={row.chassisNo} colorStatus={cStatus} onChange={(v) => handleCellChange(false, row.id, 'chassisNo', v)} onPaste={(e) => handlePaste(e, false, row.id, 'chassisNo')} onFocus={() => setSelectedColumn(null)} isColumnSelected={selectedColumn?.isSearchTable === false && selectedColumn?.field === 'chassisNo'} /></div>
                                <div className="w-[20%]"><SmartCell value={row.amount} colorStatus={aStatus} onChange={(v) => handleCellChange(false, row.id, 'amount', v)} onPaste={(e) => handlePaste(e, false, row.id, 'amount')} onFocus={() => setSelectedColumn(null)} isColumnSelected={selectedColumn?.isSearchTable === false && selectedColumn?.field === 'amount'} placeholder="0.00" /></div>
                            </div>
                        ); 
                    })}
                    <div className="bg-indigo-600 text-white p-3 flex justify-between font-bold text-lg sticky bottom-0"><span>الإجمالي</span><span>{totalMain.toLocaleString()}</span></div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default DuplicateForm;
