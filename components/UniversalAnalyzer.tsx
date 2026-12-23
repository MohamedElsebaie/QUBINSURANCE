
import React, { useState, useEffect } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
    Upload, Loader2, Save, X, Trash2, FileText, Image as ImageIcon, 
    Sparkles, Edit3, FileSearch2, AlertTriangle, 
    CheckCircle2, Barcode, ShieldCheck, ShieldAlert, Copy
} from 'lucide-react';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';
import { translations } from '../utils/translations';
import { cleanJsonResponse } from '../services/geminiService';

interface AnalysisResult {
    documentType: string;
    extractedData: Record<string, any>;
    barcodeData?: string;
    forgeryAnalysis: {
        isForged: boolean;
        reason: string;
    };
}

const UniversalAnalyzer: React.FC = () => {
  const { lang } = useAppStore(state => ({ lang: state.lang }));
  const isRTL = lang === 'ar';
  const t = translations[lang].universalAnalyzer;
  const { showToast } = useToast();
  
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [editableData, setEditableData] = useState<Record<string, any>>({});
  const [isDragging, setIsDragging] = useState(false);
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);

  useEffect(() => {
    if (analysisResult?.extractedData) {
      setEditableData(analysisResult.extractedData);
    }
  }, [analysisResult]);

  const handleDataChange = (key: string, value: string) => {
    setEditableData(prev => ({ ...prev, [key]: value }));
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const res = reader.result as string;
            const base64 = res.includes(',') ? res.split(',')[1] : res;
            if (!base64 || base64.trim() === "") {
                reject(new Error("File conversion resulted in empty data"));
            }
            resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
  };

  const processFile = async (file: File) => {
    if (!file) return;
    setIsLoading(true);
    setCurrentFileName(file.name);
    setAnalysisResult(null);
    setEditableData({});

    try {
        const base64Data = await fileToBase64(file);
        const result = await analyzeWithGemini(base64Data, file.type);
        
        if (result) {
            setAnalysisResult(result);
            showToast(isRTL ? "✅ تم تحليل المستند بنجاح" : "✅ Document analyzed successfully");
        } else {
            throw new Error(isRTL ? "لم يتمكن الذكاء الاصطناعي من إرجاع بيانات صالحة." : "AI did not return valid data.");
        }
    } catch (err: any) {
        console.error("Extraction Error:", err);
        let msg = err.message;
        if (msg.includes("pages")) {
            msg = isRTL ? "فشل تحليل صفحات الملف. تأكد من أن ملف الـ PDF ليس فارغاً ويحتوي على نصوص." : "Failed to analyze pages. Ensure PDF is not empty and contains text.";
        }
        showToast(msg, "error");
    } finally {
        setIsLoading(false);
    }
  };

  const analyzeWithGemini = async (base64Data: string, mimeType: string): Promise<AnalysisResult | null> => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      const prompt = isRTL 
      ? `
        أنت نظام ذكي متخصص في تحليل المستندات. حلل المستند المرفق وقم بالمهام التالية:

        1. **نوع المستند**: حدد نوعه (مثل: فاتورة، بطاقة هوية، كشف حساب).
        2. **استخراج البيانات**: استخرج جميع المعلومات الهامة كقائمة من الحقول.
        3. **تحليل الباركود**: إذا وجد باركود، استخرج محتواه.
        4. **فحص الاتساق**: تحقق من وجود أي تناقضات واضحة أو علامات تلاعب. قدم استنتاجاً حول ما إذا كان المستند يبدو أصلياً أم لا، مع ذكر السبب.

        أرجع الرد ككائن JSON صالح فقط وفق المخطط المطلوب.
      ` 
      : `
        You are an intelligent document analyzer. Analyze the provided document and perform these tasks:
        
        1. **Document Type**: Identify its type (e.g., Invoice, ID Card, Bank Statement).
        2. **Data Extraction**: Extract all key-value pairs of information as a list of field objects.
        3. **Barcode Analysis**: If a barcode is present, decode it.
        4. **Consistency Check**: Examine for clear inconsistencies or signs of tampering. Conclude if the document appears genuine or not, and explain why.

        RETURN a single, valid JSON object ONLY according to the provided schema.
      `;

      const schema = {
          type: Type.OBJECT,
          properties: {
              documentType: { type: Type.STRING, description: "The identified type of the document." },
              extractedData: {
                  type: Type.ARRAY,
                  items: {
                      type: Type.OBJECT,
                      properties: {
                          key: { type: Type.STRING, description: "The field label in English" },
                          value: { type: Type.STRING, description: "The extracted value" }
                      },
                      required: ["key", "value"]
                  }
              },
              barcodeData: {
                  type: Type.STRING,
                  description: "The decoded content of any barcode or QR code found. Should be an empty string if none."
              },
              forgeryAnalysis: {
                  type: Type.OBJECT,
                  properties: {
                      isForged: { type: Type.BOOLEAN, description: "True if signs of tampering are detected, otherwise false." },
                      reason: { type: Type.STRING, description: "A detailed explanation for the consistency check conclusion, in the request's language." }
                  },
                  required: ["isForged", "reason"]
              }
          },
          required: ["documentType", "extractedData", "forgeryAnalysis"]
      };
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview', // Speed optimized for near-instant results
        contents: { 
            parts: [
                { inlineData: { mimeType: mimeType, data: base64Data } }, 
                { text: prompt }
            ] 
        },
        config: { responseMimeType: "application/json", responseSchema: schema }
      });

      const rawData = cleanJsonResponse(response.text || '');

      if (rawData && typeof rawData.documentType === 'string' && Array.isArray(rawData.extractedData)) {
          const transformedMap: Record<string, any> = {};
          rawData.extractedData.forEach((item: any) => {
              if (item.key && item.value !== undefined) {
                  transformedMap[item.key] = item.value;
              }
          });

          return {
              documentType: rawData.documentType,
              extractedData: transformedMap,
              barcodeData: rawData.barcodeData,
              forgeryAnalysis: rawData.forgeryAnalysis
          };
      }
      
      return null;
    } catch (e: any) {
        console.error("Gemini Processing Error:", e);
        throw e;
    }
  };

  const handleDragEvents = (e: React.DragEvent<HTMLDivElement>, isEntering: boolean) => {
      e.preventDefault();
      setIsDragging(isEntering);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
          processFile(e.dataTransfer.files[0]);
      }
  };
  
  const handleCopyJson = () => {
      navigator.clipboard.writeText(JSON.stringify(editableData, null, 2));
      showToast(isRTL ? "✅ تم نسخ البيانات بصيغة JSON" : "✅ Data copied as JSON");
  };

  return (
    <div className="space-y-8 animate-fade-in pb-20" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-gradient-to-r from-slate-900 via-indigo-900 to-slate-900 p-8 rounded-[40px] shadow-2xl text-white">
        <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-6">
                <div className="w-16 h-16 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20 shadow-lg">
                    <FileSearch2 size={32} className="text-amber-300" />
                </div>
                <div>
                    <h2 className="text-2xl font-black">{t.title}</h2>
                    <p className="text-indigo-200 text-sm">{t.subtitle}</p>
                </div>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          <div className="lg:col-span-1 space-y-6">
              <div 
                onDragOver={(e) => handleDragEvents(e, true)}
                onDragEnter={(e) => handleDragEvents(e, true)}
                onDragLeave={(e) => handleDragEvents(e, false)}
                onDrop={handleDrop}
                className={`bg-white dark:bg-slate-900 rounded-[32px] border-4 border-dashed p-10 text-center relative transition-all min-h-[300px] flex flex-col items-center justify-center shadow-sm ${isDragging ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20' : 'border-slate-100 dark:border-slate-800'}`}
              >
                <input type="file" multiple={false} accept="image/*,.pdf" onChange={(e) => e.target.files && processFile(e.target.files[0])} className="absolute inset-0 opacity-0 cursor-pointer z-20" disabled={isLoading} />
                <div className="flex flex-col items-center pointer-events-none">
                  <div className={`w-20 h-20 rounded-3xl flex items-center justify-center mb-6 transition-all shadow-lg ${isDragging ? 'bg-indigo-600 text-white animate-bounce' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                    <Upload size={40} />
                  </div>
                  <h3 className="text-lg font-black text-slate-800 dark:text-white">{isLoading ? (isRTL ? 'جاري التحليل...' : 'Analyzing...') : t.uploadTitle}</h3>
                  <p className="text-slate-400 text-xs font-bold mt-1 uppercase">{isRTL ? 'ملفات PDF والصور مدعومة' : 'PDF & Image Files Supported'}</p>
                </div>
              </div>
          </div>

          <div className="lg:col-span-3">
            {isLoading ? (
                <div className="bg-slate-50 dark:bg-slate-900/50 h-full rounded-[40px] border-4 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-slate-400 p-20 text-center shadow-inner">
                    <Loader2 size={80} className="animate-spin text-indigo-500 mx-auto mb-8" />
                    <p className="font-black text-2xl text-slate-800 dark:text-white">{t.analyzing}</p>
                    {currentFileName && <p className="text-slate-500 font-bold mt-2 font-mono text-sm truncate max-w-full">{currentFileName}</p>}
                </div>
            ) : analysisResult ? (
                <div className="space-y-6 animate-in fade-in duration-700">
                    
                    <div className={`p-6 rounded-[32px] border-4 ${analysisResult.forgeryAnalysis.isForged ? 'bg-rose-50 dark:bg-rose-900/20 border-rose-500' : 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-500'}`}>
                        <div className="flex items-start gap-4">
                            <div className={`p-3 rounded-2xl ${analysisResult.forgeryAnalysis.isForged ? 'bg-rose-100 dark:bg-rose-800 text-rose-600' : 'bg-emerald-100 dark:bg-emerald-800 text-emerald-600'}`}>
                                {analysisResult.forgeryAnalysis.isForged ? <ShieldAlert size={24} /> : <ShieldCheck size={24} />}
                            </div>
                            <div>
                                <h4 className="font-black text-slate-400 text-xs uppercase tracking-widest">{t.forgeryCheck}</h4>
                                <p className={`text-2xl font-black mt-1 ${analysisResult.forgeryAnalysis.isForged ? 'text-rose-600' : 'text-emerald-600'}`}>
                                    {analysisResult.forgeryAnalysis.isForged ? t.forged : t.genuine}
                                </p>
                                <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mt-2">
                                    <span className="font-bold">{t.reason}: </span>{analysisResult.forgeryAnalysis.reason}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                            <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">{t.docType}</p>
                            <p className="font-black text-2xl text-indigo-600 dark:text-indigo-400">{analysisResult.documentType}</p>
                        </div>
                        {analysisResult.barcodeData && (
                            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                                <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2"><Barcode size={14}/> {t.barcodeData}</p>
                                <p className="font-mono text-sm font-bold text-slate-600 dark:text-slate-300 break-all">{analysisResult.barcodeData}</p>
                            </div>
                        )}
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                        <h4 className="font-black text-slate-400 text-xs uppercase tracking-widest mb-4 flex items-center gap-2">
                          <Edit3 size={14} /> {t.editableData}
                        </h4>
                        <div className="space-y-3 max-h-96 overflow-y-auto custom-scrollbar pr-2">
                           {Object.entries(editableData).map(([key, value]) => (
                               <div key={key} className="grid grid-cols-3 gap-4 items-center bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl">
                                   <label className="font-bold text-slate-500 dark:text-slate-400 capitalize text-sm truncate px-2">{key.replace(/_/g, ' ')}</label>
                                   <input
                                      type="text"
                                      value={String(value)}
                                      onChange={(e) => handleDataChange(key, e.target.value)}
                                      className="col-span-2 bg-white dark:bg-slate-900/50 p-3 rounded-lg font-bold text-slate-800 dark:text-white text-sm border-2 border-slate-200 dark:border-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 outline-none"
                                   />
                               </div>
                           ))}
                        </div>
                    </div>

                    <div className="flex gap-4 mt-4">
                        <button onClick={() => setAnalysisResult(null)} className="flex-1 py-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-2xl font-black active:scale-95 transition-all flex items-center justify-center gap-2">
                           <Trash2 size={16} /> {t.clearResults}
                        </button>
                         <button onClick={handleCopyJson} className="flex-1 py-4 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-2xl font-black active:scale-95 transition-all flex items-center justify-center gap-2">
                           <Copy size={16} /> {t.copyJson}
                        </button>
                        <button onClick={() => showToast(isRTL ? "تم حفظ التعديلات بنجاح" : "Changes saved successfully")} className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl font-black active:scale-95 transition-all shadow-xl shadow-indigo-500/20 flex items-center justify-center gap-2">
                           <Save size={16} /> {t.saveChanges}
                        </button>
                    </div>
                </div>
            ) : (
                <div className="bg-slate-50 dark:bg-slate-900/50 h-full rounded-[40px] border-4 border-dashed border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center text-slate-300 p-20 text-center shadow-inner">
                    <FileSearch2 size={100} className="opacity-10 mx-auto mb-8" />
                    <p className="font-black text-2xl opacity-40 uppercase tracking-tighter">{t.resultsAppearHere}</p>
                </div>
            )}
          </div>
      </div>
    </div>
  );
};

export default UniversalAnalyzer;
