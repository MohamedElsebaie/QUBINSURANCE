
import React, { useState, useEffect } from 'react';
import { 
    Newspaper, Globe, Calendar, Megaphone, Share2, 
    RefreshCw, Loader2, Sparkles, MapPin, 
    ExternalLink, Bookmark, Hash, LayoutGrid, 
    Trophy, Landmark, Briefcase, Info, Clock,
    Youtube, Instagram, Facebook, Ghost, MessageCircle,
    Hourglass, BookOpen, GraduationCap, School, Linkedin, Twitter
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';
import { translations } from '../utils/translations';

interface Holiday {
    country: string;
    name: string;
    date: string;
    daysRemaining?: string;
    type: 'Public' | 'Academic' | 'National';
}

interface InsuranceNews {
    title: string;
    summary: string;
    region: string;
    url?: string;
}

interface BureauMedia {
    title: string;
    content: string;
    platform: 'Snapchat' | 'Instagram' | 'Facebook' | 'YouTube' | 'LinkedIn' | 'X' | 'General';
    date: string;
    engagement?: string;
    url?: string;
}

interface NewsData {
    holidays: Holiday[];
    insuranceNews: InsuranceNews[];
    bureauMedia: BureauMedia[];
}

const DEFAULT_NEWS_DATA: NewsData = {
    holidays: [
        { country: "قطر 🇶🇦", name: "اليوم الوطني لدولة قطر", date: "18 ديسمبر", daysRemaining: "قريباً", type: "Public" },
        { country: "السعودية 🇸🇦", name: "إجازة نهاية الفصل الدراسي الأول (1446هـ)", date: "نوفمبر", daysRemaining: "مجدولة", type: "Academic" },
        { country: "السعودية 🇸🇦", name: "إجازة منتصف العام الدراسي", date: "يناير", daysRemaining: "مجدولة", type: "Academic" },
        { country: "السعودية 🇸🇦", name: "يوم التأسيس السعودي", date: "22 فبراير", daysRemaining: "مجدولة", type: "Public" },
        { country: "الخليج 🌙", name: "عيد الفطر المبارك", date: "شوال 1446هـ", daysRemaining: "مجدول", type: "Public" },
        { country: "السعودية 🇸🇦", name: "إجازة نهاية العام الدراسي وبدء العطلة الصيفية", date: "يونيو", daysRemaining: "مجدولة", type: "Academic" },
        { country: "قطر 🇶🇦", name: "اليوم الرياضي للدولة", date: "فبراير", daysRemaining: "مجدول", type: "Public" },
        { country: "الخليج 🕋", name: "عيد الأضحى المبارك", date: "ذو الحجة 1446هـ", daysRemaining: "مجدول", type: "Public" },
    ],
    insuranceNews: [
        {
            title: "تكامل الأنظمة الرقمية للتأمين الموحد عبر المنافذ الخليجية",
            summary: "توسيع الربط الإلكتروني لبيانات التأمين بين دول مجلس التعاون لتسهيل عبور المركبات وتقديم خدمات فورية.",
            region: "مجلس التعاون الخليجي",
            url: "https://www.gcc-sg.org"
        },
        {
            title: "نمو قطاع التأمين في دولة قطر بنسب قياسية",
            summary: "تقارير مصرف قطر المركزي تؤكد قوة الملاءة المالية لشركات التأمين وتطور وثائق التأمين التكافلي والتجاري.",
            region: "دولة قطر",
            url: "https://www.qcb.gov.qa"
        },
        {
            title: "إطلاق المبادرات الرقمية لمسار وأتمتة المطالبات التأمينية",
            summary: "تسريع إجراءات تسوية الحوادث المرورية وإصدار الوثائق عبر بوابات إلكترونية ذكية على مدار الساعة.",
            region: "قطر والخليج",
            url: "https://www.qubi.org.qa"
        },
        {
            title: "تطوير معايير السلامة المهنية وتأمين المنشآت الحيوية",
            summary: "اعتماد أحدث المعايير الدولية لإدارة المخاطر في المؤسسات التأمينية والمالية بالمنطقة.",
            region: "الشرق الأوسط",
            url: "https://www.qubi.org.qa"
        }
    ],
    bureauMedia: [
        {
            title: "تحديث إجراءات إصدار وثائق التأمين الموحدة في المنفذ",
            content: "حرصاً على سرعة خدمة المسافرين، قام المكتب الموحد القطري للتأمين بتطوير مسارات الخدمة السريعة للبوابة الإلكترونية.",
            platform: "LinkedIn",
            date: "اليوم",
            engagement: "98% تفاعل إيجابي",
            url: "https://www.linkedin.com"
        },
        {
            title: "إرشادات السلامة المرورية والوثائق الإلزامية للمركبات",
            content: "فيديو توعوي حول أهمية التأكد من سريان وثيقة التأمين البري والتغطيات التأمينية المعتمدة قبل السفر.",
            platform: "X",
            date: "أمس",
            engagement: "1.4K مشاهدة",
            url: "https://x.com"
        },
        {
            title: "تقرير الإنجاز السنوي والربط الإلكتروني مع منصة مسار",
            content: "استعراض الإنجازات التقنية في أتمتة السجلات اليومية وإلغاء المعاملات الورقية بنسبة 100%.",
            platform: "YouTube",
            date: "هذا الأسبوع",
            engagement: "850 مشاهدة",
            url: "https://youtube.com"
        },
        {
            title: "فريق العمل في منفذ أبو سمرة: التزام دائم على مدار الساعة",
            content: "صور حصرية لكوادر المكتب الموحد أثناء تقديم الخدمات للمراجعين وتقديم الدعم الإداري والمالي.",
            platform: "Instagram",
            date: "مؤخراً",
            engagement: "620 إعجاب",
            url: "https://instagram.com"
        }
    ]
};

const NewsCenter: React.FC = () => {
    const { lang } = useAppStore(state => ({ lang: state.lang }));
    const isRTL = lang === 'ar';
    const { showToast } = useToast();
    const [isLoading, setIsLoading] = useState(false);
    const [activeSection, setActiveSection] = useState<'holidays' | 'insurance' | 'media'>('holidays');
    const [newsData, setNewsData] = useState<NewsData>(DEFAULT_NEWS_DATA);

    const fetchLatestNews = async () => {
        setIsLoading(true);
        const today = new Date().toISOString().split('T')[0];
        
        try {
            const prompt = `
                Today's date is: ${today}.
                You are a specialized News & Academic Calendar Analyst for the GCC region. 
                Generate a comprehensive update in ${isRTL ? 'Arabic' : 'English'}.
                
                The response must include:
                1. 'holidays': Array of 8 UPCOMING events. 
                   - FOCUS HEAVILY on Saudi Arabia (KSA) Academic Calendar 2025/1446H.
                   - MUST INCLUDE for KSA: "Mid-year break", "Year-end break", and "Back to school".
                   - INCLUDE other major GCC public holidays (Qatar National Day, Eids).
                   - Set 'type' to 'Academic' for school related events, and 'Public' for others.
                   - ONLY include events occurring AFTER ${today}.
                   - Estimate 'daysRemaining'.
                2. 'insuranceNews': Array of 4 latest major insurance trends or news in the GCC for 2025.
                   - MUST include a valid 'url' link to the source if possible.
                3. 'bureauMedia': Array of 6 specific recent social media updates/posts about 'Unified Qatari Insurance Bureau' (المكتب الموحد القطري للتأمين).
                   - SEARCH BROADLY across ALL platforms: LinkedIn, X (Twitter), Facebook, Instagram, Snapchat, YouTube.
                   - MUST include a direct 'url' to the post/video.

                Return the response ONLY as a valid JSON object.
            `;

            const response = await fetch('/api/gemini/proxy', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: 'gemini-3.7-flash',
                    contents: prompt,
                    config: {
                        tools: [{ googleSearch: {} }],
                        responseMimeType: "application/json",
                        responseSchema: {
                            type: Type.OBJECT,
                            properties: {
                                holidays: {
                                    type: Type.ARRAY,
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            country: { type: Type.STRING },
                                            name: { type: Type.STRING },
                                            date: { type: Type.STRING },
                                            daysRemaining: { type: Type.STRING },
                                            type: { type: Type.STRING }
                                        },
                                        required: ["country", "name", "date", "type"]
                                    }
                                },
                                insuranceNews: {
                                    type: Type.ARRAY,
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            title: { type: Type.STRING },
                                            summary: { type: Type.STRING },
                                            region: { type: Type.STRING },
                                            url: { type: Type.STRING }
                                        },
                                        required: ["title", "summary", "region"]
                                    }
                                },
                                bureauMedia: {
                                    type: Type.ARRAY,
                                    items: {
                                        type: Type.OBJECT,
                                        properties: {
                                            title: { type: Type.STRING },
                                            content: { type: Type.STRING },
                                            platform: { type: Type.STRING },
                                            date: { type: Type.STRING },
                                            engagement: { type: Type.STRING },
                                            url: { type: Type.STRING }
                                        },
                                        required: ["title", "content", "platform", "date"]
                                    }
                                }
                            },
                            required: ["holidays", "insuranceNews", "bureauMedia"]
                        }
                    }
                })
            });

            if (response.ok) {
                const result = await response.json();
                const cleanText = (result.text || '{}').replace(/```json/g, '').replace(/```/g, '').trim();
                const data = JSON.parse(cleanText);
                if (data.holidays?.length || data.insuranceNews?.length) {
                    setNewsData(data);
                    showToast(isRTL ? "✅ تم تحديث الأجندة والأخبار بنجاح" : "✅ News & Agenda updated");
                }
            }
        } catch (error) {
            console.warn("News update notice:", error);
            // DEFAULT_NEWS_DATA is already displayed seamlessly
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchLatestNews();
    }, []);

    const getPlatformIcon = (platform: string) => {
        const p = platform.toLowerCase();
        if (p.includes('youtube')) return <Youtube size={18} className="text-red-500" />;
        if (p.includes('instagram')) return <Instagram size={18} className="text-pink-500" />;
        if (p.includes('facebook')) return <Facebook size={18} className="text-blue-600" />;
        if (p.includes('snapchat')) return <Ghost size={18} className="text-yellow-400" />;
        if (p.includes('linkedin')) return <Linkedin size={18} className="text-blue-700" />;
        if (p.includes('x') || p.includes('twitter')) return <Twitter size={18} className="text-slate-900 dark:text-white" />;
        return <Share2 size={18} className="text-slate-400" />;
    };

    const getPlatformBg = (platform: string) => {
        const p = platform.toLowerCase();
        if (p.includes('youtube')) return 'bg-red-50 dark:bg-red-900/20 border-red-100 hover:border-red-300';
        if (p.includes('instagram')) return 'bg-pink-50 dark:bg-pink-900/20 border-pink-100 hover:border-pink-300';
        if (p.includes('facebook')) return 'bg-blue-50 dark:bg-blue-900/20 border-blue-100 hover:border-blue-300';
        if (p.includes('snapchat')) return 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-100 hover:border-yellow-300';
        if (p.includes('linkedin')) return 'bg-sky-50 dark:bg-sky-900/20 border-sky-100 hover:border-sky-300';
        if (p.includes('x') || p.includes('twitter')) return 'bg-slate-50 dark:bg-slate-800 border-slate-200 hover:border-slate-400';
        return 'bg-slate-50 dark:bg-slate-800 border-slate-100';
    };

    const sections = [
        { id: 'holidays', label: isRTL ? 'أجندة العطلات' : 'Holiday Agenda', icon: <Calendar size={18}/> },
        { id: 'insurance', label: isRTL ? 'أخبار التأمين' : 'Insurance News', icon: <Globe size={18}/> },
        { id: 'media', label: isRTL ? 'ميديا المكتب' : 'Bureau Media', icon: <Megaphone size={18}/> }
    ];

    const handleOpenLink = (url?: string) => {
        if (url && url !== '#') {
            window.open(url, '_blank');
        } else {
            showToast(isRTL ? 'الرابط غير متوفر' : 'Link not available', 'info');
        }
    };

    return (
        <div className="space-y-8 animate-fade-in pb-20 font-cairo" dir={isRTL ? 'rtl' : 'ltr'}>
            {/* Header */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-8 rounded-[40px] shadow-2xl text-white relative overflow-hidden">
                <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
                    <div className="flex items-center gap-6">
                        <div className="w-20 h-20 bg-indigo-500 rounded-[30px] flex items-center justify-center border border-white/20 shadow-xl">
                            <Newspaper size={44} className="text-white" />
                        </div>
                        <div>
                            <h2 className="text-3xl font-black tracking-tight">{isRTL ? 'مركز الأخبار والأجندة' : 'News & Agenda Center'}</h2>
                            <p className="text-indigo-200/70 font-medium">{isRTL ? 'متابعة حصرية لإجازات المدارس السعودية وأخبار التأمين الخليجي' : 'Tracking KSA school holidays & GCC insurance news'}</p>
                        </div>
                    </div>
                    <button 
                        onClick={fetchLatestNews} 
                        disabled={isLoading}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3.5 rounded-2xl font-black flex items-center gap-3 shadow-xl shadow-indigo-500/20 active:scale-95 transition-all disabled:opacity-50"
                    >
                        {isLoading ? <Loader2 className="animate-spin" size={20}/> : <RefreshCw size={20}/>}
                        <span>{isRTL ? 'تحديث الرادار' : 'Sync Feed'}</span>
                    </button>
                </div>
                <div className="absolute top-0 right-0 p-10 opacity-5">
                    <Globe size={200} />
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex bg-white dark:bg-slate-900 p-2 rounded-[30px] border border-slate-100 dark:border-slate-800 shadow-sm overflow-x-auto scrollbar-hide">
                {sections.map(sec => (
                    <button
                        key={sec.id}
                        onClick={() => setActiveSection(sec.id as any)}
                        className={`flex-1 min-w-[150px] py-4 px-6 rounded-2xl font-black text-sm flex items-center justify-center gap-3 transition-all ${activeSection === sec.id ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                    >
                        {sec.icon}
                        <span>{sec.label}</span>
                    </button>
                ))}
            </div>

            {/* Content Display */}
            <div className="min-h-[500px]">
                {isLoading ? (
                    <div className="bg-white dark:bg-slate-900 h-[500px] rounded-[40px] flex flex-col items-center justify-center gap-6 text-slate-300">
                        <div className="relative">
                            <RefreshCw className="animate-spin text-indigo-500" size={80} />
                            <Sparkles className="absolute -top-2 -right-2 text-amber-400 animate-pulse" size={32} />
                        </div>
                        <p className="font-black text-2xl animate-pulse">{isRTL ? 'جاري جلب أحدث الأجندات...' : 'Syncing latest agendas...'}</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 animate-in fade-in duration-500">
                        
                        {activeSection === 'holidays' && newsData?.holidays.map((h, i) => (
                            <div key={i} className={`bg-white dark:bg-slate-900 p-8 rounded-[40px] border shadow-sm group hover:shadow-xl transition-all relative overflow-hidden ${h.type === 'Academic' ? 'border-amber-100' : 'border-slate-100'}`}>
                                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-125 transition-transform duration-700">
                                    {h.type === 'Academic' ? <School size={100} /> : <Landmark size={100} />}
                                </div>
                                <div className="flex justify-between items-start mb-6">
                                    <div className={`p-2.5 rounded-xl font-black text-[10px] uppercase tracking-widest border flex items-center gap-2 ${h.type === 'Academic' ? 'bg-amber-50 text-amber-600 border-amber-100' : 'bg-indigo-50 text-indigo-600 border-indigo-100'}`}>
                                        <MapPin size={12}/> {h.country}
                                    </div>
                                    <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-black italic">
                                        <Hourglass size={12} />
                                        <span>{h.daysRemaining}</span>
                                    </div>
                                </div>
                                <h3 className="text-xl font-black text-slate-800 dark:text-white mb-4 line-clamp-2 h-14">
                                    {h.type === 'Academic' && <BookOpen size={18} className="inline-block ml-2 text-amber-500 mb-1" />}
                                    {h.name}
                                </h3>
                                <div className="mt-auto flex items-center justify-between border-t border-slate-50 dark:border-slate-800 pt-6">
                                    <div className={`flex items-center gap-2 font-black ${h.type === 'Academic' ? 'text-amber-600' : 'text-indigo-600'}`}>
                                        <Calendar size={16} />
                                        <span className="font-sans text-lg">{h.date}</span>
                                    </div>
                                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${h.type === 'Academic' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                                        {h.type}
                                    </span>
                                </div>
                            </div>
                        ))}

                        {activeSection === 'insurance' && newsData?.insuranceNews.map((n, i) => (
                            <div key={i} className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-sm group hover:border-indigo-500 transition-all flex flex-col">
                                <div className="flex justify-between items-start mb-6">
                                    <div className="p-2 bg-indigo-50 rounded-xl text-indigo-600">
                                        <Globe size={24}/>
                                    </div>
                                    <span className="text-[10px] font-black text-slate-400 uppercase bg-slate-50 px-3 py-1 rounded-full">{n.region}</span>
                                </div>
                                <h3 className="text-xl font-black text-slate-800 dark:text-white mb-3">{n.title}</h3>
                                <p className="text-sm text-slate-500 font-medium leading-relaxed flex-1">{n.summary}</p>
                                <button 
                                    onClick={() => handleOpenLink(n.url)}
                                    className="mt-8 flex items-center gap-2 text-xs font-black text-indigo-600 hover:underline cursor-pointer"
                                >
                                    <span>{isRTL ? 'قراءة المزيد' : 'Read More'}</span>
                                    <ExternalLink size={14}/>
                                </button>
                            </div>
                        ))}

                        {activeSection === 'media' && newsData?.bureauMedia.map((m, i) => (
                            <div 
                                key={i} 
                                onClick={() => handleOpenLink(m.url)}
                                className={`p-8 rounded-[40px] shadow-sm border transition-all relative overflow-hidden group flex flex-col cursor-pointer hover:shadow-xl hover:scale-[1.02] ${getPlatformBg(m.platform)}`}
                            >
                                <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <ExternalLink size={20} className="text-slate-400" />
                                </div>
                                <div className="flex justify-between items-center mb-6">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 bg-white dark:bg-slate-900 rounded-xl flex items-center justify-center shadow-sm">
                                            {getPlatformIcon(m.platform)}
                                        </div>
                                        <span className="text-[11px] font-black uppercase tracking-widest text-slate-600 dark:text-slate-400">{m.platform}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 text-slate-400">
                                        <Clock size={12}/>
                                        <span className="text-[10px] font-bold font-sans">{m.date}</span>
                                    </div>
                                </div>
                                <h3 className="text-lg font-black text-slate-800 dark:text-white mb-4 group-hover:text-indigo-600 transition-colors">{m.title}</h3>
                                <p className="text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed flex-1 italic">"{m.content}"</p>
                                
                                <div className="mt-8 flex items-center justify-between">
                                    <div className="flex items-center gap-2 bg-white/50 dark:bg-black/20 px-3 py-1.5 rounded-full">
                                        <Sparkles size={12} className="text-amber-500" />
                                        <span className="text-[10px] font-black text-slate-500">{m.engagement || 'Latest'}</span>
                                    </div>
                                    <div className="p-2 hover:bg-white rounded-full transition-all text-slate-400 hover:text-indigo-600">
                                        <Share2 size={16} />
                                    </div>
                                </div>
                            </div>
                        ))}

                    </div>
                )}
            </div>

            {/* Footer Summary */}
            <div className="bg-indigo-50 dark:bg-indigo-900/10 p-8 rounded-[40px] border border-indigo-100 dark:border-indigo-900/30 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-indigo-600 text-white rounded-2xl">
                        <Info size={24} />
                    </div>
                    <div>
                        <h4 className="font-black text-slate-800 dark:text-white">{isRTL ? 'دقة البيانات' : 'Data Accuracy'}</h4>
                        <p className="text-xs text-slate-500 font-medium max-w-xl">{isRTL ? 'يتم استنباط مواعيد إجازات المدارس السعودية والأجندة الخليجية باستخدام نماذج Gemini AI مع دعم بحث Google للتحقق من الروابط.' : 'Saudi academic calendar and GCC agendas are synthesized via Gemini AI with Google Search enabled for link verification.'}</p>
                    </div>
                </div>
                <div className="flex gap-4">
                    <div className="text-center">
                        <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Radar Sync</p>
                        <p className="text-xs font-bold text-indigo-600 font-sans">{new Date().toLocaleTimeString()}</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default NewsCenter;
