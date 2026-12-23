
import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { AttendanceStatus } from '../types';
import { Clock, Plane, Slash, AlertCircle, CheckCircle, TrendingUp, Users, ArrowUpRight, PieChart as PieChartIcon, Cloud, RefreshCw, Database } from 'lucide-react';
import { translations } from '../utils/translations';
import useAppStore from '../store/useAppStore';
import { motion } from 'framer-motion';

const COLORS = ['#6366f1', '#ef4444', '#f59e0b', '#64748b'];

const StatCard = ({ title, value, icon, gradientFrom, gradientTo, textColor, subtext, index }: any) => (
  <motion.div 
    initial={{ opacity: 0, scale: 0.9 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={{ delay: index * 0.1, duration: 0.4 }}
    className="relative p-6 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden group hover:shadow-xl transition-all duration-500 hover:-translate-y-1"
  >
    <div className="flex justify-between items-start">
      <div className="space-y-4 relative z-10">
        <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${gradientFrom} ${gradientTo} flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform duration-300`}>
          {React.cloneElement(icon as React.ReactElement<any>, { size: 24 })}
        </div>
        <div>
          <p className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">{title}</p>
          <h3 className={`text-3xl font-extrabold ${textColor} tracking-tight`}>{value}</h3>
        </div>
      </div>
      <div className="absolute right-0 top-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity transform group-hover:scale-125 group-hover:rotate-12 duration-700">
         {React.cloneElement(icon as React.ReactElement<any>, { size: 100, className: textColor })}
      </div>
    </div>
    {subtext && (
        <div className="mt-4 flex items-center gap-1 text-xs font-medium text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 py-1 px-2 rounded-lg w-fit">
            <TrendingUp size={12} />
            <span>{subtext}</span>
        </div>
    )}
  </motion.div>
);

const Dashboard: React.FC = () => {
  const employees = useAppStore(state => state.allEmployees);
  const records = useAppStore(state => state.records);
  const savedDocuments = useAppStore(state => state.savedDocuments);
  const syncStatus = useAppStore(state => state.syncStatus);
  const syncProgress = useAppStore(state => state.syncProgress);
  const lastSyncedTime = useAppStore(state => state.lastSyncedTime);
  const syncAllLocalToCloud = useAppStore(state => state.syncAllLocalToCloud);
  const user = useAppStore(state => state.user);
  const lang = useAppStore(state => state.lang);

  const t = translations[lang].dashboard;
  const isRTL = lang === 'ar';
  
  const today = new Date().toISOString().split('T')[0];
  const todayRecords = records.filter(r => r.date === today);
  
  const stats = useMemo(() => {
    const annual = todayRecords.filter(r => r.status === AttendanceStatus.VACATION).length;
    const casual = todayRecords.filter(r => r.status === AttendanceStatus.CASUAL).length;
    const absentLate = todayRecords.filter(r => 
      r.status === AttendanceStatus.DEDUCTION || 
      r.status === AttendanceStatus.LATE || 
      r.status === AttendanceStatus.SICK
    ).length;
    const present = todayRecords.filter(r => r.status === AttendanceStatus.PRESENT).length;
    
    return { annual, casual, absentLate, present };
  }, [todayRecords]);

  const weeklyData = useMemo(() => {
    const days = lang === 'ar' 
      ? ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'] 
      : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
    
    return days.map((day, i) => ({
      name: day,
      present: 30 + (i * 2),
      absent: 5 - (i % 2),
    }));
  }, [lang]);

  const pieData = [
    { name: t.cardPresent, value: stats.present },
    { name: t.cardAbsentLate, value: stats.absentLate },
    { name: t.cardCasual, value: stats.casual },
    { name: t.cardAnnual, value: stats.annual },
  ].filter(d => d.value > 0);

  return (
    <div className="space-y-8">
      {/* Cloud Sync Status Monitor */}
      {user && (
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-8 bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-950 text-white rounded-[40px] border border-indigo-500/20 shadow-2xl relative overflow-hidden"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.15),transparent_50%)]"></div>
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center ${syncStatus === 'syncing' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-white/5 text-indigo-300 border border-white/10'}`}>
                <Cloud size={28} className={syncStatus === 'syncing' ? 'animate-pulse' : ''} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-xl font-black tracking-tight">{isRTL ? 'مركز المزامنة السحابية الذكي' : 'Smart Cloud Sync Hub'}</h3>
                  <span className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/15 border border-emerald-500/30 rounded-full text-[10px] font-black uppercase text-emerald-400 tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    {user.isOfflineMode ? (isRTL ? 'نموذج معاينة دون إنترنت' : 'Offline Preview Mode') : (isRTL ? 'سحابي متصل بالكامل' : 'Live Firestore Synced')}
                  </span>
                </div>
                <p className="text-slate-400 text-xs font-bold mt-1">
                  {isRTL 
                    ? `مزامنة سجلات الموظفين والوثائق المؤرشفة مع خوادم السحابة الآمنة للمؤسسة` 
                    : `Centralized cloud-native mirroring for unified system assets and employee records.`}
                </p>
                {lastSyncedTime && (
                  <p className="text-indigo-300/80 text-[10px] font-mono mt-1.5 flex items-center gap-1">
                    <span>{isRTL ? 'آخر مزامنة ناجحة:' : 'Last successful sync:'}</span>
                    <span className="font-bold">{new Date(lastSyncedTime).toLocaleString(isRTL ? 'ar-QA' : 'en-US')}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-6 bg-white/5 border border-white/5 px-6 py-3 rounded-2xl">
                <div className="text-center">
                  <p className="text-slate-500 text-[9px] font-black uppercase tracking-widest">{isRTL ? 'الموظفين' : 'Employees'}</p>
                  <p className="text-lg font-black text-white mt-0.5">{employees.length}</p>
                </div>
                <div className="w-px h-8 bg-white/10"></div>
                <div className="text-center">
                  <p className="text-slate-500 text-[9px] font-black uppercase tracking-widest">{isRTL ? 'سجلات الحضور' : 'Records'}</p>
                  <p className="text-lg font-black text-white mt-0.5">{records.length}</p>
                </div>
                <div className="w-px h-8 bg-white/10"></div>
                <div className="text-center">
                  <p className="text-slate-500 text-[9px] font-black uppercase tracking-widest">{isRTL ? 'الأرشيف' : 'Archived'}</p>
                  <p className="text-lg font-black text-white mt-0.5">{savedDocuments.length}</p>
                </div>
              </div>

              <button 
                onClick={syncAllLocalToCloud}
                disabled={syncStatus === 'syncing'}
                className="px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-xs flex items-center gap-3 shadow-xl hover:shadow-indigo-500/20 active:scale-95 transition-all disabled:opacity-50"
              >
                <RefreshCw size={16} className={syncStatus === 'syncing' ? 'animate-spin' : ''} />
                <span>
                  {syncStatus === 'syncing' 
                    ? (isRTL ? `جاري المزامنة (${syncProgress}%)` : `Syncing (${syncProgress}%)`) 
                    : (isRTL ? 'مزامنة الآن' : 'Sync All Data Now')}
                </span>
              </button>
            </div>
          </div>
          
          {syncStatus === 'syncing' && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/10 overflow-hidden">
              <motion.div 
                className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400"
                initial={{ width: 0 }}
                animate={{ width: `${syncProgress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          )}
        </motion.div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          index={0} title={t.cardAnnual} value={stats.annual} icon={<Plane />} 
          gradientFrom="from-sky-400" gradientTo="to-blue-600" textColor="text-slate-800 dark:text-white"
        />
        <StatCard 
          index={1} title={t.cardCasual} value={stats.casual} icon={<Slash />} 
          gradientFrom="from-orange-400" gradientTo="to-red-500" textColor="text-slate-800 dark:text-white"
        />
        <StatCard 
          index={2} title={t.cardAbsentLate} value={stats.absentLate} icon={<AlertCircle />} 
          gradientFrom="from-rose-500" gradientTo="to-pink-600" textColor="text-slate-800 dark:text-white"
        />
        <StatCard 
          index={3} title={t.cardPresent} value={stats.present} icon={<CheckCircle />} 
          gradientFrom="from-emerald-400" gradientTo="to-green-600" textColor="text-slate-800 dark:text-white"
          subtext={lang === 'ar' ? 'معدل حضور جيد' : 'Good attendance rate'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <motion.div 
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.6 }}
          className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 lg:col-span-2 hover:shadow-md transition-shadow"
        >
          <div className="flex justify-between items-center mb-8">
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white">{t.weeklyTrends}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{lang === 'ar' ? 'نظرة عامة على أداء الأسبوع الحالي' : 'Overview of current week performance'}</p>
            </div>
            <div className="p-2 bg-indigo-50 dark:bg-indigo-900/20 rounded-lg">
                <TrendingUp className="text-indigo-600 dark:text-indigo-400" size={20} />
            </div>
          </div>
          <div className="h-80" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} barGap={12}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.4} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12, fontWeight: 600}} dy={15} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 12, fontWeight: 600}} orientation={isRTL ? 'right' : 'left'} />
                <Tooltip cursor={{fill: '#f1f5f9', opacity: 0.4}} contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)', backgroundColor: 'rgba(15, 23, 42, 0.95)', color: '#f8fafc', padding: '12px 16px' }} itemStyle={{ color: '#f8fafc', fontWeight: 600 }} />
                <Bar dataKey="present" fill="url(#colorPresent)" radius={[6, 6, 6, 6]} barSize={32} />
                <Bar dataKey="absent" fill="url(#colorAbsent)" radius={[6, 6, 6, 6]} barSize={32} />
                <defs>
                  <linearGradient id="colorPresent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={1}/><stop offset="100%" stopColor="#818cf8" stopOpacity={0.8}/>
                  </linearGradient>
                  <linearGradient id="colorAbsent" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ef4444" stopOpacity={1}/><stop offset="100%" stopColor="#f87171" stopOpacity={0.8}/>
                  </linearGradient>
                </defs>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div 
          initial={{ x: 20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.6 }}
          className="bg-white dark:bg-slate-900 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800 hover:shadow-md transition-shadow flex flex-col"
        >
          <div className="mb-6">
             <h3 className="text-lg font-bold text-slate-800 dark:text-white">{t.statusDist}</h3>
             <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{lang === 'ar' ? 'توزيع الحالات لليوم' : 'Distribution of statuses for today'}</p>
          </div>
          
          <div className="h-64 flex justify-center items-center relative" dir="ltr">
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={6} dataKey="value" stroke="none" cornerRadius={6}>
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', backgroundColor: '#0f172a', color: '#fff' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center text-slate-400 dark:text-slate-600 opacity-30"><PieChartIcon size={64} /><p className="mt-3 text-sm font-medium">{t.noData}</p></div>
            )}
            {pieData.length > 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-4xl font-extrabold text-slate-800 dark:text-white">{stats.present}</span>
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{t.cardPresent}</span>
                </div>
            )}
          </div>
          
          <div className="flex flex-col gap-3 mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
            {pieData.map((entry, index) => (
              <div key={entry.name} className="flex items-center justify-between text-sm font-medium text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-3">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                    <span>{entry.name}</span>
                </div>
                <span className="font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md min-w-[30px] text-center">{entry.value}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default React.memo(Dashboard);
