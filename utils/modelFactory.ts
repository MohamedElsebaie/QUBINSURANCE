import {
  Employee,
  AttendanceRecord,
  AttendanceStatus,
  SystemSettings,
  UserAccount,
  UserRole,
  PasswordPolicy
} from '../types';

export interface PermissionDefinition {
  id: string;
  groupAr: string;
  groupEn: string;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
}

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  { id: 'settings.manage', groupAr: 'الإدارة والنظام', groupEn: 'Administration', labelAr: 'إدارة إعدادات النظام', labelEn: 'Manage System Settings', descAr: 'تعديل الإعدادات العامة والمظهر والتكاملات', descEn: 'Modify general, appearance, and integration settings' },
  { id: 'users.manage', groupAr: 'الإدارة والنظام', groupEn: 'Administration', labelAr: 'إدارة المستخدمين والصلاحيات', labelEn: 'Manage Users & Roles', descAr: 'إنشاء وتعديل وتعطيل الحسابات وتعيين الأدوار', descEn: 'Create, edit, deactivate users and assign roles' },
  { id: 'audit.view', groupAr: 'الإدارة والنظام', groupEn: 'Administration', labelAr: 'عرض سجل التدقيق', labelEn: 'View Audit Logs', descAr: 'الاطلاع على سجل التغييرات والنشاط الإداري', descEn: 'Inspect administrative change and login logs' },
  { id: 'backup.manage', groupAr: 'الإدارة والنظام', groupEn: 'Administration', labelAr: 'النسخ الاحتياطي والاستعادة', labelEn: 'Backup & Restore', descAr: 'إنشاء وتصدير واستعادة النسخ الاحتياطية', descEn: 'Create, export, and restore system backups' },
  { id: 'employees.manage', groupAr: 'الموارد البشرية', groupEn: 'Human Resources', labelAr: 'إدارة الموظفين', labelEn: 'Manage Employees', descAr: 'إضافة وتعديل وحذف ملفات الموظفين', descEn: 'Add, edit, and remove employee profiles' },
  { id: 'attendance.manage', groupAr: 'الموارد البشرية', groupEn: 'Human Resources', labelAr: 'إدارة الحضور والورديات', labelEn: 'Manage Attendance & Shifts', descAr: 'تسجيل وتعديل الحضور والانصراف والجدول الشهري', descEn: 'Log and update attendance and shift schedules' },
  { id: 'finance.view', groupAr: 'الشؤون المالية', groupEn: 'Finance', labelAr: 'عرض التقارير المالية', labelEn: 'View Financial Reports', descAr: 'الوصول إلى بيانات الخزنة والإغلاق والعهد', descEn: 'Access safe, closing, and custody reports' },
  { id: 'finance.manage', groupAr: 'الشؤون المالية', groupEn: 'Finance', labelAr: 'تنفيذ العمليات المالية', labelEn: 'Manage Financial Operations', descAr: 'تسجيل السندات والإيداعات وإقفال الصندوق', descEn: 'Record vouchers, deposits, and daily closings' },
  { id: 'archive.view', groupAr: 'الأرشيف والمستندات', groupEn: 'Archive & Docs', labelAr: 'عرض الأرشيف', labelEn: 'View Archive', descAr: 'استعراض وبحث المستندات المؤرشفة', descEn: 'Browse and search archived documents' },
  { id: 'archive.manage', groupAr: 'الأرشيف والمستندات', groupEn: 'Archive & Docs', labelAr: 'إدارة وحذف المستندات', labelEn: 'Manage & Delete Documents', descAr: 'حفظ وتعديل وحذف المستندات من الأرشيف', descEn: 'Save, edit, and delete archived documents' },
  { id: 'ai.use', groupAr: 'الأدوات الذكية', groupEn: 'Smart Tools', labelAr: 'استخدام أدوات الذكاء الاصطناعي', labelEn: 'Use AI Tools', descAr: 'الوصول إلى المساعد الذكي والمدقق والتحليلات', descEn: 'Access AI copilot, smart auditor, and analytics' }
];

export const ROLE_DEFAULT_PERMISSIONS: Record<UserRole, string[]> = {
  Admin: PERMISSION_CATALOG.map(p => p.id),
  HR: ['employees.manage', 'attendance.manage', 'archive.view', 'archive.manage', 'ai.use'],
  Finance: ['finance.view', 'finance.manage', 'archive.view', 'archive.manage', 'ai.use'],
  Entry: ['attendance.manage', 'finance.view', 'archive.view']
};

export const hasPermission = (user: UserAccount | null | undefined, permissionId: string): boolean => {
  if (!user) return false;
  if (user.status === 'inactive') return false;
  if (user.role === 'Admin') return true;
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions.includes(permissionId);
  }
  return ROLE_DEFAULT_PERMISSIONS[user.role]?.includes(permissionId) ?? false;
};

export const DEFAULT_PASSWORD_POLICY: PasswordPolicy = {
  minLength: 8,
  requireUppercase: true,
  requireNumber: true,
  requireSpecial: false
};

export const validatePasswordAgainstPolicy = (
  password: string,
  policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY,
  lang: 'ar' | 'en' = 'ar'
): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];
  if (password.length < policy.minLength) {
    errors.push(
      lang === 'ar'
        ? `يجب أن لا تقل كلمة المرور عن ${policy.minLength} أحرف`
        : `Password must be at least ${policy.minLength} characters`
    );
  }
  if (policy.requireUppercase && !/[A-Z]/.test(password)) {
    errors.push(
      lang === 'ar'
        ? 'يجب أن تحتوي على حرف إنجليزي كبير واحد على الأقل (A-Z)'
        : 'Must contain at least one uppercase letter (A-Z)'
    );
  }
  if (policy.requireNumber && !/[0-9]/.test(password)) {
    errors.push(
      lang === 'ar'
        ? 'يجب أن تحتوي على رقم واحد على الأقل (0-9)'
        : 'Must contain at least one number (0-9)'
    );
  }
  if (policy.requireSpecial && !/[^A-Za-z0-9]/.test(password)) {
    errors.push(
      lang === 'ar'
        ? 'يجب أن تحتوي على رمز خاص واحد على الأقل (!@#$...)'
        : 'Must contain at least one special character (!@#$...)'
    );
  }
  return { valid: errors.length === 0, errors };
};

export const DEFAULTS = {
  EMPLOYEE: {
    id: '',
    name: 'Unknown',
    role: 'Staff',
    department: 'General',
    phone: '',
    joinDate: new Date().toISOString().split('T')[0],
    avatarUrl: '',
    isFixed: false
  } as Employee,

  SETTINGS: {
    companyNameAr: 'المكتب الموحد القطري للتأمين',
    companyNameEn: 'Unified Qatari Insurance Bureau',
    branchNameAr: 'منفذ أبو سمرة الحدودي',
    branchNameEn: 'Abu Samra Border',
    appDescriptionAr: 'نظام إدارة العمليات التأمينية والمالية والموارد البشرية',
    appDescriptionEn: 'Unified insurance, financial, and HR operations platform',
    defaultManagerName: 'محمد السباعي',
    defaultManagerRole: 'مسؤول الشفت',
    defaultLanguage: 'ar',
    dateFormat: 'YYYY-MM-DD',
    timeFormat: '12h',
    timezone: 'Asia/Qatar',
    defaultCurrency: 'QAR',
    defaultLandingPage: 'dashboard',

    themeMode: 'light',
    colorPresetId: 'indigo',
    logoUrl: '',
    logoSize: 100,
    primaryColor: '#4f46e5',
    secondaryColor: '#0ea5e9',
    sidebarColor: '#0b1221',
    sidebarStyle: 'solid',
    mainBackgroundColor: '#f8fafc',
    headerColor: '',
    globalFontScale: 1,
    globalTextColor: '#0f172a',
    inputBgColor: '#f8fafc',
    borderRadius: 'md',
    fontFamily: "'IBM Plex Sans Arabic', 'Cairo', sans-serif",
    headingFontFamily: "'Alexandria', 'Cairo', sans-serif",
    fontWeightBase: '400',
    lineHeightScale: 1.55,
    letterSpacing: 'normal',
    tableBorderOpacity: 0.1,
    layoutDensity: 'comfortable',
    cardStyle: 'bordered',
    animationsEnabled: true,
    sidebarCollapsedByDefault: false,

    sidebarConfig: [],

    passwordPolicy: { ...DEFAULT_PASSWORD_POLICY },
    sessionTimeoutMinutes: 60,
    enforceRbac: true,
    maskSensitiveFields: true,
    twoFactorNoticeAcknowledged: false,

    notifications: {
      inAppEnabled: true,
      emailEnabled: false,
      pushEnabled: false,
      frequency: 'instant',
      categories: {
        attendance: true,
        finance: true,
        archive: true,
        security: true,
        system: true
      }
    },

    integrations: {
      apiBaseUrl: '/api',
      aiProxyEnabled: true,
      cloudSyncIntervalSeconds: 0,
      webhookEnabled: false,
      webhookUrl: ''
    },

    maintenanceMode: false,
    maintenanceMessage: 'النظام تحت الصيانة المجدولة حاليًا. يرجى المحاولة لاحقًا.',
    featureFlags: {
      aiCopilot: true,
      faceAttendance: true,
      smartAuditor: true,
      teamHub: true,
      newsCenter: true
    },
    autoBackupEnabled: false,
    backupFrequency: 'weekly',
    backupRetentionDays: 30,
    lastUpdatedAt: '',
    lastUpdatedBy: ''
  } as SystemSettings,

  RECORD: {
    id: '',
    employeeId: '',
    date: new Date().toISOString().split('T')[0],
    status: AttendanceStatus.PRESENT,
    notes: '',
    checkInTime: '',
    attachments: []
  } as AttendanceRecord
};

/**
 * Recursively strips `undefined` values so Firestore setDoc/updateDoc never throws.
 */
export const stripUndefined = <T>(value: T): T => {
  if (Array.isArray(value)) {
    return value.map(item => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const result: Record<string, any> = {};
    Object.entries(value as Record<string, any>).forEach(([k, v]) => {
      if (v !== undefined) {
        result[k] = stripUndefined(v);
      }
    });
    return result as T;
  }
  return value;
};

export const sanitizeObject = <T>(rawData: any, defaultModel: T): T => {
  if (!rawData) return { ...defaultModel };

  const cleanObj: any = { ...defaultModel };

  Object.keys(defaultModel as object).forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(rawData, key) && rawData[key] !== undefined && rawData[key] !== null) {
      cleanObj[key] = rawData[key];
    }
  });

  if (rawData.id) cleanObj.id = rawData.id;
  if (rawData.uid) cleanObj.uid = rawData.uid;

  return cleanObj;
};

export const createEmployee = (data?: Partial<Employee>): Employee => {
  return sanitizeObject(data, DEFAULTS.EMPLOYEE);
};

export const createSettings = (data?: Partial<SystemSettings>): SystemSettings => {
  const base = DEFAULTS.SETTINGS;
  if (!data) {
    return {
      ...base,
      passwordPolicy: { ...base.passwordPolicy! },
      notifications: {
        ...base.notifications!,
        categories: { ...base.notifications!.categories }
      },
      integrations: { ...base.integrations! },
      featureFlags: { ...base.featureFlags! },
      sidebarConfig: []
    };
  }

  const merged = sanitizeObject(data, base);

  return stripUndefined({
    ...merged,
    passwordPolicy: {
      ...base.passwordPolicy!,
      ...(data.passwordPolicy || {})
    },
    notifications: {
      ...base.notifications!,
      ...(data.notifications || {}),
      categories: {
        ...base.notifications!.categories,
        ...(data.notifications?.categories || {})
      }
    },
    integrations: {
      ...base.integrations!,
      ...(data.integrations || {})
    },
    featureFlags: {
      ...base.featureFlags!,
      ...(data.featureFlags || {})
    },
    sidebarConfig: Array.isArray(data.sidebarConfig) ? data.sidebarConfig : []
  });
};

export const createRecord = (data?: Partial<AttendanceRecord>): AttendanceRecord => {
  return sanitizeObject(data, DEFAULTS.RECORD);
};

export const repairDataList = <T>(list: any[], defaultModel: T): T[] => {
  if (!Array.isArray(list)) return [];
  return list.map(item => sanitizeObject(item, defaultModel));
};
