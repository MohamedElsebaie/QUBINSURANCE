
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Employee, AttendanceRecord, AttendanceStatus } from '../types';
import { 
  Check, X, Clock, Calendar, Search, 
  Trash2, UserPlus, 
  Heart, Plane, Briefcase, Slash,
  ChevronLeft, ChevronRight, Edit, CalendarPlus, UserX, Shield
} from 'lucide-react';
import { translations } from '../utils/translations';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';

interface AttendanceManagerProps {
  employees: Employee[];
  records: AttendanceRecord[];
  onUpdateRecord: (record: AttendanceRecord) => Promise<void> | void;
  onDeleteRecord: (id: string) => Promise<void> | void;
  onAddEmployee: (emp: Employee) => Promise<void> | void;
  onEditEmployee: (emp: Employee) => Promise<void> | void;
  onRemoveEmployee: (id: string) => Promise<void> | void;
  onClearRecords: () => Promise<void> | void;
  onClearEmployees: () => Promise<void> | void;
  lang: 'en' | 'ar';
  dateRange: { from: string, to: string };
  // Updated type to accept simple setter function or dispatch
  setDateRange: (range: { from: string, to: string } | ((prev: { from: string; to: string }) => { from: string; to: string })) => void;
}

const generateId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
};

const parseLocalDate = (dateStr: string) => {
  if (!dateStr || typeof dateStr !== 'string') return new Date();
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setHours(12, 0, 0, 0);
  return date;
};

const formatToISODate = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getMaleAvatarUrl = (name: string) => {
    const maleParams = "topType=shortHair,shaggy,shaggyMullet,shortCurly,shortFlat,shortRound,shortWaved,sides,theCaesar,theCaesarWithSidePart,bald&facialHairProbability=100&facialHairType=beardLight,beardMajestic,beardMedium,moustacheFancy,moustacheMagnum&accessoriesType=none&clotheType=shirtCrewNeck,graphicShirt";
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}&${maleParams}`;
};

const StatusIcon = ({ status, size = 16, compact = false }: { status?: AttendanceStatus, size?: number, compact?: boolean }) => {
  const baseClass = `flex items-center justify-center transition-all duration-200 ${compact ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-xl shadow-sm'}`;
  
  switch (status) {
    case AttendanceStatus.PRESENT: 
      return <div className={`${baseClass} bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400`}><Check size={size} strokeWidth={3} /></div>;
    case AttendanceStatus.DEDUCTION: 
      return <div className={`${baseClass} bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400`}><X size={size} strokeWidth={3} /></div>;
    case AttendanceStatus.CASUAL: 
      return <div className={`${baseClass} bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400`}><Slash size={size} strokeWidth={3} /></div>;
    case AttendanceStatus.SICK: 
      return <div className={`${baseClass} bg-pink-100 text-pink-600 dark:bg-pink-500/20 dark:text-pink-400`}><Heart size={size} fill="currentColor" /></div>;
    case AttendanceStatus.VACATION: 
      return <div className={`${baseClass} bg-sky-100 text-sky-600 dark:bg-sky-500/20 dark:text-sky-400`}><Plane size={size} /></div>;
    case AttendanceStatus.MISSION: 
      return <div className={`${baseClass} bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-400`}><Briefcase size={size} /></div>;
    case AttendanceStatus.LATE: 
      return <div className={`${baseClass} bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400`}><Clock size={size} strokeWidth={2.5} /></div>;
    default: 
      return (
        <div className={`${baseClass} bg-slate-50 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 text-slate-300 dark:text-slate-600 group-hover:border-indigo-300 dark:group-hover:border-indigo-700`}>
           <div className="w-1.5 h-1.5 rounded-full bg-current" />
        </div>
      );
  }
};

const CustomDatePicker = ({ label, date, onChange, lang }: { label: string; date: string; onChange: (d: string) => void; lang: 'en' | 'ar' }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(parseLocalDate(date));
  const containerRef = useRef<HTMLDivElement>(null);
  const isRTL = lang === 'ar';

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => { setCurrentMonth(parseLocalDate(date)); }, [date]);

  const handleDayClick = (e: React.MouseEvent, day: number) => {
    e.stopPropagation();
    const year = currentMonth.getFullYear();
    const month = String(currentMonth.getMonth() + 1).padStart(2, '0');
    const dayStr = String(day).padStart(2, '0');
    onChange(`${year}-${month}-${dayStr}`);
    setIsOpen(false);
  };

  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();
  const adjustedStartDay = (firstDayOfMonth + 1) % 7; 

  const monthNames = lang === 'ar' ? ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'] : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  return (
    <div className="relative" ref={containerRef}>
      <button 
        type="button"
        onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }} 
        className="flex items-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 hover:border-indigo-400 transition-colors shadow-sm min-w-[140px] text-sm z-10"
      >
        <Calendar size={16} className="text-slate-400" />
        <div className="flex flex-col items-start">
            <span className="text-[10px] text-slate-400 font-semibold uppercase">{label}</span>
            <span className="font-bold text-slate-700 dark:text-slate-200 leading-none">{parseLocalDate(date).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}</span>
        </div>
      </button>

      {isOpen && (
        <div className={`absolute top-full mt-2 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 p-4 z-[3000] w-72 animate-in zoom-in-95 ${isRTL ? 'right-0' : 'left-0'}`}>
          <div className="flex justify-between items-center mb-4">
            <button type="button" onClick={(e) => { e.stopPropagation(); setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)) }} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-500">
               {isRTL ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
            <span className="font-bold text-sm text-slate-800 dark:text-white">{monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}</span>
            <button type="button" onClick={(e) => { e.stopPropagation(); setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)) }} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-500">
               {isRTL ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: adjustedStartDay }).map((_, i) => <div key={`empty-${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
               const d = i + 1;
               const isSelected = parseLocalDate(date).getDate() === d && parseLocalDate(date).getMonth() === currentMonth.getMonth() && parseLocalDate(date).getFullYear() === currentMonth.getFullYear();
               return (
                <button key={d} type="button" onClick={(e) => handleDayClick(e, d)} className={`h-8 w-8 rounded-lg text-xs font-bold transition-all ${isSelected ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}>{d}</button>
               );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

const AttendanceManager: React.FC<AttendanceManagerProps> = ({ 
  employees, records, onUpdateRecord, onDeleteRecord, onAddEmployee, onEditEmployee, onRemoveEmployee, onClearRecords, onClearEmployees, lang,
  dateRange, setDateRange
}) => {
  const t = translations[lang].attendance;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  // Use store to access seed function directly
  const seedDefaultData = useAppStore(state => state.seedDefaultData);

  const [searchTerm, setSearchTerm] = useState('');
  const [activeCell, setActiveCell] = useState<{empId: string, date: string} | null>(null);
  const [popoverPosition, setPopoverPosition] = useState<{top: number, left: number} | null>(null);
  
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [empFormData, setEmpFormData] = useState({ name: '', role: '', department: '' });
  
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showClearEmployeesConfirm, setShowClearEmployeesConfirm] = useState(false);

  // Leave Period Modal State
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveData, setLeaveData] = useState<{ empId: string; startDate: string; endDate: string; type: AttendanceStatus; }>({
    empId: '', startDate: formatToISODate(new Date()), endDate: formatToISODate(new Date()), type: AttendanceStatus.VACATION
  });

  const popoverRef = useRef<HTMLDivElement>(null);

  // AUTO-SEEDING REMOVED TO PREVENT DATA LOSS
  // Data will now persist unless explicitly cleared.

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) setActiveCell(null);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const dates = useMemo(() => {
    const arr = [];
    const dt = parseLocalDate(dateRange.from);
    const endDt = parseLocalDate(dateRange.to);
    
    // Ensure loop safety
    const loopDt = new Date(dt);
    let guard = 0;
    while (loopDt <= endDt && guard < 365) {
      arr.push(new Date(loopDt));
      loopDt.setDate(loopDt.getDate() + 1);
      guard++;
    }
    return arr;
  }, [dateRange.from, dateRange.to]);

  const getRecord = (empId: string, dateStr: string) => records.find(r => r.employeeId === empId && r.date === dateStr);

  const filteredEmployees = useMemo(() => {
    if (!Array.isArray(employees)) return [];
    return employees.filter(e => {
      const matchesSearch = e.name.toLowerCase().includes(searchTerm.toLowerCase()) || e.id.includes(searchTerm);
      return matchesSearch;
    });
  }, [employees, searchTerm]);

  const setStatus = async (empId: string, dateStr: string, status: AttendanceStatus) => {
    // Close popover immediately for better UX
    setActiveCell(null); 

    const existing = getRecord(empId, dateStr);
    const recordData: any = { 
        ...(existing || { id: generateId(), employeeId: empId, date: dateStr }), 
        status: status 
    };
    if (status === AttendanceStatus.PRESENT) recordData.checkInTime = '09:00';
    else delete recordData.checkInTime;
    
    if (onUpdateRecord) {
        await onUpdateRecord(recordData as AttendanceRecord);
    }
  };

  const handleRecordDelete = async (empId: string, dateStr: string) => {
      setActiveCell(null);
      const record = getRecord(empId, dateStr);
      if (record && onDeleteRecord) {
        await onDeleteRecord(record.id);
      }
  };

  const openLeaveModal = (empId: string) => {
    setLeaveData({ empId, startDate: dateRange.from, endDate: dateRange.from, type: AttendanceStatus.VACATION });
    setShowLeaveModal(true);
  };

  const handleLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveData.empId || !leaveData.startDate || !leaveData.endDate) return;

    const start = parseLocalDate(leaveData.startDate);
    const end = parseLocalDate(leaveData.endDate);
    
    if (start > end) {
      showToast(isRTL ? 'تاريخ البداية يجب أن يكون قبل تاريخ النهاية' : 'Start date must be before end date', 'error');
      return;
    }

    const curr = new Date(start);
    let count = 0;
    
    // Process leaves sequentially
    while (curr <= end) {
      const dateStr = formatToISODate(curr);
      const existing = getRecord(leaveData.empId, dateStr);
      
      if (onUpdateRecord) {
          const recordToSave = {
            ...(existing || { id: generateId(), employeeId: leaveData.empId, date: dateStr }),
            status: leaveData.type
          };
          await onUpdateRecord(recordToSave);
      }
      
      curr.setDate(curr.getDate() + 1);
      count++;
      if (count > 60) break; // Safety break
    }

    setShowLeaveModal(false);
    showToast(isRTL ? `✅ تم تسجيل الحالة بنجاح لـ ${count} يوم` : `✅ Status registered for ${count} days`);
  };
  
  const handleDateChange = (field: 'from' | 'to', value: string) => {
     setDateRange(prev => ({ ...prev, [field]: value }));
  };

  const statusOptions = [
    { key: AttendanceStatus.PRESENT, label: t.statuses.Present, icon: <Check size={16} className="text-emerald-600" /> },
    { key: AttendanceStatus.DEDUCTION, label: t.statuses.Deduction, icon: <X size={16} className="text-red-600" /> },
    { key: AttendanceStatus.CASUAL, label: t.statuses.Casual, icon: <Slash size={16} className="text-orange-600" /> },
    { key: AttendanceStatus.SICK, label: t.statuses.Sick, icon: <Heart size={16} className="text-pink-600" /> },
    { key: AttendanceStatus.MISSION, label: t.statuses.Mission, icon: <Briefcase size={16} className="text-violet-600" /> },
    { key: AttendanceStatus.VACATION, label: t.statuses.Vacation, icon: <Plane size={16} className="text-sky-600" /> },
    { key: AttendanceStatus.LATE, label: t.statuses.Late, icon: <Clock size={16} className="text-amber-600" /> },
  ];

  return (
    <div className="space-y-6 animate-in fade-in pb-10">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3 z-40">
           <CustomDatePicker label={t.from} date={dateRange.from} onChange={(d) => handleDateChange('from', d)} lang={lang} />
           <span className="text-slate-300 dark:text-slate-600">➔</span>
           <CustomDatePicker label={t.to} date={dateRange.to} onChange={(d) => handleDateChange('to', d)} lang={lang} />
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
           <div className="relative flex-1 lg:w-64">
              <Search className={`absolute top-2.5 text-slate-400 ${isRTL ? 'right-3' : 'left-3'}`} size={16} />
              <input type="text" placeholder={t.searchPlaceholder} value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className={`w-full h-10 ${isRTL ? 'pr-9 pl-3' : 'pl-9 pr-3'} text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none`} />
           </div>
           <button type="button" onClick={() => setShowClearEmployeesConfirm(true)} className="h-10 px-3 flex items-center justify-center gap-2 bg-rose-50 border border-rose-100 rounded-lg text-rose-600 hover:bg-rose-100 transition-colors font-bold text-xs"><UserX size={18} /> <span className="hidden xl:inline">مسح الموظفين</span></button>
           <button type="button" onClick={() => setShowClearConfirm(true)} className="h-10 px-3 flex items-center justify-center gap-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 hover:text-rose-600 hover:border-rose-200 transition-colors font-bold text-xs"><Trash2 size={18} /> <span className="hidden xl:inline">مسح السجلات</span></button>
           <button type="button" onClick={() => { setEditingEmpId(null); setEmpFormData({ name: '', role: 'موظف إصدار', department: 'تأمين' }); setShowEmpModal(true); }} className="h-10 px-4 flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold text-sm shadow-lg transition-all"><UserPlus size={18} /><span>{t.addEmployee}</span></button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
        <div className="overflow-x-auto custom-scrollbar relative" style={{ maxHeight: 'calc(100vh - 300px)' }}>
          <table className="w-full border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-800/80 sticky top-0 z-30 backdrop-blur-md">
              <tr>
                <th className="sticky start-0 z-40 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-start w-16 border-b border-slate-200 dark:border-slate-700 font-black text-xs text-slate-400 uppercase tracking-widest">#</th>
                <th className={`sticky z-40 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-start min-w-[260px] border-b border-slate-200 dark:border-slate-700 shadow-[4px_0_24px_-10px_rgba(0,0,0,0.1)] ${isRTL ? 'right-16' : 'left-16'}`}>{t.employee}</th>
                {dates.map((date, i) => {
                  const dayName = date.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'short' });
                  const dayNum = date.getDate();
                  const isToday = formatToISODate(new Date()) === formatToISODate(date);
                  return (
                    <th key={i} className={`px-1 py-3 text-center min-w-[60px] border-b border-slate-200 dark:border-slate-700`}>
                      <div className={`flex flex-col items-center justify-center py-1 ${isToday ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400'}`}>
                          <span className="text-[10px] font-bold uppercase mb-0.5 opacity-70">{dayName}</span>
                          <span className={`text-sm font-bold ${isToday ? 'bg-indigo-600 text-white w-7 h-7 rounded-full flex items-center justify-center shadow-md' : ''}`}>{dayNum}</span>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredEmployees.map((emp, idx) => (
                <tr key={emp.id} className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="sticky start-0 z-20 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 px-4 py-3 text-center border-r border-slate-100 dark:border-slate-800 text-xs font-bold text-slate-400">{idx + 1}</td>
                  <td className={`sticky z-20 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 px-4 py-2 border-r border-slate-100 dark:border-slate-800 shadow-[4px_0_24px_-10px_rgba(0,0,0,0.05)] ${isRTL ? 'right-16' : 'left-16'}`}>
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-3">
                        <div className="relative">
                            <img src={emp.avatarUrl || getMaleAvatarUrl(emp.name)} alt="" className="w-9 h-9 rounded-full bg-slate-100 object-cover border border-slate-200 dark:border-slate-700" />
                            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full"></div>
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <p className="font-bold text-sm text-slate-800 dark:text-slate-100 truncate">{emp.name}</p>
                                {emp.isFixed && <Shield size={10} className="text-indigo-500 fill-indigo-500"/>}
                            </div>
                            <p className="text-[10px] font-semibold text-slate-400 truncate uppercase tracking-wide">{emp.role}</p>
                        </div>
                      </div>
                      <div className="flex gap-1 relative z-20">
                        <button type="button" onClick={(e) => {e.stopPropagation(); openLeaveModal(emp.id)}} className="p-1.5 text-slate-400 hover:text-emerald-600 bg-white border border-slate-200 rounded-lg hover:border-emerald-300 shadow-sm transition-all" title={isRTL ? 'تسجيل إجازة لفترة' : 'Register Leave for Period'}><CalendarPlus size={14} /></button>
                        <button type="button" onClick={(e) => {e.stopPropagation(); setEditingEmpId(emp.id); setEmpFormData({ name: emp.name, role: emp.role, department: emp.department }); setShowEmpModal(true); }} className="p-1.5 text-slate-400 hover:text-indigo-600 bg-white border border-slate-200 rounded-lg hover:border-indigo-300 shadow-sm transition-all"><Edit size={14} /></button>
                        {!emp.isFixed && (
                            <button type="button" onClick={(e) => {e.stopPropagation(); if(window.confirm(t.confirmRemoveEmp)) onRemoveEmployee(emp.id)}} className="p-1.5 text-slate-400 hover:text-rose-600 bg-white border border-slate-200 rounded-lg hover:border-rose-300 shadow-sm transition-all cursor-pointer"><Trash2 size={14} /></button>
                        )}
                      </div>
                    </div>
                  </td>
                  {dates.map((date, dIdx) => {
                    const dateStr = formatToISODate(date);
                    const record = getRecord(emp.id, dateStr);
                    const isActive = activeCell?.empId === emp.id && activeCell?.date === dateStr;
                    return (
                      <td key={dIdx} className={`relative p-1 text-center align-middle border-r border-slate-50 dark:border-slate-800`}>
                        <button 
                          type="button"
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            const rect = e.currentTarget.getBoundingClientRect();
                            setPopoverPosition({ top: rect.bottom + 5, left: rect.left });
                            setActiveCell(isActive ? null : { empId: emp.id, date: dateStr }); 
                          }} 
                          className={`w-full h-10 flex items-center justify-center rounded-lg transition-all ${isActive ? 'bg-indigo-50 ring-2 ring-indigo-500 z-10' : 'hover:bg-white dark:hover:bg-slate-800 hover:shadow-sm'}`}
                        >
                           <StatusIcon status={record?.status} compact={true} />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {activeCell && popoverPosition && (() => {
          const empId = activeCell.empId;
          const dateStr = activeCell.date;
          const record = getRecord(empId, dateStr);
          return (
            <div 
                ref={popoverRef} 
                onClick={(e) => e.stopPropagation()} 
                className="fixed z-[100] bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 w-64 text-start animate-in zoom-in-95 ring-1 ring-black/5 overflow-hidden"
                style={{ top: popoverPosition.top, left: Math.min(popoverPosition.left, window.innerWidth - 270) }}
            >
                <div className="bg-slate-50 dark:bg-slate-900/50 px-3 py-2 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-slate-500 uppercase">{dateStr}</span>
                    <button type="button" onClick={() => setActiveCell(null)}><X size={14} className="text-slate-400 hover:text-slate-600" /></button>
                </div>
                <div className="p-2 grid grid-cols-1 gap-1">
                    {record && (
                        <button type="button" onClick={() => handleRecordDelete(empId, dateStr)} className="w-full px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-3 font-bold rounded-lg group transition-colors mb-1 border border-transparent hover:border-rose-100">
                            <Trash2 size={16} /> <span>{lang === 'ar' ? 'حذف الحالة' : 'Clear Status'}</span>
                        </button>
                    )}
                    {statusOptions.map((opt) => (
                        <button 
                            key={opt.key} 
                            type="button" 
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setStatus(empId, dateStr, opt.key);
                            }} 
                            className="w-full px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 flex items-center gap-3 font-bold rounded-lg group transition-colors"
                        >
                        {opt.icon} <span>{opt.label}</span>
                        {record?.status === opt.key && <Check size={14} className="ml-auto text-indigo-600" />}
                        </button>
                    ))}
                </div>
            </div>
          );
      })()}

      {/* نافذة تسجيل إجازة لفترة زمنية */}
      {showLeaveModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md animate-in zoom-in-95 border border-slate-200 overflow-hidden">
            <div className="p-6 border-b flex justify-between items-center bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400">
                <h3 className="font-black text-lg flex items-center gap-2"><CalendarPlus size={20}/> {isRTL ? 'تسجيل حالة لفترة' : 'Register Period Status'}</h3>
                <button type="button" onClick={() => setShowLeaveModal(false)}><X size={24} /></button>
            </div>
            <form onSubmit={handleLeaveSubmit} className="p-8 space-y-6">
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl mb-4 border border-slate-100">
                <p className="text-xs font-bold text-slate-400 mb-1">{isRTL ? 'الموظف المختار' : 'Selected Employee'}</p>
                <p className="font-black text-lg text-slate-800 dark:text-white">
                  {employees.find(e => e.id === leaveData.empId)?.name || '---'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">{isRTL ? 'من تاريخ' : 'Start Date'}</label>
                  <CustomDatePicker label="" date={leaveData.startDate} onChange={(d) => setLeaveData({...leaveData, startDate: d})} lang={lang} />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">{isRTL ? 'إلى تاريخ' : 'End Date'}</label>
                  <CustomDatePicker label="" date={leaveData.endDate} onChange={(d) => setLeaveData({...leaveData, endDate: d})} lang={lang} />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">{isRTL ? 'نوع الحالة' : 'Status Type'}</label>
                <select 
                  value={leaveData.type} 
                  onChange={(e) => setLeaveData({...leaveData, type: e.target.value as AttendanceStatus})}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border rounded-xl font-black text-indigo-600 outline-none"
                >
                  <option value={AttendanceStatus.VACATION}>{t.statuses.Vacation}</option>
                  <option value={AttendanceStatus.CASUAL}>{t.statuses.Casual}</option>
                  <option value={AttendanceStatus.SICK}>{t.statuses.Sick}</option>
                  <option value={AttendanceStatus.MISSION}>{t.statuses.Mission}</option>
                  <option value={AttendanceStatus.DEDUCTION}>{t.statuses.Deduction}</option>
                </select>
              </div>

              <div className="flex gap-3 mt-8">
                  <button type="button" onClick={() => setShowLeaveModal(false)} className="flex-1 py-4 bg-slate-100 text-slate-600 font-bold rounded-2xl">إلغاء</button>
                  <button type="submit" className="flex-[2] py-4 bg-emerald-600 text-white font-black rounded-2xl shadow-xl shadow-emerald-100 transition-all hover:scale-[1.02] active:scale-95">تسجيل الحالة</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showClearEmployeesConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center border border-slate-200 animate-in zoom-in-95">
             <div className="w-20 h-20 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-6"><UserX size={48} /></div>
             <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">مسح كافة الموظفين؟</h3>
             <p className="text-sm text-slate-500 mb-8 leading-relaxed">سيتم حذف كافة بيانات الموظفين المضافين يدوياً من النظام. <span className="font-black text-indigo-600">الموظفون الرسميون سيظلون مثبتين.</span></p>
             <div className="flex gap-3">
               <button type="button" onClick={() => setShowClearEmployeesConfirm(false)} className="flex-1 py-3 text-sm font-bold text-slate-600 bg-slate-100 rounded-xl">إلغاء</button>
               <button type="button" onClick={() => { setShowClearEmployeesConfirm(false); if(onClearEmployees) onClearEmployees(); }} className="flex-1 py-3 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-lg shadow-rose-200">تأكيد المسح</button>
             </div>
          </div>
        </div>
      )}

      {showClearConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-sm p-8 text-center border border-slate-200 animate-in zoom-in-95">
             <div className="w-20 h-20 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-6"><Trash2 size={48} /></div>
             <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">مسح سجلات الحضور؟</h3>
             <p className="text-sm text-slate-500 mb-8">سيتم مسح كافة حالات الحضور والغياب المسجلة في الجدول.</p>
             <div className="flex gap-3">
               <button type="button" onClick={() => setShowClearConfirm(false)} className="flex-1 py-3 text-sm font-bold text-slate-600 bg-slate-100 rounded-xl">إلغاء</button>
               <button type="button" onClick={() => { setShowClearConfirm(false); if(onClearRecords) onClearRecords(); }} className="flex-1 py-3 text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-lg shadow-rose-200">تأكيد المسح</button>
             </div>
          </div>
        </div>
      )}

      {showEmpModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-md animate-in zoom-in-95 border border-slate-200">
            <div className="p-6 border-b flex justify-between items-center bg-slate-50 dark:bg-slate-800 rounded-t-3xl">
                <h3 className="font-black text-lg text-slate-800 dark:text-white">{editingEmpId ? 'تعديل موظف' : 'إضافة موظف جديد'}</h3>
                <button type="button" onClick={() => setShowEmpModal(false)}><X size={24} className="text-slate-400" /></button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (empFormData.name && empFormData.role && empFormData.department) {
                if (editingEmpId && onEditEmployee) {
                  const original = employees.find(e => e.id === editingEmpId);
                  if (original) await onEditEmployee({ ...original, name: empFormData.name, role: empFormData.role, department: empFormData.department, avatarUrl: getMaleAvatarUrl(empFormData.name) });
                } else if (onAddEmployee) {
                  await onAddEmployee({ id: generateId(), name: empFormData.name, role: empFormData.role, department: empFormData.department, joinDate: formatToISODate(new Date()), avatarUrl: getMaleAvatarUrl(empFormData.name) });
                }
                setShowEmpModal(false);
              }
            }} className="p-8 space-y-6">
              <div className="space-y-1"><label className="block text-xs font-black text-slate-400 uppercase tracking-widest px-1">اسم الموظف</label><input type="text" required value={empFormData.name} onChange={(e) => setEmpFormData({...empFormData, name: e.target.value})} className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800 border rounded-2xl outline-none font-bold text-lg focus:ring-4 focus:ring-indigo-500/10" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1"><label className="block text-xs font-black text-slate-400 uppercase tracking-widest px-1">الوظيفة</label><input type="text" required value={empFormData.role} onChange={(e) => setEmpFormData({...empFormData, role: e.target.value})} className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800 border rounded-2xl outline-none font-bold" /></div>
                <div className="space-y-1"><label className="block text-xs font-black text-slate-400 uppercase tracking-widest px-1">القسم</label><input type="text" required value={empFormData.department} onChange={(e) => setEmpFormData({...empFormData, department: e.target.value})} className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800 border rounded-2xl outline-none font-bold" /></div>
              </div>
              <div className="flex gap-3 mt-8">
                  <button type="button" onClick={() => setShowEmpModal(false)} className="flex-1 py-4 bg-slate-100 text-slate-600 font-bold rounded-2xl">إلغاء</button>
                  <button type="submit" className="flex-[2] py-4 bg-indigo-600 text-white font-black rounded-2xl shadow-xl shadow-indigo-200">حفظ الموظف</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(AttendanceManager);
