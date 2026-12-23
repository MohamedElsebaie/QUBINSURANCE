
import { Employee, AttendanceRecord, AttendanceStatus, SystemSettings } from '../types';

// --- 1. تعريف القيم الافتراضية لكل نموذج (The Blueprint) ---
// هذا هو المرجع الرئيسي. أي حقل جديد تضيفه هنا سيتم تطبيقه تلقائياً على البيانات القديمة.

export const DEFAULTS = {
    EMPLOYEE: {
        id: '',
        name: 'Unknown',
        role: 'Staff',
        department: 'General',
        phone: '',
        joinDate: new Date().toISOString().split('T')[0],
        avatarUrl: '',
        isFixed: false,
    } as Employee,

    SETTINGS: {
        companyNameAr: 'المكتب الموحد القطري للتأمين',
        companyNameEn: 'Unified Qatari Insurance Bureau',
        branchNameAr: 'منفذ أبو سمرة الحدودي',
        branchNameEn: 'Abu Samra Border',
        defaultManagerName: 'محمد السباعي',
        defaultManagerRole: 'مسؤول الشفت',
        logoUrl: '',
        logoSize: 100,
        primaryColor: '#4f46e5',
        globalFontScale: 1,
        globalTextColor: '#ffffff',
        tableBorderOpacity: 0.1,
        fontFamily: "'PT Bold Heading', sans-serif",
        sidebarConfig: []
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

// --- 2. محرك التصحيح الذكي (The Healer Engine) ---

/**
 * دالة تقوم بدمج البيانات الموجودة مع الهيكل المثالي.
 * إذا كان الحقل موجوداً في البيانات، تحتفظ به.
 * إذا كان ناقصاً، تأخذه من القيم الافتراضية.
 */
export const sanitizeObject = <T>(rawData: any, defaultModel: T): T => {
    if (!rawData) return defaultModel;
    
    // إنشاء نسخة جديدة تبدأ بالقيم الافتراضية
    const cleanObj = { ...defaultModel };

    // دمج القيم الموجودة في البيانات الخام
    Object.keys(defaultModel as object).forEach((key) => {
        if (rawData.hasOwnProperty(key) && rawData[key] !== undefined && rawData[key] !== null) {
            // @ts-ignore
            cleanObj[key] = rawData[key];
        }
    });

    // الحفاظ على المعرفات (IDs) إذا كانت موجودة في البيانات الخام حتى لو لم تكن في النموذج
    if (rawData.id) (cleanObj as any).id = rawData.id;
    if (rawData.uid) (cleanObj as any).uid = rawData.uid;

    return cleanObj;
};

// --- 3. دوال المصنع المباشرة (Direct Factory Functions) ---

export const createEmployee = (data?: Partial<Employee>): Employee => {
    return sanitizeObject(data, DEFAULTS.EMPLOYEE);
};

export const createSettings = (data?: Partial<SystemSettings>): SystemSettings => {
    return sanitizeObject(data, DEFAULTS.SETTINGS);
};

export const createRecord = (data?: Partial<AttendanceRecord>): AttendanceRecord => {
    return sanitizeObject(data, DEFAULTS.RECORD);
};

/**
 * إصلاح قائمة كاملة من البيانات
 */
export const repairDataList = <T>(list: any[], defaultModel: T): T[] => {
    if (!Array.isArray(list)) return [];
    return list.map(item => sanitizeObject(item, defaultModel));
};
