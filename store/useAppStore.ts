
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { UserAccount, Employee, AttendanceRecord, SavedDocument, SystemSettings, ChatGroup, ChatMessage, AnnualLeaveRequest, UserRole, MenuGroup, MenuItem, DynamicFormSchema, AgentAction } from '../types';
import { db, auth } from '../firebaseConfig';
import { collection, doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, onSnapshot, query, orderBy, addDoc, where, writeBatch } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { createEmployee, createRecord, createSettings, repairDataList, DEFAULTS, stripUndefined } from '../utils/modelFactory';
import { logAdminAction } from '../utils/settingsAudit';
import { processAgentRequest } from '../services/aiAgent';
import { generateSpeech } from '../services/geminiService';

export const DEFAULT_MENU_CONFIG: MenuGroup[] = [
    {
      id: 'general',
      titleAr: 'عام',
      titleEn: 'General',
      roles: ['Admin', 'HR', 'Finance', 'Entry'],
      items: [
        { id: 'dashboard', labelAr: 'لوحة التحكم', labelEn: 'Dashboard', icon: 'LayoutDashboard', roles: ['Admin', 'Finance', 'HR', 'Entry'], isVisible: true },
        { id: 'attendanceRegister', labelAr: 'سجل الحضور (المكتب الموحد)', labelEn: 'QUBI Attendance Register', icon: 'ClipboardCheck', roles: ['Admin', 'HR', 'Finance', 'Entry'], isVisible: true },
        { id: 'faceAttendance', labelAr: 'التعرف على الوجوه (NEW)', labelEn: 'Face Attendance', icon: 'Scan', roles: ['Admin', 'HR', 'Entry'], isVisible: true },
        { id: 'agentConsole', labelAr: 'وكيل النظام الذكي', labelEn: 'AI Agent Console', icon: 'Bot', roles: ['Admin'], isVisible: true },
        { id: 'teamHub', labelAr: 'مركز التواصل', labelEn: 'Team Hub', icon: 'Users', roles: ['Admin', 'Finance', 'HR', 'Entry'], isVisible: true },
        { id: 'hrModule', labelAr: 'مركز الموارد البشرية', labelEn: 'HR Center', icon: 'Briefcase', roles: ['Admin', 'HR'], isVisible: true },
        { id: 'smartAuditor', labelAr: 'المدقق الذكي (AI)', labelEn: 'Smart AI Auditor', icon: 'Sparkles', roles: ['Admin', 'Finance'], isVisible: true },
        { id: 'insights', labelAr: 'رؤى الذكاء الاصطناعي', labelEn: 'AI Insights', icon: 'Bot', roles: ['Admin'], isVisible: true },
        { id: 'emailGenerator', labelAr: 'محرر الإيميلات الذكي', labelEn: 'Smart Email Writer', icon: 'MailPlus', roles: ['Admin', 'HR', 'Finance'], isVisible: true },
        { id: 'systemBaseline', labelAr: 'النقطة الثابتة', labelEn: 'System Baseline', icon: 'Anchor', roles: ['Admin'], isVisible: true },
        { id: 'systemSettings', labelAr: 'إعدادات النظام', labelEn: 'System Settings', icon: 'Settings2', roles: ['Admin'], isVisible: true },
      ]
    },
    {
      id: 'daily_finance',
      titleAr: 'العمليات المالية اليومية',
      titleEn: 'Daily Financial Operations',
      roles: ['Admin', 'Finance', 'Entry'],
      items: [
        { id: 'safeManagement', labelAr: 'إدارة الخزنة المركزية', labelEn: 'Master Safe Control', icon: 'Vault', roles: ['Admin', 'Finance'], isVisible: true },
        { id: 'excessCustody', labelAr: 'سجل عهدة الزيادات', labelEn: 'Excess Custody Ledger', icon: 'Coins', roles: ['Admin', 'Finance'], isVisible: true },
        { id: 'masaarDocs', labelAr: 'ملاحظات وثائق مسار', labelEn: 'Masaar Docs Notes', icon: 'FileSymlink', roles: ['Admin', 'Finance', 'Entry'], isVisible: true },
        { id: 'cancelledDocs', labelAr: 'الوثائق الملغية', labelEn: 'Cancelled Documents', icon: 'Trash2', roles: ['Admin', 'Finance', 'Entry'], isVisible: true },
        { id: 'dailyClosingDemo', labelAr: 'الإغلاق اليومي (Elite)', labelEn: 'Elite Closing', icon: 'Trophy', roles: ['Admin', 'Finance', 'Entry'], isVisible: true },
        { id: 'moneyReceipt', labelAr: 'ملخص استلام المبالغ', labelEn: 'Money Receipt Summary', icon: 'Landmark', roles: ['Admin', 'Finance', 'Entry'], isVisible: true },
        { id: 'finalDailyAmount', labelAr: 'الإغلاق النهائي', labelEn: 'Final Closing', icon: 'FileDigit', roles: ['Admin', 'Finance'], isVisible: true },
        { id: 'notesForm', labelAr: 'ملاحظات العمل اليومية', labelEn: 'Daily Work Notes', icon: 'FileText', roles: ['Admin', 'Finance', 'Entry'], isVisible: true },
        { id: 'cashForm', labelAr: 'نموذج الكاش', labelEn: 'Cash Form', icon: 'Wallet', roles: ['Admin', 'Finance', 'Entry'], isVisible: true },
        { id: 'bankDepositG4', labelAr: 'إيداع بنك G4', labelEn: 'Bank Deposit G4', icon: 'ShieldCheck', roles: ['Admin', 'Finance'], isVisible: true },
        { id: 'employeeClosing', labelAr: 'QNB Bank receipt', labelEn: 'QNB Bank receipt', icon: 'FileDigit', roles: ['Admin', 'Finance', 'Entry'], isVisible: true },
        { id: 'duplicateForm', labelAr: 'نموذج كشف المكرر', labelEn: 'Duplicate Check', icon: 'RotateCcw', roles: ['Admin', 'Finance', 'Entry'], isVisible: true },
        { id: 'dailyFund', labelAr: 'إدارة صندوق العهدة', labelEn: 'Daily Fund Box', icon: 'Landmark', roles: ['Admin', 'Finance', 'Entry'], isVisible: true },
      ]
    },
    {
      id: 'operations',
      titleAr: 'العمليات والتقارير',
      titleEn: 'Operations & Reports',
      roles: ['Admin', 'Finance', 'HR'],
      items: [
        { id: 'centralArchive', labelAr: 'وحدة الأرشفة المركزية', labelEn: 'Central Archiving Hub', icon: 'FolderOpen', roles: ['Admin', 'Finance', 'HR'], isVisible: true },
        { id: 'archive', labelAr: 'أرشيف المستندات', labelEn: 'Document Archive', icon: 'Archive', roles: ['Admin', 'Finance', 'HR'], isVisible: true },
        { id: 'attendance', labelAr: 'كشف الحضور', labelEn: 'Attendance List', icon: 'UserCheck', roles: ['Admin', 'HR'], isVisible: true },
        { id: 'attendanceAnalyzer', labelAr: 'محلل ومصيغ الدوام', labelEn: 'Attendance Analyzer', icon: 'Sparkles', roles: ['Admin', 'HR'], isVisible: true },
        { id: 'monthlyShift', labelAr: 'الدوام الشهري للموظفين', labelEn: 'Monthly Shift Schedule', icon: 'CalendarDays', roles: ['Admin', 'HR'], isVisible: true },
        { id: 'profDocEditor', labelAr: 'المحرر الاحترافي للمستندات', labelEn: 'Professional Doc Editor', icon: 'FileText', roles: ['Admin', 'Finance', 'HR'], isVisible: true },
        { id: 'auditLogs', labelAr: 'سجل العمليات', labelEn: 'Operations Log', icon: 'History', roles: ['Admin'], isVisible: true },
        { id: 'newsCenter', labelAr: 'مركز الأخبار', labelEn: 'News Center', icon: 'Newspaper', roles: ['Admin', 'Finance', 'HR', 'Entry'], isVisible: true },
        { id: 'universalAnalyzer', labelAr: 'المحلل الشامل (AI)', labelEn: 'Universal AI Analyzer', icon: 'ScanLine', roles: ['Admin', 'Finance'], isVisible: true },
        { id: 'excelAnalysis', labelAr: 'تحليل الإكسل', labelEn: 'Excel Analysis', icon: 'FileSpreadsheet', roles: ['Admin', 'Finance'], isVisible: true },
        { id: 'wordAnalysis', labelAr: 'تحليل الوورد', labelEn: 'Word Analysis', icon: 'FileSearch2', roles: ['Admin', 'Finance'], isVisible: true },
        { id: 'employeePerformance', labelAr: 'لوحة مؤشرات الأداء', labelEn: 'Performance Analytics', icon: 'TrendingUp', roles: ['Admin', 'Finance', 'HR'], isVisible: true },
      ]
    }
];

export const DEFAULT_SETTINGS: SystemSettings = {
  ...createSettings(DEFAULTS.SETTINGS),
  sidebarConfig: DEFAULT_MENU_CONFIG
};

interface AppStore {
  user: UserAccount | null;
  loading: boolean;
  lang: 'en' | 'ar';
  darkMode: boolean;
  activeTab: string;
  isAIVoiceEnabled: boolean;
  voiceQueue: string[];
  
  allEmployees: Employee[];
  records: AttendanceRecord[];
  savedDocuments: SavedDocument[];
  systemSettings: SystemSettings;
  annualLeaves: AnnualLeaveRequest[];
  
  chatGroups: ChatGroup[];
  messagesByGroup: Record<string, ChatMessage[]>;
  activeChatGroupId: string | null;
  allUsers: UserAccount[];
  
  dynamicForms: DynamicFormSchema[];
  agentWidgetData: any; 

  dateRange: { from: string; to: string };
  initialFormData: any;

  setUser: (user: UserAccount | null) => void;
  setLang: (lang: 'en' | 'ar') => void;
  setActiveTab: (tab: string) => void;
  toggleDarkMode: () => void;
  setDarkMode: (dark: boolean) => void;
  toggleAIVoice: (enabled: boolean) => void;
  
  initAuthListener: () => () => void;
  initDataListeners: () => () => void;
  
  handleAddEmployee: (emp: Employee) => Promise<void>;
  handleEditEmployee: (emp: Employee) => Promise<void>;
  handleRemoveEmployee: (id: string) => Promise<void>;
  handleUpdateRecord: (record: AttendanceRecord) => Promise<void>;
  handleDeleteRecord: (id: string) => Promise<void>;
  handleClearRecords: () => Promise<void>;
  handleClearEmployees: () => Promise<void>;
  seedDefaultData: () => Promise<void>;
  
  handleSaveDocument: (doc: any) => Promise<void>;
  handleDeleteDocument: (id: string) => Promise<void>;
  handleClearSavedDocuments: () => Promise<void>;
  handleLoadDocument: (doc: SavedDocument) => void;
  mapDocTypeToTab: (type: string) => string;
  mapDocTypeToOrientation: (type: string) => 'portrait' | 'landscape';
  
  handleUpdateSettings: (settings: SystemSettings) => Promise<boolean>;
  restoreDefaultSettings: () => Promise<boolean>;
  syncDraftToCloud: (key: string, data: any) => Promise<void>;
  getDraftFromCloud: (key: string) => Promise<any>;
  setActiveChatGroupId: (id: string | null) => void;
  createChatGroup: (name: string, memberIds: string[]) => Promise<string | undefined>;
  sendMessage: (groupId: string, text: string) => Promise<void>;
  findOrCreateDirectChat: (employeeId: string) => Promise<void>;
  registerUserForEmployee: (employee: Employee) => Promise<void>;
  handleClearChatGroups: () => Promise<void>;
  setDateRange: (range: { from: string; to: string } | ((prev: { from: string; to: string }) => { from: string; to: string })) => void;
  
  syncStatus: 'idle' | 'syncing' | 'success' | 'error';
  syncProgress: number;
  lastSyncedTime: string | null;
  syncAllLocalToCloud: () => Promise<void>;
  
  repairLocalData: () => void;
  
  executeAgentPrompt: (prompt: string) => Promise<void>;
  clearAgentWidget: () => void;
  speak: (text: string) => void;
  popVoiceQueue: () => void;
}

const useAppStore = create<AppStore>()(
  persist((set, get) => ({
    user: null,
    loading: true,
    lang: 'ar',
    darkMode: false,
    activeTab: 'dashboard',
    isAIVoiceEnabled: true,
    voiceQueue: [],
    allEmployees: [],
    records: [],
    savedDocuments: [],
    systemSettings: createSettings(DEFAULT_SETTINGS),
    annualLeaves: [],
    chatGroups: [],
    messagesByGroup: {},
    activeChatGroupId: null,
    allUsers: [],
    dynamicForms: [],
    agentWidgetData: null,
    syncStatus: 'idle',
    syncProgress: 0,
    lastSyncedTime: null,
    dateRange: { 
        from: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0], 
        to: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString().split('T')[0] 
    },
    initialFormData: null,

    setUser: (user) => set({ user, loading: false }),
    setLang: (lang) => set({ lang }),
    setActiveTab: (tab) => set({ activeTab: tab, initialFormData: null }),
    toggleDarkMode: () => set((state) => {
      const next = !state.darkMode;
      return {
        darkMode: next,
        systemSettings: { ...state.systemSettings, themeMode: next ? 'dark' : 'light' }
      };
    }),
    setDarkMode: (dark) => set({ darkMode: dark }),
    toggleAIVoice: (enabled) => set({ isAIVoiceEnabled: enabled }),
    setDateRange: (rangeOrUpdater) => set((state) => {
        const newRange = typeof rangeOrUpdater === 'function' ? rangeOrUpdater(state.dateRange) : rangeOrUpdater;
        return { dateRange: newRange };
    }),
    clearAgentWidget: () => set({ agentWidgetData: null }),

    speak: (text) => set(state => ({ voiceQueue: [...state.voiceQueue, text] })),
    popVoiceQueue: () => set(state => ({ voiceQueue: state.voiceQueue.slice(1) })),

    initAuthListener: () => {
        const timer = setTimeout(() => {
            if (get().loading) {
                console.warn("Auth listener timeout reached, releasing loading state.");
                set({ loading: false });
            }
        }, 3500);

        const unsub = onAuthStateChanged(auth, async (user) => {
            clearTimeout(timer);
            if (user) {
                try {
                    const docRef = doc(db, 'users', user.uid);
                    const docSnap = await getDoc(docRef);
                    let userData: UserAccount;
                    if (docSnap.exists()) {
                        userData = { ...(docSnap.data() as UserAccount), isOfflineMode: false };
                    } else {
                        userData = {
                            uid: user.uid,
                            email: user.email || 'demo@qubi.qa',
                            displayName: user.isAnonymous ? 'مدير نظام (تجريبي)' : (user.email?.split('@')[0] || 'User'),
                            role: (user.isAnonymous || user.email === 'admin@qubi.qa') ? 'Admin' : 'Entry' as UserRole,
                            lastLogin: new Date().toISOString(),
                            isOfflineMode: false
                        };
                        await setDoc(docRef, userData);
                    }
                    set({ user: userData, loading: false });
                } catch (e) {
                    console.error("Auth Data Sync Error:", e);
                    set({ loading: false });
                }
            } else {
                set({ user: null, loading: false });
            }
        });

        return () => {
            clearTimeout(timer);
            unsub();
        };
    },

    initDataListeners: () => {
        const { user } = get();
        if (!user || user.isOfflineMode) return () => {};

        const unsubEmps = onSnapshot(collection(db, 'employees'), (snap) => {
            set({ allEmployees: repairDataList(snap.docs.map(d => d.data()), DEFAULTS.EMPLOYEE) });
        }, (err) => console.warn("Firestore employees listener warning:", err));

        const unsubRecords = onSnapshot(collection(db, 'attendance_records'), (snap) => {
            set({ records: repairDataList(snap.docs.map(d => d.data()), DEFAULTS.RECORD) });
        }, (err) => console.warn("Firestore attendance_records listener warning:", err));

        const unsubDocs = onSnapshot(query(collection(db, 'archived_documents'), orderBy('createdAt', 'desc')), (snap) => {
            set({ savedDocuments: snap.docs.map(d => d.data() as SavedDocument) });
        }, (err) => console.warn("Firestore archived_documents listener warning:", err));

        const unsubSettings = onSnapshot(doc(db, 'system', 'settings'), (snap) => {
            if (snap.exists()) {
                const loadedSettings = createSettings(snap.data() as SystemSettings);
                
                // --- STRONGER MERGE LOGIC FOR SIDEBAR CONFIG ---
                const mergedSidebar = DEFAULT_MENU_CONFIG.map(defGroup => {
                    const savedGroup = loadedSettings.sidebarConfig?.find(g => g.id === defGroup.id);
                    
                    let currentItems: MenuItem[] = savedGroup ? [...savedGroup.items] : [];

                    // Ensure all default items are present in the final list
                    const finalItems = defGroup.items.map(defItem => {
                        const savedItem = currentItems.find(item => item.id === defItem.id);
                        if (savedItem) {
                            // Merge properties from default item into saved item,
                            // but prioritize saved visibility if it exists.
                            // Explicitly update labels for renamed/new items.
                            if (defItem.id === 'cancelledDocs') {
                                return { ...defItem, ...savedItem, labelAr: 'الوثائق الملغية', labelEn: 'Cancelled Documents', isVisible: savedItem.isVisible };
                            }
                            if (defItem.id === 'masaarDocs') {
                                return { ...defItem, ...savedItem, labelAr: 'ملاحظات وثائق مسار', labelEn: 'Masaar Docs Notes', isVisible: savedItem.isVisible };
                            }
                            return { ...defItem, ...savedItem, isVisible: savedItem.isVisible }; // Merge default properties (like icon, roles)
                        } else {
                            return defItem; // If item is new/missing in saved, add the default item
                        }
                    });

                    // Filter out any items from the *original* savedGroup that are no longer in DEFAULT_MENU_CONFIG (optional, for cleanup)
                    const preservedOldItems = savedGroup ? savedGroup.items.filter(savedItem => !defGroup.items.some(defItem => defItem.id === savedItem.id)) : [];

                    return { ...defGroup, items: [...finalItems, ...preservedOldItems] };
                });
                // --- END STRONGER MERGE LOGIC ---
                
                set({ systemSettings: { ...loadedSettings, sidebarConfig: mergedSidebar } });
            } else {
                set({ systemSettings: createSettings(DEFAULT_SETTINGS) });
            }
        }, (err) => console.warn("Firestore settings listener warning:", err));
        
        const unsubForms = onSnapshot(collection(db, 'dynamic_forms'), (snap) => {
            set({ dynamicForms: snap.docs.map(d => ({ id: d.id, ...d.data() } as DynamicFormSchema)) });
        }, (err) => console.warn("Firestore dynamic_forms listener warning:", err));

        const unsubChatGroups = onSnapshot(query(collection(db, 'chat_groups'), orderBy('lastMessageTimestamp', 'desc')), (snap) => {
            set({ chatGroups: snap.docs.map(d => ({ ...d.data(), id: d.id } as ChatGroup)) });
        }, (err) => console.warn("Firestore chat_groups listener warning:", err));
        
        const unsubMessages = onSnapshot(collection(db, 'chat_messages'), (snap) => {
             const msgs = snap.docs.map(d => d.data() as ChatMessage);
             const grouped: Record<string, ChatMessage[]> = {};
             msgs.forEach(m => {
                 if (!grouped[m.chatGroupId]) grouped[m.chatGroupId] = [];
                 grouped[m.chatGroupId].push(m);
             });
             set({ messagesByGroup: grouped });
        }, (err) => console.warn("Firestore chat_messages listener warning:", err));

        let unsubUsers = () => {};
        if (user.role === 'Admin') {
            unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
                set({ allUsers: snap.docs.map(d => d.data() as UserAccount) });
            }, (err) => console.warn("Firestore users listener warning:", err));
        }

        return () => {
            unsubEmps();
            unsubRecords();
            unsubDocs();
            unsubSettings();
            unsubForms();
            unsubChatGroups();
            unsubMessages();
            unsubUsers();
        };
    },

    handleAddEmployee: async (emp) => {
        const safeEmp = createEmployee(emp);
        set((state) => ({ allEmployees: [...state.allEmployees, safeEmp] }));
        const { user, speak, lang } = get();
        if (user && !user.isOfflineMode) { 
            try { 
                await setDoc(doc(db, 'employees', safeEmp.id), safeEmp); 
                speak(lang === 'ar' ? `تمت إضافة الموظف ${safeEmp.name} بنجاح` : `Employee ${safeEmp.name} added successfully`);
            } catch (e) { console.error(e); } 
        }
    },
    handleEditEmployee: async (emp) => {
        const safeEmp = createEmployee(emp);
        set((state) => ({ allEmployees: state.allEmployees.map((e) => (e.id === safeEmp.id ? safeEmp : e)) }));
        const { user, speak, lang } = get();
        if (user && !user.isOfflineMode) { 
            try { 
                await setDoc(doc(db, 'employees', safeEmp.id), safeEmp); 
                speak(lang === 'ar' ? `تم تحديث بيانات ${safeEmp.name}` : `Data for ${safeEmp.name} updated`);
            } catch (e) { console.error(e); } 
        }
    },
    handleRemoveEmployee: async (id) => {
        const emp = get().allEmployees.find(e => e.id === id);
        set((state) => ({ allEmployees: state.allEmployees.filter((e) => e.id !== id) }));
        const { user, speak, lang } = get();
        if (user && !user.isOfflineMode) { 
            try { 
                await deleteDoc(doc(db, 'employees', id)); 
                if (emp) speak(lang === 'ar' ? `تم حذف ملف الموظف ${emp.name}` : `Employee ${emp.name} profile removed`);
            } catch (e) { console.error(e); } 
        }
    },
    
    handleUpdateRecord: async (record) => {
        set((state) => {
            const existingIndex = state.records.findIndex(
                (r) => r.employeeId === record.employeeId && r.date === record.date
            );
            let newRecords = [...state.records];
            if (existingIndex >= 0) {
                const mergedRecord = { ...newRecords[existingIndex], ...record };
                mergedRecord.id = newRecords[existingIndex].id; 
                newRecords[existingIndex] = mergedRecord;
                record.id = mergedRecord.id; 
            } else {
                newRecords.push(record);
            }
            return { records: newRecords };
        });

        const { user } = get();
        if (user && !user.isOfflineMode) {
            try {
                const cleanRecord = Object.fromEntries(
                    Object.entries(record).filter(([, v]) => v !== undefined)
                );
                await setDoc(doc(db, 'attendance_records', record.id), cleanRecord, { merge: true });
            } catch (e) {
                console.error("Firebase Sync Error (Attendance):", e);
            }
        }
    },

    handleDeleteRecord: async (id) => {
        set((state) => ({ 
            records: state.records.filter((r) => r.id !== id) 
        }));
        const { user } = get();
        if (user && !user.isOfflineMode) {
            try {
                await deleteDoc(doc(db, 'attendance_records', id));
            } catch (e) {
                console.error("Firebase Delete Error:", e);
            }
        }
    },

    handleClearRecords: async () => { 
        set({ records: [] });
        const { user, records, speak, lang } = get();
        if (user && !user.isOfflineMode && records.length > 0) { 
            const batch = writeBatch(db);
            records.forEach(r => {
                const ref = doc(db, 'attendance_records', r.id);
                batch.delete(ref);
            });
            try {
                await batch.commit();
                speak(lang === 'ar' ? 'تم تصفير سجلات الحضور بالكامل' : 'Attendance records cleared');
            } catch(e) {
                console.error("Batch clear error", e);
            }
        } 
    },
    
    handleClearEmployees: async () => { 
        const { allEmployees, speak, lang } = get(); 
        for (const e of allEmployees) { 
            if (!e.isFixed) await deleteDoc(doc(db, 'employees', e.id)); 
        } 
        speak(lang === 'ar' ? 'تم حذف كافة الموظفين غير المثبتين' : 'All temporary employees removed');
    },
    
    seedDefaultData: async () => {
        const FIXED_EMPLOYEES = [
            { id: '1', name: 'أحمد راشد', role: 'موظف اصدار', department: 'التأمين', phone: '33310676' },
            { id: '2', name: 'أحمد صالح', role: 'موظف اصدار', department: 'التأمين', phone: '50058751' },
            { id: '3', name: 'أحمد عاطف', role: 'موظف اصدار', department: 'التأمين', phone: '31498880' },
            { id: '4', name: 'أشرف الشناوي', role: 'موظف اصدار', department: 'التأمين', phone: '31259255' },
            { id: '5', name: 'أشرف الشهاوي', role: 'موظف اصدار', department: 'التأمين', phone: '70011300' },
            { id: '6', name: 'أشرف عوني', role: 'موظف اصدار', department: 'التأمين', phone: '31317374' },
            { id: '7', name: 'الرشيد الفاضل', role: 'موظف اصدار', department: 'التأمين', phone: '55351730' },
            { id: '8', name: 'الفرزدق الأمين', role: 'موظف اصدار', department: 'التأمين', phone: '55003690' },
            { id: '9', name: 'المنذر ابوبكر', role: 'موظف اصدار', department: 'التأمين', phone: '77496530' },
            { id: '10', name: 'اواب مبارك', role: 'موظف اصدار', department: 'التأمين', phone: '66065605' },
            { id: '11', name: 'إبراهيم بسام', role: 'موظف اصدار', department: 'التأمين', phone: '70707188' },
            { id: '12', name: 'إبراهيم حسين', role: 'موظف اصدار', department: 'التأمين', phone: '77545622' },
            { id: '13', name: 'بسام اللاقي', role: 'موظف اصدار', department: 'التأمين', phone: '55413574' },
            { id: '14', name: 'بلة عبدالله', role: 'موظف اصدار', department: 'التأمين', phone: '30725355' },
            { id: '15', name: 'حسين محمد', role: 'مشرف عام', department: 'التأمين', phone: '66366229' },
            { id: '16', name: 'خالد البرغوثي', role: 'موظف اصدار', department: 'التأمين', phone: '33888541' },
            { id: '17', name: 'سمير علي', role: 'موظف اصدار', department: 'التأمين', phone: '70154854' },
            { id: '18', name: 'شهاب جابر', role: 'موظف اصدار', department: 'التأمين', phone: '70535410' },
            { id: '19', name: 'صلاح الدين الهادي', role: 'موظف اصدار', department: 'التأمين', phone: '55882418' },
            { id: '20', name: 'عبدالرحمن مدثر', role: 'موظف اصدار', department: 'التأمين', phone: '33030165' },
            { id: '21', name: 'عبدالعزيز رحمة', role: 'موظف اصدار', department: 'التأمين', phone: '30210003' },
            { id: '22', name: 'عبدالله عاطف', role: 'موظف اصدار', department: 'التأمين', phone: '31638280' },
            { id: '23', name: 'علي بابكر', role: 'موظف اصدار', department: 'التأمين', phone: '31095002' },
            { id: '24', name: 'علي موسى', role: 'موظف اصدار', department: 'التأمين', phone: '33556712' },
            { id: '25', name: 'علي الأمين', role: 'موظف اصدار', department: 'التأمين', phone: '33360710' },
            { id: '26', name: 'قرشي الزين', role: 'موظف اصدار', department: 'التأمين', phone: '77717091' },
            { id: '27', name: 'محمد السباعي', role: 'مشرف عام', department: 'التأمين', phone: '70707758' },
            { id: '28', name: 'محمد أنور', role: 'موظف اصدار', department: 'التأمين', phone: '66970093' },
            { id: '29', name: 'محمد بشارة', role: 'موظف اصدار', department: 'التأمين', phone: '59969760' },
            { id: '30', name: 'محمد حسن', role: 'موظف اصدار', department: 'التأمين', phone: '31414611' },
            { id: '31', name: 'محمد صالح', role: 'موظف اصدار', department: 'التأمين', phone: '33033191' },
            { id: '32', name: 'محمد عبدالهادي', role: 'موظف اصدار', department: 'التأمين', phone: '55575204' },
            { id: '33', name: 'محمد عثمان', role: 'موظف اصدار', department: 'التأمين', phone: '55449184' },
            { id: '34', name: 'معاوية عبدالفضيل', role: 'موظف اصدار', department: 'التأمين', phone: '74726493' },
            { id: '35', name: 'معتصم منصور', role: 'موظف اصدار', department: 'التأمين', phone: '31549922' },
            { id: '36', name: 'منتصر النعيم', role: 'مشرف عام', department: 'التأمين', phone: '31260999' },
            { id: '37', name: 'ميرغنى كامل', role: 'موظف اصدار', department: 'التأمين', phone: '33317996' },
            { id: '38', name: 'أحمد كمال', role: 'موظف اصدار', department: 'التأمين', phone: '55133473' },
            { id: '39', name: 'عبد الباقي', role: 'موظف اصدار', department: 'التأمين', phone: '33797772' },
            { id: '40', name: 'ميسر محمد', role: 'موظف اصدار', department: 'التأمين', phone: '33017184' },
            { id: '41', name: 'الرفاعي عبد المنعم', role: 'موظف اصدار', department: 'التأمين', phone: '33038246' },
            { id: '42', name: 'عايد فضل عبد القادر', role: 'موظف اصدار', department: 'التأمين', phone: '71362109' }
        ];

        const employees: Employee[] = FIXED_EMPLOYEES.map(emp => ({
            id: emp.id,
            name: emp.name,
            role: emp.role,
            department: emp.department,
            phone: emp.phone,
            joinDate: '2024-01-01',
            avatarUrl: '',
            isFixed: true 
        }));

        set({ allEmployees: employees });
        const { user } = get();
        if (user && !user.isOfflineMode) {
            try {
                const batch = writeBatch(db);
                employees.forEach(emp => {
                    const ref = doc(db, 'employees', emp.id);
                    batch.set(ref, emp);
                });
                await batch.commit();
            } catch(e) {
                console.error("Firebase seed failed", e);
            }
        }
    },
    
    handleSaveDocument: async (docData) => {
        const id = Math.random().toString(36).substr(2, 9);
        const newDoc = { ...docData, id, createdAt: new Date().toISOString() };
        const { user, speak, lang } = get();
        set(state => ({ savedDocuments: [newDoc, ...state.savedDocuments] }));
        if (user && !user.isOfflineMode) { 
            try { 
                await setDoc(doc(db, 'archived_documents', id), newDoc); 
                speak(lang === 'ar' ? 'تمت أرشفة المستند بنجاح' : 'Document archived successfully');
            } catch (e) { console.error(e); } 
        }
    },
    handleDeleteDocument: async (id) => {
        const { user, speak, lang } = get();
        set(state => ({ savedDocuments: state.savedDocuments.filter(d => d.id !== id) }));
        if (user && !user.isOfflineMode) { 
            await deleteDoc(doc(db, 'archived_documents', id)); 
            speak(lang === 'ar' ? 'تم حذف المستند من الأرشيف' : 'Document removed from archive');
        }
    },
    handleClearSavedDocuments: async () => {
        const { user, savedDocuments, speak, lang } = get();
        set({ savedDocuments: [] });
        if (user && !user.isOfflineMode) { 
            for (const d of savedDocuments) { await deleteDoc(doc(db, 'archived_documents', d.id)); } 
            speak(lang === 'ar' ? 'تم تفريغ الأرشيف بالكامل' : 'Archive completely cleared');
        }
    },
    handleLoadDocument: (document) => { set({ activeTab: get().mapDocTypeToTab(document.type), initialFormData: document.data }); },
    mapDocTypeToTab: (type) => {
        const mapping: Record<string, string> = { 'AttendanceRegister': 'attendanceRegister', 'MasaarDocs': 'masaarDocs', 'CancelledDocs': 'cancelledDocs', 'PaymentVoucher': 'paymentVoucher', 'BillsDue': 'billsDue', 'MoneyReceiptForm': 'moneyReceipt', 'DailyClosingForm': 'dailyClosingForm', 'DailyClosingDemo': 'dailyClosingDemo', 'FinalDailyAmount': 'finalDailyAmount', 'BankDepositG4': 'bankDepositG4', 'NotesForm': 'notesForm', 'EmployeeClosingForm': 'employeeClosing', 'EmployeeCashClosing': 'employeeCashClosing', 'DuplicateForm': 'duplicateForm', 'DailyFundForm': 'dailyFund', 'SafeManagement': 'safeManagement', 'ExcessCustody': 'excessCustody', 'CashForm': 'cashForm', 'CredentialForm': 'credentialForm', 'AnnualLeave': 'annualLeave', 'CasualLeave': 'casualLeave', 'WorkResumption': 'workResumption', 'OvertimeHours': 'overtimeHours', 'OvertimeForm': 'overtimeForm', 'MonthlyReport': 'monthlyReport', 'MonthlyShiftSchedule': 'monthlyShift', 'EmployeeAppraisal': 'employeeAppraisal', 'ProfessionalDocEditor': 'profDocEditor', 'AttendanceAnalyzer': 'attendanceAnalyzer', 'SmartEmailGenerator': 'emailGenerator' };
        return mapping[type] || 'dashboard';
    },
    mapDocTypeToOrientation: (type) => { const portraitTypes = ['BankDepositG4', 'PaymentVoucher', 'CredentialForm', 'WorkResumption', 'EmployeeAppraisal', 'NotesForm', 'EmployeeCashClosing', 'ProfessionalDocEditor', 'AttendanceAnalyzer', 'SmartEmailGenerator', 'CancelledDocs', 'MasaarDocs']; return portraitTypes.includes(type) ? 'portrait' : 'landscape'; },
    
    handleUpdateSettings: async (settings) => {
        const { user, speak, lang } = get();
        const stamped: SystemSettings = createSettings({
            ...settings,
            lastUpdatedAt: new Date().toISOString(),
            lastUpdatedBy: user?.displayName || user?.email || 'Admin'
        });

        let nextDark = get().darkMode;
        if (stamped.themeMode === 'dark') nextDark = true;
        else if (stamped.themeMode === 'light') nextDark = false;
        else if (stamped.themeMode === 'system' && typeof window !== 'undefined' && window.matchMedia) {
            nextDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        }

        set({ systemSettings: stamped, darkMode: nextDark });

        let cloudOk = true;
        if (user && !user.isOfflineMode) {
            try {
                await setDoc(doc(db, 'system', 'settings'), stripUndefined(stamped));
            } catch (e) {
                cloudOk = false;
                console.error("Settings Sync Error:", e);
            }
        }

        await logAdminAction({
            action: 'SETTINGS_UPDATE',
            module: 'SystemSettings',
            user,
            details: cloudOk
                ? `Updated system settings (${stamped.companyNameAr || stamped.companyNameEn})`
                : `Saved settings locally; cloud sync failed`,
            severity: cloudOk ? 'info' : 'warning'
        });

        if (stamped.notifications?.inAppEnabled !== false) {
            speak(lang === 'ar' ? 'تم تحديث إعدادات النظام بنجاح' : 'System settings updated');
        }
        return cloudOk;
    },

    restoreDefaultSettings: async () => {
        const resetTarget = createSettings({
            ...DEFAULTS.SETTINGS,
            sidebarConfig: DEFAULT_MENU_CONFIG
        });
        const ok = await get().handleUpdateSettings(resetTarget);
        await logAdminAction({
            action: 'RESTORE',
            module: 'SystemSettings',
            user: get().user,
            details: 'Restored default system settings',
            severity: 'warning'
        });
        return ok;
    },

    syncDraftToCloud: async (key, data) => { const { user } = get(); if (user && !user.isOfflineMode) { await setDoc(doc(db, 'drafts', `${user.uid}_${key}`), { data, updatedAt: new Date().toISOString() }); } },
    getDraftFromCloud: async (key) => { const { user } = get(); if (user && !user.isOfflineMode) { const snap = await getDoc(doc(db, 'drafts', `${user.uid}_${key}`)); return snap.exists() ? snap.data().data : null; } return null; },
    setActiveChatGroupId: (id) => set({ activeChatGroupId: id }),
    createChatGroup: async (name, memberIds) => { const { user } = get(); if (!user) return; const newGroup = { name, memberIds: [...memberIds, user.uid], createdAt: new Date().toISOString(), createdBy: user.uid, isDirectMessage: false }; const docRef = await addDoc(collection(db, 'chat_groups'), newGroup); return docRef.id; },
    handleClearChatGroups: async () => { const groupsSnapshot = await getDocs(collection(db, 'chat_groups')); for(const d of groupsSnapshot.docs) await deleteDoc(d.ref); set({ chatGroups: [], messagesByGroup: {}, activeChatGroupId: null }); },
    sendMessage: async (groupId, text) => { const { user, speak, lang } = get(); if (!user) return; const messagePayload = { chatGroupId: groupId, senderId: user.uid, senderName: user.displayName, text, timestamp: new Date().toISOString() }; await addDoc(collection(db, 'chat_messages'), messagePayload); await updateDoc(doc(db, 'chat_groups', groupId), { lastMessage: text, lastMessageTimestamp: messagePayload.timestamp }); speak(lang === 'ar' ? 'تم إرسال الرسالة' : 'Message sent'); },
    findOrCreateDirectChat: async (employeeId) => { const { user, chatGroups, allUsers, allEmployees, registerUserForEmployee } = get(); if (!user) return; let targetUser = allUsers.find(u => u.uid === employeeId); if (!targetUser) { const targetEmployee = allEmployees.find(e => e.id === employeeId); if (targetEmployee) { await registerUserForEmployee(targetEmployee); targetUser = { uid: targetEmployee.id, email: `${targetEmployee.id}@qubi.qa`, displayName: targetEmployee.name, role: 'Entry', lastLogin: new Date().toISOString() }; } else return; } const existingGroup = chatGroups.find(g => g.isDirectMessage && g.memberIds.includes(user.uid) && g.memberIds.includes(employeeId)); if (existingGroup) set({ activeChatGroupId: existingGroup.id }); else { const newGroup = { name: targetUser.displayName, memberIds: [user.uid, employeeId], createdAt: new Date().toISOString(), createdBy: user.uid, isDirectMessage: true }; const docRef = await addDoc(collection(db, "chat_groups"), newGroup); set({ activeChatGroupId: docRef.id }); } },
    registerUserForEmployee: async (employee) => { const userRef = doc(db, 'users', employee.id); const userSnap = await getDoc(userRef); if (!userSnap.exists()) { await setDoc(userRef, { uid: employee.id, email: `${employee.id}@qubi.qa`, displayName: employee.name, role: 'Entry', lastLogin: new Date().toISOString() }); } },
    
    syncAllLocalToCloud: async () => {
        const { user, allEmployees, records, savedDocuments, systemSettings, speak, lang } = get();
        if (!user) {
            speak(lang === 'ar' ? 'يرجى تسجيل الدخول أولاً لتفعيل المزامنة السحابية' : 'Please log in first to enable cloud synchronization');
            return;
        }
        
        set({ syncStatus: 'syncing', syncProgress: 10 });
        
        try {
            // Step 1: Sync employees
            if (allEmployees.length > 0) {
                const chunks = [];
                for (let i = 0; i < allEmployees.length; i += 500) {
                    chunks.push(allEmployees.slice(i, i + 500));
                }
                for (const chunk of chunks) {
                    const batch = writeBatch(db);
                    chunk.forEach(emp => {
                        const ref = doc(db, 'employees', emp.id);
                        batch.set(ref, emp, { merge: true });
                    });
                    await batch.commit();
                }
            }
            set({ syncProgress: 40 });
            
            // Step 2: Sync attendance records
            if (records.length > 0) {
                const chunks = [];
                for (let i = 0; i < records.length; i += 500) {
                    chunks.push(records.slice(i, i + 500));
                }
                for (const chunk of chunks) {
                    const batch = writeBatch(db);
                    chunk.forEach(rec => {
                        const cleanRec = Object.fromEntries(
                            Object.entries(rec).filter(([, v]) => v !== undefined)
                        );
                        const ref = doc(db, 'attendance_records', rec.id);
                        batch.set(ref, cleanRec, { merge: true });
                    });
                    await batch.commit();
                }
            }
            set({ syncProgress: 55 });

            // Step 2b: Sync extended QUBI attendance register metadata (shifts, check-in/out, late minutes, work hours)
            try {
                const rawMeta = localStorage.getItem('qubi_attendance_register_meta_v1');
                if (rawMeta) {
                    const parsedMeta = JSON.parse(rawMeta) as Record<string, any>;
                    const metaEntries = Object.values(parsedMeta).filter((m: any) => m && m.id);
                    for (let i = 0; i < metaEntries.length; i += 500) {
                        const chunk = metaEntries.slice(i, i + 500);
                        const batch = writeBatch(db);
                        chunk.forEach((m: any) => {
                            const cleanMeta = Object.fromEntries(
                                Object.entries(m).filter(([, v]) => v !== undefined)
                            );
                            batch.set(doc(db, 'attendance_register_meta', m.id), cleanMeta, { merge: true });
                        });
                        await batch.commit();
                    }
                }
            } catch (metaErr) {
                console.warn("Attendance register meta sync warning:", metaErr);
            }
            set({ syncProgress: 70 });
            
            // Step 3: Sync saved documents
            if (savedDocuments.length > 0) {
                const chunks = [];
                for (let i = 0; i < savedDocuments.length; i += 500) {
                    chunks.push(savedDocuments.slice(i, i + 500));
                }
                for (const chunk of chunks) {
                    const batch = writeBatch(db);
                    chunk.forEach(docData => {
                        const ref = doc(db, 'archived_documents', docData.id);
                        batch.set(ref, docData, { merge: true });
                    });
                    await batch.commit();
                }
            }
            set({ syncProgress: 90 });
            
            // Step 4: Sync system settings
            if (systemSettings) {
                const settingsRef = doc(db, 'system', 'settings');
                await setDoc(settingsRef, systemSettings, { merge: true });
            }
            
            set({ 
                syncStatus: 'success', 
                syncProgress: 100, 
                lastSyncedTime: new Date().toISOString() 
            });
            speak(lang === 'ar' ? 'تمت مزامنة كافة بيانات النظام وسجل الموظفين والوثائق بنجاح مع السحابة الآمنة!' : 'All system settings, employee directories, and documents have been successfully synchronized to the secure cloud!');
        } catch (error) {
            console.error("Cloud synchronization failed:", error);
            set({ syncStatus: 'error', syncProgress: 0 });
            speak(lang === 'ar' ? 'فشلت المزامنة السحابية. يرجى التحقق من اتصال قاعدة البيانات.' : 'Cloud synchronization failed. Please check database connection.');
        }
    },

    repairLocalData: () => { const { allEmployees, records, systemSettings } = get(); const repairedEmps = repairDataList(allEmployees, DEFAULTS.EMPLOYEE); const repairedRecords = repairDataList(records, DEFAULTS.RECORD); const repairedSettings = createSettings(systemSettings); set({ allEmployees: repairedEmps, records: repairedRecords, systemSettings: repairedSettings }); },

    executeAgentPrompt: async (prompt) => {
        const { systemSettings, user, allEmployees, savedDocuments, records, activeTab, speak, lang } = get();
        const today = new Date().toISOString().split('T')[0];
        const financialDocs = savedDocuments.filter(d => d.type === 'FinalDailyAmount');
        const totalCash = financialDocs.reduce((sum, d) => sum + (parseFloat(d.data?.values?.totalCashManual || '0')), 0);
        const attendanceToday = {
            present: records.filter(r => r.date === today && r.status === 'Present').length,
            absent: records.filter(r => r.date === today && r.status === 'Deduction').length
        };

        const context = {
            settings: systemSettings,
            currentUser: user?.displayName,
            employees: allEmployees.map(e => ({ id: e.id, name: e.name, role: e.role, department: e.department })),
            financials: { totalCashRecorded: totalCash, lastClosingDate: financialDocs[0]?.date },
            attendance: attendanceToday,
            thisTab: activeTab
        };

        const result = await processAgentRequest(prompt, context);
        
        for (const action of result.actions) {
            try {
                switch(action.type) {
                    case 'navigate':
                        const tabId = action.details.tab_id;
                        if(tabId) {
                            set({ activeTab: tabId, initialFormData: null });
                            speak(lang === 'ar' ? `جاري الانتقال إلى ${tabId}` : `Navigating to ${tabId}`);
                        }
                        break;
                    case 'fill_form':
                        set({ activeTab: action.target, initialFormData: action.details });
                        speak(lang === 'ar' ? 'تم تجهيز مسودة النموذج بالبيانات المطلوبة' : 'Form draft prepared with requested data');
                        break;
                    case 'visualize':
                        set({ agentWidgetData: action.details });
                        break;
                    case 'manage_employee':
                        if (action.details.operation === 'create') {
                            const newEmp: Employee = {
                                id: Date.now().toString(),
                                name: action.details.name || 'Unknown',
                                role: action.details.role || 'Staff',
                                department: action.details.department || 'General',
                                phone: action.details.phone || '',
                                joinDate: new Date().toISOString().split('T')[0],
                                avatarUrl: '',
                                isFixed: false
                            };
                            await get().handleAddEmployee(newEmp);
                        }
                        break;
                    case 'system_control':
                        if (action.details.mode === 'dark') set({ darkMode: true });
                        if (action.details.mode === 'light') set({ darkMode: false });
                        if (action.details.lang) set({ lang: action.details.lang as any });
                        speak(lang === 'ar' ? 'تم تعديل سمة النظام بنجاح' : 'System theme adjusted successfully');
                        break;
                    case 'analyze':
                        set({ agentWidgetData: { type: 'text', title: 'AI Analysis', data: action.details.content } });
                        if (action.details.content) speak(action.details.content);
                        break;
                }
            } catch (err) {
                console.error(`Failed to execute action ${action.type}:`, err);
            }
        }
    }

  }), { 
      name: 'qubi-master-storage',
      partialize: (state) => ({
        user: state.user,
        lang: state.lang,
        darkMode: state.darkMode,
        activeTab: state.activeTab,
        isAIVoiceEnabled: state.isAIVoiceEnabled,
        systemSettings: state.systemSettings,
        allEmployees: state.allEmployees,
        records: state.records,
        savedDocuments: state.savedDocuments,
        annualLeaves: state.annualLeaves,
        chatGroups: state.chatGroups,
        allUsers: state.allUsers,
        dynamicForms: state.dynamicForms,
        dateRange: state.dateRange,
      }),
      merge: (persistedState: any, currentState) => {
        const merged = { ...currentState, ...(persistedState || {}) };
        const savedSidebar: MenuGroup[] = merged.systemSettings?.sidebarConfig || [];
        const mergedSidebar = DEFAULT_MENU_CONFIG.map(defGroup => {
          const savedGroup = savedSidebar.find(g => g.id === defGroup.id);
          const currentItems: MenuItem[] = savedGroup ? [...savedGroup.items] : [];
          const finalItems = defGroup.items.map(defItem => {
            const savedItem = currentItems.find(item => item.id === defItem.id);
            return savedItem ? { ...defItem, ...savedItem, isVisible: savedItem.isVisible } : defItem;
          });
          const preservedOldItems = savedGroup
            ? savedGroup.items.filter(savedItem => !defGroup.items.some(defItem => defItem.id === savedItem.id))
            : [];
          return { ...defGroup, items: [...finalItems, ...preservedOldItems] };
        });
        merged.systemSettings = {
          ...createSettings(merged.systemSettings || DEFAULT_SETTINGS),
          sidebarConfig: mergedSidebar,
        };
        return merged;
      }
    })
);

export default useAppStore;
