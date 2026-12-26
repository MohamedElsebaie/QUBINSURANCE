import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Users,
  CalendarCheck,
  AlertTriangle,
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  X,
  Search,
  Printer,
  FileSpreadsheet,
  Lock,
  Unlock,
  Check,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Employee,
  AttendanceRecord,
  AttendanceStatus,
  SavedDocument,
  SystemSettings,
  UserAccount,
} from '../types';
import { useToast } from './ToastProvider';
import { printElement } from '../utils/printHelper';
import { exportToExcel } from '../utils/excelHelper';
import useAppStore from '../store/useAppStore';

interface QubiAttendanceRegisterProps {
  employees?: Employee[];
  records?: AttendanceRecord[];
  lang?: 'ar' | 'en';
  systemSettings?: SystemSettings;
  user?: UserAccount | null;
  onUpdateRecord?: (record: AttendanceRecord) => Promise<void> | void;
  onDeleteRecord?: (id: string) => Promise<void> | void;
  onAddEmployee?: (emp: Employee) => Promise<void> | void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => Promise<void> | void;
  initialData?: any;
}

type CodeType = 'P' | 'A' | 'AA' | 'O' | '';

const MONTHS_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const CODE_COLORS = {
  P: '#008f5a',   // حضور (emerald)
  A: '#dc2626',   // غياب بالخصم (crimson)
  AA: '#ea580c',  // إجازة مرضية (orange/amber)
  O: '#0284c7',   // إجازة عرضية (sky blue)
  EMPTY: '#e2e8f0',
};

const CODE_LABELS: Record<Exclude<CodeType, ''>, { ar: string; shortAr: string; en: string; status: AttendanceStatus }> = {
  P:  { ar: 'حضور (P)',          shortAr: 'حضور',   en: 'Present (P)',     status: AttendanceStatus.PRESENT },
  A:  { ar: 'غياب بالخصم (A)',   shortAr: 'غياب',   en: 'Absent (A)',      status: AttendanceStatus.DEDUCTION },
  AA: { ar: 'إجازة مرضية (AA)',  shortAr: 'مرضية',  en: 'Sick (AA)',       status: AttendanceStatus.SICK },
  O:  { ar: 'إجازة عرضية (O)',   shortAr: 'عرضية',  en: 'Casual (O)',      status: AttendanceStatus.CASUAL },
};

const statusToCode = (status?: AttendanceStatus): CodeType => {
  switch (status) {
    case AttendanceStatus.PRESENT:
    case AttendanceStatus.MISSION:
    case AttendanceStatus.LATE:
      return 'P';
    case AttendanceStatus.DEDUCTION:
      return 'A';
    case AttendanceStatus.SICK:
      return 'AA';
    case AttendanceStatus.CASUAL:
    case AttendanceStatus.VACATION:
      return 'O';
    default:
      return '';
  }
};

const codeToStatus = (code: Exclude<CodeType, ''>): AttendanceStatus => CODE_LABELS[code].status;

const pad2 = (n: number) => String(n).padStart(2, '0');
const makeDateISO = (year: number, monthIndex: number, day: number) =>
  `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
const getDaysInMonth = (year: number, monthIndex: number) =>
  new Date(year, monthIndex + 1, 0).getDate();

const generateRecordId = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
};

const LOCKED_MONTHS_KEY = 'qubi_attendance_locked_months_v1';

interface AuditIssue {
  id: string;
  employeeId: string;
  employeeName: string;
  type: 'duplicate' | 'absent' | 'sick' | 'casual' | 'other_status';
  day?: number;
  date?: string;
  detail: string;
  severity: 'high' | 'medium' | 'info';
}

interface EmployeeMonthlyStats {
  employee: Employee;
  index: number;
  present: number;
  absent: number;
  sick: number;
  casual: number;
  marked: number;
  unmarked: number;
  compliancePct: number;
  hasDiscrepancy: boolean;
  discrepancyText: string;
  auditNote: string;
  auditTone: 'red' | 'amber' | 'blue' | 'slate';
  dayCodes: Record<number, CodeType>;
  dayRecords: Record<number, AttendanceRecord[]>;
}

const QubiAttendanceRegister: React.FC<QubiAttendanceRegisterProps> = (props) => {
  const store = useAppStore();
  const employees = props.employees || store.allEmployees || [];
  const records = props.records || store.records || [];
  const lang = props.lang || store.lang || 'ar';
  const systemSettings = props.systemSettings || store.systemSettings;
  const onUpdateRecord = props.onUpdateRecord || store.handleUpdateRecord;
  const onDeleteRecord = props.onDeleteRecord || store.handleDeleteRecord;
  const onSaveDocument = props.onSaveDocument || store.handleSaveDocument;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();

  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState<number>(() => {
    const d = props.initialData?.date;
    if (d && /^\d{4}-\d{2}/.test(d)) return Number(d.slice(0, 4));
    return now.getFullYear();
  });
  const [selectedMonth, setSelectedMonth] = useState<number>(() => {
    const d = props.initialData?.date;
    if (d && /^\d{4}-\d{2}/.test(d)) return Math.max(0, Math.min(11, Number(d.slice(5, 7)) - 1));
    return now.getMonth();
  });

  const [lockedMonths, setLockedMonths] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(LOCKED_MONTHS_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [isFullTableOpen, setIsFullTableOpen] = useState(false);
  const [isNewMonthOpen, setIsNewMonthOpen] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
  const [tableSearch, setTableSearch] = useState('');
  const [isSavingSnapshot, setIsSavingSnapshot] = useState(false);
  const [newMonthYear, setNewMonthYear] = useState<number>(now.getFullYear());
  const [newMonthIndex, setNewMonthIndex] = useState<number>(now.getMonth());
  const [newMonthPrefill, setNewMonthPrefill] = useState<boolean>(false);
  const [isInitializingMonth, setIsInitializingMonth] = useState(false);

  // Sync if opened from archive with initialData
  useEffect(() => {
    const d = props.initialData?.date;
    if (d && /^\d{4}-\d{2}/.test(d)) {
      setSelectedYear(Number(d.slice(0, 4)));
      setSelectedMonth(Math.max(0, Math.min(11, Number(d.slice(5, 7)) - 1)));
    }
  }, [props.initialData?.date]);

  const monthKey = `${selectedYear}-${pad2(selectedMonth + 1)}`;
  const monthLabel = `${(isRTL ? MONTHS_AR : MONTHS_EN)[selectedMonth]} ${selectedYear}`;
  const daysInMonth = useMemo(() => getDaysInMonth(selectedYear, selectedMonth), [selectedYear, selectedMonth]);
  const isLocked = Boolean(lockedMonths[monthKey]);

  const toggleLockMonth = () => {
    setLockedMonths((prev) => {
      const next = { ...prev, [monthKey]: !prev[monthKey] };
      try {
        localStorage.setItem(LOCKED_MONTHS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    showToast(
      isLocked
        ? isRTL ? 'تم فتح الشهر للتعديل' : 'Month unlocked for editing'
        : isRTL ? 'تم قفل الشهر كنسخة مؤرشفة' : 'Month locked'
    );
  };

  // Compute all monthly statistics directly from actual daily attendance records
  const monthlyData = useMemo(() => {
    const monthPrefix = `${monthKey}-`;
    const monthRecords = records.filter((r) => r.date && r.date.startsWith(monthPrefix));

    // Group records by employeeId -> day -> records[]
    const byEmpDay: Record<string, Record<number, AttendanceRecord[]>> = {};
    monthRecords.forEach((rec) => {
      const day = Number(rec.date.slice(8, 10));
      if (!day || day < 1 || day > daysInMonth) return;
      if (!byEmpDay[rec.employeeId]) byEmpDay[rec.employeeId] = {};
      if (!byEmpDay[rec.employeeId][day]) byEmpDay[rec.employeeId][day] = [];
      byEmpDay[rec.employeeId][day].push(rec);
    });

    const empStats: EmployeeMonthlyStats[] = [];
    const auditIssues: AuditIssue[] = [];
    const dailyTotals: { day: number; P: number; A: number; AA: number; O: number }[] = [];

    for (let d = 1; d <= daysInMonth; d++) {
      dailyTotals.push({ day: d, P: 0, A: 0, AA: 0, O: 0 });
    }

    let totalPresent = 0;
    let totalAbsent = 0;
    let totalSick = 0;
    let totalCasual = 0;
    let totalUnmarked = 0;
    let perfectCount = 0;
    let absentEmployeesCount = 0;
    let duplicateCount = 0;
    let casualDiffCount = 0;

    employees.forEach((emp, idx) => {
      const dayMap = byEmpDay[emp.id] || {};
      const dayCodes: Record<number, CodeType> = {};
      let present = 0;
      let absent = 0;
      let sick = 0;
      let casual = 0;
      let marked = 0;
      let empDuplicates = 0;
      let empOtherStatus = 0;

      for (let d = 1; d <= daysInMonth; d++) {
        const recs = dayMap[d] || [];
        if (recs.length === 0) {
          dayCodes[d] = '';
          totalUnmarked++;
          continue;
        }
        if (recs.length > 1) {
          empDuplicates += recs.length - 1;
          duplicateCount += recs.length - 1;
          auditIssues.push({
            id: `dup-${emp.id}-${d}`,
            employeeId: emp.id,
            employeeName: emp.name,
            type: 'duplicate',
            day: d,
            date: makeDateISO(selectedYear, selectedMonth, d),
            detail: isRTL
              ? `سجل مكرر (${recs.length} إدخالات) في يوم ${pad2(d)}/${pad2(selectedMonth + 1)}`
              : `Duplicate entry (${recs.length} records) on day ${d}`,
            severity: 'high',
          });
        }

        // Latest record takes precedence for display
        const latest = recs[recs.length - 1];
        const code = statusToCode(latest.status);
        dayCodes[d] = code;

        if (
          latest.status === AttendanceStatus.LATE ||
          latest.status === AttendanceStatus.MISSION ||
          latest.status === AttendanceStatus.VACATION
        ) {
          empOtherStatus++;
          if (latest.status === AttendanceStatus.VACATION) casualDiffCount++;
          auditIssues.push({
            id: `oth-${emp.id}-${d}`,
            employeeId: emp.id,
            employeeName: emp.name,
            type: 'other_status',
            day: d,
            date: makeDateISO(selectedYear, selectedMonth, d),
            detail: isRTL
              ? `حالة بديلة (${latest.status}) مدمجة ضمن (${code}) في يوم ${pad2(d)}`
              : `Alternate status (${latest.status}) mapped to (${code}) on day ${d}`,
            severity: 'info',
          });
        }

        if (code === 'P') {
          present++;
          totalPresent++;
          dailyTotals[d - 1].P++;
          marked++;
        } else if (code === 'A') {
          absent++;
          totalAbsent++;
          dailyTotals[d - 1].A++;
          marked++;
          auditIssues.push({
            id: `abs-${emp.id}-${d}`,
            employeeId: emp.id,
            employeeName: emp.name,
            type: 'absent',
            day: d,
            date: makeDateISO(selectedYear, selectedMonth, d),
            detail: isRTL
              ? `غياب بالخصم (A) يوم ${pad2(d)}/${pad2(selectedMonth + 1)}`
              : `Absent with deduction (A) on day ${d}`,
            severity: 'high',
          });
        } else if (code === 'AA') {
          sick++;
          totalSick++;
          dailyTotals[d - 1].AA++;
          marked++;
          auditIssues.push({
            id: `sick-${emp.id}-${d}`,
            employeeId: emp.id,
            employeeName: emp.name,
            type: 'sick',
            day: d,
            date: makeDateISO(selectedYear, selectedMonth, d),
            detail: isRTL
              ? `إجازة مرضية (AA) يوم ${pad2(d)}/${pad2(selectedMonth + 1)}`
              : `Sick leave (AA) on day ${d}`,
            severity: 'medium',
          });
        } else if (code === 'O') {
          casual++;
          totalCasual++;
          dailyTotals[d - 1].O++;
          marked++;
          auditIssues.push({
            id: `cas-${emp.id}-${d}`,
            employeeId: emp.id,
            employeeName: emp.name,
            type: 'casual',
            day: d,
            date: makeDateISO(selectedYear, selectedMonth, d),
            detail: isRTL
              ? `إجازة عرضية (O) يوم ${pad2(d)}/${pad2(selectedMonth + 1)}`
              : `Casual leave (O) on day ${d}`,
            severity: 'info',
          });
        }
      }

      if (absent > 0) absentEmployeesCount++;
      if (absent === 0 && sick === 0 && casual === 0 && empDuplicates === 0) perfectCount++;

      const unmarked = Math.max(0, daysInMonth - marked);
      const compliancePct = marked > 0 ? Math.round((present / marked) * 1000) / 10 : 100;

      // Determine primary audit note matching user screenshot style
      let auditNote = 'التزام كامل';
      let auditTone: EmployeeMonthlyStats['auditTone'] = 'slate';
      const hasDiscrepancy = empDuplicates > 0 || empOtherStatus > 0;
      let discrepancyText = '';

      if (empDuplicates > 0) {
        auditNote = `تباين تكرار (${empDuplicates} يوم)`;
        auditTone = 'red';
        discrepancyText = auditNote;
      } else if (absent > 0) {
        auditNote = 'غياب بالخصم';
        auditTone = 'red';
      } else if (sick > 0) {
        auditNote = 'إجازة مرضية';
        auditTone = 'amber';
      } else if (casual > 0) {
        auditNote = empOtherStatus > 0 ? `تباين في إجازة (عرضية / سنوية)` : 'إجازة عرضية';
        auditTone = empOtherStatus > 0 ? 'red' : 'blue';
      } else if (empOtherStatus > 0) {
        auditNote = 'ملاحظة حالة بديلة';
        auditTone = 'amber';
      }

      empStats.push({
        employee: emp,
        index: idx + 1,
        present,
        absent,
        sick,
        casual,
        marked,
        unmarked,
        compliancePct,
        hasDiscrepancy,
        discrepancyText,
        auditNote,
        auditTone,
        dayCodes,
        dayRecords: dayMap,
      });
    });

    const totalMarked = totalPresent + totalAbsent + totalSick + totalCasual;
    const attendanceRate = totalMarked > 0 ? Math.round((totalPresent / totalMarked) * 1000) / 10 : 0;

    // Sort exceptions table: absences first, then sick, then casual/discrepancies
    const flaggedEmployees = empStats
      .filter((s) => s.absent > 0 || s.sick > 0 || s.casual > 0 || s.hasDiscrepancy)
      .sort((a, b) => {
        if (b.absent !== a.absent) return b.absent - a.absent;
        if (b.sick !== a.sick) return b.sick - a.sick;
        if (b.casual !== a.casual) return b.casual - a.casual;
        return Number(b.hasDiscrepancy) - Number(a.hasDiscrepancy);
      });

    return {
      empStats,
      flaggedEmployees,
      auditIssues,
      dailyTotals,
      totalPresent,
      totalAbsent,
      totalSick,
      totalCasual,
      totalMarked,
      totalUnmarked,
      attendanceRate,
      perfectCount,
      absentEmployeesCount,
      duplicateCount,
      casualDiffCount,
    };
  }, [employees, records, monthKey, daysInMonth, selectedYear, selectedMonth, isRTL]);

  const selectedEmployeeStat = useMemo(
    () => monthlyData.empStats.find((s) => s.employee.id === selectedEmployeeId) || null,
    [monthlyData.empStats, selectedEmployeeId]
  );

  const donutData = useMemo(() => {
    const items = [
      { key: 'P', name: 'حضور (P)', value: monthlyData.totalPresent, color: CODE_COLORS.P },
      { key: 'A', name: 'غياب بالخصم (A)', value: monthlyData.totalAbsent, color: CODE_COLORS.A },
      { key: 'AA', name: 'إجازة مرضية (AA)', value: monthlyData.totalSick, color: CODE_COLORS.AA },
      { key: 'O', name: 'إجازة عرضية (O)', value: monthlyData.totalCasual, color: CODE_COLORS.O },
    ];
    const nonZero = items.filter((i) => i.value > 0);
    return nonZero.length > 0 ? nonZero : [{ key: 'EMPTY', name: 'لا توجد سجلات', value: 1, color: '#e2e8f0' }];
  }, [monthlyData]);

  const pctOf = (val: number) =>
    monthlyData.totalMarked > 0 ? ((val / monthlyData.totalMarked) * 100).toFixed(1) : '0.0';

  const handleSetDayStatus = useCallback(
    async (empId: string, day: number, nextCode: CodeType) => {
      if (isLocked) {
        showToast(isRTL ? 'الشهر مقفل كنسخة مؤرشفة — افتحه للتعديل أولاً' : 'Month is locked');
        return;
      }
      const dateStr = makeDateISO(selectedYear, selectedMonth, day);
      const existingList = records.filter((r) => r.employeeId === empId && r.date === dateStr);

      if (nextCode === '') {
        if (onDeleteRecord && existingList.length > 0) {
          for (const rec of existingList) {
            await onDeleteRecord(rec.id);
          }
        }
        return;
      }

      const status = codeToStatus(nextCode);
      const primary = existingList[existingList.length - 1];
      const payload: AttendanceRecord = {
        id: primary?.id || generateRecordId(),
        employeeId: empId,
        date: dateStr,
        status,
        ...(status === AttendanceStatus.PRESENT ? { checkInTime: primary?.checkInTime || '07:00' } : {}),
        ...(primary?.notes ? { notes: primary.notes } : {}),
      };
      if (onUpdateRecord) {
        await onUpdateRecord(payload);
      }
    },
    [isLocked, isRTL, selectedYear, selectedMonth, records, onUpdateRecord, onDeleteRecord, showToast]
  );

  const cycleCellStatus = async (empId: string, day: number, current: CodeType) => {
    const order: CodeType[] = ['', 'P', 'A', 'AA', 'O'];
    const idx = order.indexOf(current);
    const next = order[(idx + 1) % order.length];
    await handleSetDayStatus(empId, day, next);
  };

  const handleFillDayPresent = async (day: number) => {
    if (isLocked) {
      showToast(isRTL ? 'الشهر مقفل — افتحه للتعديل أولاً' : 'Month is locked');
      return;
    }
    const dateStr = makeDateISO(selectedYear, selectedMonth, day);
    let updated = 0;
    for (const emp of employees) {
      const exists = records.some((r) => r.employeeId === emp.id && r.date === dateStr);
      if (!exists && onUpdateRecord) {
        await onUpdateRecord({
          id: generateRecordId(),
          employeeId: emp.id,
          date: dateStr,
          status: AttendanceStatus.PRESENT,
          checkInTime: '07:00',
        });
        updated++;
      }
    }
    showToast(
      updated > 0
        ? isRTL ? `تم تسجيل حضور (P) لعدد ${updated} موظف في يوم ${day}` : `Marked ${updated} present on day ${day}`
        : isRTL ? 'جميع الموظفين مسجلون بالفعل في هذا اليوم' : 'All employees already marked'
    );
  };

  const handleSaveSnapshot = async () => {
    if (!onSaveDocument) return;
    setIsSavingSnapshot(true);
    try {
      await onSaveDocument({
        type: 'AttendanceRegister',
        title: `سجل الحضور - ${monthLabel}`,
        date: `${monthKey}-01`,
        data: {
          year: selectedYear,
          month: selectedMonth + 1,
          date: `${monthKey}-01`,
          totalEmployees: employees.length,
          present: monthlyData.totalPresent,
          absent: monthlyData.totalAbsent,
          sick: monthlyData.totalSick,
          casual: monthlyData.totalCasual,
          attendanceRate: monthlyData.attendanceRate,
          auditCount: monthlyData.auditIssues.length,
          snapshotAt: new Date().toISOString(),
        },
      });
      showToast(isRTL ? `تم حفظ نسخة من سجل ${monthLabel} في الأرشيف` : 'Snapshot saved to archive');
    } catch {
      showToast(isRTL ? 'تعذر حفظ النسخة في الأرشيف' : 'Failed to save snapshot');
    } finally {
      setIsSavingSnapshot(false);
    }
  };

  const handleCreateNewMonth = async () => {
    setIsInitializingMonth(true);
    try {
      setSelectedYear(newMonthYear);
      setSelectedMonth(newMonthIndex);
      if (newMonthPrefill && employees.length > 0 && onUpdateRecord) {
        const dCount = getDaysInMonth(newMonthYear, newMonthIndex);
        const targetPrefix = `${newMonthYear}-${pad2(newMonthIndex + 1)}-`;
        const existingKeys = new Set(
          records
            .filter((r) => r.date && r.date.startsWith(targetPrefix))
            .map((r) => `${r.employeeId}_${r.date}`)
        );
        const maxDay = Math.min(dCount, now.getFullYear() === newMonthYear && now.getMonth() === newMonthIndex ? now.getDate() : dCount);
        let created = 0;
        for (const emp of employees) {
          for (let d = 1; d <= maxDay; d++) {
            const ds = makeDateISO(newMonthYear, newMonthIndex, d);
            if (!existingKeys.has(`${emp.id}_${ds}`)) {
              await onUpdateRecord({
                id: generateRecordId(),
                employeeId: emp.id,
                date: ds,
                status: AttendanceStatus.PRESENT,
                checkInTime: '07:00',
              });
              created++;
            }
          }
        }
        showToast(
          isRTL
            ? `تم فتح ${MONTHS_AR[newMonthIndex]} ${newMonthYear} وتسجيل ${created} خلية حضور (P)`
            : `Opened month and created ${created} present records`
        );
      } else {
        showToast(
          isRTL
            ? `تم الانتقال إلى شهر ${MONTHS_AR[newMonthIndex]} ${newMonthYear}`
            : `Switched to ${MONTHS_EN[newMonthIndex]} ${newMonthYear}`
        );
      }
      setIsNewMonthOpen(false);
    } finally {
      setIsInitializingMonth(false);
    }
  };

  const filteredFullStats = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return monthlyData.empStats;
    return monthlyData.empStats.filter(
      (s) => s.employee.name.toLowerCase().includes(q) || s.employee.id.toLowerCase().includes(q)
    );
  }, [monthlyData.empStats, tableSearch]);

  const companyName = systemSettings?.companyNameAr || 'المكتب الموحد القطري للتأمين';

  return (
    <div className="space-y-5 pb-10 text-slate-900 dark:text-slate-100" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* 1 & 2. Top Header + Year/Month Selector (stacked cleanly inside one container so they can never overlap) */}
      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        {/* 1. Top Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                {isRTL ? 'لوحة المتابعة العامة' : 'General Follow-up Dashboard'}
              </h1>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span>{companyName}</span>
                <span>·</span>
                <span className="font-semibold text-slate-600 dark:text-slate-300">{monthLabel}</span>
                <span>·</span>
                <button
                  type="button"
                  onClick={toggleLockMonth}
                  className="inline-flex items-center gap-1 hover:underline text-slate-600 dark:text-slate-300"
                  title={isRTL ? 'انقر لتبديل حالة القفل' : 'Toggle lock state'}
                >
                  {isLocked ? <Lock size={11} className="text-amber-600" /> : <Unlock size={11} className="text-emerald-600" />}
                  <span>{isLocked ? (isRTL ? 'مقفل (للقراءة فقط)' : 'Locked') : isRTL ? 'مفتوح للتعديل' : 'Open for editing'}</span>
                </button>
              </p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleSaveSnapshot}
                disabled={isSavingSnapshot}
                className="h-10 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-300/90 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-2 shadow-sm transition-colors disabled:opacity-60"
              >
                <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
                <span>{isRTL ? 'حفظ نسخة' : 'Save Copy'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setNewMonthYear(selectedYear);
                  setNewMonthIndex((selectedMonth + 1) % 12);
                  setNewMonthPrefill(false);
                  setIsNewMonthOpen(true);
                }}
                className="h-10 px-4 rounded-xl bg-[#8A1538] hover:bg-[#70102D] text-white text-xs font-bold flex items-center gap-2 shadow-md transition-colors"
              >
                <CalendarPlus size={16} />
                <span>{isRTL ? 'شهر جديد' : 'New Month'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2. Year & 12-Month Selector Strip */}
        <div className="bg-[#e2e8f0]/80 dark:bg-slate-800/90 px-4 sm:px-6 py-3 overflow-x-auto">
          <div className="flex items-center gap-2 min-w-max">
            {/* Year Stepper */}
            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-300/80 dark:border-slate-700 rounded-lg px-2 py-1 shadow-sm me-1">
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y - 1)}
                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                aria-label="Previous year"
              >
                <ChevronRight size={15} />
              </button>
              <span className="text-xs font-extrabold tabular-nums text-slate-800 dark:text-white px-1 min-w-[40px] text-center">
                {selectedYear}
              </span>
              <button
                type="button"
                onClick={() => setSelectedYear((y) => y + 1)}
                className="p-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                aria-label="Next year"
              >
                <ChevronLeft size={15} />
              </button>
            </div>

            {/* 12 Month Chips */}
            {(isRTL ? MONTHS_AR : MONTHS_EN).map((mName, idx) => {
              const active = selectedMonth === idx;
              return (
                <button
                  key={mName}
                  type="button"
                  onClick={() => setSelectedMonth(idx)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 border ${
                    active
                      ? 'bg-gradient-to-b from-emerald-500 to-emerald-700 text-white border-emerald-700 shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300/80 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {active && <span className="w-1.5 h-1.5 rounded-full bg-emerald-200 inline-block" />}
                  <span>{mName}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Stacked Content Area */}
      <div className="space-y-5">
        {/* 3. Four KPI Cards (2×2 Grid in exact screenshot order) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card 1: Total Employees */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 border-b-[3px] border-b-slate-300 dark:border-b-slate-600 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {isRTL ? 'إجمالي الموظفين' : 'Total Employees'}
              </p>
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                <Users size={18} />
              </div>
            </div>
            <p className="text-3xl font-black text-slate-900 dark:text-white tabular-nums mt-2 leading-none">
              {employees.length.toLocaleString('en-US')}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2.5">
              {isRTL
                ? `${monthlyData.perfectCount.toLocaleString('en-US')} موظف التزام كامل دون غياب أو إجازات`
                : `${monthlyData.perfectCount} employees with full compliance`}
            </p>
          </div>

          {/* Card 2: Recorded Attendance Rate */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-900/70 border-b-[3px] border-b-emerald-400 dark:border-b-emerald-600 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {isRTL ? 'نسبة الحضور المسجلة' : 'Recorded Attendance Rate'}
              </p>
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                <CalendarCheck size={18} />
              </div>
            </div>
            <p className="text-3xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums mt-2 leading-none" dir="ltr" style={{ textAlign: isRTL ? 'right' : 'left' }}>
              {monthlyData.attendanceRate.toFixed(1)}%
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2.5">
              {isRTL
                ? `${monthlyData.totalPresent.toLocaleString('en-US')} يوم حضور من أصل ${monthlyData.totalMarked.toLocaleString('en-US')}`
                : `${monthlyData.totalPresent.toLocaleString('en-US')} present out of ${monthlyData.totalMarked.toLocaleString('en-US')}`}
            </p>
          </div>

          {/* Card 3: Absence Days with Deduction (A) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900/70 border-b-[3px] border-b-rose-400 dark:border-b-rose-600 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-bold text-rose-700 dark:text-rose-400">
                {isRTL ? 'أيام الغياب بالخصم (A)' : 'Absence Days (A)'}
              </p>
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-700 dark:text-rose-400 shrink-0">
                <AlertTriangle size={18} />
              </div>
            </div>
            <p className="text-3xl font-black text-rose-700 dark:text-rose-400 tabular-nums mt-2 leading-none">
              {monthlyData.totalAbsent.toLocaleString('en-US')}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2.5">
              {isRTL
                ? `موزعة على ${monthlyData.absentEmployeesCount} موظفين خلال ${monthLabel}`
                : `Across ${monthlyData.absentEmployeesCount} employees in ${monthLabel}`}
            </p>
          </div>

          {/* Card 4: Leaves (Sick / Casual) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-amber-200 dark:border-amber-900/70 border-b-[3px] border-b-amber-400 dark:border-b-amber-600 p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="text-xs font-bold text-amber-800 dark:text-amber-400">
                {isRTL ? 'الإجازات (مرضية / عرضية)' : 'Leaves (Sick / Casual)'}
              </p>
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0">
                <AlertCircle size={18} />
              </div>
            </div>
            <p className="text-3xl font-black text-amber-800 dark:text-amber-400 tabular-nums mt-2 leading-none">
              {(monthlyData.totalSick + monthlyData.totalCasual).toLocaleString('en-US')}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-2.5">
              {isRTL
                ? `مرضية (AA): ${monthlyData.totalSick} · عرضية (O): ${monthlyData.totalCasual}`
                : `Sick (AA): ${monthlyData.totalSick} · Casual (O): ${monthlyData.totalCasual}`}
            </p>
          </div>
        </div>

        {/* 4. Audit Report Banner */}
        <div
          className={`rounded-2xl border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm ${
            monthlyData.auditIssues.length > 0
              ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800 border-b-[3px] border-b-amber-400'
              : 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 border-b-[3px] border-b-emerald-400'
          }`}
        >
          <div>
            <p
              className={`text-sm font-extrabold ${
                monthlyData.auditIssues.length > 0
                  ? 'text-amber-900 dark:text-amber-300'
                  : 'text-emerald-900 dark:text-emerald-300'
              }`}
            >
              {monthlyData.auditIssues.length > 0
                ? isRTL
                  ? `رُصدت ${monthlyData.auditIssues.length} نقاط تدقيق في ملف ${monthLabel}${
                      monthlyData.duplicateCount > 0 || monthlyData.casualDiffCount > 0
                        ? ` (منها ${monthlyData.duplicateCount + monthlyData.casualDiffCount} فروقات / تكرار)`
                        : ''
                    }`
                  : `${monthlyData.auditIssues.length} audit findings detected in ${monthLabel}`
                : isRTL
                ? `لا توجد ملاحظات تدقيق في ملف ${monthLabel}`
                : `No audit findings in ${monthLabel}`}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {isRTL
                ? 'تُحسب جميع الإحصاءات مباشرةً من خلايا الأيام الفعلية لتجاوز أي تكرار أو أخطاء في السجلات.'
                : 'All statistics are computed directly from actual daily attendance records.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAuditOpen(true)}
            className="h-9 px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-2 shrink-0 shadow-sm transition-colors"
          >
            <span>{isRTL ? 'مراجعة تقرير التدقيق' : 'Review Audit Report'}</span>
            <ArrowLeft size={14} />
          </button>
        </div>

        {/* 5. Daily Attendance & Absence Distribution Stacked Bar Chart */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {isRTL ? 'توزيع الحضور والغياب اليومي' : 'Daily Attendance & Absence Distribution'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isRTL
                  ? `عدد الموظفين حسب الحالة لكل يوم من أيام ${monthLabel}`
                  : `Employee count by status per day in ${monthLabel}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px]" style={{ backgroundColor: CODE_COLORS.P }} />
                {isRTL ? 'حضور (P)' : 'Present (P)'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px]" style={{ backgroundColor: CODE_COLORS.A }} />
                {isRTL ? 'غياب (A)' : 'Absent (A)'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px]" style={{ backgroundColor: CODE_COLORS.AA }} />
                {isRTL ? 'مرضية (AA)' : 'Sick (AA)'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[2px]" style={{ backgroundColor: CODE_COLORS.O }} />
                {isRTL ? 'عرضية (O)' : 'Casual (O)'}
              </span>
            </div>
          </div>

          <div className="w-full h-[260px]" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyData.dailyTotals}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                barCategoryGap="18%"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <RechartsTooltip
                  cursor={{ fill: 'rgba(148,163,184,0.12)' }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                    fontSize: '12px',
                    direction: 'rtl',
                    textAlign: 'right',
                  }}
                  labelFormatter={(label) => `${isRTL ? 'يوم' : 'Day'} ${label} - ${monthLabel}`}
                  formatter={(value: any, name: any) => {
                    const map: Record<string, string> = {
                      P: 'حضور (P)',
                      A: 'غياب (A)',
                      AA: 'مرضية (AA)',
                      O: 'عرضية (O)',
                    };
                    return [value, map[String(name)] || name];
                  }}
                />
                <Bar dataKey="P" stackId="a" fill={CODE_COLORS.P} />
                <Bar dataKey="A" stackId="a" fill={CODE_COLORS.A} />
                <Bar dataKey="AA" stackId="a" fill={CODE_COLORS.AA} />
                <Bar dataKey="O" stackId="a" fill={CODE_COLORS.O} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* 6. Records Distribution Summary (Donut + Breakdown Rows) */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              {isRTL ? 'ملخص توزيع السجلات' : 'Records Distribution Summary'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isRTL
                ? `إجمالي الحالات المسجلة خلال الشهر (${monthlyData.totalMarked.toLocaleString('en-US')})`
                : `Total recorded statuses during the month (${monthlyData.totalMarked.toLocaleString('en-US')})`}
            </p>
          </div>

          <div className="w-full h-[210px] flex items-center justify-center" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={donutData.length > 1 ? 2 : 0}
                  stroke="#ffffff"
                  strokeWidth={2}
                >
                  {donutData.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Pie>
                {monthlyData.totalMarked > 0 && (
                  <RechartsTooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                      direction: 'rtl',
                    }}
                  />
                )}
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {[
              { label: isRTL ? 'حضور (P)' : 'Present (P)', color: CODE_COLORS.P, count: monthlyData.totalPresent, pct: pctOf(monthlyData.totalPresent) },
              { label: isRTL ? 'غياب بالخصم (A)' : 'Absent (A)', color: CODE_COLORS.A, count: monthlyData.totalAbsent, pct: pctOf(monthlyData.totalAbsent) },
              { label: isRTL ? 'إجازة مرضية (AA)' : 'Sick Leave (AA)', color: CODE_COLORS.AA, count: monthlyData.totalSick, pct: pctOf(monthlyData.totalSick) },
              { label: isRTL ? 'إجازة عرضية (O)' : 'Casual Leave (O)', color: CODE_COLORS.O, count: monthlyData.totalCasual, pct: pctOf(monthlyData.totalCasual) },
              { label: isRTL ? 'خلايا غير مسجلة' : 'Unmarked Cells', color: CODE_COLORS.EMPTY, count: monthlyData.totalUnmarked, pct: null },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-2.5 px-1">
                <span className="inline-flex items-center gap-2.5 font-semibold text-slate-700 dark:text-slate-200">
                  <span className="w-2.5 h-2.5 rounded-[2px] shrink-0" style={{ backgroundColor: row.color }} />
                  <span>{row.label}</span>
                </span>
                <span className="flex items-center gap-2 tabular-nums">
                  <span className={`font-extrabold ${row.pct === null ? 'text-slate-500 dark:text-slate-400 font-semibold' : 'text-slate-900 dark:text-white'}`}>
                    {row.count.toLocaleString('en-US')}
                  </span>
                  {row.pct !== null && (
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-mono min-w-[46px] text-left" dir="ltr">
                      ({row.pct}%)
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 7. Employees with Absences / Leaves / Discrepancies Table */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {isRTL
                  ? 'الموظفون المسجل عليهم غياب أو إجازات أو تباين'
                  : 'Employees with Absences, Leaves, or Discrepancies'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isRTL
                  ? 'انقر على أي صف لفتح بطاقة الموظف التفصيلية (على غرار نموذج البحث الجانبي في الملف)'
                  : 'Click any row to open the detailed employee card'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsFullTableOpen(true)}
              className="h-9 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold shadow-sm transition-colors shrink-0"
            >
              {isRTL
                ? `فتح الجدول الكامل (${employees.length})`
                : `Open Full Table (${employees.length})`}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 text-center w-12">م</th>
                  <th className="py-3 px-4 text-right">{isRTL ? 'اسم الموظف' : 'Employee Name'}</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">{isRTL ? 'حضور (P)' : 'Present (P)'}</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">{isRTL ? 'غياب بالخصم (A)' : 'Absent (A)'}</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">{isRTL ? 'إجازة مرضية (AA)' : 'Sick (AA)'}</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">{isRTL ? 'إجازة عرضية (O)' : 'Casual (O)'}</th>
                  <th className="py-3 px-3 text-center whitespace-nowrap">{isRTL ? 'نسبة الالتزام' : 'Compliance'}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">{isRTL ? 'ملاحظة التدقيق' : 'Audit Note'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {monthlyData.flaggedEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 px-4 text-center">
                      <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                        {isRTL
                          ? `لا توجد حالات غياب أو إجازات أو تباين مسجلة في ${monthLabel}`
                          : `No absences, leaves, or discrepancies recorded in ${monthLabel}`}
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsFullTableOpen(true)}
                        className="mt-3 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        {isRTL ? 'فتح الجدول الكامل لتسجيل أو تعديل الحضور' : 'Open full table to record attendance'}
                      </button>
                    </td>
                  </tr>
                ) : (
                  monthlyData.flaggedEmployees.map((row, idx) => (
                    <tr
                      key={row.employee.id}
                      onClick={() => setSelectedEmployeeId(row.employee.id)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 text-center text-xs font-semibold text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {row.employee.name}
                      </td>
                      <td className="py-3 px-3 text-center font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {row.present}
                      </td>
                      <td className={`py-3 px-3 text-center font-extrabold tabular-nums ${row.absent > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-300 dark:text-slate-600'}`}>
                        {row.absent}
                      </td>
                      <td className={`py-3 px-3 text-center font-extrabold tabular-nums ${row.sick > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-300 dark:text-slate-600'}`}>
                        {row.sick}
                      </td>
                      <td className={`py-3 px-3 text-center font-extrabold tabular-nums ${row.casual > 0 ? 'text-sky-700 dark:text-sky-400' : 'text-slate-300 dark:text-slate-600'}`}>
                        {row.casual}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums" dir="ltr">
                        {row.compliancePct.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-xs font-bold whitespace-nowrap">
                        <span
                          className={
                            row.auditTone === 'red'
                              ? 'text-rose-700 dark:text-rose-400'
                              : row.auditTone === 'amber'
                              ? 'text-amber-700 dark:text-amber-400'
                              : row.auditTone === 'blue'
                              ? 'text-sky-700 dark:text-sky-400'
                              : 'text-slate-500'
                          }
                        >
                          {row.auditNote}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Modal 1: Audit Report */}
      {isAuditOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setIsAuditOpen(false)}>
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {isRTL ? `تقرير التدقيق — ${monthLabel}` : `Audit Report — ${monthLabel}`}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isRTL
                    ? `إجمالي نقاط التدقيق المرصودة: ${monthlyData.auditIssues.length}`
                    : `Total findings: ${monthlyData.auditIssues.length}`}
                </p>
              </div>
              <button type="button" onClick={() => setIsAuditOpen(false)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {monthlyData.auditIssues.length === 0 ? (
                <div className="py-12 text-center text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  {isRTL ? 'جميع سجلات هذا الشهر مطابقة ولا توجد نقاط تدقيق.' : 'All records look clean.'}
                </div>
              ) : (
                monthlyData.auditIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => {
                      setIsAuditOpen(false);
                      setSelectedEmployeeId(issue.employeeId);
                    }}
                    className="w-full text-right p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{issue.employeeName}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{issue.detail}</p>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-md shrink-0 ${
                        issue.severity === 'high'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                          : issue.severity === 'medium'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                          : 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                      }`}
                    >
                      {issue.type === 'duplicate'
                        ? 'تكرار'
                        : issue.type === 'absent'
                        ? 'غياب (A)'
                        : issue.type === 'sick'
                        ? 'مرضية (AA)'
                        : issue.type === 'casual'
                        ? 'عرضية (O)'
                        : 'ملاحظة'}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Full Interactive Monthly Table */}
      {isFullTableOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4" onClick={() => setIsFullTableOpen(false)}>
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-[96vw] max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {isRTL ? `الجدول الكامل للحضور — ${monthLabel}` : `Full Attendance Table — ${monthLabel}`}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isRTL
                    ? 'انقر على أي خلية للتبديل السريع بين: حضور (P) ← غياب (A) ← مرضية (AA) ← عرضية (O) ← فارغ'
                    : 'Click any cell to cycle: P → A → AA → O → Empty'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    placeholder={isRTL ? 'بحث باسم الموظف...' : 'Search employee...'}
                    className="h-9 pr-8 pl-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold outline-none focus:border-emerald-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => exportToExcel('qubi-full-monthly-table', `Attendance_${monthKey}`)}
                  className="h-9 px-3 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5"
                >
                  <FileSpreadsheet size={14} />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => printElement('qubi-full-monthly-table', 'landscape', `سجل الحضور - ${monthLabel}`)}
                  className="h-9 px-3 rounded-lg bg-[#8A1538] hover:bg-[#70102D] text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Printer size={14} />
                  <span>{isRTL ? 'طباعة' : 'Print'}</span>
                </button>
                <button type="button" onClick={() => setIsFullTableOpen(false)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-3">
              <table id="qubi-full-monthly-table" className="w-full border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800">
                  <tr>
                    <th className="sticky right-0 z-20 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-2 py-2 text-center w-10">
                      م
                    </th>
                    <th className="sticky right-10 z-20 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 text-right min-w-[160px]">
                      اسم الموظف
                    </th>
                    {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => (
                      <th
                        key={day}
                        onClick={() => handleFillDayPresent(day)}
                        title={isRTL ? `انقر لتسجيل حضور (P) لجميع غير المسجلين يوم ${day}` : `Click to mark unmarked as P on day ${day}`}
                        className="border border-slate-300 dark:border-slate-700 px-1 py-1.5 text-center min-w-[30px] cursor-pointer hover:bg-emerald-100 dark:hover:bg-emerald-900/40 font-mono tabular-nums"
                      >
                        {day}
                      </th>
                    ))}
                    <th className="border border-slate-300 dark:border-slate-700 px-2 py-2 text-center text-emerald-700">P</th>
                    <th className="border border-slate-300 dark:border-slate-700 px-2 py-2 text-center text-rose-700">A</th>
                    <th className="border border-slate-300 dark:border-slate-700 px-2 py-2 text-center text-amber-700">AA</th>
                    <th className="border border-slate-300 dark:border-slate-700 px-2 py-2 text-center text-sky-700">O</th>
                    <th className="border border-slate-300 dark:border-slate-700 px-2 py-2 text-center">الالتزام</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFullStats.map((row, idx) => (
                    <tr key={row.employee.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="sticky right-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-center text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td
                        onClick={() => setSelectedEmployeeId(row.employee.id)}
                        className="sticky right-10 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold text-slate-900 dark:text-white whitespace-nowrap cursor-pointer hover:text-emerald-700"
                      >
                        {row.employee.name}
                      </td>
                      {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                        const code = row.dayCodes[day] || '';
                        const cls =
                          code === 'P'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 font-extrabold'
                            : code === 'A'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 font-extrabold'
                            : code === 'AA'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-extrabold'
                            : code === 'O'
                            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 font-extrabold'
                            : 'bg-white dark:bg-slate-900 text-slate-300';
                        return (
                          <td
                            key={day}
                            onClick={() => cycleCellStatus(row.employee.id, day, code)}
                            className={`border border-slate-200 dark:border-slate-700 text-center cursor-pointer select-none py-1.5 hover:ring-1 hover:ring-inset hover:ring-slate-400 ${cls}`}
                          >
                            {code || '·'}
                          </td>
                        );
                      })}
                      <td className="border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-center font-extrabold text-emerald-700 tabular-nums">
                        {row.present}
                      </td>
                      <td className="border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-center font-extrabold text-rose-700 tabular-nums">
                        {row.absent}
                      </td>
                      <td className="border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-center font-extrabold text-amber-700 tabular-nums">
                        {row.sick}
                      </td>
                      <td className="border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-center font-extrabold text-sky-700 tabular-nums">
                        {row.casual}
                      </td>
                      <td className="border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-center font-mono font-bold tabular-nums" dir="ltr">
                        {row.compliancePct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Employee Detail Card */}
      {selectedEmployeeStat && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setSelectedEmployeeId(null)}>
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {selectedEmployeeStat.employee.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedEmployeeStat.employee.role || 'موظف'} · {selectedEmployeeStat.employee.department || companyName} · {monthLabel}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => printElement('qubi-employee-card-print', 'portrait', `بطاقة موظف - ${selectedEmployeeStat.employee.name}`)}
                  className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                  title={isRTL ? 'طباعة البطاقة' : 'Print card'}
                >
                  <Printer size={17} />
                </button>
                <button type="button" onClick={() => setSelectedEmployeeId(null)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div id="qubi-employee-card-print" className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-5 gap-2 text-center">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 p-2.5">
                  <p className="text-[11px] font-bold text-emerald-700">حضور (P)</p>
                  <p className="text-xl font-black text-emerald-700 tabular-nums mt-0.5">{selectedEmployeeStat.present}</p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 dark:bg-rose-950/30 p-2.5">
                  <p className="text-[11px] font-bold text-rose-700">غياب (A)</p>
                  <p className="text-xl font-black text-rose-700 tabular-nums mt-0.5">{selectedEmployeeStat.absent}</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 p-2.5">
                  <p className="text-[11px] font-bold text-amber-700">مرضية (AA)</p>
                  <p className="text-xl font-black text-amber-700 tabular-nums mt-0.5">{selectedEmployeeStat.sick}</p>
                </div>
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 dark:bg-sky-950/30 p-2.5">
                  <p className="text-[11px] font-bold text-sky-700">عرضية (O)</p>
                  <p className="text-xl font-black text-sky-700 tabular-nums mt-0.5">{selectedEmployeeStat.casual}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 dark:bg-slate-800 p-2.5">
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300">الالتزام</p>
                  <p className="text-lg font-black text-slate-900 dark:text-white font-mono tabular-nums mt-1" dir="ltr">
                    {selectedEmployeeStat.compliancePct.toFixed(1)}%
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                  {isRTL
                    ? 'سجل الأيام التفصيلي (انقر على أي يوم لتبديل الحالة)'
                    : 'Daily record (click any day to cycle status)'}
                </p>
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                    const code = selectedEmployeeStat.dayCodes[day] || '';
                    const tone =
                      code === 'P'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : code === 'A'
                        ? 'border-rose-300 bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                        : code === 'AA'
                        ? 'border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        : code === 'O'
                        ? 'border-sky-300 bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300'
                        : 'border-slate-200 bg-white dark:bg-slate-800 text-slate-400';
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => cycleCellStatus(selectedEmployeeStat.employee.id, day, code)}
                        className={`rounded-lg border p-2 flex flex-col items-center justify-center transition-all hover:scale-[1.03] ${tone}`}
                      >
                        <span className="text-[10px] font-mono opacity-75">{day}</span>
                        <span className="text-xs font-black mt-0.5">{code || '—'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: New Month */}
      {isNewMonthOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setIsNewMonthOpen(false)}>
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {isRTL ? 'فتح شهر جديد' : 'Open New Month'}
              </h3>
              <button type="button" onClick={() => setIsNewMonthOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
                <X size={18} />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {isRTL ? 'السنة' : 'Year'}
                  </label>
                  <input
                    type="number"
                    value={newMonthYear}
                    onChange={(e) => setNewMonthYear(Number(e.target.value) || now.getFullYear())}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-sm outline-none tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    {isRTL ? 'الشهر' : 'Month'}
                  </label>
                  <select
                    value={newMonthIndex}
                    onChange={(e) => setNewMonthIndex(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-sm outline-none"
                  >
                    {(isRTL ? MONTHS_AR : MONTHS_EN).map((m, i) => (
                      <option key={m} value={i}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newMonthPrefill}
                  onChange={(e) => setNewMonthPrefill(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                  {isRTL
                    ? 'تعبئة الخلايا الفارغة تلقائياً بحالة حضور (P) لجميع الموظفين'
                    : 'Auto-fill empty cells with Present (P) for all employees'}
                </span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsNewMonthOpen(false)}
                  className="h-9 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleCreateNewMonth}
                  disabled={isInitializingMonth}
                  className="h-9 px-5 rounded-xl bg-[#8A1538] hover:bg-[#70102D] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Check size={14} />
                  <span>{isRTL ? 'فتح الشهر' : 'Open Month'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QubiAttendanceRegister;
