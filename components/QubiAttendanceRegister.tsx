import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ClipboardCheck, Clock, Users, CheckCircle2, AlertCircle, XCircle,
  Calendar, Search, Printer, FileSpreadsheet, Archive, LogIn, LogOut,
  RotateCcw, Plus, Filter, BarChart3, ListChecks, Building2, CheckCheck,
  UserPlus, X, ChevronLeft, ChevronRight, Cloud, HardDrive, RefreshCw, CloudUpload
} from 'lucide-react';
import { doc, setDoc, onSnapshot, collection, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { Employee, AttendanceRecord, AttendanceStatus, SavedDocument, SystemSettings, UserAccount } from '../types';
import { useToast } from './ToastProvider';
import { printElement } from '../utils/printHelper';
import { exportToExcel } from '../utils/excelHelper';
import useAppStore from '../store/useAppStore';

type ShiftType = 'morning' | 'evening' | 'night' | 'overtime';

interface RegisterMeta {
  id: string;
  employeeId: string;
  date: string;
  shift: ShiftType;
  checkIn: string;
  checkOut: string;
  lateMinutes: number;
  workHours: number;
  notes: string;
  updatedAt: string;
}

interface QubiAttendanceRegisterProps {
  employees?: Employee[];
  records?: AttendanceRecord[];
  lang?: 'ar' | 'en';
  systemSettings?: SystemSettings;
  user?: UserAccount | null;
  onUpdateRecord?: (record: AttendanceRecord) => Promise<void>;
  onDeleteRecord?: (id: string) => Promise<void>;
  onAddEmployee?: (emp: Employee) => Promise<void>;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => Promise<void>;
  initialData?: any;
}

const META_STORAGE_KEY = 'qubi_attendance_register_meta_v1';

const SHIFT_CONFIG: Record<ShiftType, { labelAr: string; labelEn: string; start: string; end: string; color: string }> = {
  morning:  { labelAr: 'صباحي', labelEn: 'Morning',  start: '07:00', end: '15:00', color: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20' },
  evening:  { labelAr: 'مسائي', labelEn: 'Evening',  start: '15:00', end: '23:00', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' },
  night:    { labelAr: 'ليلي',  labelEn: 'Night',    start: '23:00', end: '07:00', color: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20' },
  overtime: { labelAr: 'إضافي', labelEn: 'Overtime', start: '08:00', end: '16:00', color: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20' },
};

const STATUS_META: Record<AttendanceStatus, { labelAr: string; labelEn: string; badge: string }> = {
  [AttendanceStatus.PRESENT]:   { labelAr: 'حاضر',       labelEn: 'Present',  badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30' },
  [AttendanceStatus.LATE]:      { labelAr: 'متأخر',      labelEn: 'Late',     badge: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 border-amber-200 dark:border-amber-500/30' },
  [AttendanceStatus.DEDUCTION]: { labelAr: 'غياب / خصم', labelEn: 'Absent',   badge: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 border-rose-200 dark:border-rose-500/30' },
  [AttendanceStatus.CASUAL]:    { labelAr: 'عارضة',      labelEn: 'Casual',   badge: 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 border-blue-200 dark:border-blue-500/30' },
  [AttendanceStatus.SICK]:      { labelAr: 'مرضية',      labelEn: 'Sick',     badge: 'bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300 border-purple-200 dark:border-purple-500/30' },
  [AttendanceStatus.VACATION]:  { labelAr: 'سنوية',      labelEn: 'Vacation', badge: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300 border-cyan-200 dark:border-cyan-500/30' },
  [AttendanceStatus.MISSION]:   { labelAr: 'مهمة/مباشرة', labelEn: 'Mission', badge: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600' },
};

const pad2 = (n: number) => String(n).padStart(2, '0');

const getCurrentTimeHHMM = () => {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
};

const toMinutes = (hhmm: string): number | null => {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
};

const computeWorkHours = (checkIn: string, checkOut: string): number => {
  const inM = toMinutes(checkIn);
  const outM = toMinutes(checkOut);
  if (inM === null || outM === null) return 0;
  let diff = outM - inM;
  if (diff < 0) diff += 24 * 60; // overnight shift support
  return Math.round((diff / 60) * 100) / 100;
};

const computeLateMinutes = (checkIn: string, shift: ShiftType): number => {
  const inM = toMinutes(checkIn);
  const startM = toMinutes(SHIFT_CONFIG[shift].start);
  if (inM === null || startM === null) return 0;
  if (shift === 'night') {
    const adjustedIn = inM < 12 * 60 ? inM + 24 * 60 : inM;
    return Math.max(0, adjustedIn - startM);
  }
  return Math.max(0, inM - startM);
};

const todayISO = () => new Date().toISOString().split('T')[0];

const QubiAttendanceRegister: React.FC<QubiAttendanceRegisterProps> = (props) => {
  const store = useAppStore();
  const employees = props.employees || store.allEmployees || [];
  const records = props.records || store.records || [];
  const lang = props.lang || store.lang || 'ar';
  const systemSettings = props.systemSettings || store.systemSettings;
  const user = props.user !== undefined ? props.user : store.user;
  const onUpdateRecord = props.onUpdateRecord || store.handleUpdateRecord;
  const onDeleteRecord = props.onDeleteRecord || store.handleDeleteRecord;
  const onAddEmployee = props.onAddEmployee || store.handleAddEmployee;
  const onSaveDocument = props.onSaveDocument || store.handleSaveDocument;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();

  const [selectedDate, setSelectedDate] = useState<string>(props.initialData?.date || todayISO());
  const [activeView, setActiveView] = useState<'daily' | 'monthly'>('daily');
  const [selectedMonth, setSelectedMonth] = useState<string>(todayISO().slice(0, 7));
  const [searchTerm, setSearchTerm] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UNMARKED' | AttendanceStatus>('ALL');
  const [defaultShift, setDefaultShift] = useState<ShiftType>('morning');
  const [nowTime, setNowTime] = useState(new Date());
  const [metaMap, setMetaMap] = useState<Record<string, RegisterMeta>>(() => {
    try {
      const saved = localStorage.getItem(META_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [isAddEmpOpen, setIsAddEmpOpen] = useState(false);
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpRole, setNewEmpRole] = useState('');
  const [newEmpDept, setNewEmpDept] = useState(isRTL ? 'العمليات' : 'Operations');
  const [isSyncing, setIsSyncing] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<'synced' | 'syncing' | 'error' | 'offline'>(
    user && !user.isOfflineMode ? 'synced' : 'offline'
  );
  const [lastCloudSync, setLastCloudSync] = useState<string | null>(null);

  // Live clock tick
  useEffect(() => {
    const timer = setInterval(() => setNowTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Load initial archived snapshot if opened from Archive
  useEffect(() => {
    if (props.initialData?.date) {
      setSelectedDate(props.initialData.date);
    }
    if (props.initialData?.entries && Array.isArray(props.initialData.entries)) {
      setMetaMap(prev => {
        const next = { ...prev };
        props.initialData.entries.forEach((e: any) => {
          if (e.employeeId && e.date) {
            const key = `${e.employeeId}_${e.date}`;
            next[key] = {
              id: key,
              employeeId: e.employeeId,
              date: e.date,
              shift: e.shift || 'morning',
              checkIn: e.checkIn || '',
              checkOut: e.checkOut || '',
              lateMinutes: e.lateMinutes || 0,
              workHours: e.workHours || 0,
              notes: e.notes || '',
              updatedAt: e.updatedAt || new Date().toISOString(),
            };
          }
        });
        return next;
      });
    }
  }, [props.initialData]);

  // Real-time Firestore listener for extended register metadata (check-in/out, shift, late minutes)
  useEffect(() => {
    if (!user || user.isOfflineMode) {
      setCloudStatus('offline');
      return;
    }
    setCloudStatus('syncing');
    const unsub = onSnapshot(
      collection(db, 'attendance_register_meta'),
      (snap) => {
        const cloudMeta: Record<string, RegisterMeta> = {};
        snap.docs.forEach(d => {
          const data = d.data() as RegisterMeta;
          cloudMeta[d.id] = { ...data, id: d.id };
        });
        setMetaMap(prev => {
          const merged = { ...prev, ...cloudMeta };
          try {
            localStorage.setItem(META_STORAGE_KEY, JSON.stringify(merged));
          } catch {}
          return merged;
        });
        setCloudStatus('synced');
        setLastCloudSync(new Date().toLocaleTimeString(isRTL ? 'ar-QA' : 'en-US', { hour: '2-digit', minute: '2-digit' }));
      },
      (err) => {
        console.warn('Attendance register meta listener warning:', err);
        setCloudStatus('error');
      }
    );
    return () => unsub();
  }, [user, isRTL]);

  const cleanForFirestore = (obj: Record<string, any>) =>
    Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

  const persistMeta = useCallback(async (meta: RegisterMeta) => {
    setMetaMap(prev => {
      const next = { ...prev, [meta.id]: meta };
      try {
        localStorage.setItem(META_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    if (user && !user.isOfflineMode) {
      try {
        setCloudStatus('syncing');
        await setDoc(doc(db, 'attendance_register_meta', meta.id), cleanForFirestore(meta), { merge: true });
        setCloudStatus('synced');
        setLastCloudSync(new Date().toLocaleTimeString(isRTL ? 'ar-QA' : 'en-US', { hour: '2-digit', minute: '2-digit' }));
      } catch (err) {
        console.warn('Could not sync register meta to Firestore:', err);
        setCloudStatus('error');
      }
    }
  }, [user, isRTL]);

  const removeMeta = useCallback(async (id: string) => {
    setMetaMap(prev => {
      const next = { ...prev };
      delete next[id];
      try {
        localStorage.setItem(META_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    if (user && !user.isOfflineMode) {
      try {
        setCloudStatus('syncing');
        await deleteDoc(doc(db, 'attendance_register_meta', id));
        setCloudStatus('synced');
        setLastCloudSync(new Date().toLocaleTimeString(isRTL ? 'ar-QA' : 'en-US', { hour: '2-digit', minute: '2-digit' }));
      } catch (err) {
        console.warn('Could not delete register meta from Firestore:', err);
        setCloudStatus('error');
      }
    }
  }, [user, isRTL]);

  // Index existing AttendanceRecord entries by employeeId_date
  const recordIndex = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    records.forEach(r => {
      if (r?.employeeId && r?.date) {
        map.set(`${r.employeeId}_${r.date}`, r);
      }
    });
    return map;
  }, [records]);

  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach(e => {
      if (e.department) set.add(e.department);
    });
    return Array.from(set);
  }, [employees]);

  const getRowData = useCallback((emp: Employee, dateStr: string) => {
    const key = `${emp.id}_${dateStr}`;
    const record = recordIndex.get(key);
    const meta = metaMap[key];
    return {
      key,
      record,
      status: record?.status || null,
      shift: meta?.shift || defaultShift,
      checkIn: meta?.checkIn || record?.checkInTime || '',
      checkOut: meta?.checkOut || '',
      lateMinutes: meta?.lateMinutes ?? (meta?.checkIn ? computeLateMinutes(meta.checkIn, meta.shift || defaultShift) : 0),
      workHours: meta?.workHours ?? computeWorkHours(meta?.checkIn || record?.checkInTime || '', meta?.checkOut || ''),
      notes: meta?.notes !== undefined ? meta.notes : (record?.notes || ''),
    };
  }, [recordIndex, metaMap, defaultShift]);

  const dailyRows = useMemo(() => {
    return employees.map(emp => ({ emp, ...getRowData(emp, selectedDate) }));
  }, [employees, selectedDate, getRowData]);

  const filteredRows = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return dailyRows.filter(({ emp, status }) => {
      if (term) {
        const hay = `${emp.name} ${emp.id} ${emp.role} ${emp.department}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      if (deptFilter !== 'ALL' && emp.department !== deptFilter) return false;
      if (statusFilter === 'UNMARKED' && status !== null) return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'UNMARKED' && status !== statusFilter) return false;
      return true;
    });
  }, [dailyRows, searchTerm, deptFilter, statusFilter]);

  const kpis = useMemo(() => {
    const total = dailyRows.length;
    let present = 0;
    let late = 0;
    let absent = 0;
    let leave = 0;
    let unmarked = 0;
    let totalHours = 0;

    dailyRows.forEach(r => {
      totalHours += r.workHours || 0;
      if (!r.status) unmarked++;
      else if (r.status === AttendanceStatus.PRESENT) present++;
      else if (r.status === AttendanceStatus.LATE) late++;
      else if (r.status === AttendanceStatus.DEDUCTION) absent++;
      else leave++;
    });

    const attended = present + late;
    const rate = total > 0 ? Math.round((attended / total) * 100) : 0;
    return { total, present, late, absent, leave, unmarked, rate, totalHours: Math.round(totalHours * 10) / 10 };
  }, [dailyRows]);

  const monthlySummary = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();

    return employees
      .filter(emp => {
        if (deptFilter !== 'ALL' && emp.department !== deptFilter) return false;
        const term = searchTerm.trim().toLowerCase();
        if (term && !`${emp.name} ${emp.id} ${emp.role} ${emp.department}`.toLowerCase().includes(term)) return false;
        return true;
      })
      .map(emp => {
        let present = 0, late = 0, absent = 0, leaves = 0, mission = 0, hours = 0, lateMins = 0;
        for (let d = 1; d <= daysInMonth; d++) {
          const dateStr = `${selectedMonth}-${pad2(d)}`;
          const key = `${emp.id}_${dateStr}`;
          const rec = recordIndex.get(key);
          const meta = metaMap[key];
          if (rec?.status === AttendanceStatus.PRESENT) present++;
          else if (rec?.status === AttendanceStatus.LATE) late++;
          else if (rec?.status === AttendanceStatus.DEDUCTION) absent++;
          else if (rec?.status === AttendanceStatus.MISSION) mission++;
          else if (rec?.status) leaves++;
          if (meta) {
            hours += meta.workHours || computeWorkHours(meta.checkIn, meta.checkOut);
            lateMins += meta.lateMinutes || 0;
          }
        }
        const recordedDays = present + late + absent + leaves + mission;
        const adherence = recordedDays > 0 ? Math.round(((present + late + mission) / recordedDays) * 100) : 0;
        return {
          emp,
          present,
          late,
          absent,
          leaves,
          mission,
          hours: Math.round(hours * 10) / 10,
          lateMins,
          recordedDays,
          adherence,
        };
      });
  }, [employees, selectedMonth, deptFilter, searchTerm, recordIndex, metaMap]);

  const upsertEntry = async (
    emp: Employee,
    updates: Partial<{ status: AttendanceStatus; shift: ShiftType; checkIn: string; checkOut: string; notes: string }>
  ) => {
    const current = getRowData(emp, selectedDate);
    const shift = updates.shift ?? current.shift;
    const checkIn = updates.checkIn !== undefined ? updates.checkIn : current.checkIn;
    const checkOut = updates.checkOut !== undefined ? updates.checkOut : current.checkOut;
    const notes = updates.notes !== undefined ? updates.notes : current.notes;
    const lateMinutes = checkIn ? computeLateMinutes(checkIn, shift) : 0;
    const workHours = checkIn && checkOut ? computeWorkHours(checkIn, checkOut) : 0;
    const status = updates.status ?? current.status ?? AttendanceStatus.PRESENT;

    const record: AttendanceRecord = {
      id: `${emp.id}_${selectedDate}`,
      employeeId: emp.id,
      date: selectedDate,
      status,
      ...(checkIn ? { checkInTime: checkIn } : {}),
      ...(notes ? { notes } : {}),
    };

    const meta: RegisterMeta = {
      id: record.id,
      employeeId: emp.id,
      date: selectedDate,
      shift,
      checkIn,
      checkOut,
      lateMinutes,
      workHours,
      notes,
      updatedAt: new Date().toISOString(),
    };

    await onUpdateRecord(record);
    await persistMeta(meta);
  };

  const handleSyncAllToCloud = async () => {
    if (!user || user.isOfflineMode) {
      showToast(
        isRTL
          ? 'أنت حالياً في الوضع المحلي — سجل الدخول بحساب Firebase السحابي لرفع البيانات للسحابة.'
          : 'You are in local mode — sign in with a Firebase cloud account to sync.',
        'info'
      );
      return;
    }
    setIsSyncing(true);
    setCloudStatus('syncing');
    try {
      // 1. Sync employees
      for (let i = 0; i < employees.length; i += 450) {
        const batch = writeBatch(db);
        employees.slice(i, i + 450).forEach(emp => {
          batch.set(doc(db, 'employees', emp.id), cleanForFirestore(emp), { merge: true });
        });
        await batch.commit();
      }
      // 2. Sync attendance_records
      for (let i = 0; i < records.length; i += 450) {
        const batch = writeBatch(db);
        records.slice(i, i + 450).forEach(rec => {
          batch.set(doc(db, 'attendance_records', rec.id), cleanForFirestore(rec), { merge: true });
        });
        await batch.commit();
      }
      // 3. Sync attendance_register_meta
      const metaEntries = Object.values(metaMap).filter(m => m && m.id);
      for (let i = 0; i < metaEntries.length; i += 450) {
        const batch = writeBatch(db);
        metaEntries.slice(i, i + 450).forEach(m => {
          batch.set(doc(db, 'attendance_register_meta', m.id), cleanForFirestore(m), { merge: true });
        });
        await batch.commit();
      }
      setCloudStatus('synced');
      setLastCloudSync(new Date().toLocaleTimeString(isRTL ? 'ar-QA' : 'en-US', { hour: '2-digit', minute: '2-digit' }));
      showToast(
        isRTL
          ? `تمت مزامنة ${records.length} سجل حضور و ${metaEntries.length} تفاصيل وردية مع سحابة Firebase بنجاح`
          : `Synced ${records.length} attendance records and ${metaEntries.length} shift entries to Firebase Cloud`
      );
    } catch (err) {
      console.error('Attendance Cloud Sync Error:', err);
      setCloudStatus('error');
      showToast(
        isRTL ? 'تعذرت المزامنة مع سحابة Firebase — تحقق من الاتصال أو الصلاحيات' : 'Cloud sync failed — check connection or rules',
        'error'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleQuickCheckIn = async (emp: Employee) => {
    const nowHHMM = getCurrentTimeHHMM();
    const current = getRowData(emp, selectedDate);
    const lateMins = computeLateMinutes(nowHHMM, current.shift);
    const autoStatus = lateMins > 15 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;
    await upsertEntry(emp, { checkIn: nowHHMM, status: autoStatus });
    showToast(
      isRTL
        ? `تم تسجيل حضور ${emp.name} الساعة ${nowHHMM}${lateMins > 15 ? ` (تأخير ${lateMins} د)` : ''}`
        : `${emp.name} checked in at ${nowHHMM}`
    );
  };

  const handleQuickCheckOut = async (emp: Employee) => {
    const nowHHMM = getCurrentTimeHHMM();
    const current = getRowData(emp, selectedDate);
    const checkInVal = current.checkIn || SHIFT_CONFIG[current.shift].start;
    await upsertEntry(emp, { checkIn: checkInVal, checkOut: nowHHMM, status: current.status || AttendanceStatus.PRESENT });
    showToast(isRTL ? `تم تسجيل انصراف ${emp.name} الساعة ${nowHHMM}` : `${emp.name} checked out at ${nowHHMM}`);
  };

  const handleClearRow = async (emp: Employee) => {
    const key = `${emp.id}_${selectedDate}`;
    await onDeleteRecord(key);
    await removeMeta(key);
    showToast(isRTL ? `تم مسح قيد ${emp.name}` : `Cleared ${emp.name}`, 'info');
  };

  const handleMarkAllPresent = async () => {
    const unmarked = dailyRows.filter(r => !r.status);
    if (unmarked.length === 0) {
      showToast(isRTL ? 'جميع الموظفين مسجلون بالفعل لهذا اليوم' : 'All employees are already marked for this date', 'info');
      return;
    }
    setIsSyncing(true);
    try {
      const startDefault = SHIFT_CONFIG[defaultShift].start;
      for (const row of unmarked) {
        await upsertEntry(row.emp, {
          status: AttendanceStatus.PRESENT,
          shift: defaultShift,
          checkIn: row.checkIn || startDefault,
        });
      }
      showToast(isRTL ? `تم تحضير ${unmarked.length} موظف كحاضر` : `Marked ${unmarked.length} employees present`);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleShiftDate = (days: number) => {
    const d = new Date(selectedDate + 'T00:00:00');
    d.setDate(d.getDate() + days);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const handleSaveToArchive = async () => {
    const entries = dailyRows.map(r => ({
      employeeId: r.emp.id,
      employeeName: r.emp.name,
      department: r.emp.department,
      date: selectedDate,
      status: r.status,
      shift: r.shift,
      checkIn: r.checkIn,
      checkOut: r.checkOut,
      lateMinutes: r.lateMinutes,
      workHours: r.workHours,
      notes: r.notes,
    }));
    await onSaveDocument({
      type: 'AttendanceRegister',
      title: isRTL ? `سجل الحضور — ${selectedDate}` : `Attendance Register — ${selectedDate}`,
      date: selectedDate,
      data: {
        date: selectedDate,
        kpis,
        entries,
      },
    });
    showToast(isRTL ? 'تم حفظ سجل الحضور في الأرشيف المركزي' : 'Attendance register archived successfully');
  };

  const handlePrint = () => {
    printElement(
      'qubi-attendance-register-printable',
      'landscape',
      isRTL ? `سجل الحضور — المكتب الموحد القطري للتأمين — ${selectedDate}` : `QUBI Attendance Register — ${selectedDate}`
    );
  };

  const handleExportExcel = async () => {
    const fileLabel = activeView === 'daily' ? `سجل_الحضور_${selectedDate}` : `ملخص_الحضور_الشهري_${selectedMonth}`;
    await exportToExcel('qubi-attendance-register-table', fileLabel);
    showToast(isRTL ? 'تم تصدير ملف الإكسل بنجاح' : 'Excel exported successfully');
  };

  const handleQuickAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmpName.trim()) return;
    await onAddEmployee({
      id: `emp_${Date.now()}`,
      name: newEmpName.trim(),
      role: newEmpRole.trim() || (isRTL ? 'موظف' : 'Staff'),
      department: newEmpDept.trim() || (isRTL ? 'العمليات' : 'Operations'),
      joinDate: todayISO(),
      avatarUrl: '',
    });
    setNewEmpName('');
    setNewEmpRole('');
    setIsAddEmpOpen(false);
    showToast(isRTL ? 'تم إضافة الموظف لسجل الحضور' : 'Employee added successfully');
  };

  const formattedClock = nowTime.toLocaleTimeString(isRTL ? 'ar-QA' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const formattedDateHeading = new Date(selectedDate + 'T00:00:00').toLocaleDateString(
    isRTL ? 'ar-QA' : 'en-US',
    { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }
  );

  return (
    <div className="space-y-6 animate-fade-in pb-16 font-cairo" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-l from-indigo-900 via-slate-900 to-slate-950 text-white p-6 md:p-8 shadow-2xl border border-indigo-500/20 print-hidden">
        <div className="absolute -top-20 -left-20 w-72 h-72 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-600/90 border border-white/15 flex items-center justify-center shadow-xl shrink-0">
              <ClipboardCheck size={28} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight">
                  {isRTL ? 'سجل الحضور — المكتب الموحد القطري للتأمين' : 'Attendance Register — QUBI'}
                </h1>
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                  cloudStatus === 'synced'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                    : cloudStatus === 'syncing'
                    ? 'bg-sky-500/15 text-sky-300 border-sky-400/30'
                    : cloudStatus === 'error'
                    ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                }`}>
                  {cloudStatus === 'syncing' ? (
                    <RefreshCw size={11} className="animate-spin" />
                  ) : cloudStatus === 'offline' ? (
                    <HardDrive size={11} />
                  ) : (
                    <Cloud size={11} />
                  )}
                  {cloudStatus === 'synced'
                    ? (isRTL ? `متزامن سحابياً${lastCloudSync ? ` (${lastCloudSync})` : ''}` : `Cloud Synced${lastCloudSync ? ` (${lastCloudSync})` : ''}`)
                    : cloudStatus === 'syncing'
                    ? (isRTL ? 'جاري المزامنة...' : 'Syncing...')
                    : cloudStatus === 'error'
                    ? (isRTL ? 'تعذر الاتصال بالسحابة' : 'Cloud Error')
                    : (isRTL ? 'وضع محلي' : 'Local Mode')}
                </span>
              </div>
              <p className="text-slate-300 text-xs sm:text-sm font-medium flex items-center gap-2">
                <Building2 size={14} className="text-indigo-400" />
                <span>{isRTL ? systemSettings.branchNameAr : systemSettings.branchNameEn}</span>
                <span className="opacity-40">•</span>
                <span>{formattedDateHeading}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-white/10 backdrop-blur border border-white/10 flex items-center gap-3">
              <Clock size={18} className="text-amber-400" />
              <div className="leading-tight">
                <div className="text-[9px] uppercase tracking-widest text-slate-300 font-bold">
                  {isRTL ? 'الوقت الآن' : 'Current Time'}
                </div>
                <div className="text-base font-black tabular-nums">{formattedClock}</div>
              </div>
            </div>
            <div className="flex items-center bg-white/10 p-1 rounded-2xl border border-white/10">
              <button
                type="button"
                onClick={() => setActiveView('daily')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${activeView === 'daily' ? 'bg-indigo-600 text-white shadow' : 'text-slate-300 hover:text-white'}`}
              >
                <ListChecks size={15} />
                <span>{isRTL ? 'السجل اليومي' : 'Daily Log'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('monthly')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 transition-all ${activeView === 'monthly' ? 'bg-indigo-600 text-white shadow' : 'text-slate-300 hover:text-white'}`}
              >
                <BarChart3 size={15} />
                <span>{isRTL ? 'الملخص الشهري' : 'Monthly'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 print-hidden">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold mb-1">
            <span>{isRTL ? 'إجمالي الموظفين' : 'Total Staff'}</span>
            <Users size={15} className="text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">{kpis.total}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold mb-1">
            <span>{isRTL ? 'حاضر' : 'Present'}</span>
            <CheckCircle2 size={15} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{kpis.present}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold mb-1">
            <span>{isRTL ? 'متأخر' : 'Late'}</span>
            <AlertCircle size={15} className="text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">{kpis.late}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold mb-1">
            <span>{isRTL ? 'غياب / خصم' : 'Absent'}</span>
            <XCircle size={15} className="text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400">{kpis.absent}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold mb-1">
            <span>{isRTL ? 'إجازات ومهام' : 'Leave/Mission'}</span>
            <Calendar size={15} className="text-sky-500" />
          </div>
          <div className="text-2xl font-black text-sky-600 dark:text-sky-400">{kpis.leave}</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold mb-1">
            <span>{isRTL ? 'نسبة الحضور' : 'Attendance %'}</span>
            <span className="text-[10px] font-black text-indigo-500">{kpis.unmarked} {isRTL ? 'متبقي' : 'left'}</span>
          </div>
          <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400">{kpis.rate}%</div>
        </div>
      </div>

      {/* Controls & Action Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3 print-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Date or Month Picker */}
          {activeView === 'daily' ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
                <button type="button" onClick={() => handleShiftDate(isRTL ? 1 : -1)} className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300" title={isRTL ? 'اليوم التالي' : 'Next Day'}>
                  <ChevronRight size={16} />
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent px-2 text-xs sm:text-sm font-black text-slate-800 dark:text-white outline-none"
                />
                <button type="button" onClick={() => handleShiftDate(isRTL ? -1 : 1)} className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300" title={isRTL ? 'اليوم السابق' : 'Previous Day'}>
                  <ChevronLeft size={16} />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDate(todayISO())}
                className="px-3 py-2 rounded-xl text-xs font-black bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-colors"
              >
                {isRTL ? 'اليوم' : 'Today'}
              </button>
              <select
                value={defaultShift}
                onChange={(e) => setDefaultShift(e.target.value as ShiftType)}
                className="px-3 py-2 rounded-xl text-xs font-black bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 outline-none"
                title={isRTL ? 'الوردية الافتراضية' : 'Default Shift'}
              >
                {(Object.keys(SHIFT_CONFIG) as ShiftType[]).map(sh => (
                  <option key={sh} value={sh}>
                    {isRTL ? `وردية ${SHIFT_CONFIG[sh].labelAr} (${SHIFT_CONFIG[sh].start})` : `${SHIFT_CONFIG[sh].labelEn} (${SHIFT_CONFIG[sh].start})`}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <label className="text-xs font-black text-slate-500 dark:text-slate-400">{isRTL ? 'اختر الشهر:' : 'Select Month:'}</label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-sm font-black text-slate-800 dark:text-white outline-none"
              />
            </div>
          )}

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {activeView === 'daily' && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={handleMarkAllPresent}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
              >
                <CheckCheck size={15} />
                <span>{isRTL ? 'تحضير الكل كحاضر' : 'Mark All Present'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={isSyncing}
              onClick={handleSyncAllToCloud}
              className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
              title={isRTL ? 'رفع ومزامنة كافة سجلات الحضور مع سحابة Firebase' : 'Sync all attendance records to Firebase Cloud'}
            >
              {isSyncing ? <RefreshCw size={15} className="animate-spin" /> : <CloudUpload size={15} />}
              <span>{isRTL ? 'مزامنة السحابة' : 'Sync Cloud'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddEmpOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
            >
              <UserPlus size={15} />
              <span>{isRTL ? 'إضافة موظف' : 'Add Employee'}</span>
            </button>
            <button
              type="button"
              onClick={handleSaveToArchive}
              className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-black flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 transition-all"
            >
              <Archive size={15} />
              <span>{isRTL ? 'أرشفة' : 'Archive'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-black flex items-center gap-1.5 border border-emerald-200 dark:border-emerald-500/30 transition-all"
            >
              <FileSpreadsheet size={15} />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
            >
              <Printer size={15} />
              <span>{isRTL ? 'طباعة PDF' : 'Print PDF'}</span>
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={15} className={`absolute top-1/2 -translate-y-1/2 text-slate-400 ${isRTL ? 'right-3' : 'left-3'}`} />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={isRTL ? 'ابحث باسم الموظف أو الرقم الوظيفي أو القسم...' : 'Search name, ID, department...'}
              className={`w-full py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 ${isRTL ? 'pr-9 pl-3' : 'pl-9 pr-3'}`}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Filter size={14} className="text-slate-400" />
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 outline-none"
            >
              <option value="ALL">{isRTL ? 'كل الأقسام' : 'All Departments'}</option>
              {departments.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {activeView === 'daily' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 outline-none"
            >
              <option value="ALL">{isRTL ? 'كل الحالات' : 'All Statuses'}</option>
              <option value="UNMARKED">{isRTL ? 'غير مسجل بعد' : 'Unmarked'}</option>
              {(Object.keys(STATUS_META) as AttendanceStatus[]).map(st => (
                <option key={st} value={st}>{isRTL ? STATUS_META[st].labelAr : STATUS_META[st].labelEn}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Printable Official Sheet */}
      <div id="qubi-attendance-register-printable" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[24px] shadow-sm overflow-hidden">
        {/* Official Print Header (always visible on print, compact on screen) */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            {systemSettings.logoUrl ? (
              <img src={systemSettings.logoUrl} alt="QUBI" className="w-12 h-12 object-contain rounded-xl" />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black text-xl">Q</div>
            )}
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                {isRTL ? systemSettings.companyNameAr : systemSettings.companyNameEn}
              </h2>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {activeView === 'daily'
                  ? (isRTL ? `كشف سجل الحضور والانصراف اليومي — ${selectedDate}` : `Daily Attendance Register — ${selectedDate}`)
                  : (isRTL ? `ملخص الحضور والانصراف الشهري — ${selectedMonth}` : `Monthly Attendance Summary — ${selectedMonth}`)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-600 dark:text-slate-300">
            <span>{isRTL ? 'الفرع:' : 'Branch:'} {isRTL ? systemSettings.branchNameAr : systemSettings.branchNameEn}</span>
            <span>{isRTL ? 'إجمالي ساعات العمل:' : 'Total Hours:'} <strong className="text-indigo-600 dark:text-indigo-400">{kpis.totalHours}h</strong></span>
          </div>
        </div>

        {/* Table Content */}
        {employees.length === 0 ? (
          <div className="p-14 text-center space-y-4">
            <Users size={48} className="mx-auto text-slate-300 dark:text-slate-600" />
            <div className="text-lg font-black text-slate-700 dark:text-slate-200">
              {isRTL ? 'لا يوجد موظفون مسجلون حالياً' : 'No employees registered yet'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {isRTL
                ? 'ابدأ بإضافة موظفيك مباشرة من الزر أدناه لتفعيل سجل الحضور والانصراف اليومي والشهري.'
                : 'Add your first employee below to start tracking daily and monthly attendance.'}
            </p>
            <button
              type="button"
              onClick={() => setIsAddEmpOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-black inline-flex items-center gap-2 shadow-lg hover:bg-indigo-700"
            >
              <Plus size={16} />
              <span>{isRTL ? 'إضافة أول موظف' : 'Add First Employee'}</span>
            </button>
          </div>
        ) : activeView === 'daily' ? (
          <div className="overflow-x-auto">
            <table id="qubi-attendance-register-table" className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                  <th className="py-3 px-3 text-center font-black w-12">#</th>
                  <th className="py-3 px-3 text-start font-black min-w-[180px]">{isRTL ? 'الموظف' : 'Employee'}</th>
                  <th className="py-3 px-3 text-center font-black min-w-[110px]">{isRTL ? 'الوردية' : 'Shift'}</th>
                  <th className="py-3 px-3 text-center font-black min-w-[135px]">{isRTL ? 'الحالة' : 'Status'}</th>
                  <th className="py-3 px-3 text-center font-black min-w-[140px]">{isRTL ? 'وقت الحضور' : 'Check-In'}</th>
                  <th className="py-3 px-3 text-center font-black min-w-[140px]">{isRTL ? 'وقت الانصراف' : 'Check-Out'}</th>
                  <th className="py-3 px-3 text-center font-black min-w-[95px]">{isRTL ? 'الساعات / تأخير' : 'Hours / Late'}</th>
                  <th className="py-3 px-3 text-start font-black min-w-[160px]">{isRTL ? 'ملاحظات' : 'Notes'}</th>
                  <th className="py-3 px-3 text-center font-black w-28 print-hidden">{isRTL ? 'إجراء سريع' : 'Quick'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRows.map(({ emp, key, status, shift, checkIn, checkOut, lateMinutes, workHours, notes }, idx) => (
                  <tr
                    key={key}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-3 px-3 text-center font-bold text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-3">
                      <div className="font-black text-slate-900 dark:text-white leading-tight">{emp.name}</div>
                      <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                        {emp.role} • {emp.department}
                      </div>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <select
                        value={shift}
                        onChange={(e) => upsertEntry(emp, { shift: e.target.value as ShiftType })}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border outline-none cursor-pointer ${SHIFT_CONFIG[shift].color}`}
                      >
                        {(Object.keys(SHIFT_CONFIG) as ShiftType[]).map(sh => (
                          <option key={sh} value={sh} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                            {isRTL ? SHIFT_CONFIG[sh].labelAr : SHIFT_CONFIG[sh].labelEn}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <select
                        value={status || ''}
                        onChange={(e) => {
                          if (!e.target.value) return;
                          upsertEntry(emp, { status: e.target.value as AttendanceStatus });
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border outline-none cursor-pointer ${
                          status
                            ? STATUS_META[status].badge
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <option value="" className="bg-white dark:bg-slate-900 text-slate-500">
                          {isRTL ? '— لم يُسجّل —' : '— Unmarked —'}
                        </option>
                        {(Object.keys(STATUS_META) as AttendanceStatus[]).map(st => (
                          <option key={st} value={st} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                            {isRTL ? STATUS_META[st].labelAr : STATUS_META[st].labelEn}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="time"
                          value={checkIn}
                          onChange={(e) => {
                            const val = e.target.value;
                            const late = val ? computeLateMinutes(val, shift) : 0;
                            upsertEntry(emp, {
                              checkIn: val,
                              status: status || (late > 15 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT),
                            });
                          }}
                          className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 dark:text-white outline-none tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickCheckIn(emp)}
                          title={isRTL ? 'تسجيل حضور الآن' : 'Check in now'}
                          className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 print-hidden"
                        >
                          <LogIn size={13} />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="time"
                          value={checkOut}
                          onChange={(e) => upsertEntry(emp, { checkOut: e.target.value })}
                          className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs font-bold text-slate-800 dark:text-white outline-none tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickCheckOut(emp)}
                          title={isRTL ? 'تسجيل انصراف الآن' : 'Check out now'}
                          className="p-1.5 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-500/25 print-hidden"
                        >
                          <LogOut size={13} />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <div className="flex flex-col items-center leading-tight">
                        <span className="font-black text-slate-800 dark:text-slate-100 tabular-nums">
                          {workHours > 0 ? `${workHours} ${isRTL ? 'س' : 'h'}` : '—'}
                        </span>
                        {lateMinutes > 0 && (
                          <span className="text-[10px] font-black text-amber-600 dark:text-amber-400">
                            {isRTL ? `تأخير ${lateMinutes} د` : `+${lateMinutes}m late`}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-2">
                      <input
                        type="text"
                        defaultValue={notes}
                        key={`${key}_${notes}`}
                        onBlur={(e) => {
                          if (e.target.value !== notes) {
                            upsertEntry(emp, { notes: e.target.value });
                          }
                        }}
                        placeholder={isRTL ? 'أضف ملاحظة...' : 'Add note...'}
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 outline-none focus:ring-1 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="py-3 px-2 text-center print-hidden">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => upsertEntry(emp, { status: AttendanceStatus.PRESENT, checkIn: checkIn || SHIFT_CONFIG[shift].start })}
                          title={isRTL ? 'تحضير' : 'Mark Present'}
                          className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100"
                        >
                          <CheckCircle2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => upsertEntry(emp, { status: AttendanceStatus.DEDUCTION })}
                          title={isRTL ? 'تسجيل غياب' : 'Mark Absent'}
                          className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-100"
                        >
                          <XCircle size={14} />
                        </button>
                        {status && (
                          <button
                            type="button"
                            onClick={() => handleClearRow(emp)}
                            title={isRTL ? 'مسح القيد' : 'Clear Entry'}
                            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white"
                          >
                            <RotateCcw size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-400 font-bold">
                      {isRTL ? 'لا توجد نتائج مطابقة للبحث أو الفلتر' : 'No matching records found'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Monthly Summary View */
          <div className="overflow-x-auto">
            <table id="qubi-attendance-register-table" className="w-full text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                  <th className="py-3 px-3 text-center font-black w-12">#</th>
                  <th className="py-3 px-3 text-start font-black min-w-[200px]">{isRTL ? 'الموظف' : 'Employee'}</th>
                  <th className="py-3 px-3 text-center font-black">{isRTL ? 'أيام الحضور' : 'Present'}</th>
                  <th className="py-3 px-3 text-center font-black">{isRTL ? 'التأخيرات' : 'Late'}</th>
                  <th className="py-3 px-3 text-center font-black">{isRTL ? 'دقائق التأخير' : 'Late Mins'}</th>
                  <th className="py-3 px-3 text-center font-black">{isRTL ? 'الغياب / خصم' : 'Absent'}</th>
                  <th className="py-3 px-3 text-center font-black">{isRTL ? 'الإجازات' : 'Leaves'}</th>
                  <th className="py-3 px-3 text-center font-black">{isRTL ? 'المهام' : 'Mission'}</th>
                  <th className="py-3 px-3 text-center font-black">{isRTL ? 'ساعات العمل' : 'Hours'}</th>
                  <th className="py-3 px-3 text-center font-black min-w-[120px]">{isRTL ? 'نسبة الالتزام' : 'Adherence'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {monthlySummary.map((row, idx) => (
                  <tr key={row.emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="py-3 px-3 text-center font-bold text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-3">
                      <div className="font-black text-slate-900 dark:text-white">{row.emp.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-bold">{row.emp.department}</div>
                    </td>
                    <td className="py-3 px-3 text-center font-black text-emerald-600 dark:text-emerald-400">{row.present}</td>
                    <td className="py-3 px-3 text-center font-black text-amber-600 dark:text-amber-400">{row.late}</td>
                    <td className="py-3 px-3 text-center font-bold text-slate-600 dark:text-slate-300 tabular-nums">{row.lateMins}</td>
                    <td className="py-3 px-3 text-center font-black text-rose-600 dark:text-rose-400">{row.absent}</td>
                    <td className="py-3 px-3 text-center font-black text-sky-600 dark:text-sky-400">{row.leaves}</td>
                    <td className="py-3 px-3 text-center font-bold text-slate-600 dark:text-slate-300">{row.mission}</td>
                    <td className="py-3 px-3 text-center font-black text-indigo-600 dark:text-indigo-400 tabular-nums">{row.hours}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2 justify-center">
                        <div className="w-16 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.adherence >= 90 ? 'bg-emerald-500' : row.adherence >= 70 ? 'bg-amber-500' : 'bg-rose-500'}`}
                            style={{ width: `${row.adherence}%` }}
                          />
                        </div>
                        <span className="text-xs font-black text-slate-700 dark:text-slate-200 tabular-nums">{row.adherence}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Official Print Signature Footer */}
        <div className="p-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center text-xs font-bold text-slate-600 dark:text-slate-300">
          <div>
            <div className="mb-8 font-black text-slate-800 dark:text-white">{isRTL ? 'إعداد / مسؤول الشفت' : 'Shift Supervisor'}</div>
            <div className="border-t border-dashed border-slate-300 dark:border-slate-700 pt-2">{systemSettings.defaultManagerName || '....................'}</div>
          </div>
          <div>
            <div className="mb-8 font-black text-slate-800 dark:text-white">{isRTL ? 'مراجعة الموارد البشرية' : 'HR Review'}</div>
            <div className="border-t border-dashed border-slate-300 dark:border-slate-700 pt-2">....................</div>
          </div>
          <div>
            <div className="mb-8 font-black text-slate-800 dark:text-white">{isRTL ? 'اعتماد مدير المكتب' : 'Bureau Manager'}</div>
            <div className="border-t border-dashed border-slate-300 dark:border-slate-700 pt-2">....................</div>
          </div>
        </div>
      </div>

      {/* Quick Add Employee Modal */}
      {isAddEmpOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setIsAddEmpOpen(false)}>
          <div
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus size={20} className="text-indigo-600" />
                <span>{isRTL ? 'إضافة موظف جديد' : 'Add New Employee'}</span>
              </h3>
              <button type="button" onClick={() => setIsAddEmpOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleQuickAddEmployee} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">{isRTL ? 'اسم الموظف' : 'Full Name'}</label>
                <input
                  type="text"
                  required
                  value={newEmpName}
                  onChange={(e) => setNewEmpName(e.target.value)}
                  placeholder={isRTL ? 'أدخل الاسم الكامل...' : 'Enter full name...'}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">{isRTL ? 'المسمى الوظيفي' : 'Job Title'}</label>
                <input
                  type="text"
                  value={newEmpRole}
                  onChange={(e) => setNewEmpRole(e.target.value)}
                  placeholder={isRTL ? 'مثال: موظف إصدار وثائق' : 'e.g., Policy Officer'}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">{isRTL ? 'القسم' : 'Department'}</label>
                <input
                  type="text"
                  value={newEmpDept}
                  onChange={(e) => setNewEmpDept(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsAddEmpOpen(false)} className="px-4 py-2 rounded-xl text-xs font-black bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white shadow">
                  {isRTL ? 'إضافة للسجل' : 'Add Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default QubiAttendanceRegister;
