import React, { useMemo, useState } from 'react';
import { SystemSettings, UserAccount } from '../../types';
import { auth } from '../../firebaseConfig';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { DEFAULT_PASSWORD_POLICY, validatePasswordAgainstPolicy } from '../../utils/modelFactory';
import { getLocalAuditLogs, logAdminAction } from '../../utils/settingsAudit';
import {
  FieldLabel,
  SettingRow,
  SettingsCard,
  StatusText,
  ToggleSwitch,
  inputClass,
  primaryBtnClass,
  secondaryBtnClass,
  selectClass
} from './shared';
import { Loader2, LogOut, ShieldCheck } from 'lucide-react';

interface SecuritySectionProps {
  settings: SystemSettings;
  onChange: <K extends keyof SystemSettings>(field: K, value: SystemSettings[K]) => void;
  currentUser: UserAccount | null;
  lang: 'ar' | 'en';
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const SecuritySection: React.FC<SecuritySectionProps> = ({
  settings,
  onChange,
  currentUser,
  lang,
  showToast
}) => {
  const isRTL = lang === 'ar';
  const policy = settings.passwordPolicy || DEFAULT_PASSWORD_POLICY;

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);

  const firebaseUser = auth.currentUser;
  const canChangePassword = Boolean(
    firebaseUser &&
    !firebaseUser.isAnonymous &&
    firebaseUser.email &&
    firebaseUser.providerData.some(p => p.providerId === 'password')
  );

  const pwdValidation = useMemo(
    () => validatePasswordAgainstPolicy(newPwd, policy, lang),
    [newPwd, policy, lang]
  );

  const securityLogs = useMemo(
    () =>
      getLocalAuditLogs()
        .filter(l => l.action === 'SECURITY' || l.action === 'LOGIN' || l.action === 'USER_MANAGEMENT')
        .slice(0, 12),
    []
  );

  const browserSummary = useMemo(() => {
    const ua = navigator.userAgent || '';
    const browser = ua.includes('Edg')
      ? 'Edge'
      : ua.includes('Chrome')
      ? 'Chrome'
      : ua.includes('Firefox')
      ? 'Firefox'
      : ua.includes('Safari')
      ? 'Safari'
      : 'Browser';
    const os = ua.includes('Windows')
      ? 'Windows'
      : ua.includes('Mac')
      ? 'macOS'
      : ua.includes('Linux')
      ? 'Linux'
      : ua.includes('Android')
      ? 'Android'
      : ua.includes('iPhone') || ua.includes('iPad')
      ? 'iOS'
      : 'Device';
    return `${browser} · ${os}`;
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !firebaseUser.email) return;

    if (!pwdValidation.valid) {
      showToast(pwdValidation.errors[0], 'error');
      return;
    }
    if (newPwd !== confirmPwd) {
      showToast(isRTL ? 'تأكيد كلمة المرور غير متطابق' : 'Passwords do not match', 'error');
      return;
    }

    setPwdBusy(true);
    try {
      const credential = EmailAuthProvider.credential(firebaseUser.email, currentPwd);
      await reauthenticateWithCredential(firebaseUser, credential);
      await updatePassword(firebaseUser, newPwd);
      await logAdminAction({
        action: 'SECURITY',
        module: 'Password',
        user: currentUser,
        details: 'Account password changed successfully',
        severity: 'warning'
      });
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
      showToast(isRTL ? 'تم تحديث كلمة المرور بنجاح' : 'Password updated successfully');
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        showToast(isRTL ? 'كلمة المرور الحالية غير صحيحة' : 'Current password is incorrect', 'error');
      } else if (code === 'auth/weak-password') {
        showToast(isRTL ? 'كلمة المرور ضعيفة جداً وفق سياسة الأمان' : 'Password is too weak', 'error');
      } else {
        showToast(isRTL ? 'تعذر تغيير كلمة المرور. يرجى إعادة تسجيل الدخول والمحاولة.' : 'Could not update password. Please sign in again.', 'error');
      }
    } finally {
      setPwdBusy(false);
    }
  };

  const handleSignOutCurrent = async () => {
    await logAdminAction({
      action: 'SECURITY',
      module: 'Session',
      user: currentUser,
      details: 'User signed out from Security settings'
    });
    await auth.signOut().catch(() => {});
    window.location.reload();
  };

  const updatePolicy = (patch: Partial<typeof policy>) => {
    onChange('passwordPolicy', { ...policy, ...patch });
  };

  return (
    <div className="space-y-6">
      {/* Password Change */}
      <SettingsCard
        title={isRTL ? 'تغيير كلمة المرور' : 'Change Password'}
        description={
          isRTL
            ? 'يتطلب إعادة تأكيد كلمة المرور الحالية عبر Firebase Auth.'
            : 'Requires re-authentication with your current password via Firebase Auth.'
        }
      >
        {canChangePassword ? (
          <form onSubmit={handlePasswordChange} className="space-y-4 max-w-lg">
            <div>
              <FieldLabel htmlFor="curPwd" required>
                {isRTL ? 'كلمة المرور الحالية' : 'Current Password'}
              </FieldLabel>
              <input
                id="curPwd"
                type="password"
                autoComplete="current-password"
                value={currentPwd}
                onChange={e => setCurrentPwd(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="newPwd" required>
                {isRTL ? 'كلمة المرور الجديدة' : 'New Password'}
              </FieldLabel>
              <input
                id="newPwd"
                type="password"
                autoComplete="new-password"
                value={newPwd}
                onChange={e => setNewPwd(e.target.value)}
                className={inputClass}
                required
              />
              {newPwd.length > 0 && !pwdValidation.valid && (
                <ul className="mt-2 space-y-1 text-xs text-rose-600 dark:text-rose-400">
                  {pwdValidation.errors.map(err => (
                    <li key={err}>• {err}</li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <FieldLabel htmlFor="confirmPwd" required>
                {isRTL ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Password'}
              </FieldLabel>
              <input
                id="confirmPwd"
                type="password"
                autoComplete="new-password"
                value={confirmPwd}
                onChange={e => setConfirmPwd(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <button type="submit" disabled={pwdBusy} className={primaryBtnClass}>
              {pwdBusy && <Loader2 size={14} className="animate-spin" />}
              <span>{isRTL ? 'تحديث كلمة المرور' : 'Update Password'}</span>
            </button>
          </form>
        ) : (
          <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {isRTL
              ? 'حسابك الحالي لا يستخدم تسجيل الدخول بالبريد وكلمة المرور (دخول تجريبي/مجهول أو مزود خارجي). تغيير كلمة المرور متاح فقط لحسابات البريد الإلكتروني.'
              : 'Password change is only available for email/password accounts. Your current session uses anonymous, preview, or external sign-in.'}
          </div>
        )}
      </SettingsCard>

      {/* Password & Access Policies */}
      <SettingsCard
        title={isRTL ? 'سياسة كلمات المرور والتحكم بالوصول' : 'Password Policy & Access Control'}
        description={
          isRTL
            ? 'تُطبق هذه السياسة عند تغيير كلمات المرور وإدارة الصلاحيات.'
            : 'Enforced during password updates and role-based access checks.'
        }
      >
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <SettingRow
            label={isRTL ? 'الحد الأدنى لطول كلمة المرور' : 'Minimum Password Length'}
          >
            <div className="flex items-center gap-3 w-48">
              <input
                type="range"
                min={6}
                max={20}
                value={policy.minLength}
                onChange={e => updatePolicy({ minLength: parseInt(e.target.value, 10) })}
                className="flex-1 accent-indigo-600 cursor-pointer"
              />
              <span className="font-mono text-sm font-bold tabular-nums w-8 text-end">{policy.minLength}</span>
            </div>
          </SettingRow>
          <SettingRow label={isRTL ? 'إلزام حرف كبير (A-Z)' : 'Require Uppercase Letter'}>
            <ToggleSwitch
              checked={policy.requireUppercase}
              onChange={v => updatePolicy({ requireUppercase: v })}
              label="Require uppercase"
            />
          </SettingRow>
          <SettingRow label={isRTL ? 'إلزام رقم واحد على الأقل' : 'Require Number'}>
            <ToggleSwitch
              checked={policy.requireNumber}
              onChange={v => updatePolicy({ requireNumber: v })}
              label="Require number"
            />
          </SettingRow>
          <SettingRow label={isRTL ? 'إلزام رمز خاص (!@#$)' : 'Require Special Character'}>
            <ToggleSwitch
              checked={policy.requireSpecial}
              onChange={v => updatePolicy({ requireSpecial: v })}
              label="Require special character"
            />
          </SettingRow>
          <SettingRow
            label={isRTL ? 'تسجيل الخروج التلقائي عند الخمول' : 'Automatic Session Timeout'}
            description={isRTL ? 'يتم تسجيل الخروج تلقائياً بعد فترة عدم نشاط.' : 'Automatically signs out after inactivity.'}
          >
            <select
              value={settings.sessionTimeoutMinutes ?? 60}
              onChange={e => onChange('sessionTimeoutMinutes', parseInt(e.target.value, 10))}
              className={`${selectClass} w-44`}
            >
              <option value={0}>{isRTL ? 'معطّل' : 'Disabled'}</option>
              <option value={15}>{isRTL ? '15 دقيقة' : '15 minutes'}</option>
              <option value={30}>{isRTL ? '30 دقيقة' : '30 minutes'}</option>
              <option value={60}>{isRTL ? 'ساعة واحدة' : '1 hour'}</option>
              <option value={120}>{isRTL ? 'ساعتان' : '2 hours'}</option>
              <option value={240}>{isRTL ? '4 ساعات' : '4 hours'}</option>
            </select>
          </SettingRow>
          <SettingRow
            label={isRTL ? 'فرض الصلاحيات حسب الدور (RBAC)' : 'Enforce Role-Based Access'}
            description={isRTL ? 'حماية الأقسام الإدارية بناءً على صلاحية المستخدم.' : 'Restrict administrative sections by user role.'}
          >
            <ToggleSwitch
              checked={settings.enforceRbac !== false}
              onChange={v => onChange('enforceRbac', v)}
              label="Enforce RBAC"
            />
          </SettingRow>
          <SettingRow
            label={isRTL ? 'إخفاء البيانات الحساسة افتراضياً' : 'Mask Sensitive Data'}
            description={isRTL ? 'إخفاء المفاتيح والمعرفات الحساسة في السجلات والواجهات.' : 'Redact keys and sensitive identifiers across logs and views.'}
          >
            <ToggleSwitch
              checked={settings.maskSensitiveFields !== false}
              onChange={v => onChange('maskSensitiveFields', v)}
              label="Mask sensitive data"
            />
          </SettingRow>
        </div>
      </SettingsCard>

      {/* Active Session & 2FA Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SettingsCard
          title={isRTL ? 'الجلسة النشطة الحالية' : 'Current Active Session'}
          description={isRTL ? 'معلومات الجلسة الحقيقية على هذا المتصفح.' : 'Real session details for this browser.'}
          action={
            <button type="button" onClick={handleSignOutCurrent} className={secondaryBtnClass}>
              <LogOut size={14} />
              <span>{isRTL ? 'إنهاء الجلسة' : 'Sign Out'}</span>
            </button>
          }
        >
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-slate-500">{isRTL ? 'المستخدم' : 'Account'}</dt>
              <dd className="font-semibold text-slate-900 dark:text-slate-100 truncate">{currentUser?.email || '—'}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-slate-500">{isRTL ? 'الجهاز والمتصفح' : 'Device'}</dt>
              <dd className="font-medium text-slate-700 dark:text-slate-300">{browserSummary}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-slate-500">{isRTL ? 'نوع الجلسة' : 'Auth Mode'}</dt>
              <dd>
                <StatusText tone={currentUser?.isOfflineMode ? 'warning' : 'success'}>
                  {currentUser?.isOfflineMode
                    ? (isRTL ? 'معاينة محلية' : 'Local Preview')
                    : (isRTL ? 'Firebase Auth' : 'Firebase Auth')}
                </StatusText>
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-slate-500">{isRTL ? 'آخر تسجيل دخول' : 'Last Sign-In'}</dt>
              <dd className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                {firebaseUser?.metadata?.lastSignInTime
                  ? new Date(firebaseUser.metadata.lastSignInTime).toLocaleString(isRTL ? 'ar-QA' : 'en-GB')
                  : '—'}
              </dd>
            </div>
          </dl>
        </SettingsCard>

        <SettingsCard
          title={isRTL ? 'المصادقة الثنائية (2FA)' : 'Two-Factor Authentication (2FA)'}
          description={isRTL ? 'حالة دعم MFA في مشروع Firebase الحالي.' : 'MFA support status in your current Firebase project.'}
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck size={20} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {isRTL
                  ? 'يتطلب تفعيل المصادقة الثنائية (SMS/TOTP) ترقية مشروع Firebase إلى Identity Platform وتفعيل MFA من لوحة تحكم Firebase Console. لا يتم تفعيل خيار وهمي قبل تجهيز الخلفية.'
                  : 'Real 2FA enrollment (SMS/TOTP) requires enabling Identity Platform MFA in the Firebase Console. This app does not simulate 2FA without backend enforcement.'}
              </p>
            </div>
            <SettingRow label={isRTL ? 'تأكيد الاطلاع على متطلبات MFA' : 'Acknowledge MFA requirement'}>
              <ToggleSwitch
                checked={Boolean(settings.twoFactorNoticeAcknowledged)}
                onChange={v => onChange('twoFactorNoticeAcknowledged', v)}
                label="Acknowledge MFA"
              />
            </SettingRow>
          </div>
        </SettingsCard>
      </div>

      {/* Security Activity */}
      <SettingsCard
        title={isRTL ? 'سجل نشاط الأمان الأخير' : 'Recent Security Activity'}
        description={isRTL ? 'يتم إخفاء أي كلمات مرور أو مفاتيح تلقائياً من السجلات.' : 'Secrets and passwords are automatically redacted from all logs.'}
      >
        {securityLogs.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {isRTL ? 'لا توجد أحداث أمنية مسجلة حالياً.' : 'No security events logged yet.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {securityLogs.map(log => (
              <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-800 dark:text-slate-200">{log.details}</div>
                  <div className="text-xs text-slate-500">
                    {log.userName} · {log.module}
                  </div>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                  {new Date(log.timestamp).toLocaleString(isRTL ? 'ar-QA' : 'en-GB')}
                </span>
              </div>
            ))}
          </div>
        )}
      </SettingsCard>
    </div>
  );
};

export default SecuritySection;
