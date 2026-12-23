
import React, { useState, useRef, useEffect } from 'react';
import { 
    Upload, FileText, Sparkles, Loader2, Save, Trash2, 
    Wand2, Download, CheckCircle2, X, Edit3, 
    FileSpreadsheet, FileDown, Table as TableIcon, FileEdit,
    Bold, Type, Palette, AlignCenter, RotateCcw, RefreshCw, Image as ImageIcon, Printer,
    Trophy, FileDigit, Send, MessageSquare
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { useToast } from './ToastProvider';
import { translations } from '../utils/translations';
import { exportToWord } from '../utils/excelHelper';
import { printElement } from '../utils/printHelper';
import useAppStore from '../store/useAppStore';
import { isQuotaError } from '../services/geminiService';

const ProfessionalDocEditor: React.FC = () => {
  const { lang, onSaveDocument, initialData } = useAppStore(state => ({
    lang: state.lang,
    onSaveDocument: state.handleSaveDocument,
    initialData: state.initialFormData
  }));

  const t = translations[lang].profDocEditor;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();

  const [isLoading, setIsLoading] = useState(false);
  const [isModifying, setIsModifying] = useState(false);
  const [modificationPrompt, setModificationPrompt] = useState('');
  const [title, setTitle] = useState(initialData?.title || (isRTL ? 'مستند رسمي محاكى' : 'Simulated Official Document'));
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [hasContent, setHasContent] = useState(false);
  
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialData?.content && editorRef.current) {
      editorRef.current.innerHTML = initialData.content;
      setTitle(initialData.title);
      setHasContent(true);
    }
  }, [initialData]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsLoading(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
        const res = event.target?.result as string;
        const base64Data = res.includes(',') ? res.split(',')[1] : res;
        setFilePreview(res);
        await analyzeDocument(base64Data, file.type);
    };
    reader.readAsDataURL(file);
  };

  const analyzeDocument = async (base64Data: string, mimeType: string) => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const prompt = `ACT AS A PROFESSIONAL DOCUMENT ARCHITECT. RECONSTRUCT EXACT HTML MIRROR...`;
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview', 
        contents: { parts: [{ inlineData: { mimeType, data: base64Data } }, { text: prompt }] }
      });
      const cleanHtml = (response.text || '').replace(/```html/g, '').replace(/```/g, '').trim();
      if (editorRef.current) {
        editorRef.current.innerHTML = cleanHtml;
        setHasContent(true);
      }
      showToast(isRTL ? "✅ تمت المحاكاة بنجاح" : "✅ Mirrored successfully");
    } catch (error: any) {
      if (isQuotaError(error)) {
        showToast(isRTL ? "⚠️ تم تجاوز الحد اليومي للذكاء الاصطناعي." : "⚠️ AI Quota reached.", "error");
      } else {
        showToast(isRTL ? "❌ فشل تحليل المستند" : "❌ Analysis failed", "error");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleModifyDocument = async () => {
      if (!modificationPrompt.trim() || !editorRef.current) return;
      setIsModifying(true);
      try {
          const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
          const prompt = `Modify HTML: ${editorRef.current.innerHTML}. Request: "${modificationPrompt}".`;
          const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt });
          const modifiedHtml = (response.text || '').replace(/```html/g, '').replace(/```/g, '').trim();
          if (editorRef.current) editorRef.current.innerHTML = modifiedHtml;
          setModificationPrompt('');
          showToast(isRTL ? "✅ تم التعديل" : "✅ Modified");
      } catch (error) {
          if (isQuotaError(error)) {
            showToast(isRTL ? "⚠️ تجاوزت الحد المسموح." : "⚠️ Quota reached.", "error");
          } else {
            showToast(isRTL ? "❌ فشل التعديل" : "❌ Failed", "error");
          }
      } finally {
          setIsModifying(false);
      }
  };

  return (
    <div className="space-y-8 animate-fade-in pb-20 font-cairo" dir={isRTL ? 'rtl' : 'ltr'}>
        {/* Component implementation... */}
        <div className="bg-slate-900 text-white p-6 rounded-[35px] shadow-2xl flex flex-col gap-6 sticky top-0 z-50 border-b-2 border-indigo-500/30">
          <div className="flex flex-col xl:flex-row justify-between items-center gap-6">
              <div className="flex items-center gap-5 flex-1 w-full">
                  <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
                      <FileEdit size={24} />
                  </div>
                  <div className="flex-1">
                      <input value={title} onChange={e => setTitle(e.target.value)} className="bg-transparent border-none outline-none font-black text-xl w-full focus:text-indigo-300" />
                  </div>
              </div>
              <button onClick={() => printElement('professional-editor-paper', 'portrait')} className="bg-indigo-600 px-5 py-2.5 rounded-xl font-black text-xs shadow-lg">PDF</button>
          </div>
          <div className="w-full relative">
              <input type="text" value={modificationPrompt} onChange={(e) => setModificationPrompt(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleModifyDocument()} placeholder={isRTL ? "اطلب تعديلاً ذكياً..." : "Ask AI..."} className="w-full py-4 px-12 bg-slate-800 rounded-2xl outline-none" />
              <button onClick={handleModifyDocument} className="absolute right-2 top-1/2 -translate-y-1/2 bg-indigo-600 px-4 py-2 rounded-xl text-xs font-black">{isModifying ? '...' : 'تعديل'}</button>
          </div>
        </div>
        <div id="professional-editor-paper" ref={editorRef} contentEditable className="bg-white min-h-[500px] p-10 shadow-xl rounded-xl" />
    </div>
  );
};

export default ProfessionalDocEditor;
