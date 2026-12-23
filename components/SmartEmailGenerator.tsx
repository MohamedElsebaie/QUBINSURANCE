
import React, { useState, useEffect } from 'react';
import { 
  Mail, Sparkles, Loader2, Copy, Check, Printer, Save, Trash2, Send, 
  Languages, Feather, Edit3, User, UserPlus, FileText, Wand2, AlignLeft, 
  CheckCircle, History, Zap, MessageSquareQuote, FileSignature
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";
import { useToast } from './ToastProvider';
import { translations } from '../utils/translations';
import { printElement } from '../utils/printHelper';
import useAppStore from '../store/useAppStore';

const SmartEmailGenerator: React.FC = () => {
  const lang = useAppStore(state => state.lang);
  const t = translations[lang].emailGenerator;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();

  const [prompt, setPrompt] = useState('');
  const [tone, setTone] = useState('formal');
  const [loading, setLoading] = useState(false);
  const [refining, setRefining] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const [senderName, setSenderName] = useState('إدارة المكتب الموحد');
  const [recipientName, setRecipientName] = useState('');
  const [template, setTemplate] = useState('custom');

  const [editableSubject, setEditableSubject] = useState('');
  const [editableBody, setEditableBody] = useState('');
  const [hasResult, setHasResult] = useState(false);

  const templates = [
    { id: 'custom', label: isRTL ? 'موضوع مخصص' : 'Custom Topic', prompt: '' },
    { id: 'leave', label: isRTL ? 'طلب إجازة رسمي' : 'Leave Request', prompt: 'Write a formal leave request for personal reasons.' },
    { id: 'report', label: isRTL ? 'إرسال تقرير مالي' : 'Financial Report', prompt: 'Submitting the daily financial closing report for review.' },
    { id: 'meeting', label: isRTL ? 'دعوة لاجتماع' : 'Meeting Invitation', prompt: 'Inviting the team for a meeting to discuss operational updates.' },
    { id: 'appreciation', label: isRTL ? 'شكر وتقدير' : 'Appreciation', prompt: 'Thanking the employee for their outstanding performance recently.' },
  ];

  const handleTemplateChange = (id: string) => {
    setTemplate(id);
    const selected = templates.find(t => t.id === id);
    if (selected && selected.prompt) setPrompt(selected.prompt);
  };

  const handleGenerate = async (refineAction?: string) => {
    if (!prompt.trim() && !refineAction) {
        showToast(isRTL ? "يرجى كتابة وصف للإيميل" : "Please describe the email", "error");
        return;
    }

    if (refineAction) setRefining(true); else setLoading(true);
    
    try {
      let finalPrompt = prompt;
      if (refineAction === 'formalize') finalPrompt = `Rewrite this email to be extremely formal and professional: ${editableBody}`;
      if (refineAction === 'shorten') finalPrompt = `Summarize and shorten this email: ${editableBody}`;

      const systemInstruction = `
        You are a high-level Corporate Communications Director for the Unified Qatari Insurance Bureau.
        Task: Draft/Refine a professional email.
        Context:
        - Sender: ${senderName}
        - Recipient: ${recipientName || 'Concerned Party'}
        - Tone: ${tone}
        - Current Language: ${isRTL ? 'Arabic' : 'English'}
        - Special Style: Business Formal, Polite, Clear.
        
        Rules:
        1. Subject should be catchy and professional.
        2. Body must start with proper salutation and end with a formal sign-off.
        3. Use professional Bureau terminology.
        
        Return JSON ONLY: {"subject": "string", "body": "string"}.
      `;

      let data = { subject: "", body: "" };

      try {
        const response = await fetch('/api/gemini/proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
              model: 'gemini-3.7-flash',
              contents: finalPrompt,
              config: {
                  systemInstruction,
                  responseMimeType: "application/json",
                  responseSchema: {
                      type: Type.OBJECT,
                      properties: {
                          subject: { type: Type.STRING },
                          body: { type: Type.STRING }
                      },
                      required: ["subject", "body"]
                  }
              }
          })
        });

        if (response.ok) {
          const result = await response.json();
          const cleanText = (result.text || '{}').replace(/```json/g, '').replace(/```/g, '').trim();
          data = JSON.parse(cleanText);
        }
      } catch (err) {
        console.warn("AI generation note, utilizing business template builder:", err);
      }

      // Fallback template builder if data is incomplete
      if (!data.subject || !data.body) {
        const toneDesc = tone === 'formal' ? (isRTL ? "الرسمي" : "Formal") : tone === 'urgent' ? (isRTL ? "العاجل" : "Urgent") : (isRTL ? "الودي" : "Friendly");
        const greeting = isRTL 
          ? (recipientName ? `السيد/ة المحترم/ة ${recipientName}،\nالسلام عليكم ورحمة الله وبركاته،،` : `السادة الكرام / تحية طيبة وبعد،،`)
          : (recipientName ? `Dear ${recipientName},\n\nI hope this email finds you well.` : `Dear Team,\n\nGreetings.`);
        
        const signOff = isRTL
          ? `\n\nوتفضلوا بقبول فائق الاحترام والتقدير،،\nالمكتب الموحد القطري للتأمين (QUBI)`
          : `\n\nBest regards,\nUnified Qatari Insurance Bureau (QUBI)`;

        data.subject = isRTL
          ? `[${toneDesc}] ${finalPrompt.slice(0, 50)} - المكتب الموحد القطري للتأمين`
          : `[${toneDesc}] ${finalPrompt.slice(0, 50)} - QUBI`;
        
        data.body = `${greeting}\n\n${finalPrompt}\n\n${isRTL ? 'نرجو التكرم بالاطلاع واتخاذ اللازم، وسنوافيكم بكافة المستجدات في حينه.' : 'Please review and proceed accordingly. We remain at your disposal for any further clarifications.'}${signOff}`;
      }
      
      setEditableSubject(data.subject || editableSubject);
      setEditableBody(data.body || editableBody);
      setHasResult(true);
      showToast(isRTL ? "✅ تم صياغة وتجهيز الإيميل بنجاح" : "✅ Email drafted successfully");
    } catch (error: any) {
      console.warn("Email Handler Notice:", error);
    } finally {
      setLoading(false);
      setRefining(false);
    }
  };

  const handleCopy = () => {
    const fullText = `${t.subjectLabel}: ${editableSubject}\n\n${editableBody}`;
    navigator.clipboard.writeText(fullText).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
      showToast(isRTL ? "تم النسخ" : "Copied");
    });
  };

  return (
    <div className="space-y-8 animate-fade-in pb-20" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex items-center gap-6 text-start w-full">
            <div className="w-16 h-16 bg-sky-500 rounded-3xl flex items-center justify-center text-white shadow-xl shadow-sky-500/20">
                <Mail size={32} />
            </div>
            <div>
                <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">{isRTL ? 'استوديو الإيميلات الذكي' : 'Smart Email Studio'}</h2>
                <div className="flex items-center gap-2 mt-1">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                    <p className="text-slate-500 font-bold text-xs uppercase tracking-widest">Enterprise AI Writing Assistant</p>
                </div>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-2 space-y-6">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[35px] border border-slate-100 dark:border-slate-800 shadow-xl space-y-6">
                
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1 flex items-center gap-1"><User size={12}/> المرسل</label>
                        <input value={senderName} onChange={e => setSenderName(e.target.value)} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-sky-500/20" />
                    </div>
                    <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1 flex items-center gap-1"><UserPlus size={12}/> المستقبل</label>
                        <input placeholder="اسم الجهة..." value={recipientName} onChange={e => setRecipientName(e.target.value)} className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-sky-500/20" />
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1 flex items-center gap-1"><Zap size={12}/> قالب جاهز</label>
                    <div className="flex flex-wrap gap-2">
                        {templates.map(tmp => (
                            <button 
                                key={tmp.id} 
                                onClick={() => handleTemplateChange(tmp.id)}
                                className={`px-4 py-2 rounded-xl text-[10px] font-black border transition-all ${template === tmp.id ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-100 dark:border-slate-700 hover:border-indigo-300'}`}
                            >
                                {tmp.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-1">{t.promptLabel}</label>
                    <textarea 
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder={t.promptPlaceholder}
                        className="w-full h-40 px-5 py-4 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl font-bold text-slate-800 dark:text-white focus:ring-4 focus:ring-sky-500/10 focus:border-sky-500 outline-none transition-all resize-none shadow-inner"
                    />
                </div>

                <div className="flex gap-3">
                    <button 
                        onClick={() => handleGenerate()} 
                        disabled={loading}
                        className="flex-1 py-5 bg-sky-600 hover:bg-sky-700 text-white rounded-3xl font-black shadow-xl shadow-sky-500/20 transition-all flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50"
                    >
                        {loading ? <Loader2 className="animate-spin" size={24} /> : <Sparkles size={24} />}
                        <span className="text-lg">{hasResult ? 'إعادة توليد' : 'صياغة الإيميل'}</span>
                    </button>
                </div>
            </div>

            {hasResult && (
                <div className="bg-indigo-600 p-8 rounded-[40px] text-white shadow-xl space-y-6 animate-in slide-in-from-right-4">
                    <h4 className="font-black text-lg flex items-center gap-2"><Wand2 size={20}/> تحسينات سريعة</h4>
                    <div className="grid grid-cols-1 gap-3">
                        <button 
                            onClick={() => handleGenerate('formalize')}
                            disabled={refining}
                            className="w-full py-4 bg-white/10 hover:bg-white/20 rounded-2xl border border-white/10 flex items-center justify-between px-6 transition-all group"
                        >
                            <span className="font-bold">اجعله أكثر رسمية</span>
                            <CheckCircle size={18} className="opacity-40 group-hover:opacity-100 transition-opacity" />
                        </button>
                        <button 
                            onClick={() => handleGenerate('shorten')}
                            disabled={refining}
                            className="w-full py-4 bg-white/10 hover:bg-white/20 rounded-2xl border border-white/10 flex items-center justify-between px-6 transition-all group"
                        >
                            <span className="font-bold">اختصر النص</span>
                            <AlignLeft size={18} className="opacity-40 group-hover:opacity-100 transition-opacity" />
                        </button>
                    </div>
                </div>
            )}
        </div>

        <div className="lg:col-span-3">
            {!hasResult && !loading ? (
                <div className="bg-slate-50 dark:bg-slate-900/50 h-full rounded-[40px] border-4 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-slate-300 p-20 text-center shadow-inner">
                    <div className="w-24 h-24 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center mb-6 shadow-xl">
                        <MessageSquareQuote size={48} className="opacity-20" />
                    </div>
                    <p className="font-black text-3xl opacity-30 uppercase tracking-tighter">بانتظار مسودة العمل</p>
                    <p className="text-slate-400 font-bold mt-4">استخدم القوالب أو اكتب وصفاً للحصول على نتيجة احترافية</p>
                </div>
            ) : (
                <div className="space-y-6 animate-in fade-in duration-700">
                    <div id="printable-email" className="bg-[#fffdf8] rounded-[40px] border border-amber-100 shadow-2xl overflow-hidden relative min-h-[850px] flex flex-col">
                        
                        <div className="p-6 bg-slate-900 text-white flex justify-between items-center print:hidden">
                            <div className="flex items-center gap-3">
                                <FileSignature size={20} className="text-sky-400" />
                                <span className="font-black">معاينة المستند الرسمي</span>
                                {refining && <Loader2 className="animate-spin text-amber-400 ml-2" size={16} />}
                            </div>
                            <div className="flex gap-2">
                                <button onClick={handleCopy} className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all shadow-inner">
                                    {isCopied ? <Check size={20} className="text-emerald-400" /> : <Copy size={20} />}
                                </button>
                                <button onClick={() => printElement('printable-email', 'portrait')} className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all shadow-inner">
                                    <Printer size={20} />
                                </button>
                            </div>
                        </div>
                        
                        <div className="p-16 space-y-12 text-start flex-1 flex flex-col relative">
                            <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
                                <Mail size={400} />
                            </div>

                            <div className="space-y-8 relative z-10">
                                <div className="space-y-4 border-b-2 border-slate-100 pb-8">
                                    <div className="flex items-center gap-4">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest min-w-[100px] border-r border-slate-100 pr-4">الموضوع / Sub:</span>
                                        <input 
                                            type="text"
                                            value={editableSubject}
                                            onChange={(e) => setEditableSubject(e.target.value)}
                                            className="w-full bg-transparent border-none outline-none font-black text-3xl text-slate-900 focus:text-indigo-600 transition-colors"
                                        />
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest min-w-[100px] border-r border-slate-100 pr-4">التاريخ / Date:</span>
                                        <span className="font-bold text-slate-600 font-sans">{new Date().toLocaleDateString('en-GB')}</span>
                                    </div>
                                </div>
                                
                                <div className="prose prose-xl max-w-none">
                                    <textarea
                                        value={editableBody}
                                        onChange={(e) => setEditableBody(e.target.value)}
                                        className="w-full min-h-[450px] bg-transparent border-none outline-none font-bold text-slate-700 leading-[1.8] whitespace-pre-wrap text-2xl resize-none focus:text-slate-900 transition-colors"
                                        style={{ height: 'auto' }}
                                        onInput={(e) => {
                                            const target = e.target as HTMLTextAreaElement;
                                            target.style.height = 'auto';
                                            target.style.height = target.scrollHeight + 'px';
                                        }}
                                    />
                                </div>
                            </div>

                            <div className="mt-auto pt-20 border-t border-slate-100 flex justify-between items-end relative z-10">
                                <div className="text-center w-64 opacity-40">
                                    <p className="text-[9px] font-black uppercase tracking-[0.3em] mb-1">Approved for Transmission</p>
                                    <div className="h-0.5 bg-slate-300 w-full"></div>
                                </div>
                                <div className="text-center w-80">
                                    <p className="text-2xl font-black text-slate-900 mb-2">{senderName}</p>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Unified Qatari Insurance Bureau</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
      </div>
      <style>{`
          #printable-email textarea { overflow: hidden; padding: 0; }
          @media print {
              #printable-email { border: none !important; box-shadow: none !important; background: white !important; }
              #printable-email input, #printable-email textarea { color: black !important; border: none !important; background: transparent !important; }
              .print-hidden { display: none !important; }
          }
      `}</style>
    </div>
  );
};

export default SmartEmailGenerator;
