
import React, { useState, useMemo, useEffect } from 'react';
import { Employee, SystemSettings, AttendanceRecord, AttendanceStatus } from '../types';
import { 
  Trash2, Edit, User, Users, MessageCircle, Phone, 
  Search, UserPlus, X, ShieldCheck, Sparkles, Loader2, Video, Database, RefreshCw, Shield
} from 'lucide-react';
import { translations } from '../utils/translations';
import { useToast } from './ToastProvider';
import { GoogleGenAI } from "@google/genai";
import useAppStore from '../store/useAppStore';
import { isQuotaError } from '../services/geminiService';

interface EmployeeListProps {
  employees: Employee[];
  records: AttendanceRecord[];
  dateRange: { from: string, to: string };
  onAddEmployee: (emp: Employee) => Promise<void> | void;
  onEditEmployee: (emp: Employee) => Promise<void> | void;
  onRemoveEmployee: (id: string) => Promise<void> | void;
  lang: 'en' | 'ar';
  systemSettings: SystemSettings;
  setActiveTab?: (tab: string) => void;
  setInitialFormData?: (data: any) => void;
}

const EmployeeList: React.FC<EmployeeListProps> = ({ 
  employees = [], // Default to empty array
  records, dateRange, onAddEmployee, onEditEmployee, onRemoveEmployee, 
  lang, systemSettings, setActiveTab, setInitialFormData 
}) => {
  const t = translations[lang].employees;
  const tDash = translations[lang].dashboard;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  const seedDefaultData = useAppStore(state => state.seedDefaultData);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('ALL');
  const [showForm, setShowForm] = useState(false);
  const [viewingEmployee, setViewingEmployee] = useState<Employee | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isGeneratingBio, setIsGeneratingBio] = useState(false);
  const [aiBio, setAiBio] = useState<string | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);

  const [formData, setFormData] = useState<Partial<Employee>>({
    name: '', role: '', department: '', phone: '', isFixed: false
  });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<Employee | null>(null);

  const handleManualRefresh = async () => {
    setIsSeeding(true);
    try {
        await seedDefaultData();
        showToast(isRTL ? "✅ تمت استعادة وتحديث قائمة الـ 42 موظفاً بنجاح" : "✅ 42 Employees restored & updated");
    } finally {
        setIsSeeding(false);
    }
  };

  const employeeStats = useMemo(() => {
    if (!viewingEmployee || !records) return null;
    
    const empRecords = records.filter(r => 
        r.employeeId === viewingEmployee.id && 
        r.date >= dateRange.from && 
        r.date <= dateRange.to
    );

    return {
        present: empRecords.filter(r => r.status === AttendanceStatus.PRESENT).length,
        absent: empRecords.filter(r => r.status === AttendanceStatus.DEDUCTION).length,
        casual: empRecords.filter(r => r.status === AttendanceStatus.CASUAL).length,
        sick: empRecords.filter(r => r.status === AttendanceStatus.SICK).length,
        vacation: empRecords.filter(r => r.status === AttendanceStatus.VACATION).length,
        late: empRecords.filter(r => r.status === AttendanceStatus.LATE).length,
        total: empRecords.length
    };
  }, [viewingEmployee, records, dateRange]);

  const stats = useMemo(() => {
    const safeEmployees = Array.isArray(employees) ? employees : [];
    const depts = Array.from(new Set(safeEmployees.map(e => e?.department || 'General')));
    return { total: safeEmployees.length, deptsCount: depts.length, uniqueDepts: depts };
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    if (!Array.isArray(employees)) return [];
    
    return employees.filter(emp => {
        if (!emp) return false; 
        
        const name = emp.name ? emp.name.toLowerCase() : '';
        const role = emp.role ? emp.role.toLowerCase() : '';
        const phone = emp.phone ? emp.phone.toString() : '';
        const department = emp.department || 'General';
        
        const term = searchTerm.toLowerCase().trim();

        const matchesSearch = name.includes(term) || phone.includes(term) || role.includes(term);
        const matchesDept = selectedDept === 'ALL' || department === selectedDept;
        
        return matchesSearch && matchesDept;
    });
  }, [employees, searchTerm, selectedDept]);

  const getMaleAvatarUrl = (name: string) => {
    const safeName = name || 'User';
    const maleParams = "topType=shortHair,shaggy,shaggyMullet,shortCurly,shortFlat,shortRound,shortWaved,sides,theCaesar,theCaesarWithSidePart,bald&facialHairProbability=100&facialHairType=beardLight,beardMajestic,beardMedium,moustacheFancy,moustacheMagnum&accessoriesType=none&clotheType=shirtCrewNeck,graphicShirt";
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(safeName)}&${maleParams}`;
  };

  const handleWhatsApp = (e: React.MouseEvent, phone?: string) => {
    if (e && typeof e.stopPropagation === 'function') {
        e.stopPropagation();
    }
    
    const cleanPhone = phone ? phone.replace(/\D/g, '') : '';
    
    // Updated validation to support international numbers (min 7 digits to cover most countries)
    if (!cleanPhone || cleanPhone.length < 7) {
      showToast(isRTL ? '⚠️ يرجى تحديث رقم الجوال بالكامل أولاً عبر "تعديل"' : '⚠️ Please update phone number first', 'info');
      return;
    }
    
    window.open(`https://wa.me/${cleanPhone}`, '_blank');
  };

  const handleGenerateBio = async (emp: Employee) => {
    setIsGeneratingBio(true);
    setAiBio(null);

    const generateLocalBio = () => {
      return isRTL
        ? `الأستاذ/ة ${emp.name}، يشغل منصب ${emp.role} في قسم ${emp.department} لدى المكتب الموحد القطري للتأمين. يتميز بخبرة وكفاءة عالية في إدارة العمليات اليومية وتقديم أرقى مستويات الخدمة التأمينية مع الالتزام التام بالمعايير المهنية.`
        : `${emp.name} serves as ${emp.role} in the ${emp.department} department at the Unified Qatari Insurance Bureau. Known for high efficiency in managing operations and delivering top-tier insurance services.`;
    };

    try {
        const ai = new GoogleGenAI({});
        const prompt = `Write a professional one-paragraph business bio for ${emp.name}, ${emp.role} at Unified Qatari Insurance Bureau. Language: ${isRTL ? 'Arabic' : 'English'}`;
        const response = await ai.models.generateContent({ model: 'gemini-3.7-flash', contents: prompt });
        setAiBio(response.text || generateLocalBio());
    } catch (e: any) {
        setAiBio(generateLocalBio());
    } finally { 
        setIsGeneratingBio(false); 
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.name && formData.role && formData.department) {
      const payload: Employee = {
          id: editingId || Date.now().toString(),
          name: formData.name!,
          role: formData.role!,
          department: formData.department!,
          phone: formData.phone || '', // Allow empty or custom international numbers
          joinDate: formData.joinDate || new Date().toISOString().split('T')[0],
          avatarUrl: formData.avatarUrl || getMaleAvatarUrl(formData.name!),
          isFixed: formData.isFixed || false
      };

      if (editingId) {
         await onEditEmployee(payload);
         showToast(isRTL ? 'تم تحديث البيانات' : 'Employee updated');
      } else {
         await onAddEmployee(payload);
         showToast(isRTL ? 'تم إضافة الموظف' : 'Employee added');
      }
      setShowForm(false);
      setEditingId(null);
      setFormData({ name: '', role: '', department: '', phone: '', isFixed: false });
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 relative" dir={isRTL ? 'rtl' : 'ltr'}>
      
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 print:hidden">
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">الأقسام النشطة</p>
                <h3 className="text-4xl font-black text-orange-500 font-sans">{stats.deptsCount}</h3>
            </div>
            <div className="w-14 h-14 bg-orange-50 dark:bg-orange-900/20 rounded-2xl flex items-center justify-center text-orange-500"><Users size={28} /></div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">إجمالي الموظفين</p>
                <h3 className="text-4xl font-black text-indigo-600 font-sans">{stats.total}</h3>
            </div>
            <div className="w-14 h-14 bg-indigo-50 dark:bg-indigo-900/20 rounded-2xl flex items-center justify-center text-indigo-500"><ShieldCheck size={28} /></div>
        </div>
        
        <div className="md:col-span-2 bg-gradient-to-r from-indigo-600 to-violet-700 p-8 rounded-[32px] shadow-lg text-white flex flex-col justify-center relative overflow-hidden">
            <div className="relative z-10 flex justify-between items-center w-full">
                <div>
                    <h2 className="text-2xl font-black mb-2 flex items-center gap-3"><Users size={28} /> {t.title}</h2>
                    <p className="text-indigo-100 text-sm font-medium opacity-90">{t.subtitle}</p>
                </div>
                <button 
                  onClick={handleManualRefresh} 
                  disabled={isSeeding}
                  className="bg-white/10 hover:bg-white/20 p-3 rounded-2xl transition-all border border-white/10 backdrop-blur-md flex items-center gap-2 group"
                  title={isRTL ? "استعادة قائمة الـ 42" : "Restore 42 List"}
                >
                    <span className="text-[10px] font-black opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">{isRTL ? 'استعادة الدليل' : 'Restore'}</span>
                    {isSeeding ? <Loader2 size={24} className="animate-spin" /> : <RefreshCw size={24} />}
                </button>
            </div>
            <Users size={180} className="absolute -right-10 -bottom-10 text-white opacity-5" />
        </div>
      </div>

      {/* Filters & Actions */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-[32px] shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col xl:flex-row justify-between items-center gap-4 print:hidden sticky top-4 z-30">
        <div className="flex items-center gap-3 w-full xl:w-auto">
            <button 
                onClick={() => { setEditingId(null); setFormData({ name: '', role: 'موظف إصدار', department: 'تأمين', isFixed: true }); setShowForm(true); }} 
                className="bg-indigo-600 hover:bg-indigo-700 text-white p-3.5 rounded-2xl shadow-lg shadow-indigo-500/20 transition-all active:scale-95 shrink-0"
            >
                <UserPlus size={20} />
            </button>
            <div className="relative flex-1 xl:w-96">
                <Search className={`absolute top-1/2 -translate-y-1/2 text-slate-400 ${isRTL ? 'right-4' : 'left-4'}`} size={20} />
                <input 
                    type="text" 
                    placeholder={isRTL ? 'بحث بالاسم، الرقم، الوظيفة...' : 'Search by name, id, role...'} 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className={`w-full py-3.5 bg-slate-100 dark:bg-slate-800 border-none rounded-2xl font-bold text-sm outline-none focus:ring-2 focus:ring-indigo-500 ${isRTL ? 'pr-12 pl-4' : 'pl-12 pr-4'}`}
                />
            </div>
        </div>
        
        <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto overflow-x-auto scrollbar-hide pb-1 xl:pb-0">
            <button onClick={() => setSelectedDept('ALL')} className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap ${selectedDept === 'ALL' ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'}`}>{isRTL ? 'الكل' : 'All'}</button>
            {stats.uniqueDepts.map(dept => (
                <button key={dept} onClick={() => setSelectedDept(dept)} className={`px-5 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap ${selectedDept === dept ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'}`}>{dept}</button>
            ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredEmployees.length > 0 ? filteredEmployees.map(emp => (
            <div key={emp.id} onClick={() => setViewingEmployee(emp)} className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer group relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50 dark:bg-indigo-900/10 rounded-bl-[100px] -mr-4 -mt-4 transition-transform group-hover:scale-150 duration-700"></div>
                
                <div className="flex items-center gap-5 mb-6 relative z-10">
                    <div className="relative">
                        <img src={emp.avatarUrl || getMaleAvatarUrl(emp.name)} alt="" className="w-16 h-16 rounded-2xl bg-slate-100 object-cover shadow-md border-2 border-white dark:border-slate-700" />
                        <div className={`absolute -bottom-2 -right-2 p-1 rounded-full border-2 border-white dark:border-slate-900 ${emp.isFixed ? 'bg-blue-500 text-white' : 'bg-emerald-500 text-white'}`}>
                            {emp.isFixed ? <ShieldCheck size={12} /> : <div className="w-3 h-3 bg-white rounded-full"></div>}
                        </div>
                    </div>
                    <div className="min-w-0">
                        <h3 className="font-black text-lg text-slate-800 dark:text-white truncate">{emp.name}</h3>
                        <p className="text-xs font-bold text-slate-400 mt-1 truncate">{emp.role}</p>
                        <span className="inline-block mt-2 px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-[10px] font-black text-indigo-600 truncate max-w-full">{emp.department}</span>
                    </div>
                </div>
                
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between relative z-10">
                    <span className="text-[10px] font-bold text-slate-400 font-mono">ID: {emp.id}</span>
                    <div className="flex gap-1">
                        <button onClick={(e) => { e.stopPropagation(); window.open('https://meet.google.com/new', '_blank'); }} className="p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors hover:text-indigo-600"><Video size={16}/></button>
                        <button onClick={(e) => handleWhatsApp(e, emp.phone)} className={`p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors hover:text-emerald-500 ${(!emp.phone || emp.phone.length < 7) ? 'opacity-30 cursor-not-allowed' : ''}`}><MessageCircle size={16}/></button>
                        <button onClick={(e) => {e.stopPropagation(); setEditingId(emp.id); setFormData({name: emp.name, role: emp.role, department: emp.department, phone: emp.phone, isFixed: emp.isFixed}); setShowForm(true);}} className="p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors hover:text-blue-500"><Edit size={16}/></button>
                        {!emp.isFixed && <button onClick={(e) => {e.stopPropagation(); setShowDeleteConfirm(emp)}} className="p-2 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-xl transition-colors hover:text-rose-500"><Trash2 size={16}/></button>}
                    </div>
                </div>
            </div>
        )) : (
            <div className="col-span-full flex flex-col items-center justify-center py-20 text-slate-400">
                <Users size={64} className="opacity-20 mb-4" />
                <p className="font-bold text-lg">{isRTL ? 'لا يوجد موظفين مطابقين للبحث' : 'No employees found matching criteria'}</p>
                <button onClick={handleManualRefresh} className="mt-4 text-indigo-500 font-black flex items-center gap-2 hover:underline"><RefreshCw size={16} /> استعادة الدليل الافتراضي</button>
            </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
           <div className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-[40px] overflow-hidden animate-in zoom-in-95 shadow-2xl border border-slate-200 dark:border-slate-800">
              <div className="bg-slate-900 p-8 text-white flex justify-between items-center">
                  <div className="flex items-center gap-3">
                      <UserPlus size={24} className="text-indigo-400" />
                      <h3 className="font-black text-2xl">{editingId ? t.editTitle : t.newTitle}</h3>
                  </div>
                  <button onClick={() => setShowForm(false)} className="p-2 hover:bg-white/10 rounded-full transition-all"><X size={24} /></button>
              </div>
              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                  <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">{t.namePlaceholder}</label>
                      <input type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-2xl outline-none font-black text-lg text-slate-800 dark:text-white transition-all" required placeholder="الاسم الكامل" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">{t.rolePlaceholder}</label>
                          <input type="text" value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-2xl outline-none font-bold text-sm text-slate-800 dark:text-white transition-all" required placeholder="المسمى الوظيفي" />
                      </div>
                      <div className="space-y-2">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1">{t.deptPlaceholder}</label>
                          <input type="text" value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-2xl outline-none font-bold text-sm text-slate-800 dark:text-white transition-all" required placeholder="القسم" />
                      </div>
                  </div>
                  <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-1 flex justify-between items-center">
                        <span>{t.phonePlaceholder}</span>
                        <span className="text-amber-500 normal-case text-[9px] bg-amber-50 px-2 py-0.5 rounded-full" dir="ltr">Ex: +974, +20, +249</span>
                      </label>
                      <input type="text" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-2xl outline-none font-black font-sans text-lg text-slate-800 dark:text-white transition-all" placeholder="+974..." dir="ltr" />
                  </div>

                  {/* isFixed Toggle */}
                  <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                        <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-xl ${formData.isFixed ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-200 text-slate-500'}`}>
                                <Shield size={20} />
                            </div>
                            <div>
                                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{isRTL ? 'تثبيت الموظف (System Shield)' : 'Permanent Employee'}</p>
                                <p className="text-[10px] text-slate-400">{isRTL ? 'حماية الملف من الحذف التلقائي' : 'Protect profile from auto-deletion'}</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setFormData({...formData, isFixed: !formData.isFixed})}
                            className={`w-12 h-6 rounded-full transition-colors relative ${formData.isFixed ? 'bg-indigo-600' : 'bg-slate-300'}`}
                        >
                            <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all shadow-sm ${formData.isFixed ? (isRTL ? 'left-1' : 'right-1') : (isRTL ? 'right-1' : 'left-1')}`}></div>
                        </button>
                  </div>

                  <div className="flex gap-4 pt-4">
                      <button type="button" onClick={() => setShowForm(false)} className="flex-1 py-4 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-2xl font-black transition-colors">{t.cancel}</button>
                      <button type="submit" className="flex-[2] py-4 bg-indigo-600 text-white font-black rounded-2xl shadow-xl shadow-indigo-200">حفظ الموظف</button>
                  </div>
              </form>
           </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[2000] flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-[40px] p-8 text-center shadow-2xl animate-in zoom-in-95 border border-slate-200 dark:border-slate-800">
                <div className="w-20 h-20 bg-rose-100 text-rose-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-inner">
                    <Trash2 size={36} />
                </div>
                <h3 className="text-2xl font-black text-slate-800 dark:text-white mb-2">{t.deleteModal.title}</h3>
                <p className="text-slate-500 font-medium mb-8 text-sm">{t.deleteModal.text1} <span className="text-slate-800 dark:text-white font-black block mt-1">"{showDeleteConfirm.name}"</span></p>
                <div className="flex gap-3">
                    <button onClick={() => setShowDeleteConfirm(null)} className="flex-1 py-4 text-slate-600 bg-slate-100 rounded-2xl font-black hover:bg-slate-200 transition-colors">{t.cancel}</button>
                    <button onClick={async () => { await onRemoveEmployee(showDeleteConfirm.id); setShowDeleteConfirm(null); showToast(isRTL ? 'تم الحذف' : 'Deleted'); }} className="flex-1 py-4 text-white bg-rose-600 hover:bg-rose-700 rounded-2xl font-black shadow-lg shadow-rose-200 transition-all">{t.deleteModal.confirm}</button>
                </div>
            </div>
        </div>
      )}

      {/* Detailed View Modal */}
      {viewingEmployee && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl z-[2000] flex items-center justify-center p-4" onClick={() => setViewingEmployee(null)}>
            <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-[48px] overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 animate-in slide-in-from-bottom-10" onClick={e => e.stopPropagation()}>
                <div className="relative h-48 bg-slate-900 overflow-hidden">
                    <div className="absolute top-0 right-0 w-full h-full bg-gradient-to-br from-indigo-600/20 to-purple-600/20"></div>
                    <div className="absolute -bottom-16 -right-16 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl"></div>
                    <button onClick={() => setViewingEmployee(null)} className="absolute top-6 right-6 p-3 bg-white/10 hover:bg-white/20 text-white rounded-full backdrop-blur-md transition-all"><X size={20} /></button>
                </div>
                <div className="px-10 pb-10 relative">
                    <div className="flex justify-between items-end -mt-16 mb-8">
                        <div className="relative">
                            <img src={viewingEmployee.avatarUrl || getMaleAvatarUrl(viewingEmployee.name)} className="w-32 h-32 rounded-[32px] border-[6px] border-white dark:border-slate-900 bg-slate-100 object-cover shadow-2xl" />
                            {viewingEmployee.isFixed && <div className="absolute -bottom-2 -right-2 bg-blue-600 text-white p-2 rounded-xl border-4 border-white dark:border-slate-900 shadow-sm"><ShieldCheck size={20}/></div>}
                        </div>
                        <div className="flex gap-3 mb-2">
                            <button onClick={(e) => handleWhatsApp(e, viewingEmployee.phone)} className="px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2 active:scale-95">
                                <MessageCircle size={18} /> WhatsApp
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); window.open('https://meet.google.com/new', '_blank'); }} className="px-6 py-3 bg-indigo-500 hover:bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-indigo-500/20 transition-all flex items-center gap-2 active:scale-95">
                                <Video size={18} /> Meet
                            </button>
                        </div>
                    </div>
                    
                    <div className="space-y-8">
                        <div>
                            <h2 className="text-4xl font-black text-slate-800 dark:text-white mb-2">{viewingEmployee.name}</h2>
                            <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{viewingEmployee.role} <span className="text-slate-300 mx-2">•</span> {viewingEmployee.department}</p>
                        </div>

                        {employeeStats && (
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                                <div className="bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-2xl text-center border border-indigo-100 dark:border-indigo-900/30"><span className="block text-3xl font-black text-indigo-600">{employeeStats.present}</span><span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">{tDash.cardPresent}</span></div>
                                <div className="bg-rose-50 dark:bg-rose-900/20 p-4 rounded-2xl text-center border border-rose-100 dark:border-rose-900/30"><span className="block text-3xl font-black text-rose-600">{employeeStats.absent}</span><span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider">{tDash.cardAbsentLate}</span></div>
                                <div className="bg-pink-50 dark:bg-pink-900/20 p-4 rounded-2xl text-center border border-pink-100 dark:border-pink-900/30"><span className="block text-3xl font-black text-pink-600">{employeeStats.sick}</span><span className="text-[10px] font-bold text-pink-400 uppercase tracking-wider">{isRTL ? 'مرضية' : 'Sick'}</span></div>
                                <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-2xl text-center border border-orange-100 dark:border-orange-900/30"><span className="block text-3xl font-black text-orange-600">{employeeStats.casual}</span><span className="text-[10px] font-bold text-orange-400 uppercase tracking-wider">{tDash.cardCasual}</span></div>
                                <div className="bg-sky-50 dark:bg-sky-900/20 p-4 rounded-2xl text-center border border-sky-100 dark:border-sky-900/30"><span className="block text-3xl font-black text-sky-600">{employeeStats.vacation}</span><span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider">{tDash.cardAnnual}</span></div>
                            </div>
                        )}

                        <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-3xl relative overflow-hidden group border border-slate-100 dark:border-slate-700">
                            <div className="absolute top-0 right-0 p-4 opacity-10"><Sparkles size={48}/></div>
                            <h4 className="font-black text-slate-800 dark:text-white mb-3 flex items-center gap-2 text-sm uppercase tracking-widest"><Sparkles size={14} className="text-amber-500"/> {isRTL ? 'نبذة مهنية (AI)' : 'Professional Bio (AI)'}</h4>
                            {aiBio ? (
                                <p className="text-sm font-bold text-slate-600 dark:text-slate-300 leading-relaxed">{aiBio}</p>
                            ) : (
                                <div className="text-center py-4">
                                    <button onClick={() => handleGenerateBio(viewingEmployee)} disabled={isGeneratingBio} className="px-6 py-3 bg-white dark:bg-slate-700 rounded-xl font-bold text-xs shadow-sm text-slate-600 hover:text-indigo-600 transition-all flex items-center gap-2 mx-auto border border-slate-200 dark:border-slate-600">
                                        {isGeneratingBio ? <Loader2 size={16} className="animate-spin"/> : <Sparkles size={16} className="text-amber-500"/>}
                                        {isRTL ? 'توليد نبذة بالذكاء الاصطناعي' : 'Generate AI Bio'}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(EmployeeList);