import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Employee, SavedDocument, SystemSettings } from '../types';
import { translations } from '../utils/translations';
import {
  FileText,
  Minus,
  Plus,
  Upload,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react';
import { printElement } from '../utils/printHelper';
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
  formatOfficialDate,
  formatWeekday,
  generateDocRef,
  resolveAccentColor,
  sidebarInputClass,
  sidebarLabelClass,
} from './hr/OfficialHRDocShell';

interface CasualLeaveFormProps {
  employees: Employee[];
  lang: 'en' | 'ar';
  logoUrl?: string;
  onLogoUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveDocument?: (doc: Omit<SavedDocument, 'id' | 'createdAt'>) => void;
  initialData?: any;
  systemSettings?: Partial<SystemSettings>;
}

type ApprovalStatus = 'pending' | 'approved' | 'rejected';

const FORM_CODE = 'HR-FRM-CL-02';

const CasualLeaveForm: React.FC<CasualLeaveFormProps> = ({
  employees,
  lang,
  logoUrl: propLogoUrl,
  onSaveDocument,
  initialData,
  systemSettings,
}) => {
  const t = translations[lang].casualLeave;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  const accentColor = resolveAccentColor(systemSettings);

  const today = useMemo(() => getTodayISO(), []);
  const [selectedEmpId, setSelectedEmpId] = useState<string>('');
  const [delegateEmpId, setDelegateEmpId] = useState<string>('');
  const [issueDate, setIssueDate] = useState<string>(today);
  const [docDate, setDocDate] = useState<string>(today);
  const [days, setDays] = useState<number>(1);
  const [contactPhone, setContactPhone] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [approvalStatus, setApprovalStatus] = useState<ApprovalStatus>('approved');
  const [approverName, setApproverName] = useState<string>(systemSettings?.defaultManagerName || '');
  const [approverRole, setApproverRole] = useState<string>(systemSettings?.defaultManagerRole || 'مسؤول الشفت / المدير المباشر');
  const [hrNotes, setHrNotes] = useState<string>('');
  const [refNumber, setRefNumber] = useState<string>(() => generateDocRef('CL', today));
  const [fontSize, setFontSize] = useState<number>(1);
  const [fontFamily, setFontFamily] = useState<string>(
    systemSettings?.fontFamily || "'IBM Plex Sans Arabic', sans-serif"
  );
  const [localLogo, setLocalLogo] = useState<string>(systemSettings?.logoUrl || propLogoUrl || '');

  const isDataLoadedRef = useRef(false);

  useEffect(() => {
    if (initialData && !isDataLoadedRef.current) {
      if (initialData.selectedEmpId) setSelectedEmpId(initialData.selectedEmpId);
      if (initialData.delegateEmpId) setDelegateEmpId(initialData.delegateEmpId);
      if (initialData.issueDate) setIssueDate(initialData.issueDate);
      if (initialData.docDate) setDocDate(initialData.docDate);
      if (initialData.days) setDays(Math.max(1, Number(initialData.days)));
      if (initialData.contactPhone !== undefined) setContactPhone(initialData.contactPhone);
      if (initialData.reason !== undefined) setReason(initialData.reason);
      if (initialData.approvalStatus) setApprovalStatus(initialData.approvalStatus);
      if (initialData.approverName !== undefined) setApproverName(initialData.approverName);
      if (initialData.approverRole !== undefined) setApproverRole(initialData.approverRole);
      if (initialData.hrNotes !== undefined) setHrNotes(initialData.hrNotes);
      if (initialData.refNumber) setRefNumber(initialData.refNumber);
      if (initialData.fontSize) setFontSize(Number(initialData.fontSize));
      if (initialData.fontFamily) setFontFamily(initialData.fontFamily);
      if (initialData.logo) setLocalLogo(initialData.logo);
      isDataLoadedRef.current = true;
    }
  }, [initialData]);

  const selectedEmp = useMemo(
    () => employees.find((e) => e.id === selectedEmpId),
    [employees, selectedEmpId]
  );

  const delegateEmp = useMemo(
    () => employees.find((e) => e.id === delegateEmpId),
    [employees, delegateEmpId]
  );

  const endDate = useMemo(
    () => addDaysISO(docDate, Math.max(1, days) - 1),
    [docDate, days]
  );

  const returnDate = useMemo(
    () => addDaysISO(docDate, Math.max(1, days)),
    [docDate, days]
  );

  const handleEmployeeChange = (empId: string) => {
    setSelectedEmpId(empId);
    const emp = employees.find((e) => e.id === empId);
    if (emp?.phone && !contactPhone) setContactPhone(emp.phone);
  };

  const handleLocalLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setLocalLogo(reader.result as string);
      showToast(isRTL ? 'تم تحديث شعار المستند' : 'Logo updated');
    };
    reader.readAsDataURL(file);
  };

  const handleReset = () => {
    setSelectedEmpId('');
    setDelegateEmpId('');
    setIssueDate(today);
    setDocDate(today);
    setDays(1);
    setContactPhone('');
    setReason('');
    setApprovalStatus('pending');
    setHrNotes('');
    setRefNumber(generateDocRef('CL', today));
    showToast(isRTL ? 'تم تفريغ النموذج' : 'Form reset');
  };

  const handleSaveToArchive = () => {
    if (!onSaveDocument) return;
    onSaveDocument({
      type: 'CasualLeave',
      title: isRTL
        ? `إجازة عرضية - ${selectedEmp?.name || 'مستند'}`
        : `Casual Leave - ${selectedEmp?.name || 'Document'}`,
      date: docDate,
      employeeName: selectedEmp?.name,
      data: {
        selectedEmpId,
        delegateEmpId,
        issueDate,
        docDate,
        endDate,
        returnDate,
        days,
        contactPhone,
        reason,
        approvalStatus,
        approverName,
        approverRole,
        hrNotes,
        refNumber,
        fontSize,
        fontFamily,
        logo: localLogo,
      },
    });
    showToast(isRTL ? 'تم حفظ طلب الإجازة العرضية في الأرشيف' : 'Saved to archive');
  };

  return (
    <div className="animate-fade-in space-y-5">
      <OfficialHRToolbar
        title={t.title}
        subtitle={isRTL ? 'إصدار وأرشفة طلبات الإجازة العرضية والطارئة' : 'Casual & Emergency Leave Request Form'}
        formCode={FORM_CODE}
        icon={<FileText size={19} />}
        accentColor={accentColor}
        lang={lang}
        fontFamily={fontFamily}
        onFontFamilyChange={setFontFamily}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        onReset={handleReset}
        onSaveArchive={onSaveDocument ? handleSaveToArchive : undefined}
        onPrint={() =>
          printElement('printable-form', 'portrait', `إجازة عرضية - ${selectedEmp?.name || 'نموذج'}`)
        }
      />

      <div className="flex flex-col xl:flex-row gap-5 items-start">
        {/* Control Sidebar */}
        <aside className="w-full xl:w-[330px] shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm space-y-4 print:hidden">
          <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isRTL ? 'بيانات طلب الإجازة العرضية' : 'Casual Leave Inputs'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {isRTL ? 'يتم احتساب تاريخ النهاية والعودة تلقائياً' : 'End and return dates compute automatically'}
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
              <label className={sidebarLabelClass}>{isRTL ? 'تاريخ بداية الإجازة' : 'Start Date'}</label>
              <input
                type="date"
                value={docDate}
                onChange={(e) => setDocDate(e.target.value)}
                className={sidebarInputClass}
              />
            </div>
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'تاريخ تقديم الطلب' : 'Request Date'}</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className={sidebarInputClass}
              />
            </div>
          </div>

          <div>
            <label className={sidebarLabelClass}>{isRTL ? 'عدد أيام الإجازة' : 'Number of Days'}</label>
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg p-1">
              <button
                type="button"
                onClick={() => setDays((d) => Math.max(1, d - 1))}
                className="w-8 h-8 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Minus size={14} />
              </button>
              <input
                type="number"
                min={1}
                max={30}
                value={days}
                onChange={(e) => setDays(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                className="flex-1 bg-transparent text-center font-extrabold text-sm text-slate-900 dark:text-white outline-none tabular-nums"
              />
              <button
                type="button"
                onClick={() => setDays((d) => Math.min(30, d + 1))}
                className="w-8 h-8 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          {/* Computed Dates Summary */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">{isRTL ? 'آخر يوم إجازة' : 'Last Leave Day'}</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums" dir="ltr">
                {formatOfficialDate(endDate, lang)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 dark:text-slate-400">{isRTL ? 'موعد العودة للعمل' : 'Expected Return'}</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums" dir="ltr">
                {formatOfficialDate(returnDate, lang)}
              </span>
            </div>
          </div>

          <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'الموظف البديل (التغطية)' : 'Covering Employee'}</label>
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

            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'رقم التواصل أثناء الإجازة' : 'Contact Phone'}</label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+974 XXXX XXXX"
                className={`${sidebarInputClass} font-mono`}
                dir="ltr"
              />
            </div>

            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'سبب الإجازة' : 'Reason'}</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder={isRTL ? 'بيان الظرف الطارئ أو سبب طلب الإجازة...' : 'State reason for casual leave...'}
                className={`${sidebarInputClass} resize-none`}
              />
            </div>
          </div>

          <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'قرار الاعتماد' : 'Approval Decision'}</label>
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
                <label className={sidebarLabelClass}>{isRTL ? 'المعتمد' : 'Approver'}</label>
                <input
                  type="text"
                  value={approverName}
                  onChange={(e) => setApproverName(e.target.value)}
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
              <label className={sidebarLabelClass}>{isRTL ? 'مسمى المعتمد' : 'Approver Role'}</label>
              <input
                type="text"
                value={approverRole}
                onChange={(e) => setApproverRole(e.target.value)}
                className={sidebarInputClass}
              />
            </div>

            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'ملاحظات المعتمد (اختياري)' : 'Approver Notes'}</label>
              <input
                type="text"
                value={hrNotes}
                onChange={(e) => setHrNotes(e.target.value)}
                placeholder={isRTL ? 'توجيه أو شرط للموافقة...' : 'Optional approval note...'}
                className={sidebarInputClass}
              />
            </div>

            <div>
              <label className={sidebarLabelClass}>{isRTL ? 'شعار مخصص (اختياري)' : 'Custom Logo'}</label>
              <div className="flex items-center gap-2">
                <label className="flex-1 h-9 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-indigo-500 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer transition-colors">
                  <Upload size={13} />
                  <span>{localLogo ? (isRTL ? 'تغيير الشعار' : 'Change') : isRTL ? 'رفع شعار' : 'Upload'}</span>
                  <input type="file" accept="image/*" onChange={handleLocalLogoUpload} className="hidden" />
                </label>
                {localLogo && (
                  <button
                    type="button"
                    onClick={() => setLocalLogo('')}
                    className="h-9 w-9 rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 flex items-center justify-center transition-colors"
                    title={isRTL ? 'إزالة الشعار' : 'Remove logo'}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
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
            logoUrl={localLogo}
            formCode={FORM_CODE}
            refNumber={refNumber}
            issueDate={issueDate}
            accentColor={accentColor}
          />

          <OfficialTitleBand
            titleAr="طلب إجازة عرضيــة / طارئــة"
            titleEn="CASUAL LEAVE REQUEST"
            subtitle="نموذج رسمي لاعتماد الإجازات العرضية والظروف الطارئة"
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

          {/* Section 01: Applicant */}
          <DocSection number="01" title="بيانات مقدم الطلب" accentColor={accentColor}>
            <table className="w-full border-collapse border border-slate-300 text-[0.78em]">
              <tbody>
                <tr className="border-b border-slate-200">
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-2 border-l border-slate-200 w-[18%]">
                    اسم الموظف
                  </td>
                  <td className="px-3 py-2 font-extrabold text-slate-900 w-[38%]">
                    {selectedEmp?.name || '..................................................'}
                  </td>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-2 border-x border-slate-200 w-[18%]">
                    الرقم الوظيفي
                  </td>
                  <td className="px-3 py-2 font-mono font-bold text-slate-900 tabular-nums w-[26%]" dir="ltr">
                    {selectedEmp?.id || '—'}
                  </td>
                </tr>
                <tr>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-2 border-l border-slate-200">
                    المسمى الوظيفي
                  </td>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {selectedEmp?.role || '—'}
                  </td>
                  <td className="bg-slate-50 font-bold text-slate-600 px-3 py-2 border-x border-slate-200">
                    القسم / الفرع
                  </td>
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {selectedEmp?.department || systemSettings?.branchNameAr || '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </DocSection>

          {/* Section 02: Leave Schedule */}
          <DocSection number="02" title="تفاصيل الإجازة العرضية المطلوبة" accentColor={accentColor}>
            <div className="grid grid-cols-4 border border-slate-300 divide-x divide-x-reverse divide-slate-300 text-center">
              <div className="p-3 bg-white">
                <p className="text-[0.66em] font-bold text-slate-500 mb-1">تاريخ البدء</p>
                <p className="text-[0.9em] font-extrabold text-slate-900 font-sans tabular-nums" dir="ltr">
                  {formatOfficialDate(docDate, 'ar')}
                </p>
                <p className="text-[0.62em] text-slate-500 mt-0.5">{formatWeekday(docDate, 'ar')}</p>
              </div>
              <div className="p-3 bg-slate-50">
                <p className="text-[0.66em] font-bold text-slate-500 mb-1">عدد الأيام</p>
                <p className="text-[1.25em] font-extrabold tabular-nums leading-tight" style={{ color: accentColor }}>
                  {days}
                </p>
                <p className="text-[0.62em] font-semibold text-slate-600 mt-0.5">
                  {days === 1 ? 'يوم واحد' : days === 2 ? 'يومان' : 'أيام فقط لا غير'}
                </p>
              </div>
              <div className="p-3 bg-white">
                <p className="text-[0.66em] font-bold text-slate-500 mb-1">تاريخ الانتهاء</p>
                <p className="text-[0.9em] font-extrabold text-slate-900 font-sans tabular-nums" dir="ltr">
                  {formatOfficialDate(endDate, 'ar')}
                </p>
                <p className="text-[0.62em] text-slate-500 mt-0.5">{formatWeekday(endDate, 'ar')}</p>
              </div>
              <div className="p-3 bg-slate-50">
                <p className="text-[0.66em] font-bold text-slate-500 mb-1">تاريخ مباشرة العمل</p>
                <p className="text-[0.9em] font-extrabold font-sans tabular-nums" style={{ color: accentColor }} dir="ltr">
                  {formatOfficialDate(returnDate, 'ar')}
                </p>
                <p className="text-[0.62em] font-semibold text-slate-600 mt-0.5">{formatWeekday(returnDate, 'ar')}</p>
              </div>
            </div>

            <div className="mt-3 px-4 py-3 border border-slate-200 bg-slate-50/50 text-[0.83em] leading-[1.9] text-slate-800 text-justify">
              أرجو التكرم بالموافقة على منحي إجازة عرضية لمدة{' '}
              <strong className="tabular-nums text-slate-900">({days})</strong>{' '}
              {days === 1 ? 'يوم واحد فقط لا غير' : days === 2 ? 'يومين فقط لا غير' : 'أيام فقط لا غير'}،
              اعتباراً من تاريخ{' '}
              <strong className="font-sans tabular-nums text-slate-900" dir="ltr">
                {formatOfficialDate(docDate, 'ar')}
              </strong>{' '}
              وحتى تاريخ{' '}
              <strong className="font-sans tabular-nums text-slate-900" dir="ltr">
                {formatOfficialDate(endDate, 'ar')}
              </strong>
              ، على أن أباشر مهام عملي يوم{' '}
              <strong className="text-slate-900">{formatWeekday(returnDate, 'ar')}</strong> الموافق{' '}
              <strong className="font-sans tabular-nums text-slate-900" dir="ltr">
                {formatOfficialDate(returnDate, 'ar')}
              </strong>
              .
            </div>
          </DocSection>

          {/* Section 03: Reason & Coverage */}
          <DocSection number="03" title="مبررات الطلب والتغطية الوظيفية" accentColor={accentColor}>
            <div className="border border-slate-300 divide-y divide-slate-200 text-[0.78em]">
              <div className="p-3 min-h-[68px]">
                <p className="text-[0.88em] font-bold text-slate-600 mb-1">سبب الإجازة:</p>
                <p className="text-slate-900 leading-relaxed whitespace-pre-wrap">
                  {reason || 'ظرف عائلي / شخصي طارئ.'}
                </p>
              </div>
              <div className="grid grid-cols-2 divide-x divide-x-reverse divide-slate-200">
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-600 whitespace-nowrap">الموظف البديل:</span>
                  <span className="font-bold text-slate-900 truncate">
                    {delegateEmp?.name || '—'}
                  </span>
                </div>
                <div className="px-3 py-2 flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-600 whitespace-nowrap">هاتف التواصل:</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums" dir="ltr">
                    {contactPhone || selectedEmp?.phone || '—'}
                  </span>
                </div>
              </div>
            </div>
          </DocSection>

          {/* Closing Salutation */}
          <p className="text-center text-[0.82em] font-bold text-slate-700 pt-4">
            وتفضلوا بقبول فائق الاحترام والتقدير،،،
          </p>

          {/* Section 04: Decision & Signatures */}
          <DocSection number="04" title="قرار الاعتماد والتوقيعات الرسمية" accentColor={accentColor}>
            <div className="grid grid-cols-3 gap-2 mb-3">
              <PrintCheckItem
                checked={approvalStatus === 'approved'}
                label="موافق / لا مانع"
                sublabel="Approved"
                accentColor="#047857"
              />
              <PrintCheckItem
                checked={approvalStatus === 'pending'}
                label="قيد المراجعة / مؤجل"
                sublabel="Pending Review"
                accentColor={accentColor}
              />
              <PrintCheckItem
                checked={approvalStatus === 'rejected'}
                label="غير موافق"
                sublabel="Not Approved"
                accentColor="#b91c1c"
              />
            </div>

            {hrNotes && (
              <div className="mb-3 px-3 py-2 border border-slate-200 bg-slate-50 text-[0.74em] text-slate-700">
                <strong className="text-slate-900">ملاحظات المعتمد: </strong>
                {hrNotes}
              </div>
            )}

            <OfficialSignatureGrid
              columns={[
                { role: 'توقيع مقدم الطلب', subtitle: 'الموظف', name: selectedEmp?.name },
                { role: approverRole || 'مسؤول الشفت', subtitle: 'اعتماد الإدارة المباشرة', name: approverName },
                { role: 'الشؤون الإدارية / المدير العام', subtitle: 'القيد والأرشفة' },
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

export default React.memo(CasualLeaveForm);
