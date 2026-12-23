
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

  return (
    <motion.div 
      initial={{ x: isRTL ? 100 : -100, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      className="w-72 border-l border-slate-800/50 h-screen overflow-y-auto print:hidden flex flex-col custom-scrollbar transition-all duration-500 app-blur z-40"
      style={{ backgroundColor: systemSettings.sidebarColor || 'rgba(11, 18, 33, 0.95)' }}
    >
      <div className="p-8 border-b border-slate-800/50 flex flex-col items-center text-center gap-4">
        <motion.div 
            whileHover={{ scale: 1.1, rotate: 5 }}
            className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-3xl flex items-center justify-center text-white shadow-2xl shadow-indigo-500/40 font-black text-3xl"
        >
            Q
        </motion.div>
        <div>
           <h1 className="text-xs font-black text-white tracking-[0.3em] leading-none uppercase">Q.U.B.I INSURANCE</h1>
           <div className="flex items-center justify-center gap-2 mt-3">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></div>
              <span className="text-[8px] font-black text-emerald-500 uppercase tracking-widest">System Online</span>
           </div>
        </div>
      </div>
      
      <div className="flex-1 py-6 px-4 space-y-8">
        {menuGroups.map((group) => {
          if (group.roles && !group.roles.includes(role)) return null;
          const visibleItems = group.items.filter(item => item.isVisible && (item.roles ? item.roles.includes(role) : true));
          if (visibleItems.length === 0) return null;

          return (
            <div key={group.id}>
              <h3 className="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] mb-4 px-4 opacity-50">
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
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold transition-all duration-300 relative group ${
                          isActive 
                          ? 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/20' 
                          : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                      }`}
                    >
                      <IconComponent size={18} className={`${isActive ? 'text-white' : 'text-slate-500 group-hover:text-indigo-400'} transition-colors`} />
                      <span className="text-[13px] whitespace-nowrap">{isRTL ? item.labelAr : item.labelEn}</span>
                      {isActive && <motion.div layoutId="activeDot" className="absolute start-0 w-1 h-6 bg-white rounded-full" />}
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
