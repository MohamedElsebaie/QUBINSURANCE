
export enum AttendanceStatus {
  PRESENT = 'Present',
  DEDUCTION = 'Deduction', 
  CASUAL = 'Casual', 
  SICK = 'Sick', 
  MISSION = 'Mission', 
  LATE = 'Late', 
  VACATION = 'Vacation' 
}

export type UserRole = 'Admin' | 'Finance' | 'HR' | 'Entry';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  lastLogin: string;
  isOfflineMode?: boolean;
  phone?: string;
  status?: 'active' | 'inactive';
  department?: string;
  permissions?: string[];
  createdAt?: string;
  notes?: string;
}

export interface MenuItem {
  id: string;
  labelAr: string;
  labelEn: string;
  icon: string;
  roles: UserRole[];
  isVisible: boolean;
  itemColor?: string;
  itemBgColor?: string;
}

export interface MenuGroup {
  id: string;
  titleAr: string;
  titleEn: string;
  roles: UserRole[];
  items: MenuItem[];
}

export interface PasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireNumber: boolean;
  requireSpecial: boolean;
}

export interface NotificationCategories {
  attendance: boolean;
  finance: boolean;
  archive: boolean;
  security: boolean;
  system: boolean;
}

export interface NotificationSettings {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  pushEnabled: boolean;
  frequency: 'instant' | 'hourly' | 'daily' | 'digest';
  categories: NotificationCategories;
}

export interface IntegrationSettings {
  apiBaseUrl: string;
  aiProxyEnabled: boolean;
  cloudSyncIntervalSeconds: number;
  webhookEnabled: boolean;
  webhookUrl: string;
}

export interface FeatureFlags {
  aiCopilot: boolean;
  faceAttendance: boolean;
  smartAuditor: boolean;
  teamHub: boolean;
  newsCenter: boolean;
}

export interface SystemSettings {
  // General
  companyNameAr: string;
  companyNameEn: string;
  branchNameAr: string;
  branchNameEn: string;
  appDescriptionAr?: string;
  appDescriptionEn?: string;
  defaultManagerName: string;
  defaultManagerRole: string;
  defaultLanguage?: 'ar' | 'en';
  dateFormat?: 'YYYY-MM-DD' | 'DD/MM/YYYY' | 'MM/DD/YYYY';
  timeFormat?: '12h' | '24h';
  timezone?: string;
  defaultCurrency?: 'QAR' | 'SAR' | 'AED' | 'KWD' | 'OMR' | 'BHD' | 'USD';
  defaultLandingPage?: string;

  // Appearance & Personalization
  themeMode?: 'light' | 'dark' | 'system';
  colorPresetId?: string;
  logoUrl: string;
  logoSize: number;
  primaryColor: string;
  secondaryColor?: string;
  sidebarColor?: string;
  sidebarStyle?: 'solid' | 'tinted' | 'minimal';
  mainBackgroundColor?: string;
  headerColor?: string;
  globalFontScale: number;
  globalTextColor: string;
  inputBgColor?: string;
  borderRadius?: 'none' | 'sm' | 'md' | 'lg' | 'full';
  fontFamily?: string;
  headingFontFamily?: string;
  fontWeightBase?: '400' | '500' | '600' | '700';
  lineHeightScale?: number;
  letterSpacing?: 'tight' | 'normal' | 'wide';
  tableBorderOpacity: number;
  layoutDensity?: 'comfortable' | 'compact';
  cardStyle?: 'bordered' | 'elevated' | 'flat';
  animationsEnabled?: boolean;
  sidebarCollapsedByDefault?: boolean;

  // Navigation
  sidebarConfig?: MenuGroup[];

  // Security & Privacy
  passwordPolicy?: PasswordPolicy;
  sessionTimeoutMinutes?: number;
  enforceRbac?: boolean;
  maskSensitiveFields?: boolean;
  twoFactorNoticeAcknowledged?: boolean;

  // Notifications
  notifications?: NotificationSettings;

  // Integrations
  integrations?: IntegrationSettings;

  // Advanced & Backup
  maintenanceMode?: boolean;
  maintenanceMessage?: string;
  featureFlags?: FeatureFlags;
  autoBackupEnabled?: boolean;
  backupFrequency?: 'daily' | 'weekly' | 'monthly';
  backupRetentionDays?: number;
  lastUpdatedAt?: string;
  lastUpdatedBy?: string;
}

export interface Attachment {
  id: string;
  name: string;
  type: string;
  data: string; // Base64 string
  createdAt: string;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  department: string;
  phone?: string; 
  joinDate: string;
  avatarUrl: string;
  isFixed?: boolean; 
}

export interface BaselineSnapshot {
  id: string;
  timestamp: string;
  version: string;
  createdBy: {
    uid: string;
    name: string;
  };
  creationType: 'AUTO' | 'MANUAL';
  reason: string;
  data: {
    docCount: number;
    empCount: number;
    financials: {
      safeBalance: number;
      excessCustodyBalance: number;
    };
    settingsSnapshot: Partial<SystemSettings>;
  };
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string; 
  status: AttendanceStatus;
  notes?: string;
  checkInTime?: string;
  attachments?: Attachment[];
}

export interface SafeTransaction {
  id: string;
  date: string;
  type: 'IN' | 'OUT';
  category: string;
  description: string;
  reference: string;
  amount: number;
  recordedBy: string;
}

export interface ExcessTransaction {
  id: string;
  date: string;
  customerName: string;
  docNo: string;
  employeeName: string;
  amount: number;
  currency: 'QAR' | 'SAR' | 'AED' | 'OMR' | 'KWD' | 'BHD';
  type: 'CASH' | 'ATM';
  createdAt: string;
}

export interface DailyStats {
  date: string;
  present: number;
  absent: number;
  late: number;
}

export interface AnnualLeaveRequest {
  id: string;
  employeeId: string;
  startDate: string;
  endDate: string;
  duration: string;
  createdAt: string;
}

export interface SavedDocument {
  id: string;
  type: 'AttendanceRegister' | 'MasaarDocs' | 'CancelledDocs' | 'CasualLeave' | 'AnnualLeave' | 'WorkResumption' | 'PaymentVoucher' | 'TotalOvertime' | 'OvertimeHours' | 'BillsDue' | 'MonthlyReport' | 'CustodyForm' | 'CashForm' | 'DailyClosingDemo' | 'DailyClosingForm' | 'MoneyReceiptForm' | 'BankDepositG4' | 'NotesForm' | 'EmployeeClosingForm' | 'EmployeeCashClosing' | 'FinalDailyAmount' | 'DuplicateForm' | 'DailyFundForm' | 'CredentialForm' | 'MonthlyShiftSchedule' | 'SafeManagement' | 'ExcessCustody' | 'EmployeeAppraisal' | 'ProfessionalDocEditor' | 'AttendanceAnalyzer' | 'SmartEmailGenerator';
  title: string;
  date: string;
  createdAt: string;
  data: any;
  employeeName?: string;
}

export interface WordAnalysisRecord {
  id: string; 
  fileDate: string; 
  employeeName: string;
  totalATM: number;
  totalCash: number;
  docCount: number;
  totalAmount: number; 
  analyzedAt: string; 
  boxNo?: string;
  isCargo?: boolean;
}

export interface ExcelAnalysisRecord {
  id: string; 
  fileDate: string;
  employeeName: string;
  totalATM: number;
  totalCash: number;
  docCount: number;
  totalAmount: number; 
  analyzedAt: string; 
  boxNo?: string;
}

export interface PerformanceRecord {
  id: string;
  date: string;
  docNo: string;
  paymentType: string;
  amount: number;
  boxNo: string;
  userName: string;
}

export interface AuditRecord {
  id: string;
  action: 'SAVE' | 'DELETE' | 'EXPORT' | 'LOGIN' | 'ANALYSIS' | 'AGENT_ACTION' | 'SETTINGS_UPDATE' | 'USER_MANAGEMENT' | 'SECURITY' | 'BACKUP' | 'RESTORE' | 'INTEGRATION';
  module: string;
  userName: string;
  details: string;
  timestamp: string;
  targetId?: string;
  userId?: string;
  severity?: 'info' | 'warning' | 'critical';
}

export interface ShiftDayData {
  date: string; 
  dayName: string;
  morningShift: {
    positions: string[]; 
    cargo: string[]; 
  };
  eveningShift: {
    positions: string[]; 
    cargo: string[]; 
  };
}

// New Roster Types
export type ShiftCode = 'M' | 'A' | 'E' | 'N' | 'O' | 'V' | 'S' | '';

export interface RosterAssignment {
  employeeId: string;
  schedule: Record<string, ShiftCode>; // Date string (YYYY-MM-DD) -> Shift Code
}

export interface RosterSchedule {
  month: number;
  year: number;
  assignments: RosterAssignment[];
  lastUpdated: string;
}

export interface ChatMessage {
  id: string;
  chatGroupId: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
}

export interface ChatGroup {
  id: string;
  name: string;
  memberIds: string[];
  createdAt: string;
  lastMessage?: string;
  lastMessageTimestamp?: string;
  isDirectMessage?: boolean;
  createdBy?: string;
  whatsAppInviteLink?: string; 
}

// --- AI AGENT TYPES ---

export type AgentActionType = 
  | 'add_form_field' 
  | 'create_form' 
  | 'update_ui_component' 
  | 'log_action'
  | 'navigate'          
  | 'add_employee'      
  | 'delete_employee'   
  | 'set_theme'         
  | 'set_language'      
  | 'reset_data'
  | 'fill_form'         // New: Fill form data
  | 'visualize'         // New: Show chart/data
  | 'manage_employee'   // New: Employee CRUD
  | 'manage_record'     // New: Record Management
  | 'manage_document'   // New: Document Management
  | 'system_control'    // New: System Settings Control
  | 'analyze';          // New: Textual Analysis

export interface AgentAction {
  type: AgentActionType;
  target: string;
  details: Record<string, any>;
}

export interface AgentResponse {
  actions: AgentAction[];
}

// --- DYNAMIC FORMS ---
export interface DynamicField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox';
  required?: boolean;
  options?: string[]; // For select
  placeholder?: string;
  defaultValue?: any;
}

export interface DynamicFormSchema {
  id: string;
  title: string;
  description?: string;
  fields: DynamicField[];
  createdAt: string;
}
