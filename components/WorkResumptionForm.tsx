import React, { useState, useEffect, useMemo } from 'react';
import { Employee, SavedDocument, SystemSettings } from '../types';
import { translations } from '../utils/translations';
import { UserCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { printElement } from '../utils/printHelper';
import { exportToExcel } from '../utils/excelHelper';
import { useToast } from './ToastProvider';
import {
  OfficialHRToolbar,
  OfficialPaper,
  OfficialLetterhead,
  OfficialTitleBand,
  DocSection,
  PrintCheckItem,
  OfficialSignatureGrid,
  OfficialFooter,
  getTodayISO,
  addDaysISO,
  diffDaysInclusive,
  diffDaysExclusive,
  formatOfficialDate,
  formatWeekday,
  generateDocRef,
  resolveAccentColor,
  sidebarInputClass,
  sidebarLabelClass,
} from './hr/OfficialHRDocShell';

interface WorkResumptionFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings?: Partial<SystemSettings>;
}

type LeaveTypeKey = 'annual' | 'sick' | 'emergency' | 'unpaid' | 'mission';

const LEAVE_TYPES: { key: LeaveTypeKey; labelAr: string; labelEn: string }[] = [
  { key: 'annual', labelAr: 'إجازة سنوية', labelEn: 'Annual Leave' },
  { key: 'sick', labelAr: 'إجازة مرضية', labelEn: 'Sick Leave' },
  { key: 'emergency', labelAr: 'إجازة عرضية / طارئة', labelEn: 'Casual / Emergency' },
  { key: 'unpaid', labelAr: 'إجازة بدون راتب', labelEn: 'Unpaid Leave' },
  { key: 'mission', labelAr: 'مهمة عمل رسمية', labelEn: 'Official Mission' },
];

const FORM_CODE = 'HR-FRM-WR-01';

const WorkResumptionForm: React.FC<WorkResumptionFormProps> = ({
  employees,
  lang,
  logoUrl,
  onSaveDocument,
  initialData,
  systemSettings,
}) => {
  const t = translations[lang].workResumption;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  const accentColor = resolveAccentColor(systemSettings);

  const today = useMemo(() => getTodayISO(), []);
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [leaveType, setLeaveType] = useState<LeaveTypeKey>('annual');
  const [leaveStartDate, setLeaveStartDate] = useState<string>(addDaysISO(today, -7));
  const [leaveEndDate, setLeaveEndDate] = useState<string>(addDaysISO(today, -1));
  const [resumptionDate, setResumptionDate] = useState<string>(today);
  const [issueDate, setIssueDate] = useState<string>(today);
  const [refNumber, setRefNumber] = useState<string>(() => generateDocRef('WR', today));
  const [managerName, setManagerName] = useState<string>(systemSettings?.defaultManagerName || '');
  const [managerRole, setManagerRole] = useState<string>(systemSettings?.defaultManagerRole || 'مسؤول الشفت / المدير المباشر');
  const [notes, setNotes] = useState<string>('');
  const [fontSize, setFontSize] = useState<number>(initialData?.fontSize || 1);
  const [fontFamily, setFontFamily] = useState<string>(
    initialData?.fontFamily || systemSettings?.fontFamily || "'IBM Plex Sans Arabic', sans-serif"
  );

  useEffect(() => {
    if (!initialData) return;
    if (initialData.selectedEmpId) setSelectedEmpId(initialData.selectedEmpId);
    if (initialData.leaveType) setLeaveType(initialData.leaveType);
    if (initialData.leaveStartDate) setLeaveStartDate(initialData.leaveStartDate);
    if (initialData.leaveEndDate) setLeaveEndDate(initialData.leaveEndDate);
    if (initialData.resumptionDate) setResumptionDate(initialData.resumptionDate);
    if (initialData.issueDate) setIssueDate(initialData.issueDate);
    if (initialData.refNumber) setRefNumber(initialData.refNumber);
    if (initialData.managerName !== undefined) setManagerName(initialData.managerName);
    if (initialData.managerRole !== undefined) setManagerRole(initialData.managerRole);
    if (initialData.notes !== undefined) setNotes(initialData.notes);
    if (initialData.fontSize) setFontSize(Number(initialData.fontSize));
    if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
  }, [initialData]);

  const selectedEmp = useMemo(
    () => employees.find((e) => e.id === selectedEmpId),
    [employees, selectedEmpId]
  );

  const leaveDays = useMemo(
    () => diffDaysInclusive(leaveStartDate, leaveEndDate),
    [leaveStartDate, leaveEndDate]
  );

  const expectedReturnDate = useMemo(
    () => addDaysISO(leaveEndDate, 1),
    [leaveEndDate]
  );

  const delayDays = useMemo(() => {
    const d = diffDaysExclusive(expectedReturnDate, resumptionDate);
    return d > 0 ? d : 0;
  }, [expectedReturnDate, resumptionDate]);

  const isEarly = useMemo(
    () => diffDaysExclusive(expectedReturnDate, resumptionDate) < 0,
    [expectedReturnDate, resumptionDate]
  );

  const handleReset = () => {
    setSelectedEmpId('');
    setLeaveType('annual');
    setLeaveStartDate(addDaysISO(today, -7));
    setLeaveEndDate(addDaysISO(today, -1));
    setResumptionDate(today);
    setIssueDate(today);
    setRefNumber(generateDocRef('WR', today));
    setNotes('');
    showToast(isRTL ? 'تم تفريغ النموذج' : 'Form reset');
  };

  const handleSaveToArchive = () => {
    if (!onSaveDocument) return;
    onSaveDocument({
      type: 'WorkResumption',
      title: isRTL
        ? `مباشرة عمل - ${selectedEmp?.name || 'غير محدد'}`
        : `Work Resumption - ${selectedEmp?.name || 'Unknown'}`,
      date: issueDate,
      employeeName: selectedEmp?.name,
      data: {
        selectedEmpId,
        leaveType,
        leaveStartDate,
        leaveEndDate,
        resumptionDate,
        issueDate,
        refNumber,
        managerName,
        managerRole,
        notes,
        leaveDays,
        delayDays,
        fontSize,
        fontFamily,
      },
    });
    showToast(isRTL ? 'تم حفظ نموذج مباشرة العمل في الأرشيف' : 'Saved to archive');
  };

  const handleExportExcel = () => {
    exportToExcel('printable-form', `Work_Resumption_${selectedEmp?.name || 'Staff'}`);
    showToast(isRTL ? 'تم تصدير ملف Excel بنجاح' : 'Exported to Excel');
  };

  const activeLeaveLabel =
    LEAVE_TYPES.find((l) => l.key === leaveType)?.labelAr || 'إجازة سنوية';

  return (
    <div className="animate-fade-in space-y-5">
      <OfficialHRToolbar
        title={t.title}
        subtitle={t.subtitle}
        formCode={FORM_CODE}
        icon={<UserCheck size={19} />}
        accentColor={accentColor}
        lang={lang}
        fontFamily={fontFamily}
        onFontFamilyChange={setFontFamily}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        onReset={handleReset}
        onExportExcel={handleExportExcel}
        onSaveArchive={onSaveDocument ? handleSaveToArchive : undefined}
        onPrint={() =>
          printElement('printable-form', 'portrait', `مباشرة عمل - ${selectedEmp?.name || 'نموذج'}`)
        }
      />

      <div className="flex flex-col xl:flex-row gap-5 items-start">
        {/* Control Sidebar */}
        <aside className="w-full xl:w-[330px] shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm space-y-4 print:hidden">
          <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isRTL ? 'بيانات نموذج مباشرة العمل' : 'Resumption Details'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isRTL ? 'يتم تحديث المستند الرسمي تلقائياً أثناء الإدخال' : 'Live preview updates automatically'}
            </p>
          </div>

          <div>
            <label className={sidebarLabelClass}>{isRTL ? 'اسم الموظف' : 'Employee'}</label>
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className={sidebarInputClass}
            >
              <option value="">{isRTL ? '— اختر الموظف —' : '— Select Employee —'}</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={sidebarLabelClass}>{isRTL ? 'نوع الإجازة المنتهية' : 'Leave Type'}</label>
            <div className="grid grid-cols-1 gap-1.5">
              {LEAVE_TYPES.map((item) => {
                const active = leaveType === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setLeaveType(item.key)}
                    className={`w-full text-right px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between transition-colors ${
                      active
                        ? 'text-white border-transparent'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                    style={active ? { backgroundColor: accentColor } : undefined}
                  >
                    <span>{isRTL ? item.labelAr : item.labelEn}</span>
                    {active && <CheckCircle2 size={14} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'بداية الإجازة' : 'Leave Start'}</label>
              <input
                type="date"
                value={leaveStartDate}
                onChange={(e) => setLeaveStartDate(e.target.value)}
                className={sidebarInputClass}
              />
            </div>
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'نهاية الإجازة' : 'Leave End'}</label>
              <input
                type="date"
                value={leaveEndDate}
                onChange={(e) => setLeaveEndDate(e.target.value)}
                className={sidebarInputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'تاريخ المباشرة الفعلي' : 'Actual Return'}</label>
              <input
                type="date"
                value={resumptionDate}
                onChange={(e) => setResumptionDate(e.target.value)}
                className={sidebarInputClass}
              />
            </div>
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'تاريخ المستند' : 'Issue Date'}</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className={sidebarInputClass}
              />
            </div>
          </div>

          {/* Live Computed Summary */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">{isRTL ? 'مدة الإجازة الفعلية' : 'Leave Duration'}</span>
              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                {leaveDays} {isRTL ? 'يوم' : 'days'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">{isRTL ? 'الموعد المقرر للمباشرة' : 'Expected Return'}</span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums" dir="ltr">
                {formatOfficialDate(expectedReturnDate, lang)}
              </span>
            </div>
            <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">{isRTL ? 'حالة الالتزام' : 'Status'}</span>
              {delayDays > 0 ? (
                <span className="inline-flex items-center gap-1 font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  <AlertCircle size={13} />
                  {isRTL ? `تأخر ${delayDays} يوم` : `${delayDays}d late`}
                </span>
              ) : isEarly ? (
                <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                  <CheckCircle2 size={13} />
                  {isRTL ? 'مباشرة مبكرة' : 'Early return'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 size={13} />
                  {isRTL ? 'في الموعد المحدد' : 'On time'}
                </span>
              )}
            </div>
          </div>

          <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'رقم المرجع' : 'Reference No.'}</label>
              <input
                type="text"
                value={refNumber}
                onChange={(e) => setRefNumber(e.target.value)}
                className={`${sidebarInputClass} font-mono`}
                dir="ltr"
              />
            </div>
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'اسم المسؤول المباشر' : 'Direct Manager'}</label>
              <input
                type="text"
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                placeholder={isRTL ? 'مثال: أحمد محمد' : 'Manager name'}
                className={sidebarInputClass}
              />
            </div>
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'مسمى المسؤول' : 'Manager Role'}</label>
              <input
                type="text"
                value={managerRole}
                onChange={(e) => setManagerRole(e.target.value)}
                className={sidebarInputClass}
              />
            </div>
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'ملاحظات إضافية' : 'Remarks'}</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder={isRTL ? 'أي ملاحظات إدارية أو توضيح سبب التأخير إن وجد...' : 'Optional administrative remarks...'}
                className={`${sidebarInputClass} resize-none`}
              />
            </div>
          </div>
        </aside>

        {/* Official A4 Document Preview */}
        <OfficialPaper
          id="printable-form"
          fontFamily={fontFamily}
          fontSize={fontSize}
          accentColor={accentColor}
        >
          <OfficialLetterhead
            systemSettings={systemSettings}
            logoUrl={logoUrl}
            formCode={FORM_CODE}
            refNumber={refNumber}
            issueDate={issueDate}
            accentColor={accentColor}
          />

          <OfficialTitleBand
            titleAr="إقرار مباشرة عمــل"
            titleEn="WORK RESUMPTION FORM"
            subtitle="إشعار رسمي باستئناف المهام الوظيفية بعد انتهاء الإجازة"
            accentColor={accentColor}
          />

          {/* Addressees */}
          <div className="border border-slate-200 bg-slate-50/60 px-4 py-2.5 text-[0.82em] space-y-1">
            <div className="flex justify-between font-bold text-slate-900">
              <span>السيد / مدير عام {systemSettings?.companyNameAr || 'المكتب الموحد القطري للتأمين'}</span>
              <span className="font-semibold text-slate-600">المحترم</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900">
              <span>السيد / مدير الشؤون الإدارية والموارد البشرية</span>
              <span className="font-semibold text-slate-600">المحترم</span>
            </div>
            <p className="text-center text-slate-600 pt-1 text-[0.95em]">
              السلام عليكم ورحمة الله وبركاته،،، تحية طيبة وبعد،،،
            </p>
          </div>

          {/* Section 01: Employee Info */}
          <DocSection number="01" title="بيانات الموظف" accentColor={accentColor}>
            <table className="w-full border-collapse border border-slate-300 text-[0.78em]">
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-2 border-l border-slate-200 w-[18%]">
                    الاسم الكامل
                  </td>
                  <td className="px-3 py-2 font-extrabold text-slate-900 w-[38%]" colSpan={1}>
                    {selectedEmp?.name || '..................................................'}
                  </td>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-2 border-x border-slate-200 w-[18%]">
                    الرقم الوظيفي
                  </td>
                  <td className="px-3 py-2 font-mono font-bold text-slate-900 tabular-nums w-[26%]" dir="ltr">
                    {selectedEmp?.id || '—'}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-2 border-l border-slate-200">
                    المسمى الوظيفي
                  </td>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {selectedEmp?.role || '—'}
                  </td>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-2 border-x border-slate-200">
                    القسم / الإدارة
                  </td>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {selectedEmp?.department || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-2 border-l border-slate-200">
                    رقم الهاتف
                  </td>
                  <td className="px-3 py-2 font-mono font-semibold text-slate-900 tabular-nums" dir="ltr" style={{ textAlign: 'right' }}>
                    {selectedEmp?.phone || '—'}
                  </td>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-2 border-x border-slate-200">
                    تاريخ الالتحاق
                  </td>
                  <td className="px-3 py-2 font-sans font-semibold text-slate-900 tabular-nums" dir="ltr" style={{ textAlign: 'right' }}>
                    {selectedEmp?.joinDate ? formatOfficialDate(selectedEmp.joinDate, 'ar') : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </DocSection>

          {/* Section 02: Resumption Schedule */}
          <DocSection number="02" title="تفاصيل الإجازة ومباشرة العمل" accentColor={accentColor}>
            <div className="grid grid-cols-4 border border-slate-300 divide-x divide-x-reverse divide-slate-300 text-center">
              <div className="p-2.5 bg-white">
                <p className="text-[0.66em] font-bold text-slate-500 mb-1">بداية الإجازة</p>
                <p className="text-[0.86em] font-extrabold text-slate-900 font-sans tabular-nums" dir="ltr">
                  {formatOfficialDate(leaveStartDate, 'ar')}
                </p>
                <p className="text-[0.62em] text-slate-500 mt-0.5">{formatWeekday(leaveStartDate, 'ar')}</p>
              </div>
              <div className="p-2.5 bg-white">
                <p className="text-[0.66em] font-bold text-slate-500 mb-1">نهاية الإجازة</p>
                <p className="text-[0.86em] font-extrabold text-slate-900 font-sans tabular-nums" dir="ltr">
                  {formatOfficialDate(leaveEndDate, 'ar')}
                </p>
                <p className="text-[0.62em] text-slate-500 mt-0.5">{formatWeekday(leaveEndDate, 'ar')}</p>
              </div>
              <div className="p-2.5 bg-slate-50">
                <p className="text-[0.66em] font-bold text-slate-500 mb-1">المدة الإجمالية</p>
                <p className="text-[1.15em] font-extrabold tabular-nums leading-tight" style={{ color: accentColor }}>
                  {leaveDays}
                </p>
                <p className="text-[0.62em] font-semibold text-slate-600 mt-0.5">يوم عمل / إجازة</p>
              </div>
              <div className="p-2.5 bg-slate-50">
                <p className="text-[0.66em] font-bold text-slate-500 mb-1">تاريخ المباشرة الفعلي</p>
                <p className="text-[0.88em] font-extrabold font-sans tabular-nums" style={{ color: accentColor }} dir="ltr">
                  {formatOfficialDate(resumptionDate, 'ar')}
                </p>
                <p className="text-[0.62em] font-semibold text-slate-600 mt-0.5">{formatWeekday(resumptionDate, 'ar')}</p>
              </div>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-3 text-[0.75em]">
              <div className="border border-slate-200 px-3 py-2 flex items-center justify-between bg-white">
                <span className="font-bold text-slate-600">الموعد المقرر للعودة للعمل:</span>
                <span className="font-sans font-extrabold text-slate-900 tabular-nums" dir="ltr">
                  {formatOfficialDate(expectedReturnDate, 'ar')}
                </span>
              </div>
              <div className="border border-slate-200 px-3 py-2 flex items-center justify-between bg-white">
                <span className="font-bold text-slate-600">حالة المباشرة:</span>
                <span
                  className={`font-extrabold ${
                    delayDays > 0
                      ? 'text-rose-700'
                      : isEarly
                      ? 'text-amber-700'
                      : 'text-emerald-800'
                  }`}
                >
                  {delayDays > 0
                    ? `متأخر (${delayDays} يوم)`
                    : isEarly
                    ? 'مباشرة مبكرة قبل الموعد'
                    : 'مباشرة في الموعد المحدد'}
                </span>
              </div>
            </div>
          </DocSection>

          {/* Section 03: Leave Type */}
          <DocSection number="03" title="نوع الإجازة المنتهية" accentColor={accentColor}>
            <div className="grid grid-cols-3 gap-2">
              {LEAVE_TYPES.map((item) => (
                <PrintCheckItem
                  key={item.key}
                  checked={leaveType === item.key}
                  label={item.labelAr}
                  sublabel={item.labelEn}
                  accentColor={accentColor}
                />
              ))}
            </div>
          </DocSection>

          {/* Declaration */}
          <div className="mt-4 border border-slate-300 bg-slate-50/50 p-3.5 text-[0.82em] leading-[1.85] text-slate-800 text-justify">
            <p>
              أقر أنا الموقع أدناه، الموظف /{' '}
              <strong className="text-slate-900 underline underline-offset-4 decoration-slate-400">
                {selectedEmp?.name || '................................'}
              </strong>{' '}
              بأنني قد باشرت مهام عملي فعلياً اعتباراً من يوم{' '}
              <strong className="text-slate-900">{formatWeekday(resumptionDate, 'ar')}</strong>{' '}
              الموافق{' '}
              <strong className="font-sans tabular-nums text-slate-900" dir="ltr">
                {formatOfficialDate(resumptionDate, 'ar')}
              </strong>{' '}
              وذلك عقب انتهاء <strong>{activeLeaveLabel}</strong> الممنوحة لي، وأتعهد بمواصلة أداء واجباتي الوظيفية وفق اللوائح والأنظمة المعتمدة.
            </p>
            <p className="text-center font-bold text-slate-700 pt-2">
              وتفضلوا بقبول فائق الاحترام والتقدير،،،
            </p>
          </div>

          {/* Remarks */}
          <div className="mt-3 border border-slate-200 p-3 min-h-[54px]">
            <p className="text-[0.72em] font-extrabold text-slate-600 mb-1">
              ملاحظات إدارية / سبب التأخير (إن وجد):
            </p>
            <p className="text-[0.78em] text-slate-800 leading-relaxed whitespace-pre-wrap">
              {notes || 'لا توجد ملاحظات مسجلة.'}
            </p>
          </div>

          {/* Section 04: HR Verification & Signatures */}
          <DocSection number="04" title="المصادقة والاعتمادات الرسمية" accentColor={accentColor}>
            <div className="grid grid-cols-3 gap-2 mb-3">
              <PrintCheckItem
                checked={delayDays === 0}
                label="تُعتمد المباشرة في موعدها"
                accentColor={accentColor}
              />
              <PrintCheckItem
                checked={delayDays > 0}
                label="يُحال التأخير للمراجعة الإدارية"
                accentColor={accentColor}
              />
              <PrintCheckItem
                checked={false}
                label="مُرحّل إلى كشف الرواتب والحضور"
                accentColor={accentColor}
              />
            </div>

            <OfficialSignatureGrid
              columns={[
                { role: 'توقيع الموظف', subtitle: 'مقرّ بمباشرة العمل', name: selectedEmp?.name },
                { role: managerRole || 'المسؤول المباشر', subtitle: 'تأكيد التواجد الفعلي', name: managerName },
                { role: 'الشؤون الإدارية والموارد البشرية', subtitle: 'القيد والأرشفة' },
              ]}
            />
          </DocSection>

          <OfficialFooter
            systemSettings={systemSettings}
            formCode={FORM_CODE}
            refNumber={refNumber}
          />
        </OfficialPaper>
      </div>
    </div>
  );
};

export default React.memo(WorkResumptionForm);
