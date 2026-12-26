
import React from 'react';
import { 
  LayoutDashboard, Users, Archive, History, 
  FileSpreadsheet, FileSearch2, TrendingUp, Vault, 
  Coins, CalendarDays, FileText, Settings2, Anchor, 
  ShieldCheck, ScrollText, Sparkles, Trophy,
  Plane, Slash, Clock, FileCheck, Landmark, 
  Wallet, FileDigit, ScanLine, RotateCcw, KeyRound, Award, Bot, UserCheck, Banknote, Code2, MailPlus, LogOut, Briefcase, FolderOpen, Newspaper, ClipboardCheck, Scan
} from 'lucide-react';
import { translations } from '../utils/translations';
import { auth } from '../firebaseConfig';
import useAppStore from '../store/useAppStore';
import { motion } from 'framer-motion';

const IconMap: Record<string, any> = {
  LayoutDashboard, Users, Archive, History, 
  FileSpreadsheet, FileSearch2, TrendingUp, Vault, 
  Coins, CalendarDays, FileText, Settings2, Anchor, 
  ShieldCheck, ScrollText, Sparkles, Trophy,
  Plane, Slash, Clock, FileCheck, Landmark, 
  Wallet, FileDigit, ScanLine, RotateCcw, KeyRound, Award, Bot, UserCheck, Banknote, Code2, MailPlus, LogOut, Briefcase, FolderOpen, Newspaper, ClipboardCheck, Scan
};

const Sidebar: React.FC = () => {
  const lang = useAppStore(state => state.lang);
  const activeTab = useAppStore(state => state.activeTab);
  const setActiveTab = useAppStore(state => state.setActiveTab);
  const user = useAppStore(state => state.user);
  const systemSettings = useAppStore(state => state.systemSettings);

  const t = translations[lang].sidebar;
  const isRTL = lang === 'ar';

  if (!user) return null;

  const role = user.role || 'Entry';
  const menuGroups = systemSettings.sidebarConfig || [];

  const handleLogout = async () => {
    if (window.confirm(lang === 'ar' ? 'هل تريد تسجيل الخروج؟' : 'Logout?')) {
        await auth.signOut();
        window.location.reload();
    }
  };

  const sidebarStyle = systemSettings.sidebarStyle || 'solid';
  const sidebarBg = systemSettings.sidebarColor || '#0b1221';
  const primary = systemSettings.primaryColor || '#4f46e5';

  const sidebarContainerStyle: React.CSSProperties =
    sidebarStyle === 'tinted'
      ? { background: `linear-gradient(180deg, ${sidebarBg} 0%, ${sidebarBg}e8 60%, ${primary}33 100%)` }
      : sidebarStyle === 'minimal'
      ? { backgroundColor: '#0f172a' }
      : { backgroundColor: sidebarBg };

  return (
    <motion.div 
      initial={{ x: isRTL ? 100 : -100, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      className={`w-72 ${isRTL ? 'border-l' : 'border-r'} border-slate-800/50 h-screen overflow-y-auto print:hidden flex flex-col custom-scrollbar transition-all duration-300 z-40`}
      style={sidebarContainerStyle}
    >
      <div className="p-6 border-b border-slate-800/50 flex flex-col items-center text-center gap-3">
        <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg font-black text-2xl overflow-hidden"
            style={{ backgroundColor: primary }}
        >
            {systemSettings.logoUrl ? (
              <img src={systemSettings.logoUrl} alt={systemSettings.companyNameEn} referrerPolicy="no-referrer" className="w-full h-full object-contain bg-white/95 p-1" />
            ) : (
              'Q'
            )}
        </div>
        <div className="min-w-0 w-full">
           <h1 className="text-xs font-black text-white tracking-wider leading-tight truncate">
             {isRTL ? systemSettings.companyNameAr : systemSettings.companyNameEn}
           </h1>
           <p className="text-[11px] font-medium text-slate-400 mt-1 truncate">
             {isRTL ? systemSettings.branchNameAr : systemSettings.branchNameEn}
           </p>
        </div>
      </div>
      
      <div className="flex-1 py-6 px-4 space-y-8">
        {menuGroups.map((group) => {
          if (group.roles && !group.roles.includes(role)) return null;
          const flags = systemSettings.featureFlags;
          const visibleItems = group.items.filter(item => {
            if (!item.isVisible) return false;
            if (item.roles && !item.roles.includes(role)) return false;
            if (item.id === 'faceAttendance' && flags?.faceAttendance === false) return false;
            if (item.id === 'smartAuditor' && flags?.smartAuditor === false) return false;
            if (item.id === 'teamHub' && flags?.teamHub === false) return false;
            if (item.id === 'newsCenter' && flags?.newsCenter === false) return false;
            return true;
          });
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.id}>
              <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mb-3 px-4 opacity-70">
                {isRTL ? group.titleAr : group.titleEn}
              </h3>
              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const IconComponent = IconMap[item.icon] || FileText;
                  const isActive = activeTab === item.id;
                  
                  return (
                    <motion.button
                      key={item.id}
                      whileHover={{ x: isRTL ? -4 : 4 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setActiveTab(item.id)}
                      style={isActive ? { backgroundColor: primary } : undefined}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-bold transition-all duration-200 relative group ${
                          isActive 
                          ? 'text-white shadow-lg' 
                          : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                      }`}
                    >
                      <IconComponent size={17} className={`${isActive ? 'text-white' : 'text-slate-500 group-hover:text-white'} transition-colors`} />
                      <span className="text-[13px] whitespace-nowrap truncate">{isRTL ? item.labelAr : item.labelEn}</span>
                      {isActive && <motion.div layoutId="activeDot" className="absolute start-0 w-1 h-5 bg-white rounded-full" />}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-6 mt-auto border-t border-slate-800/50 bg-black/10">
          <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 px-2">
                 <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-400 border border-indigo-500/20 shadow-inner"><UserCheck size={18} /></div>
                 <div className="flex flex-col min-w-0">
                    <span className="text-[12px] font-black text-white truncate">{user?.displayName}</span>
                    <span className="text-[8px] font-bold text-amber-500 uppercase tracking-widest">{user?.role} Access</span>
                 </div>
              </div>
              <button onClick={handleLogout} className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-rose-500/10 hover:bg-rose-600 text-rose-500 hover:text-white transition-all font-black text-xs border border-rose-500/20">
                <LogOut size={14} />
                <span>{lang === 'ar' ? 'خروج من النظام' : 'Sign Out'}</span>
              </button>
          </div>
      </div>
    </motion.div>
  );
};

export default Sidebar;
