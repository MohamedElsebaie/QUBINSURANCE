import React from 'react';
import { SystemSettings } from '../../types';
import {
  Save,
  FileDown,
  FileSpreadsheet,
  Minus,
  Plus,
  RotateCcw,
  Check,
  Printer,
  Type,
} from 'lucide-react';

export const HR_DOCUMENT_FONTS = [
  { label: 'IBM Plex Arabic', value: "'IBM Plex Sans Arabic', sans-serif" },
  { label: 'Cairo', value: "'Cairo', sans-serif" },
  { label: 'Tajawal', value: "'Tajawal', sans-serif" },
  { label: 'Alexandria', value: "'Alexandria', sans-serif" },
  { label: 'Almarai', value: "'Almarai', sans-serif" },
  { label: 'Noto Kufi Arabic', value: "'Noto Kufi Arabic', sans-serif" },
  { label: 'Noto Naskh Arabic', value: "'Noto Naskh Arabic', serif" },
  { label: 'Amiri', value: "'Amiri', serif" },
  { label: 'Readex Pro', value: "'Readex Pro', sans-serif" },
  { label: 'El Messiri', value: "'El Messiri', sans-serif" },
  { label: 'Changa', value: "'Changa', sans-serif" },
];

export const getTodayISO = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const parseLocalDate = (iso?: string): Date | null => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  if (isNaN(dt.getTime())) return null;
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
};

export const addDaysISO = (iso: string, days: number): string => {
  const dt = parseLocalDate(iso);
  if (!dt) return iso;
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const diffDaysInclusive = (startISO: string, endISO: string): number => {
  const s = parseLocalDate(startISO);
  const e = parseLocalDate(endISO);
  if (!s || !e) return 0;
  const ms = e.getTime() - s.getTime();
  const diff = Math.round(ms / (1000 * 60 * 60 * 24)) + 1;
  return diff > 0 ? diff : 0;
};

export const diffDaysExclusive = (fromISO: string, toISO: string): number => {
  const s = parseLocalDate(fromISO);
  const e = parseLocalDate(toISO);
  if (!s || !e) return 0;
  return Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
};

export const formatOfficialDate = (iso?: string, lang: 'ar' | 'en' = 'ar'): string => {
  const dt = parseLocalDate(iso);
  if (!dt) return '—';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return lang === 'ar' ? `${y}/${m}/${d}` : `${d}/${m}/${y}`;
};

export const formatWeekday = (iso?: string, lang: 'ar' | 'en' = 'ar'): string => {
  const dt = parseLocalDate(iso);
  if (!dt) return '';
  return dt.toLocaleDateString(lang === 'ar' ? 'ar-QA' : 'en-GB', { weekday: 'long' });
};

export const generateDocRef = (prefix: string, dateISO?: string): string => {
  const dt = parseLocalDate(dateISO) || new Date();
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const suffix = String((dt.getDate() * 37 + dt.getMonth() * 13 + 104) % 900 + 100);
  return `${prefix}-${y}${m}${d}-${suffix}`;
};

export const resolveAccentColor = (systemSettings?: Partial<SystemSettings>): string => {
  const raw = systemSettings?.primaryColor?.trim();
  if (raw && /^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  return '#1e3a5f';
};

interface OfficialHRToolbarProps {
  title: string;
  subtitle: string;
  formCode: string;
  icon: React.ReactNode;
  accentColor: string;
  lang: 'ar' | 'en';
  fontFamily: string;
  onFontFamilyChange: (font: string) => void;
  fontSize: number;
  onFontSizeChange: (size: number) => void;
  onSaveArchive?: () => void;
  onExportExcel?: () => void;
  onPrint: () => void;
  onReset?: () => void;
}

export const OfficialHRToolbar: React.FC<OfficialHRToolbarProps> = ({
  title,
  subtitle,
  formCode,
  icon,
  accentColor,
  lang,
  fontFamily,
  onFontFamilyChange,
  fontSize,
  onFontSizeChange,
  onSaveArchive,
  onExportExcel,
  onPrint,
  onReset,
}) => {
  const isRTL = lang === 'ar';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3.5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center text-white shrink-0"
          style={{ backgroundColor: accentColor }}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight truncate">
              {title}
            </h2>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 border-s border-slate-300 dark:border-slate-700 ps-2.5">
              {formCode}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">{subtitle}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-1">
          <div className="flex items-center gap-1.5 px-2 text-slate-500 dark:text-slate-400">
            <Type size={13} />
            <select
              value={fontFamily}
              onChange={(e) => onFontFamilyChange(e.target.value)}
              aria-label={isRTL ? 'نوع الخط' : 'Font family'}
              className="bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none cursor-pointer pr-1"
            >
              {HR_DOCUMENT_FONTS.map((f) => (
                <option key={f.value} value={f.value} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div className="w-px h-4 bg-slate-300 dark:bg-slate-600" />
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onFontSizeChange(Math.max(0.8, Number((fontSize - 0.05).toFixed(2))))}
              aria-label={isRTL ? 'تصغير الخط' : 'Decrease font size'}
              className="p-1 rounded hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
            >
              <Minus size={13} />
            </button>
            <span className="w-10 text-center text-[11px] font-bold tabular-nums text-slate-700 dark:text-slate-200">
              {Math.round(fontSize * 100)}%
            </span>
            <button
              type="button"
              onClick={() => onFontSizeChange(Math.min(1.25, Number((fontSize + 0.05).toFixed(2))))}
              aria-label={isRTL ? 'تكبير الخط' : 'Increase font size'}
              className="p-1 rounded hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
            >
              <Plus size={13} />
            </button>
          </div>
        </div>

        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            title={isRTL ? 'إعادة تعيين النموذج' : 'Reset Form'}
          >
            <RotateCcw size={14} />
            <span className="hidden sm:inline">{isRTL ? 'تفريغ' : 'Reset'}</span>
          </button>
        )}

        {onExportExcel && (
          <button
            type="button"
            onClick={onExportExcel}
            className="h-9 px-3 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <FileSpreadsheet size={14} />
            <span>Excel</span>
          </button>
        )}

        {onSaveArchive && (
          <button
            type="button"
            onClick={onSaveArchive}
            className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Save size={14} className="text-slate-500 dark:text-slate-300" />
            <span>{isRTL ? 'حفظ بالأرشيف' : 'Save'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onPrint}
          className="h-9 px-4 rounded-lg text-white text-xs font-bold flex items-center gap-1.5 transition-opacity hover:opacity-90"
          style={{ backgroundColor: accentColor }}
        >
          <Printer size={14} />
          <span>{isRTL ? 'طباعة / PDF' : 'Print / PDF'}</span>
          <FileDown size={13} className="opacity-75" />
        </button>
      </div>
    </div>
  );
};

interface OfficialPaperProps {
  id: string;
  fontFamily: string;
  fontSize: number;
  accentColor: string;
  children: React.ReactNode;
}

export const OfficialPaper: React.FC<OfficialPaperProps> = ({
  id,
  fontFamily,
  fontSize,
  accentColor,
  children,
}) => (
  <div className="flex-1 min-w-0 bg-slate-100/90 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 sm:p-6 overflow-x-auto flex justify-center">
    <div
      id={id}
      dir="rtl"
      className="bg-white text-slate-900 relative flex flex-col shrink-0 shadow-lg ring-1 ring-slate-200/90 print:shadow-none print:ring-0"
      style={{
        width: '210mm',
        minHeight: '297mm',
        fontFamily,
        fontSize: `${fontSize}rem`,
        colorScheme: 'light',
      }}
    >
      {/* Refined top corporate bar */}
      <div className="w-full h-[5px] shrink-0" style={{ backgroundColor: accentColor }} />
      <div className="flex-1 flex flex-col px-[13mm] pt-[9mm] pb-[9mm]">
        {children}
      </div>
      {/* Subtle bottom hairline */}
      <div className="w-full h-[2px] shrink-0 bg-slate-200" />
    </div>
  </div>
);

interface OfficialLetterheadProps {
  systemSettings?: Partial<SystemSettings>;
  logoUrl?: string;
  formCode: string;
  refNumber: string;
  issueDate: string;
  accentColor: string;
}

export const OfficialLetterhead: React.FC<OfficialLetterheadProps> = ({
  systemSettings,
  logoUrl,
  formCode,
  refNumber,
  issueDate,
  accentColor,
}) => {
  const companyAr = systemSettings?.companyNameAr || 'المكتب الموحد القطري للتأمين';
  const companyEn = systemSettings?.companyNameEn || 'Unified Qatari Insurance Bureau';
  const branchAr = systemSettings?.branchNameAr || 'إدارة الموارد البشرية والشؤون الإدارية';
  const effectiveLogo = logoUrl || systemSettings?.logoUrl || '';
  const maxLogoH = Math.min(72, Math.max(46, Math.round((systemSettings?.logoSize || 90) * 0.65)));

  return (
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 pb-4 border-b border-slate-300">
      <div className="text-right space-y-0.5">
        <h1 className="text-[1.15em] font-extrabold text-slate-900 leading-snug">
          {companyAr}
        </h1>
        <p className="text-[0.72em] font-semibold text-slate-500 tracking-wide font-sans uppercase" dir="ltr" style={{ textAlign: 'right' }}>
          {companyEn}
        </p>
        <p className="text-[0.7em] font-semibold pt-0.5" style={{ color: accentColor }}>
          {branchAr} · قسم الموارد البشرية
        </p>
      </div>

      <div className="flex items-center justify-center px-2">
        {effectiveLogo ? (
          <img
            src={effectiveLogo}
            alt={companyAr}
            referrerPolicy="no-referrer"
            style={{ maxHeight: `${maxLogoH}px`, maxWidth: '140px' }}
            className="object-contain"
          />
        ) : (
          <div
            className="w-12 h-12 rounded-md border flex items-center justify-center font-extrabold text-[0.95em] tracking-tight"
            style={{ borderColor: accentColor, color: accentColor }}
          >
            HR
          </div>
        )}
      </div>

      <div className="text-left justify-self-end w-full max-w-[185px]">
        <table className="w-full border-collapse text-[0.68em] border border-slate-300">
          <tbody>
            <tr className="border-b border-slate-200">
              <td className="bg-slate-50 px-2 py-1 font-bold text-slate-600 border-l border-slate-200 whitespace-nowrap">
                رقم المرجع
              </td>
              <td className="px-2 py-1 font-mono font-bold text-slate-900 text-left tabular-nums" dir="ltr">
                {refNumber || '—'}
              </td>
            </tr>
            <tr className="border-b border-slate-200">
              <td className="bg-slate-50 px-2 py-1 font-bold text-slate-600 border-l border-slate-200 whitespace-nowrap">
                التاريخ
              </td>
              <td className="px-2 py-1 font-sans font-bold text-slate-900 text-left tabular-nums" dir="ltr">
                {formatOfficialDate(issueDate, 'ar')}
              </td>
            </tr>
            <tr>
              <td className="bg-slate-50 px-2 py-1 font-bold text-slate-600 border-l border-slate-200 whitespace-nowrap">
                الرمز
              </td>
              <td className="px-2 py-1 font-mono font-semibold text-slate-700 text-left tabular-nums" dir="ltr">
                {formCode}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </header>
  );
};

interface OfficialTitleBandProps {
  titleAr: string;
  titleEn: string;
  accentColor: string;
  subtitle?: string;
}

export const OfficialTitleBand: React.FC<OfficialTitleBandProps> = ({
  titleAr,
  titleEn,
  accentColor,
  subtitle,
}) => (
  <div className="my-4 py-2.5 px-4 bg-slate-50 border border-slate-300 flex items-center justify-between gap-4">
    <div>
      <h2 className="text-[1.22em] font-extrabold text-slate-900 leading-tight" style={{ color: accentColor }}>
        {titleAr}
      </h2>
      {subtitle && <p className="text-[0.72em] text-slate-600 mt-0.5">{subtitle}</p>}
    </div>
    <span className="text-[0.68em] font-bold font-sans tracking-[0.14em] text-slate-500 uppercase whitespace-nowrap" dir="ltr">
      {titleEn}
    </span>
  </div>
);

interface DocSectionProps {
  number: string;
  title: string;
  accentColor: string;
  children: React.ReactNode;
  className?: string;
}

export const DocSection: React.FC<DocSectionProps> = ({
  number,
  title,
  accentColor,
  children,
  className = '',
}) => (
  <section className={`mt-4 ${className}`}>
    <div className="flex items-center gap-2 pb-1.5 mb-2.5 border-b border-slate-300">
      <span
        className="inline-flex items-center justify-center w-5 h-5 rounded-sm text-[0.65em] font-bold text-white tabular-nums shrink-0"
        style={{ backgroundColor: accentColor }}
      >
        {number}
      </span>
      <h3 className="text-[0.86em] font-extrabold text-slate-900 tracking-tight">{title}</h3>
    </div>
    {children}
  </section>
);

export const PrintCheckItem: React.FC<{
  checked: boolean;
  label: string;
  accentColor: string;
  sublabel?: string;
}> = ({ checked, label, accentColor, sublabel }) => (
  <div
    className={`flex items-center gap-2 px-2.5 py-1.5 border rounded-sm text-[0.78em] transition-colors ${
      checked ? 'bg-slate-50 font-bold text-slate-900' : 'border-slate-200 bg-white text-slate-600'
    }`}
    style={checked ? { borderColor: accentColor } : undefined}
  >
    <span
      className="w-4 h-4 border rounded-[2px] flex items-center justify-center shrink-0"
      style={
        checked
          ? { backgroundColor: accentColor, borderColor: accentColor, color: '#ffffff' }
          : { borderColor: '#94a3b8' }
      }
    >
      {checked && <Check size={11} strokeWidth={3} />}
    </span>
    <span className="leading-tight">
      {label}
      {sublabel && <span className="block text-[0.8em] font-normal text-slate-500">{sublabel}</span>}
    </span>
  </div>
);

interface SignatureColumn {
  role: string;
  name?: string;
  subtitle?: string;
}

export const OfficialSignatureGrid: React.FC<{ columns: SignatureColumn[] }> = ({ columns }) => (
  <div
    className={`grid gap-3 pt-1 ${
      columns.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
    }`}
  >
    {columns.map((col, idx) => (
      <div
        key={idx}
        className="border border-slate-300 p-3 flex flex-col justify-between min-h-[100px] bg-white"
      >
        <div>
          <p className="text-[0.76em] font-extrabold text-slate-900 text-center">{col.role}</p>
          {col.subtitle && (
            <p className="text-[0.65em] text-slate-500 text-center mt-0.5">{col.subtitle}</p>
          )}
        </div>
        <div className="mt-7 space-y-1.5">
          <div className="flex items-end gap-1.5 text-[0.68em] text-slate-600">
            <span className="shrink-0">الاسم:</span>
            <span className="flex-1 border-b border-dotted border-slate-400 text-slate-900 font-bold text-center pb-0.5 truncate">
              {col.name || '\u00A0'}
            </span>
          </div>
          <div className="flex items-end gap-1.5 text-[0.68em] text-slate-600">
            <span className="shrink-0">التوقيع:</span>
            <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5">&nbsp;</span>
          </div>
          <div className="flex items-end gap-1.5 text-[0.68em] text-slate-600">
            <span className="shrink-0">التاريخ:</span>
            <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 text-center text-slate-400 font-mono text-[0.9em]">
              / &nbsp;&nbsp;&nbsp; /
            </span>
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const OfficialFooter: React.FC<{
  systemSettings?: Partial<SystemSettings>;
  formCode: string;
  refNumber: string;
}> = ({ systemSettings, formCode, refNumber }) => (
  <footer className="mt-auto pt-3 border-t border-slate-300 flex items-center justify-between text-[0.64em] text-slate-500">
    <span className="font-semibold">
      {systemSettings?.companyNameAr || 'المكتب الموحد القطري للتأمين'} ·{' '}
      {systemSettings?.branchNameAr || 'الشؤون الإدارية والموارد البشرية'}
    </span>
    <span className="font-mono tabular-nums" dir="ltr">
      {formCode} · {refNumber}
    </span>
    <span>مستند رسمي للاستخدام الداخلي</span>
  </footer>
);

export const sidebarInputClass =
  'w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-colors';

export const sidebarLabelClass =
  'block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1';
