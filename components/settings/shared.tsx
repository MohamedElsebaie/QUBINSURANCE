import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export const SettingsCard: React.FC<{
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, description, action, children, className = '' }) => (
  <section
    className={`settings-surface bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden transition-shadow duration-200 ${className}`}
  >
    {(title || action) && (
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {title && (
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
              {title}
            </h3>
          )}
          {description && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
      </div>
    )}
    <div className="settings-surface-body p-6">{children}</div>
  </section>
);

export const SettingRow: React.FC<{
  label: string;
  description?: string;
  htmlFor?: string;
  children: React.ReactNode;
  alignTop?: boolean;
}> = ({ label, description, htmlFor, children, alignTop = false }) => (
  <div
    className={`settings-row flex flex-col sm:flex-row ${alignTop ? 'sm:items-start' : 'sm:items-center'} justify-between gap-4 py-4 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0 first:pt-0 last:pb-0`}
  >
    <div className="min-w-0 sm:max-w-[55%]">
      <label
        htmlFor={htmlFor}
        className="block text-sm font-semibold text-slate-800 dark:text-slate-200"
      >
        {label}
      </label>
      {description && (
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
          {description}
        </p>
      )}
    </div>
    <div className="shrink-0 flex items-center justify-start sm:justify-end w-full sm:w-auto">
      {children}
    </div>
  </div>
);

export const ToggleSwitch: React.FC<{
  id?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
}> = ({ id, checked, onChange, disabled = false, label }) => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => !disabled && onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 disabled:opacity-40 disabled:cursor-not-allowed ${
      checked ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
    }`}
  >
    <span
      className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
        checked
          ? 'ltr:translate-x-6 rtl:-translate-x-6'
          : 'ltr:translate-x-1 rtl:-translate-x-1'
      }`}
    />
  </button>
);

export const FieldLabel: React.FC<{
  htmlFor?: string;
  children: React.ReactNode;
  hint?: string;
  required?: boolean;
}> = ({ htmlFor, children, hint, required }) => (
  <div className="flex items-baseline justify-between gap-2 mb-1.5">
    <label
      htmlFor={htmlFor}
      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
    >
      {children}
      {required && <span className="text-rose-500 ms-1">*</span>}
    </label>
    {hint && <span className="text-[11px] text-slate-400 dark:text-slate-500">{hint}</span>}
  </div>
);

export const inputClass =
  'w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-colors disabled:opacity-50';

export const selectClass =
  'w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition-colors cursor-pointer disabled:opacity-50';

export const primaryBtnClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0';

export const secondaryBtnClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0';

export const dangerBtnClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0';

export const StatusText: React.FC<{
  tone: 'success' | 'warning' | 'error' | 'info' | 'neutral';
  children: React.ReactNode;
}> = ({ tone, children }) => {
  const styles = {
    success: 'text-emerald-700 dark:text-emerald-400',
    warning: 'text-amber-700 dark:text-amber-400',
    error: 'text-rose-700 dark:text-rose-400',
    info: 'text-indigo-700 dark:text-indigo-400',
    neutral: 'text-slate-600 dark:text-slate-400'
  };
  const icons = {
    success: <CheckCircle2 size={14} className="shrink-0" />,
    warning: <AlertTriangle size={14} className="shrink-0" />,
    error: <XCircle size={14} className="shrink-0" />,
    info: <Info size={14} className="shrink-0" />,
    neutral: null
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${styles[tone]}`}>
      {icons[tone]}
      <span>{children}</span>
    </span>
  );
};

export const SegmentedControl: React.FC<{
  options: { id: string; label: string; icon?: React.ReactNode }[];
  value: string;
  onChange: (value: string) => void;
}> = ({ options, value, onChange }) => (
  <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
    {options.map(opt => {
      const active = opt.id === value;
      return (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            active
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          {opt.icon}
          <span>{opt.label}</span>
        </button>
      );
    })}
  </div>
);

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: 'danger' | 'warning' | 'primary';
  requireText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
}> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'warning',
  requireText,
  onConfirm,
  onCancel,
  isLoading = false
}) => {
  const [typed, setTyped] = React.useState('');

  React.useEffect(() => {
    if (!open) setTyped('');
  }, [open]);

  if (!open) return null;
  const blocked = requireText ? typed.trim() !== requireText : false;

  return (
    <div
      className="fixed inset-0 z-[2000] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {tone === 'danger' ? (
              <XCircle size={18} className="text-rose-600 dark:text-rose-400 shrink-0" />
            ) : (
              <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <h3 id="confirm-dialog-title" className="text-base font-bold text-slate-900 dark:text-white">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={cancelLabel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={16} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {description}
          </p>
          {requireText && (
            <div>
              <FieldLabel>
                للتأكيد اكتب: <span className="font-mono text-rose-600 dark:text-rose-400">{requireText}</span>
              </FieldLabel>
              <input
                type="text"
                value={typed}
                onChange={e => setTyped(e.target.value)}
                placeholder={requireText}
                className={inputClass}
              />
            </div>
          )}
        </div>
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-end gap-2.5">
          <button type="button" onClick={onCancel} disabled={isLoading} className={secondaryBtnClass}>
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading || blocked}
            className={tone === 'danger' ? dangerBtnClass : primaryBtnClass}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
