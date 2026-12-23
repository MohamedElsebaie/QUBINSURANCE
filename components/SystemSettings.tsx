
import React, { useState, useEffect } from 'react';
import { SystemSettings, UserAccount, UserRole, Employee, MenuGroup, MenuItem } from '../types';
import { 
    Save, Building2, Settings2, Image as ImageIcon, 
    Upload, ShieldCheck, Users, Palette, Type,
    Trash2, UserPlus, AlertTriangle, Loader2, X, LayoutTemplate,
    Sparkles, RefreshCw, Check, MousePointer2, PanelLeft,
    Menu, ChevronDown, ChevronUp, Eye, EyeOff, Edit2, Phone, UserCog, Minus, Plus, ExternalLink, Brush, BoxSelect, Square, Circle, ToggleRight, Layout, Stethoscope, GripVertical, Database, UserPlus2, ShieldAlert,
    Layers,
    Monitor,
    UserCheck
} from 'lucide-react';
import { useToast } from './ToastProvider';
import { db, auth } from '../firebaseConfig';
import { collection, onSnapshot, doc, updateDoc, deleteDoc, setDoc, writeBatch, getDocs, query, where } from 'firebase/firestore';
import useAppStore from '../store/useAppStore';
import { motion, AnimatePresence } from 'framer-motion';

interface SystemSettingsProps {
  settings: SystemSettings;
  onUpdate: (s: SystemSettings) => void;
  lang: 'en' | 'ar';
}

const SystemSettingsComponent: React.FC<SystemSettingsProps> = ({ settings, onUpdate, lang }) => {
  const { showToast } = useToast();
  const allEmployees = useAppStore(state => state.allEmployees);
  const user = useAppStore(state => state.user);
  const isRTL = lang === 'ar';

  const [activeTab, setActiveTab] = useState<'general' | 'branding' | 'menu' | 'security'>('branding');
  const [allUsers, setAllUsers] = useState<UserAccount[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [localSettings, setLocalSettings] = useState<SystemSettings>({ ...settings });
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [isBulkAdding, setIsBulkAdding] = useState(false);

  // Form State for new user
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [defaultRole, setDefaultRole] = useState<UserRole>('Entry');

  useEffect(() => {
    if (user?.role !== 'Admin') return;
    const unsub = onSnapshot(collection(db, "users"), (snapshot) => {
        setAllUsers(snapshot.docs.map(d => ({ ...d.data(), uid: d.id } as UserAccount)));
    });
    return () => unsub();
  }, [user]);

  const handleChange = (field: keyof SystemSettings, value: any) => {
    setLocalSettings(prev => ({ ...prev, [field]: value }));
  };

  const handleSaveAll = () => {
      setIsSavingAll(true);
      onUpdate(localSettings);
      setTimeout(() => {
          setIsSavingAll(false);
          showToast(isRTL ? "✅ تم حفظ الهوية البصرية وتعميمها على النظام" : "✅ Corporate Identity Applied");
      }, 800);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpId) return;

    const emp = allEmployees.find(e => e.id === selectedEmpId);
    if (!emp) return;

    const exists = allUsers.find(u => u.uid === emp.id);
    if (exists) {
        showToast(isRTL ? "⚠️ هذا المستخدم موجود بالفعل في القائمة" : "⚠️ User already exists", "info");
        return;
    }

    setIsSavingAll(true);
    try {
        const newUser: UserAccount = {
            uid: emp.id,
            email: `${emp.id}@qubi.qa`,
            displayName: emp.name,
            role: defaultRole,
            lastLogin: new Date().toISOString(),
            phone: emp.phone || ''
        };
        await setDoc(doc(db, "users", emp.id), newUser);
        showToast(isRTL ? `✅ تم منح ${emp.name} صلاحية الوصول` : `✅ Access granted to ${emp.name}`);
        setShowCreateModal(false);
        setSelectedEmpId('');
    } catch (error) {
        showToast("Error", "error");
    } finally {
        setIsSavingAll(false);
    }
  };

  const handleAddAllEmployees = async () => {
      if (allEmployees.length === 0) return;
      if (!window.confirm(isRTL ? `سيتم إضافة ${allEmployees.length} موظف إلى قائمة المستخدمين بصلاحية (مدخل بيانات). هل أنت متأكد؟` : `Add ${allEmployees.length} employees as users?`)) return;

      setIsBulkAdding(true);
      try {
          const batch = writeBatch(db);
          let count = 0;

          allEmployees.forEach(emp => {
              const userExists = allUsers.some(u => u.uid === emp.id);
              if (!userExists) {
                  const userRef = doc(db, "users", emp.id);
                  const newUser: UserAccount = {
                      uid: emp.id,
                      email: `${emp.id}@qubi.qa`,
                      displayName: emp.name,
                      role: 'Entry',
                      lastLogin: new Date().toISOString(),
                      phone: emp.phone || ''
                  };
                  batch.set(userRef, newUser);
                  count++;
              }
          });

          if (count > 0) {
              await batch.commit();
              showToast(isRTL ? `✅ تمت إضافة ${count} مستخدم جديد بنجاح` : `✅ Added ${count} new users`);
          } else {
              showToast(isRTL ? "ℹ️ جميع الموظفين مضافون مسبقاً" : "ℹ️ All employees already added", "info");
          }
      } catch (error) {
          showToast("Bulk addition failed", "error");
      } finally {
          setIsBulkAdding(false);
      }
  };

  const updateMenuItemVisibility = (groupId: string, itemId: string, isVisible: boolean) => {
    if (!localSettings.sidebarConfig) return;
    const newConfig = localSettings.sidebarConfig.map(group => {
      if (group.id === groupId) {
        return {
          ...group,
          items: group.items.map(item => item.id === itemId ? { ...item, isVisible } : item)
        };
      }
      return group;
    });
    handleChange('sidebarConfig', newConfig);
  };

  const handleDeleteUser = async (uid: string) => {
    if (uid === user?.uid) {
        showToast(isRTL ? "⚠️ لا يمكنك حذف حسابك الخاص" : "⚠️ You cannot delete your own account", "error");
        return;
    }
    if (window.confirm(isRTL ? "هل أنت متأكد من حذف هذا المستخدم؟" : "Delete user?")) {
        try {
            await deleteDoc(doc(db, "users", uid));
            showToast(isRTL ? "✅ تم الحذف" : "✅ Deleted");
        } catch (error) {
            showToast("Error", "error");
        }
    }
  };

  return (
    <div className="space-y-8 animate-fade-in pb-20 font-cairo">
      {/* Dynamic Master Header */}
      <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl p-6 rounded-[40px] shadow-2xl border border-white/20 dark:border-slate-800 flex flex-col md:flex-row justify-between items-center gap-6 sticky top-0 z-40">
        <div className="flex items-center gap-5">
            <div className="w-16 h-16 bg-indigo-600 rounded-[24px] flex items-center justify-center text-white shadow-xl shadow-indigo-500/20 rotate-3">
                <Brush size={32} />
            </div>
            <div>
                <h2 className="text-2xl font-black text-slate-800 dark:text-white">{isRTL ? 'إعدادات النظام والهوية' : 'System & Brand Studio'}</h2>
                <nav className="flex gap-2 mt-2 overflow-x-auto scrollbar-hide pb-1">
                    {[
                      { id: 'general', label: isRTL ? 'معلومات المؤسسة' : 'Company', icon: <Building2 size={12}/> },
                      { id: 'branding', label: isRTL ? 'الهوية البصرية' : 'Branding', icon: <Palette size={12}/> },
                      { id: 'menu', label: isRTL ? 'تخصيص القوائم' : 'Menu', icon: <Menu size={12}/> },
                      { id: 'security', label: isRTL ? 'إدارة الوصول' : 'Security', icon: <ShieldCheck size={12}/> }
                    ].map((tab) => (
                        <button key={tab.id} onClick={() => setActiveTab(tab.id as any)} className={`px-4 py-2 rounded-2xl text-[10px] font-black uppercase transition-all flex items-center gap-2 whitespace-nowrap ${activeTab === tab.id ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                            {tab.icon} {tab.label}
                        </button>
                    ))}
                </nav>
            </div>
        </div>
        <button onClick={handleSaveAll} disabled={isSavingAll} className="bg-indigo-600 hover:bg-indigo-700 text-white px-10 py-4 rounded-[22px] font-black flex items-center gap-3 shadow-2xl shadow-indigo-500/30 active:scale-95 transition-all">
            {isSavingAll ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
            <span>{isRTL ? 'حفظ وتثبيت الإعدادات' : 'Save & Deploy'}</span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'general' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white dark:bg-slate-900 p-10 rounded-[45px] border border-slate-100 dark:border-slate-800 shadow-sm space-y-8">
                <h3 className="font-black text-xl flex items-center gap-3 text-indigo-600"><Building2 size={24}/> {isRTL ? 'بيانات الترويسة الرسمية' : 'Official Headers'}</h3>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-2">إسم المنشأة (عربي)</label>
                    <input type="text" value={localSettings.companyNameAr} onChange={e => handleChange('companyNameAr', e.target.value)} className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-3xl font-black text-lg outline-none" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-2">إسم الفرع / المنفذ</label>
                    <input type="text" value={localSettings.branchNameAr} onChange={e => handleChange('branchNameAr', e.target.value)} className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-3xl font-bold outline-none" />
                  </div>
                </div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-10 rounded-[45px] border border-slate-100 dark:border-slate-800 shadow-sm space-y-8">
                <h3 className="font-black text-xl flex items-center gap-3 text-indigo-600"><UserCog size={24}/> {isRTL ? 'إمضاءات النظام' : 'System Signatures'}</h3>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-2">إسم المشرف الافتراضي</label>
                    <input type="text" value={localSettings.defaultManagerName} onChange={e => handleChange('defaultManagerName', e.target.value)} className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-3xl font-black text-lg outline-none" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-2">المسمى الوظيفي للمشرف</label>
                    <input type="text" value={localSettings.defaultManagerRole} onChange={e => handleChange('defaultManagerRole', e.target.value)} className="w-full px-6 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-3xl font-bold outline-none" />
                  </div>
                </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'branding' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-1 bg-white dark:bg-slate-900 p-10 rounded-[50px] border border-slate-100 dark:border-slate-800 shadow-xl space-y-8 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-10 opacity-5 pointer-events-none"><ImageIcon size={120} /></div>
                    <h3 className="font-black text-xl flex items-center gap-3 text-indigo-600"><ImageIcon size={24}/> {isRTL ? 'شعار النظام' : 'System Logo'}</h3>
                    <div className="flex flex-col items-center gap-8">
                        <div className="w-56 h-56 bg-slate-50 dark:bg-slate-800 border-4 border-dashed border-slate-200 dark:border-slate-700 rounded-[40px] flex items-center justify-center relative overflow-hidden group hover:border-indigo-500 transition-all shadow-inner">
                            {localSettings.logoUrl ? (
                                <img src={localSettings.logoUrl} className="max-w-[80%] max-h-[80%] object-contain" />
                            ) : (
                                <div className="text-slate-300 flex flex-col items-center gap-3">
                                    <Upload size={48} className="animate-bounce" />
                                    <span className="text-xs font-black uppercase tracking-widest">Upload Master Logo</span>
                                </div>
                            )}
                            <input type="file" accept="image/*" onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                    const reader = new FileReader();
                                    reader.onloadend = () => handleChange('logoUrl', reader.result as string);
                                    reader.readAsDataURL(file);
                                }
                            }} className="absolute inset-0 opacity-0 cursor-pointer z-10" />
                            {localSettings.logoUrl && (
                                <button onClick={() => handleChange('logoUrl', '')} className="absolute top-4 right-4 p-2 bg-rose-500 text-white rounded-xl shadow-lg opacity-0 group-hover:opacity-100 transition-all z-20">
                                    <X size={16} />
                                </button>
                            )}
                        </div>
                        <div className="w-full space-y-3 px-4">
                            <div className="flex justify-between items-center text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                <span>حجم العرض</span>
                                <span className="text-indigo-600">{localSettings.logoSize}px</span>
                            </div>
                            <input type="range" min="40" max="400" value={localSettings.logoSize} onChange={e => handleChange('logoSize', parseInt(e.target.value))} className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
                        </div>
                    </div>
                </div>

                <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-10 rounded-[50px] border border-slate-100 dark:border-slate-800 shadow-xl space-y-8">
                    <h3 className="font-black text-xl flex items-center gap-3 text-indigo-600"><Palette size={24}/> {isRTL ? 'لوحة الألوان المتقدمة' : 'Extended Palette'}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-[30px] border border-slate-100 dark:border-slate-800 space-y-4">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block">اللون الرئيسي (Primary)</label>
                            <div className="flex items-center gap-4">
                                <input type="color" value={localSettings.primaryColor} onChange={e => handleChange('primaryColor', e.target.value)} className="w-14 h-14 rounded-2xl cursor-pointer border-none bg-transparent" />
                                <span className="font-mono font-black text-slate-700 dark:text-slate-300 text-lg uppercase">{localSettings.primaryColor}</span>
                            </div>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-[30px] border border-slate-100 dark:border-slate-800 space-y-4">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block">لون القائمة الجانبية</label>
                            <div className="flex items-center gap-4">
                                <input type="color" value={localSettings.sidebarColor || '#0f172a'} onChange={e => handleChange('sidebarColor', e.target.value)} className="w-14 h-14 rounded-2xl cursor-pointer border-none bg-transparent" />
                                <span className="font-mono font-black text-slate-700 dark:text-slate-300 text-lg uppercase">{localSettings.sidebarColor || '#0F172A'}</span>
                            </div>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-[30px] border border-slate-100 dark:border-slate-800 space-y-4">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block">خلفية النظام الرئيسية</label>
                            <div className="flex items-center gap-4">
                                <input type="color" value={localSettings.mainBackgroundColor || '#f8fafc'} onChange={e => handleChange('mainBackgroundColor', e.target.value)} className="w-14 h-14 rounded-2xl cursor-pointer border-none bg-transparent" />
                                <span className="font-mono font-black text-slate-700 dark:text-slate-300 text-lg uppercase">{localSettings.mainBackgroundColor || '#F8FAFC'}</span>
                            </div>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-[30px] border border-slate-100 dark:border-slate-800 space-y-4">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block">لون الخط العالمي</label>
                            <div className="flex items-center gap-4">
                                <input type="color" value={localSettings.globalTextColor || '#0f172a'} onChange={e => handleChange('globalTextColor', e.target.value)} className="w-14 h-14 rounded-2xl cursor-pointer border-none bg-transparent" />
                                <span className="font-mono font-black text-slate-700 dark:text-slate-300 text-lg uppercase">{localSettings.globalTextColor || '#0F172A'}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="bg-white dark:bg-slate-900 p-10 rounded-[50px] border border-slate-100 dark:border-slate-800 shadow-xl space-y-8">
                    <h3 className="font-black text-xl flex items-center gap-3 text-indigo-600"><Type size={24}/> {isRTL ? 'الخطوط والمقاييس' : 'Typography & Scaling'}</h3>
                    <div className="space-y-8">
                        <div className="space-y-4">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block px-2">نوع الخط العربي (Font Family)</label>
                            <div className="grid grid-cols-2 gap-3">
                                {[
                                    { name: 'PT Bold Heading', family: "'PT Bold Heading', sans-serif" },
                                    { name: 'Cairo', family: "'Cairo', sans-serif" },
                                    { name: 'Tajawal', family: "'Tajawal', sans-serif" },
                                    { name: 'Amiri', family: "'Amiri', serif" },
                                    { name: 'Almarai', family: "'Almarai', sans-serif" }
                                ].map(font => (
                                    <button 
                                        key={font.name} 
                                        onClick={() => handleChange('fontFamily', font.family)}
                                        className={`p-4 rounded-2xl border-2 transition-all text-center ${localSettings.fontFamily === font.family ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' : 'border-slate-100 dark:border-slate-800 hover:border-indigo-200'}`}
                                        style={{ fontFamily: font.family }}
                                    >
                                        <span className="font-black text-lg block mb-1">{font.name}</span>
                                        <span className="text-[10px] opacity-50 uppercase">المكتب الموحد 2025</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-4">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block px-2">حجم الخط الكلي للنظام</label>
                            <div className="flex items-center gap-5 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-3xl border border-slate-100 dark:border-slate-800">
                                <button onClick={() => handleChange('globalFontScale', Math.max(0.6, localSettings.globalFontScale - 0.1))} className="w-12 h-12 bg-white dark:bg-slate-900 rounded-2xl flex items-center justify-center shadow-sm text-indigo-600"><Minus size={20}/></button>
                                <div className="flex-1 text-center font-black text-2xl font-sans">{Math.round(localSettings.globalFontScale * 100)}%</div>
                                <button onClick={() => handleChange('globalFontScale', Math.min(1.8, localSettings.globalFontScale + 0.1))} className="w-12 h-12 bg-white dark:bg-slate-900 rounded-2xl flex items-center justify-center shadow-sm text-indigo-600"><Plus size={20}/></button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-10 rounded-[50px] border border-slate-100 dark:border-slate-800 shadow-xl space-y-8">
                    <h3 className="font-black text-xl flex items-center gap-3 text-indigo-600"><BoxSelect size={24}/> {isRTL ? 'هندسة الواجهة' : 'Interface Shaping'}</h3>
                    <div className="space-y-8">
                        <div className="space-y-4">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block px-2">درجة انحناء العناصر (Radius)</label>
                            <div className="flex bg-slate-100 dark:bg-slate-800 p-1.5 rounded-[22px] gap-1">
                                {[
                                    { id: 'none', label: isRTL ? 'حاد' : 'None', icon: <Square size={12}/> },
                                    { id: 'sm', label: '8px', icon: <BoxSelect size={12}/> },
                                    { id: 'md', label: '16px', icon: <BoxSelect size={14}/> },
                                    { id: 'lg', label: '24px', icon: <Circle size={12}/> },
                                    { id: 'full', label: isRTL ? 'دائري' : 'Full', icon: <Circle size={16}/> }
                                ].map(r => (
                                    <button 
                                        key={r.id} 
                                        onClick={() => handleChange('borderRadius', r.id)}
                                        className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase flex flex-col items-center gap-1 transition-all ${localSettings.borderRadius === r.id ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-600'}`}
                                    >
                                        {r.icon} {r.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="space-y-4">
                            <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest block px-2">شفافية حدود الجداول والقوائم</label>
                            <div className="space-y-2">
                                <div className="flex justify-between text-[10px] font-black text-indigo-500">
                                    <span>نقي جداً</span>
                                    <span>{Math.round(localSettings.tableBorderOpacity * 100)}%</span>
                                    <span>صلب</span>
                                </div>
                                <input type="range" min="0" max="1" step="0.05" value={localSettings.tableBorderOpacity} onChange={e => handleChange('tableBorderOpacity', parseFloat(e.target.value))} className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'menu' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="bg-white dark:bg-slate-900 p-10 rounded-[50px] border border-slate-100 dark:border-slate-800 shadow-xl">
               <h3 className="font-black text-xl flex items-center gap-3 text-indigo-600 mb-10"><Menu size={24}/> {isRTL ? 'تخصيص بنية القائمة الجانبية' : 'Sidebar Architecture'}</h3>
               <div className="space-y-12">
                    {localSettings.sidebarConfig?.map((group) => (
                      <div key={group.id} className="space-y-6">
                        <div className="flex items-center gap-4 px-6 border-r-8 border-indigo-600 bg-indigo-50/50 dark:bg-indigo-900/20 py-4 rounded-l-3xl">
                          <span className="font-black text-indigo-900 dark:text-indigo-400 uppercase text-xs tracking-[0.2em]">{isRTL ? group.titleAr : group.titleEn}</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                          {group.items.map(item => (
                            <div key={item.id} className="flex items-center justify-between p-5 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-3xl shadow-sm transition-all hover:border-indigo-300 hover:shadow-md group">
                               <div className="flex items-center gap-4">
                                  <div className="text-slate-400 group-hover:text-indigo-500 transition-colors"><Monitor size={18}/></div>
                                  <span className="font-black text-sm text-slate-700 dark:text-slate-200">{isRTL ? item.labelAr : item.labelEn}</span>
                               </div>
                               <button 
                                onClick={() => updateMenuItemVisibility(group.id, item.id, !item.isVisible)}
                                className={`p-3 rounded-2xl transition-all ${item.isVisible ? 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100 shadow-sm' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
                               >
                                 {item.isVisible ? <Eye size={20}/> : <EyeOff size={20}/>}
                               </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
               </div>
          </motion.div>
        )}

        {activeTab === 'security' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-[50px] border border-slate-100 dark:border-slate-800 shadow-2xl overflow-hidden">
                <div className="p-8 bg-slate-950 text-white flex justify-between items-center flex-wrap gap-4">
                    <div className="flex items-center gap-5">
                        <div className="w-14 h-14 bg-white/10 rounded-[20px] flex items-center justify-center border border-white/10"><ShieldCheck size={32} className="text-indigo-400" /></div>
                        <div>
                            <h3 className="text-xl font-black">{isRTL ? 'إدارة حسابات الدخول' : 'Access Control'}</h3>
                            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">{allUsers.length} Licensed Accounts</p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={handleAddAllEmployees} disabled={isBulkAdding} className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-2xl font-black text-xs flex items-center gap-3 shadow-xl transition-all active:scale-95 disabled:opacity-50">
                            {isBulkAdding ? <Loader2 className="animate-spin" size={18} /> : <UserCheck size={18} />}
                            {isRTL ? 'إضافة الكل كمدخل بيانات' : 'Add All as Data Entry'}
                        </button>
                        <button onClick={() => setShowCreateModal(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 rounded-2xl font-black text-xs flex items-center gap-3 shadow-xl transition-all active:scale-95">
                            <Plus size={18} /> {isRTL ? 'إضافة مستخدم' : 'Create User'}
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500 font-black uppercase text-[10px] tracking-widest border-b">
                            <tr>
                                <th className="p-8 text-right">{isRTL ? 'الهوية' : 'Identity'}</th>
                                <th className="p-8 text-center">{isRTL ? 'الصلاحية' : 'Role'}</th>
                                <th className="p-8 text-center"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                            {allUsers.map(u => (
                                <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors group">
                                    <td className="p-8">
                                        <div className="flex items-center gap-5">
                                            <div className="w-14 h-14 rounded-[20px] bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 flex items-center justify-center font-black text-xl shadow-inner">
                                                {u.displayName?.charAt(0)}
                                            </div>
                                            <div>
                                                <p className="font-black text-lg text-slate-800 dark:text-white">{u.displayName}</p>
                                                <p className="text-[12px] font-mono text-slate-400">{u.email}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="p-8 text-center">
                                        <select 
                                            value={u.role} 
                                            onChange={e => updateDoc(doc(db, "users", u.uid), { role: e.target.value })}
                                            className={`px-6 py-2.5 rounded-2xl text-[10px] font-black border-2 outline-none transition-all cursor-pointer ${u.role === 'Admin' ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-indigo-50 text-indigo-600 border-indigo-100'}`}
                                        >
                                            <option value="Admin">System Admin</option>
                                            <option value="HR">Human Resources</option>
                                            <option value="Finance">Financial Audit</option>
                                            <option value="Entry">Data Entry</option>
                                        </select>
                                    </td>
                                    <td className="p-8 text-center">
                                        <button 
                                            onClick={() => handleDeleteUser(u.uid)}
                                            className="p-4 bg-rose-50 dark:bg-rose-900/10 text-rose-300 group-hover:text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded-2xl transition-all active:scale-95 shadow-sm"
                                        >
                                            <Trash2 size={22} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
            <div className="lg:col-span-1">
                <div className="bg-slate-900 border border-slate-800 p-10 rounded-[50px] shadow-2xl space-y-6 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-10 opacity-5"><ShieldAlert size={100} className="text-amber-500" /></div>
                    <div className="flex items-center gap-4 text-amber-500 mb-6">
                        <ShieldAlert size={40} />
                        <h4 className="font-black text-2xl">{isRTL ? 'بروتوكول الأمان' : 'Auth Protocol'}</h4>
                    </div>
                    <div className="space-y-4 relative z-10">
                        <div className="p-5 bg-white/5 rounded-3xl border border-white/5 font-bold text-sm text-slate-400 leading-relaxed italic">
                            "تعديل الصلاحيات يتم بشكل لحظي على كافة الأجهزة المتصلة بالنظام سحابياً لضمان سلامة العمليات."
                        </div>
                        <div className="pt-6 border-t border-white/5 space-y-4">
                            <div className="flex justify-between items-center"><span className="text-[10px] font-black text-slate-500 uppercase">Cloud Sync</span><span className="text-[10px] font-black text-emerald-500">ENCRYPTED</span></div>
                            <div className="flex justify-between items-center"><span className="text-[10px] font-black text-slate-500 uppercase">Latency</span><span className="text-[10px] font-black text-emerald-500">~150ms</span></div>
                        </div>
                    </div>
                </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modern Modal for User Creation */}
      {showCreateModal && (
          <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl z-[2000] flex items-center justify-center p-6">
              <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[50px] shadow-2xl animate-in zoom-in-95 overflow-hidden border border-white/10">
                  <div className="p-10 bg-slate-950 text-white flex justify-between items-center">
                      <div className="flex items-center gap-4">
                          <UserPlus2 size={32} className="text-indigo-400" />
                          <h3 className="font-black text-2xl">إنشاء حساب وصول</h3>
                      </div>
                      <button onClick={() => setShowCreateModal(false)} className="p-3 hover:bg-white/10 rounded-full transition-all"><X size={24}/></button>
                  </div>
                  <form onSubmit={handleCreateUser} className="p-10 space-y-8">
                      <div className="space-y-2">
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-2">اختيار الموظف من الدليل</label>
                          <select 
                            value={selectedEmpId}
                            onChange={(e) => setSelectedEmpId(e.target.value)}
                            className="w-full px-6 py-5 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-[28px] font-black text-lg outline-none appearance-none cursor-pointer"
                            required
                          >
                              <option value="">-- اضغط للاختيار --</option>
                              {allEmployees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                          </select>
                      </div>
                      <div className="space-y-2">
                          <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-2">مستوى الصلاحية</label>
                          <select 
                            value={defaultRole}
                            onChange={(e) => setDefaultRole(e.target.value as UserRole)}
                            className="w-full px-6 py-5 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-[28px] font-black text-lg outline-none appearance-none cursor-pointer"
                          >
                              <option value="Entry">مدخل بيانات (Entry)</option>
                              <option value="Finance">مدقق مالي (Finance)</option>
                              <option value="HR">موارد بشرية (HR)</option>
                              <option value="Admin">مدير نظام (Admin)</option>
                          </select>
                      </div>
                      <button type="submit" disabled={isSavingAll} className="w-full py-6 bg-indigo-600 hover:bg-indigo-700 text-white rounded-[28px] font-black text-xl shadow-2xl shadow-indigo-500/30 flex items-center justify-center gap-4 active:scale-95 transition-all disabled:opacity-50">
                          {isSavingAll ? <Loader2 className="animate-spin" /> : <Check size={28}/>}
                          <span>تفعيل الحساب سحابياً</span>
                      </button>
                  </form>
              </div>
          </div>
      )}
    </div>
  );
};

export default SystemSettingsComponent;
