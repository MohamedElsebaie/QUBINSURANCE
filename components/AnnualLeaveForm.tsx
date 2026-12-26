import React, { useState, useEffect, useMemo } from 'react';
import { Employee, SavedDocument, SystemSettings } from '../types';
import { translations } from '../utils/translations';
import { Calendar, CheckCircle2, XCircle, Clock, AlertTriangle } from 'lucide-react';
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
  formatOfficialDate,
  formatWeekday,
  generateDocRef,
  resolveAccentColor,
  sidebarInputClass,
  sidebarLabelClass,
} from './hr/OfficialHRDocShell';

interface AnnualLeaveFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings?: Partial<SystemSettings>;
}

type ApprovalStatus = 'pending' | 'approved' | 'rejected';

const FORM_CODE = 'HR-FRM-AL-03';

const AnnualLeaveForm: React.FC<AnnualLeaveFormProps> = ({
  employees,
  lang,
  logoUrl,
  onSaveDocument,
  initialData,
  systemSettings,
}) => {
  const t = translations[lang].annualLeave;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  const accentColor = resolveAccentColor(systemSettings);

  const today = useMemo(() => getTodayISO(), []);
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [delegateEmpId, setDelegateEmpId] = useState<string>('');
  const [issueDate, setIssueDate] = useState<string>(today);
  const [startDate, setStartDate] = useState<string>(today);
  const [endDate, setEndDate] = useState<string>(addDaysISO(today, 29));
  const [manualDuration, setManualDuration] = useState<string>('30');
  const [previousBalance, setPreviousBalance] = useState<number>(30);
  const [destination, setDestination] = useState<string>('');
  const [contactPhone, setContactPhone] = useState<string>('');
  const [requestTicket, setRequestTicket] = useState<boolean>(false);
  const [requestAdvance, setRequestAdvance] = useState<boolean>(false);
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>('pending');
  const [approverName, setApproverName] = useState<string>(systemSettings?.defaultManagerName || '');
  const [notes, setNotes] = useState<string>('');
  const [refNumber, setRefNumber] = useState<string>(() => generateDocRef('AL', today));
  const [fontSize, setFontSize] = useState<number>(initialData?.fontSize || 1);
  const [fontFamily, setFontFamily] = useState<string>(
    initialData?.fontFamily || systemSettings?.fontFamily || "'IBM Plex Sans Arabic', sans-serif"
  );

  useEffect(() => {
    if (!initialData) return;
    if (initialData.selectedEmpId) setSelectedEmpId(initialData.selectedEmpId);
    if (initialData.delegateEmpId) setDelegateEmpId(initialData.delegateEmpId);
    if (initialData.issueDate) setIssueDate(initialData.issueDate);
    if (initialData.startDate) setStartDate(initialData.startDate);
    if (initialData.endDate) setEndDate(initialData.endDate);
    if (initialData.manualDuration !== undefined) setManualDuration(String(initialData.manualDuration));
    else if (initialData.duration !== undefined) setManualDuration(String(initialData.duration));
    if (initialData.previousBalance !== undefined) setPreviousBalance(Number(initialData.previousBalance));
    if (initialData.destination !== undefined) setDestination(initialData.destination);
    if (initialData.contactPhone !== undefined) setContactPhone(initialData.contactPhone);
    if (initialData.requestTicket !== undefined) setRequestTicket(Boolean(initialData.requestTicket));
    if (initialData.requestAdvance !== undefined) setRequestAdvance(Boolean(initialData.requestAdvance));
    if (initialData.approvalStatus) setApprovalStatus(initialData.approvalStatus);
    if (initialData.approverName !== undefined) setApproverName(initialData.approverName);
    if (initialData.notes !== undefined) setNotes(initialData.notes);
    if (initialData.refNumber) setRefNumber(initialData.refNumber);
    if (initialData.fontSize) setFontSize(Number(initialData.fontSize));
    if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
  }, [initialData]);

  const selectedEmp = useMemo(
    () => employees.find((e) => e.id === selectedEmpId),
    [employees, selectedEmpId]
  );

  const delegateEmp = useMemo(
    () => employees.find((e) => e.id === delegateEmpId),
    [employees, delegateEmpId]
  );

  const calculatedDuration = useMemo(
    () => diffDaysInclusive(startDate, endDate),
    [startDate, endDate]
  );

  useEffect(() => {
    setManualDuration(String(calculatedDuration));
  }, [calculatedDuration]);

  const effectiveDays = Math.max(0, Number(manualDuration) || 0);
  const remainingBalance = previousBalance - effectiveDays;
  const expectedReturnDate = useMemo(() => addDaysISO(endDate, 1), [endDate]);

  const handleEmployeeChange = (empId: string) => {
    setSelectedEmpId(empId);
    const emp = employees.find((e) => e.id === empId);
    if (emp?.phone && !contactPhone) setContactPhone(emp.phone);
  };

  const handleReset = () => {
    setSelectedEmpId('');
    setDelegateEmpId('');
    setIssueDate(today);
    setStartDate(today);
    setEndDate(addDaysISO(today, 29));
    setPreviousBalance(30);
    setDestination('');
    setContactPhone('');
    setRequestTicket(false);
    setRequestAdvance(false);
    setApprovalStatus('pending');
    setNotes('');
    setRefNumber(generateDocRef('AL', today));
    showToast(isRTL ? 'تم تفريغ النموذج' : 'Form reset');
  };

  const handleSaveToArchive = () => {
    if (!onSaveDocument) return;
    onSaveDocument({
      type: 'AnnualLeave',
      title: isRTL
        ? `إجازة سنوية - ${selectedEmp?.name || 'غير محدد'}`
        : `Annual Leave - ${selectedEmp?.name || 'Unknown'}`,
      date: issueDate,
      employeeName: selectedEmp?.name,
      data: {
        selectedEmpId,
        delegateEmpId,
        issueDate,
        startDate,
        endDate,
        expectedReturnDate,
        duration: manualDuration,
        previousBalance,
        remainingBalance,
        destination,
        contactPhone,
        requestTicket,
        requestAdvance,
        approvalStatus,
        approverName,
        notes,
        refNumber,
        fontSize,
        fontFamily,
      },
    });
    showToast(isRTL ? 'تم حفظ طلب الإجازة السنوية في الأرشيف' : 'Saved to archive');
  };

  const handleExportExcel = () => {
    exportToExcel('printable-leave-form', `Annual_Leave_${selectedEmp?.name || 'Staff'}`);
    showToast(isRTL ? 'تم تصدير ملف Excel بنجاح' : 'Exported to Excel');
  };

  return (
    <div className="animate-fade-in space-y-5">
      <OfficialHRToolbar
        title={t.title}
        subtitle={t.subtitle}
        formCode={FORM_CODE}
        icon={<Calendar size={19} />}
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
          printElement('printable-leave-form', 'portrait', `إجازة سنوية - ${selectedEmp?.name || 'نموذج'}`)
        }
      />

      <div className="flex flex-col xl:flex-row gap-5 items-start">
        {/* Control Sidebar */}
        <aside className="w-full xl:w-[330px] shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm space-y-4 print:hidden">
          <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isRTL ? 'بيانات طلب الإجازة السنوية' : 'Annual Leave Inputs'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isRTL ? 'حساب تلقائي للمدة والرصيد المتبقي وتاريخ العودة' : 'Auto-calculates days, balance, and return date'}
            </p>
          </div>

          <div>
            <label className={sidebarLabelClass}>{isRTL ? 'اسم الموظف' : 'Employee'}</label>
            <select
              value={selectedEmpId}
              onChange={(e) => handleEmployeeChange(e.target.value)}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'تاريخ البداية' : 'Start Date'}</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={sidebarInputClass}
              />
            </div>
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'تاريخ النهاية' : 'End Date'}</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={sidebarInputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'المدة بالأيام' : 'Duration (Days)'}</label>
              <input
                type="number"
                min={0}
                value={manualDuration}
                onChange={(e) => setManualDuration(e.target.value)}
                className={`${sidebarInputClass} tabular-nums font-bold`}
              />
            </div>
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'الرصيد السابق' : 'Previous Balance'}</label>
              <input
                type="number"
                min={0}
                value={previousBalance}
                onChange={(e) => setPreviousBalance(Math.max(0, Number(e.target.value) || 0))}
                className={`${sidebarInputClass} tabular-nums font-bold`}
              />
            </div>
          </div>

          {/* Live Computed Summary */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">{isRTL ? 'موعد المباشرة المتوقع' : 'Expected Return'}</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums" dir="ltr">
                {formatOfficialDate(expectedReturnDate, lang)}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 dark:text-slate-400">{isRTL ? 'الرصيد المتبقي' : 'Remaining Balance'}</span>
              <span
                className={`font-extrabold tabular-nums inline-flex items-center gap-1 ${
                  remainingBalance < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {remainingBalance < 0 && <AlertTriangle size={13} />}
                {remainingBalance} {isRTL ? 'يوم' : 'days'}
              </span>
            </div>
          </div>

          <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'الموظف البديل (تسليم المهام)' : 'Handover / Delegate'}</label>
              <select
                value={delegateEmpId}
                onChange={(e) => setDelegateEmpId(e.target.value)}
                className={sidebarInputClass}
              >
                <option value="">{isRTL ? '— غير محدد —' : '— None —'}</option>
                {employees
                  .filter((e) => e.id !== selectedEmpId)
                  .map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={sidebarLabelClass}>{isRTL ? 'جهة السفر / العنوان' : 'Destination'}</label>
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder={isRTL ? 'داخل / خارج الدولة' : 'City / Country'}
                  className={sidebarInputClass}
                />
              </div>
              <div>
                <label className={sidebarLabelClass}>{isRTL ? 'رقم الطوارئ' : 'Contact Phone'}</label>
                <input
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+974 ..."
                  className={`${sidebarInputClass} font-mono`}
                  dir="ltr"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestTicket}
                  onChange={(e) => setRequestTicket(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>{isRTL ? 'طلب صرف تذكرة سفر (إن استُحقت)' : 'Request Travel Ticket'}</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestAdvance}
                  onChange={(e) => setRequestAdvance(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>{isRTL ? 'طلب صرف راتب الإجازة مقدماً' : 'Request Leave Salary Advance'}</span>
              </label>
            </div>
          </div>

          <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'حالة الاعتماد' : 'Approval Status'}</label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { key: 'approved' as ApprovalStatus, label: isRTL ? 'موافق' : 'Approved', icon: <CheckCircle2 size={13} /> },
                  { key: 'pending' as ApprovalStatus, label: isRTL ? 'قيد النظر' : 'Pending', icon: <Clock size={13} /> },
                  { key: 'rejected' as ApprovalStatus, label: isRTL ? 'مرفوض' : 'Rejected', icon: <XCircle size={13} /> },
                ].map((opt) => {
                  const active = approvalStatus === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setApprovalStatus(opt.key)}
                      className={`py-2 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 transition-colors ${
                        active
                          ? opt.key === 'approved'
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : opt.key === 'rejected'
                            ? 'bg-rose-700 border-rose-700 text-white'
                            : 'bg-slate-800 border-slate-800 text-white'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={sidebarLabelClass}>{isRTL ? 'تاريخ الطلب' : 'Issue Date'}</label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className={sidebarInputClass}
                />
              </div>
              <div>
                <label className={sidebarLabelClass}>{isRTL ? 'رقم المرجع' : 'Ref No.'}</label>
                <input
                  type="text"
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value)}
                  className={`${sidebarInputClass} font-mono`}
                  dir="ltr"
                />
              </div>
            </div>

            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'اسم المدير المباشر' : 'Direct Manager'}</label>
              <input
                type="text"
                value={approverName}
                onChange={(e) => setApproverName(e.target.value)}
                placeholder={isRTL ? 'اسم المسؤول المعتمد' : 'Manager name'}
                className={sidebarInputClass}
              />
            </div>

            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'ملاحظات إضافية' : 'Notes'}</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder={isRTL ? 'أي تفاصيل أو ملاحظات إدارية...' : 'Optional notes...'}
                className={`${sidebarInputClass} resize-none`}
              />
            </div>
          </div>
        </aside>

        {/* Official A4 Document Preview */}
        <OfficialPaper
          id="printable-leave-form"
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
            titleAr="طلب إجازة سنويــة"
            titleEn="ANNUAL LEAVE REQUEST"
            subtitle="نموذج رسمي لطلب واعتماد الإجازة السنوية وتسوية الرصيد"
            accentColor={accentColor}
          />

          {/* Addressees */}
          <div className="border border-slate-200 bg-slate-50/60 px-4 py-2 text-[0.8em] space-y-0.5">
            <div className="flex justify-between font-bold text-slate-900">
              <span>السيد / مدير عام {systemSettings?.companyNameAr || 'المكتب الموحد القطري للتأمين'}</span>
              <span className="font-semibold text-slate-600">المحترم</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900">
              <span>السيد / مدير الشؤون الإدارية والموارد البشرية</span>
              <span className="font-semibold text-slate-600">المحترم</span>
            </div>
            <p className="text-center text-slate-600 pt-0.5 text-[0.94em]">
              السلام عليكم ورحمة الله وبركاته،،، تحية طيبة وبعد،،،
            </p>
          </div>

          {/* Section 01: Employee Info */}
          <DocSection number="01" title="بيانات الموظف الأساسية" accentColor={accentColor}>
            <table className="w-full border-collapse border border-slate-300 text-[0.76em]">
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-1.5 border-l border-slate-200 w-[18%]">
                    الاسم الكامل
                  </td>
                  <td className="px-3 py-1.5 font-extrabold text-slate-900 w-[38%]">
                    {selectedEmp?.name || '..................................................'}
                  </td>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-1.5 border-x border-slate-200 w-[18%]">
                    الرقم الوظيفي
                  </td>
                  <td className="px-3 py-1.5 font-mono font-bold text-slate-900 tabular-nums w-[26%]" dir="ltr">
                    {selectedEmp?.id || '—'}
                  </td>
                </tr>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-1.5 border-l border-slate-200">
                    المسمى الوظيفي
                  </td>
                  <td className="px-3 py-1.5 font-semibold text-slate-900">
                    {selectedEmp?.role || '—'}
                  </td>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-1.5 border-x border-slate-200">
                    القسم / الإدارة
                  </td>
                  <td className="px-3 py-1.5 font-semibold text-slate-900">
                    {selectedEmp?.department || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-1.5 border-l border-slate-200">
                    تاريخ الالتحاق
                  </td>
                  <td className="px-3 py-1.5 font-sans font-semibold text-slate-900 tabular-nums" dir="ltr" style={{ textAlign: 'right' }}>
                    {selectedEmp?.joinDate ? formatOfficialDate(selectedEmp.joinDate, 'ar') : '—'}
                  </td>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-1.5 border-x border-slate-200">
                    رقم الهاتف
                  </td>
                  <td className="px-3 py-1.5 font-mono font-semibold text-slate-900 tabular-nums" dir="ltr" style={{ textAlign: 'right' }}>
                    {selectedEmp?.phone || '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </DocSection>

          {/* Section 02: Leave Period */}
          <DocSection number="02" title="فترة الإجازة السنوية المطلوبة" accentColor={accentColor}>
            <div className="grid grid-cols-4 border border-slate-300 divide-x divide-x-reverse divide-slate-300 text-center">
              <div className="p-2.5 bg-white">
                <p className="text-[0.65em] font-bold text-slate-500 mb-1">اعتباراً من تاريخ</p>
                <p className="text-[0.88em] font-extrabold text-slate-900 font-sans tabular-nums" dir="ltr">
                  {formatOfficialDate(startDate, 'ar')}
                </p>
                <p className="text-[0.6em] text-slate-500 mt-0.5">{formatWeekday(startDate, 'ar')}</p>
              </div>
              <div className="p-2.5 bg-white">
                <p className="text-[0.65em] font-bold text-slate-500 mb-1">وحتى تاريخ</p>
                <p className="text-[0.88em] font-extrabold text-slate-900 font-sans tabular-nums" dir="ltr">
                  {formatOfficialDate(endDate, 'ar')}
                </p>
                <p className="text-[0.6em] text-slate-500 mt-0.5">{formatWeekday(endDate, 'ar')}</p>
              </div>
              <div className="p-2.5 bg-slate-50">
                <p className="text-[0.65em] font-bold text-slate-500 mb-1">المدة الإجمالية</p>
                <p className="text-[1.22em] font-extrabold tabular-nums leading-tight" style={{ color: accentColor }}>
                  {manualDuration || '0'}
                </p>
                <p className="text-[0.6em] font-semibold text-slate-600 mt-0.5">يوماً فقط لا غير</p>
              </div>
              <div className="p-2.5 bg-slate-50">
                <p className="text-[0.65em] font-bold text-slate-500 mb-1">تاريخ المباشرة المتوقع</p>
                <p className="text-[0.88em] font-extrabold font-sans tabular-nums" style={{ color: accentColor }} dir="ltr">
                  {formatOfficialDate(expectedReturnDate, 'ar')}
                </p>
                <p className="text-[0.6em] font-semibold text-slate-600 mt-0.5">{formatWeekday(expectedReturnDate, 'ar')}</p>
              </div>
            </div>
          </DocSection>

          {/* Section 03: Balance & Entitlements */}
          <DocSection number="03" title="تسوية رصيد الإجازات والمزايا الإضافية" accentColor={accentColor}>
            <div className="grid grid-cols-3 border border-slate-300 divide-x divide-x-reverse divide-slate-300 text-center text-[0.78em] mb-2.5">
              <div className="py-2 px-3 bg-white">
                <p className="text-[0.82em] font-bold text-slate-500">الرصيد السابق المتاح</p>
                <p className="text-[1.15em] font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {previousBalance} يوم
                </p>
              </div>
              <div className="py-2 px-3 bg-white">
                <p className="text-[0.82em] font-bold text-slate-500">المدة المطلوب خصمها</p>
                <p className="text-[1.15em] font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {effectiveDays} يوم
                </p>
              </div>
              <div className="py-2 px-3 bg-slate-50">
                <p className="text-[0.82em] font-bold text-slate-500">الرصيد المتبقي بعد الإجازة</p>
                <p
                  className={`text-[1.15em] font-extrabold tabular-nums mt-0.5 ${
                    remainingBalance < 0 ? 'text-rose-700' : 'text-emerald-800'
                  }`}
                >
                  {remainingBalance} يوم
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <PrintCheckItem
                checked={requestTicket}
                label="طلب صرف تذكرة سفر (وفق الاستحقاق التعاقدي)"
                sublabel="Travel Ticket Request"
                accentColor={accentColor}
              />
              <PrintCheckItem
                checked={requestAdvance}
                label="طلب صرف سلفة راتب الإجازة مقدماً"
                sublabel="Leave Salary Advance"
                accentColor={accentColor}
              />
            </div>
          </DocSection>

          {/* Section 04: Handover & Contact */}
          <DocSection number="04" title="التغطية الوظيفية والتواصل أثناء الإجازة" accentColor={accentColor}>
            <table className="w-full border-collapse border border-slate-300 text-[0.76em]">
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-1.5 border-l border-slate-200 w-[24%]">
                    الموظف البديل (تسليم المهام)
                  </td>
                  <td className="px-3 py-1.5 font-bold text-slate-900 w-[30%]">
                    {delegateEmp?.name || '—'}
                  </td>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-1.5 border-x border-slate-200 w-[20%]">
                    جهة السفر / العنوان
                  </td>
                  <td className="px-3 py-1.5 font-semibold text-slate-900 w-[26%]">
                    {destination || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-1.5 border-l border-slate-200">
                    رقم التواصل للطوارئ
                  </td>
                  <td className="px-3 py-1.5 font-mono font-bold text-slate-900 tabular-nums" dir="ltr" style={{ textAlign: 'right' }}>
                    {contactPhone || selectedEmp?.phone || '—'}
                  </td>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-1.5 border-x border-slate-200">
                    ملاحظات الموظف
                  </td>
                  <td className="px-3 py-1.5 text-slate-800">
                    {notes || '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </DocSection>

          {/* Closing Salutation */}
          <p className="text-center text-[0.8em] font-bold text-slate-700 pt-3">
            أرجو التكرم بالموافقة وتفضلوا بقبول فائق الاحترام والتقدير،،،
          </p>

          {/* Section 05: Approvals & Signatures */}
          <DocSection number="05" title="الاعتماد والموافقات الرسمية" accentColor={accentColor}>
            <div className="grid grid-cols-3 gap-2 mb-2.5">
              <PrintCheckItem
                checked={approvalStatus === 'approved'}
                label="موافق على الطلب"
                sublabel="Approved"
                accentColor="#047857"
              />
              <PrintCheckItem
                checked={approvalStatus === 'pending'}
                label="قيد المراجعة"
                sublabel="Pending"
                accentColor={accentColor}
              />
              <PrintCheckItem
                checked={approvalStatus === 'rejected'}
                label="غير موافق"
                sublabel="Rejected"
                accentColor="#b91c1c"
              />
            </div>

            <OfficialSignatureGrid
              columns={[
                { role: 'توقيع الموظف', subtitle: 'مقدم الطلب', name: selectedEmp?.name },
                { role: systemSettings?.defaultManagerRole || 'المدير المباشر', subtitle: 'توصية الإدارة', name: approverName },
                { role: 'المدير العام / الشؤون الإدارية', subtitle: 'الاعتماد النهائي' },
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

export default React.memo(AnnualLeaveForm);
