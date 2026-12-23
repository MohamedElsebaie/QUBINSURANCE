import React from 'react';
import { ShieldCheck, Book, Scale, Zap, Globe, Lock, Users, Sparkles, ScrollText, Flag } from 'lucide-react';
import useAppStore from '../store/useAppStore';

const ConstitutionItem = ({ icon: Icon, title, content, color }: any) => (
  <div className="bg-white dark:bg-slate-900/50 p-6 rounded-[32px] border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all duration-500 group relative overflow-hidden">
    <div className={`absolute top-0 right-0 w-24 h-24 ${color} opacity-[0.03] -mr-8 -mt-8 rounded-full group-hover:scale-150 transition-transform duration-700`}></div>
    <div className="flex gap-5">
      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${color.replace('bg-', 'bg-opacity-10 text-').replace('text-', 'text-opacity-100 ')}`}>
        <Icon size={28} />
      </div>
      <div className="space-y-2">
        <h3 className="text-xl font-black text-slate-800 dark:text-white leading-tight">{title}</h3>
        <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed font-medium">{content}</p>
      </div>
    </div>
  </div>
);

const ProjectConstitution: React.FC = () => {
  const lang = useAppStore(state => state.lang);
  const isRTL = lang === 'ar';

  return (
    <div className="space-y-10 animate-fade-in pb-20" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="constitution-gradient p-12 rounded-[50px] text-white relative overflow-hidden shadow-2xl border-4 border-gold-500/20">
        <div className="relative z-10 text-center space-y-6">
          <div className="inline-flex items-center justify-center p-5 bg-gold-500 text-slate-900 rounded-[30px] shadow-2xl shadow-gold-500/20 mb-4 animate-bounce">
            <ScrollText size={48} />
          </div>
          <h1 className="text-5xl font-black tracking-tight">{isRTL ? 'دستور المشروع الموحد' : 'Unified Project Constitution'}</h1>
          <p className="text-gold-200 text-xl font-medium max-w-3xl mx-auto opacity-90 leading-relaxed">
            {isRTL 
              ? 'هذا الميثاق هو المرجع القانوني والتقني الأعلى لنظام المكتب القطري الموحد للتأمين، ويعد ملزماً لجميع المستخدمين والعمليات البرمجية.'
              : 'This charter is the supreme legal and technical reference for the Unified Qatari Insurance Bureau system, binding all users and software operations.'}
          </p>
        </div>
        <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
            <Globe className="absolute -left-20 -top-20 w-96 h-96" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <ConstitutionItem 
          icon={Flag} 
          title={isRTL ? 'المادة (1): السيادة الملحية' : 'Article (1): Technical Sovereignty'} 
          content={isRTL ? 'النظام ملكية حصرية للمكتب القطري الموحد، ويتم تشغيله وفقاً لقوانين هيئة الرقابة على التأمين بدولة قطر.' : 'The system is the exclusive property of the Unified Qatari Bureau, operated in compliance with Qatar Insurance Authority laws.'}
          color="bg-indigo-600"
        />
        <ConstitutionItem 
          icon={Scale} 
          title={isRTL ? 'المادة (2): النزاهة المالية' : 'Article (2): Financial Integrity'} 
          content={isRTL ? 'يمنع منعاً باتاً ترحيل أي بيانات مالية غير مطابقة للواقع الفعلي، ويعد المدقق الذكي هو الحكم النهائي في صحة الأرقام.' : 'Strictly prohibits posting any financial data that deviates from reality. The Smart Auditor is the final judge of accuracy.'}
          color="bg-amber-600"
        />
        <ConstitutionItem 
          icon={Lock} 
          title={isRTL ? 'المادة (3): حماية البيانات' : 'Article (3): Data Protection'} 
          content={isRTL ? 'بيانات الموظفين والعملاء سرية للغاية، ولا يجوز تصديرها خارج النظام إلا بآلية التصدير المعتمدة والمشفرة.' : 'Employee and customer data are highly confidential and must not be exported except via approved encrypted mechanisms.'}
          color="bg-rose-600"
        />
        <ConstitutionItem 
          icon={Zap} 
          title={isRTL ? 'المادة (4): استمرارية الخدمة' : 'Article (4): Service Continuity'} 
          content={isRTL ? 'يلتزم النظام بتوفير نقطة استعادة ثابتة (Fixed Point) يومياً لضمان عدم ضياع البيانات تحت أي ظرف تقني.' : 'The system guarantees a daily Fixed Point to ensure zero data loss under any technical circumstances.'}
          color="bg-sky-600"
        />
        <ConstitutionItem 
          icon={Sparkles} 
          title={isRTL ? 'المادة (5): الذكاء المسؤول' : 'Article (5): Responsible AI'} 
          content={isRTL ? 'تستخدم تقنيات Gemini AI للمساعدة في التحليل والتنبؤ، وقراراتها استشارية تخضع دائماً لاعتماد المشرف البشري.' : 'Gemini AI is used for analysis and prediction; its outputs are advisory and subject to human supervisor approval.'}
          color="bg-violet-600"
        />
        <ConstitutionItem 
          icon={Users} 
          title={isRTL ? 'المادة (6): العدالة الوظيفية' : 'Article (6): Employment Justice'} 
          content={isRTL ? 'تقييم الأداء الشهري يتم آلياً بناءً على الأرقام والإنتاجية المسجلة، دون أي تدخل يدوي يمس حيادية التقييم.' : 'Monthly performance appraisals are automated based on productivity metrics, ensuring zero manual bias.'}
          color="bg-emerald-600"
        />
      </div>

      <div className="bg-white dark:bg-slate-900 p-10 rounded-[40px] border border-slate-200 shadow-lg text-center space-y-4">
        <h4 className="text-slate-400 font-black uppercase tracking-[0.3em] text-xs">Certified and Ratified</h4>
        <div className="flex justify-center items-center gap-12">
            <div className="flex flex-col items-center">
                <p className="text-xl font-black text-slate-800">إدارة التكنولوجيا</p>
                <div className="w-32 h-0.5 bg-indigo-500 mt-2"></div>
            </div>
            <div className="w-16 h-16 rounded-full border-4 border-gold-500 flex items-center justify-center text-gold-600">
                <ShieldCheck size={32} />
            </div>
            <div className="flex flex-col items-center">
                <p className="text-xl font-black text-slate-800">إدارة الرقابة</p>
                <div className="w-32 h-0.5 bg-indigo-500 mt-2"></div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectConstitution;
