
import React, { useState, useEffect, useMemo } from 'react';
import { db, auth } from '../firebaseConfig';
import { collection, onSnapshot, QuerySnapshot, DocumentData } from "firebase/firestore";
import { translations } from '../utils/translations';
import { PerformanceRecord, WordAnalysisRecord, SystemSettings, UserAccount } from '../types';
import { TrendingUp, Calendar, Printer, BarChart3, Wallet, FileText, UserCircle2, ArrowUpRight, CheckCircle2, Award, Loader2 } from 'lucide-react';
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList, Cell } from 'recharts';
import { printElement } from '../utils/printHelper';

interface EmployeePerformanceProps {
  lang: 'en' | 'ar';
  onNavigate?: (tab: string) => void;
  systemSettings: SystemSettings;
  user: UserAccount;
}

const EmployeePerformance: React.FC<EmployeePerformanceProps> = ({ lang, onNavigate, systemSettings, user }) => {
  const t = translations[lang].employeePerformance;
  const isRTL = lang === 'ar';

  const [perfRecords, setPerfRecords] = useState<PerformanceRecord[]>([]);
  const [wordRecords, setWordRecords] = useState<WordAnalysisRecord[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [fromDate, setFromDate] = useState<string>(() => {
      const now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  });
  const [toDate, setToDate] = useState<string>(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    if (user.isOfflineMode || !auth.currentUser) {
        setLoading(false);
        return;
    }

    setLoading(true);
    const unsubPerf = onSnapshot(collection(db, "performance_records"), (s: QuerySnapshot<DocumentData>) => {
        setPerfRecords(s.docs.map(d => d.data() as PerformanceRecord));
    }, (err) => { if (err.code !== 'permission-denied') console.error(err); });

    const unsubWord = onSnapshot(collection(db, "word_analysis_records"), (s: QuerySnapshot<DocumentData>) => {
        setWordRecords(s.docs.map(d => d.data() as WordAnalysisRecord));
    }, (err) => { if (err.code !== 'permission-denied') console.error(err); });

    const timer = setTimeout(() => setLoading(false), 800);
    return () => { unsubPerf(); unsubWord(); clearTimeout(timer); };
  }, [user.isOfflineMode, auth.currentUser]);

  const evaluationData = useMemo(() => {
    const userStats: Record<string, any> = {};

    wordRecords.forEach(r => {
        if (r.fileDate < fromDate || r.fileDate > toDate) return;
        const name = r.employeeName;
        if (!userStats[name]) {
            userStats[name] = { name, docCount: 0, revenue: 0, daysActive: new Set() };
        }
        userStats[name].revenue += (Number(r.totalAmount) || 0);
        userStats[name].daysActive.add(r.fileDate);
    });

    perfRecords.forEach(r => {
        if (r.date < fromDate || r.date > toDate) return;
        const name = r.userName;
        if (!userStats[name]) {
            userStats[name] = { name, docCount: 0, revenue: 0, daysActive: new Set() };
        }
        userStats[name].docCount += 1;
        userStats[name].daysActive.add(r.date);
    });

    return Object.values(userStats).map((u: any) => {
        const revenue = Math.round(u.revenue);
        const docCount = u.docCount;
        const score = Math.min(100, (revenue / 50000) * 50 + (docCount / 150) * 50);
        
        return {
            ...u,
            revenue,
            docCount,
            score: Math.round(score) || 0,
            activeDays: u.daysActive.size
        };
    }).sort((a, b) => b.revenue - a.revenue);
  }, [wordRecords, perfRecords, fromDate, toDate]);

  const totalPeriodRevenue = useMemo(() => evaluationData.reduce((s, u) => s + u.revenue, 0), [evaluationData]);
  const totalPeriodDocs = useMemo(() => evaluationData.reduce((s, u) => s + u.docCount, 0), [evaluationData]);

  const renderCustomizedLabel = (props: any) => {
    const { x, y, width, value } = props;
    const radius = 10;

    return (
      <g>
        <text 
            x={x + width / 2} 
            y={y - radius} 
            fill="#4f46e5" 
            textAnchor="middle" 
            dominantBaseline="middle" 
            className="font-black text-[10px] font-sans"
        >
          {value.toLocaleString()}
        </text>
      </g>
    );
  };

  return (
    <div className="space-y-8 animate-fade-in pb-20" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-6">
                <div className="w-20 h-20 bg-indigo-600 rounded-3xl flex items-center justify-center text-white shadow-xl">
                    <BarChart3 size={40} />
                </div>
                <div>
                    <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">
                        {isRTL ? 'التقييم المجمع للأداء' : 'Consolidated Performance Appraisal'}
                    </h2>
                    <p className="text-slate-500 font-medium">مقارنة تحليلية شاملة لجميع الموظفين في فترة زمنية محددة</p>
                </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-3 bg-slate-50 dark:bg-slate-800 p-3 rounded-2xl border border-slate-200">
                <div className="flex items-center gap-2 px-3 border-l border-slate-200">
                    <Calendar size={18} className="text-indigo-500" />
                    <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="bg-transparent border-none outline-none font-bold text-sm font-sans" title="من تاريخ" />
                </div>
                <div className="flex items-center gap-2 px-3">
                    <span className="text-slate-300 font-black">➔</span>
                    <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="bg-transparent border-none outline-none font-bold text-sm font-sans" title="إلى تاريخ" />
                </div>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between group overflow-hidden relative">
                <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">إجمالي الإيرادات</p>
                    <h3 className="text-3xl font-black text-indigo-600 font-sans">{totalPeriodRevenue.toLocaleString()} <span className="text-sm font-bold text-slate-300">QAR</span></h3>
                </div>
                <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-500 group-hover:scale-110 transition-transform"><Wallet size={28}/></div>
                <div className="absolute -right-4 -bottom-4 opacity-[0.03]"><Wallet size={120}/></div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between group overflow-hidden relative">
                <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">إجمالي الوثائق</p>
                    <h3 className="text-3xl font-black text-emerald-600 font-sans">{totalPeriodDocs.toLocaleString()} <span className="text-sm font-bold text-slate-300">DOCS</span></h3>
                </div>
                <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-500 group-hover:scale-110 transition-transform"><FileText size={28}/></div>
                <div className="absolute -right-4 -bottom-4 opacity-[0.03]"><FileText size={120}/></div>
            </div>
            <div className="bg-white dark:bg-slate-900 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between group overflow-hidden relative">
                <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">الموظف المثالي للفترة</p>
                    <h3 className="text-xl font-black text-amber-600 truncate max-w-[180px]">{evaluationData[0]?.name || '---'}</h3>
                </div>
                <div className="w-14 h-14 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-500 group-hover:scale-110 transition-transform"><Award size={28}/></div>
                <div className="absolute -right-4 -bottom-4 opacity-[0.03]"><Award size={120}/></div>
            </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden">
            <div className="flex justify-between items-center mb-10">
                <div>
                    <h3 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                        <TrendingUp className="text-indigo-600" />
                        {isRTL ? 'التحليل المقارن للموظفين' : 'Comparative Staff Analysis'}
                    </h3>
                    <p className="text-xs font-bold text-slate-400 mt-1">توضيح الحجم المالي مقابل عدد الوثائق لكل موظف</p>
                </div>
                <div className="flex gap-4 text-[10px] font-black uppercase tracking-widest">
                    <div className="flex items-center gap-2 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100 text-indigo-600">
                        <div className="w-2.5 h-2.5 bg-indigo-600 rounded-sm"></div> المبالغ المحصلة (QAR)
                    </div>
                    <div className="flex items-center gap-2 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100 text-emerald-600">
                        <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></div> الإنتاجية (DOCS)
                    </div>
                </div>
            </div>
            
            <div className="h-[450px] w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={evaluationData} margin={{ top: 30, right: 30, bottom: 20, left: 20 }}>
                        <defs>
                            <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.8}/>
                                <stop offset="95%" stopColor="#818cf8" stopOpacity={0.1}/>
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                        <XAxis 
                            dataKey="name" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{fill: '#475569', fontSize: 13, fontWeight: 900}} 
                            dy={15}
                        />
                        <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{fill: '#6366f1', fontSize: 10, fontWeight: 700}} />
                        <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{fill: '#10b981', fontSize: 10, fontWeight: 700}} />
                        <Tooltip 
                            contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.15)', padding: '15px' }} 
                            cursor={{ fill: '#f8fafc' }}
                        />
                        <Bar yAxisId="left" dataKey="revenue" name={isRTL ? "الإيراد المالي" : "Revenue"} fill="url(#barGradient)" radius={[12, 12, 0, 0]} barSize={50}>
                             <LabelList dataKey="revenue" content={renderCustomizedLabel} />
                             {evaluationData.map((entry, index) => (
                                <Cell key={`cell-${index}`} stroke={index === 0 ? '#4f46e5' : 'transparent'} strokeWidth={2} />
                             ))}
                        </Bar>
                        <Line 
                            yAxisId="right" 
                            type="monotone" 
                            dataKey="docCount" 
                            name={isRTL ? "عدد الوثائق" : "Docs"} 
                            stroke="#10b981" 
                            strokeWidth={5} 
                            dot={{r:8, fill:'#10b981', strokeWidth:3, stroke:'#fff'}} 
                            activeDot={{r:10, strokeWidth:0}}
                        >
                             <LabelList dataKey="docCount" position="top" style={{ fill: '#059669', fontSize: '11px', fontWeight: '900' }} />
                        </Line>
                    </ComposedChart>
                </ResponsiveContainer>
            </div>
        </div>

        <div id="evaluation-report-view" className="bg-white dark:bg-slate-900 rounded-[40px] border border-slate-100 dark:border-slate-800 overflow-hidden shadow-2xl relative">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500"></div>
            
            <div className="p-8 bg-slate-50 dark:bg-slate-800/50 border-b flex flex-col md:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-white dark:bg-slate-900 rounded-2xl flex items-center justify-center text-indigo-600 shadow-sm">
                        <CheckCircle2 size={24} />
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-slate-800 dark:text-white leading-none mb-1">كشف تقييم الموظفين المجمع</h3>
                        <p className="text-xs font-bold text-slate-400 font-sans tracking-tight uppercase" dir="ltr">{fromDate} ➔ {toDate}</p>
                    </div>
                </div>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-sm text-center border-collapse">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 uppercase text-[10px] font-black tracking-[0.2em] border-b border-slate-100 dark:border-slate-800">
                        <tr>
                            <th className="p-6 w-20"># الترتيب</th>
                            <th className="p-6 text-right w-64">إسم الموظف</th>
                            <th className="p-6">أيام العمل</th>
                            <th className="p-6">إنتاجية الوثائق</th>
                            <th className="p-6">التحصيل المالي</th>
                            <th className="p-6">مؤشر الكفاءة</th>
                            <th className="p-6 w-16"></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                        {evaluationData.map((row, index) => (
                            <tr key={index} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors group">
                                <td className="p-6">
                                    <div className={`w-10 h-10 mx-auto rounded-2xl flex items-center justify-center font-black shadow-sm ${index === 0 ? 'bg-amber-100 text-amber-700 ring-4 ring-amber-50' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}`}>
                                        {index + 1}
                                    </div>
                                </td>
                                <td className="p-6 text-right">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 group-hover:text-indigo-600 transition-colors shadow-inner">
                                            <UserCircle2 size={24} />
                                        </div>
                                        <div>
                                            <p className="font-black text-lg text-slate-800 dark:text-white group-hover:text-indigo-600 transition-colors">{row.name}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Staff Member ID: {index + 100}</p>
                                        </div>
                                    </div>
                                </td>
                                <td className="p-6 font-bold font-sans">{row.activeDays} يوم</td>
                                <td className="p-6 font-black text-emerald-600 font-sans text-lg">{row.docCount}</td>
                                <td className="p-6 font-black text-indigo-700 font-sans text-xl">{row.revenue.toLocaleString()} QAR</td>
                                <td className="p-6">
                                    <div className="flex flex-col items-center gap-2">
                                        <div className="w-32 h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden border border-slate-50 dark:border-slate-700 shadow-inner">
                                            <div className={`h-full transition-all duration-1000 ease-out ${index === 0 ? 'bg-indigo-600' : 'bg-slate-400'}`} style={{ width: `${row.score}%` }}></div>
                                        </div>
                                        <span className={`text-xs font-black font-sans ${index === 0 ? 'text-indigo-600' : 'text-slate-400'}`}>{row.score}%</span>
                                    </div>
                                </td>
                                <td className="p-6">
                                    <button onClick={() => onNavigate && onNavigate('employeeAppraisal')} className="p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-400 hover:text-indigo-600 transition-all"><ArrowUpRight size={18} /></button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    </div>
  );
};

export default EmployeePerformance;
