import React, { useState, useRef, useEffect, useCallback } from 'react';
import { translations } from '../utils/translations';
import { Camera, ScanLine, X, Loader2, Copy, Check, AlertTriangle, Sparkles, CameraOff, Upload } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

interface ScanAndAnalyzeProps {
  lang: 'en' | 'ar';
}

type AnalysisResult = {
  documentType: string;
  extractedData: Record<string, string>;
};

const ScanAndAnalyze: React.FC<ScanAndAnalyzeProps> = ({ lang }) => {
  const t = translations[lang].scanAndAnalyze;
  
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setCameraActive(false);
    }
  }, []);

  const startCamera = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError(t.unsupported);
      return;
    }
    stopCamera(); // Stop any existing stream
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      streamRef.current = stream;
      setCameraActive(true);
      setError(null);
      setCapturedImage(null);
      setAnalysisResult(null);
    } catch (err) {
      console.error("Camera error:", err);
      setError(t.permissionError);
    }
  };

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        setCapturedImage(dataUrl);
        stopCamera();
      }
    }
  };

  const analyzeImage = async () => {
    if (!capturedImage) return;
    setIsLoading(true);
    setError(null);

    // Fix: Use process.env.API_KEY directly as per GenAI guidelines
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const base64Data = capturedImage.split(',')[1];
      
      const imagePart = {
        inlineData: {
          mimeType: 'image/jpeg',
          data: base64Data,
        },
      };

      const prompt = `
        You are an intelligent document analysis system. Your task is to identify the type of document from the provided image and extract key information in a structured JSON format.
        1. Analyze the document to determine its type (e.g., "Payment Voucher", "Leave Request", "Invoice", "Official Letter", "ID Card", "Overtime Sheet").
        2. Extract all relevant key-value pairs. For example:
           - For an invoice: "Invoice Number", "Date", "Total Amount", "Billed To".
           - For a leave request: "Employee Name", "Leave Type", "Start Date", "End Date".
        3. If the document is unstructured text, provide a concise "Summary".
        Return the response ONLY as a valid JSON object with two keys: "documentType" (a string) and "extractedData" (an object of key-value pairs). Do not include any text or markdown formatting before or after the JSON object.
      `;

      // Fix: Follow guidelines for multi-part content by using { parts: [...] } structure
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: [imagePart, { text: prompt }] },
      });
      
      // Fix: Access response.text as a property, not a method
      const textResponse = response.text || '';
      const jsonString = textResponse.replace(/```json/g, '').replace(/```/g, '').trim();
      
      try {
        const result: AnalysisResult = JSON.parse(jsonString);
        setAnalysisResult(result);
      } catch (parseError) {
        console.error("JSON parsing error:", parseError);
        setError(t.noResults);
        setAnalysisResult({documentType: lang === 'ar' ? 'فشل التحليل' : 'Analysis Failed', extractedData: { 'Error': lang === 'ar' ? 'لم يتمكن الذكاء الاصطناعي من إرجاع تنسيق صحيح.' : 'AI failed to return a valid format.', 'Raw Response': textResponse }})
      }

    } catch (apiError) {
      console.error("Gemini API error:", apiError);
      setError(lang === 'ar' ? "حدث خطأ أثناء الاتصال بـ Gemini." : "An error occurred while contacting Gemini.");
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleCopy = () => {
    if (!analysisResult) return;
    const textToCopy = `Document Type: ${analysisResult.documentType}\n\n` + 
      Object.entries(analysisResult.extractedData)
        .map(([key, value]) => `${key}: ${value}`)
        .join('\n');
    
    navigator.clipboard.writeText(textToCopy).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    });
  };

  const reset = () => {
    stopCamera();
    setCapturedImage(null);
    setAnalysisResult(null);
    setError(null);
    setIsLoading(false);
  };
  
  // Cleanup camera on component unmount
  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  return (
    <div className="space-y-8 animate-fade-in" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="text-center">
        <h2 className="text-3xl font-bold text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
        <p className="text-slate-500 dark:text-slate-400 mt-1 max-w-2xl mx-auto">{t.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Left Side: Camera / Image Preview */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 aspect-video flex flex-col items-center justify-center relative overflow-hidden">
          {!cameraActive && !capturedImage && (
            <div className="text-center">
              <ScanLine size={64} className="text-indigo-300 dark:text-indigo-700 mx-auto mb-4" />
              <button onClick={startCamera} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl flex items-center gap-2 font-bold shadow-lg shadow-indigo-600/20 transition-all">
                <Camera size={20} /> {t.startCamera}
              </button>
              {error && <p className="text-red-500 mt-4 text-sm font-medium">{error}</p>}
            </div>
          )}
          {cameraActive && (
            <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover rounded-lg" />
          )}
          {capturedImage && (
            <img src={capturedImage} alt="Captured" className="w-full h-full object-contain rounded-lg" />
          )}
          <canvas ref={canvasRef} className="hidden" />
          
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-4">
            {cameraActive && (
              <button onClick={captureImage} className="w-16 h-16 bg-white/30 backdrop-blur-md rounded-full flex items-center justify-center border-4 border-white ring-4 ring-black/20 shadow-2xl transition-transform hover:scale-110">
                <div className="w-12 h-12 bg-indigo-600 rounded-full"></div>
              </button>
            )}
            {capturedImage && !isLoading && !analysisResult && (
              <>
                <button onClick={startCamera} className="bg-white/50 backdrop-blur-md text-slate-800 px-6 py-3 rounded-xl flex items-center gap-2 font-bold shadow-lg transition-all hover:bg-white">{t.retake}</button>
                <button onClick={analyzeImage} className="bg-indigo-600 text-white px-6 py-3 rounded-xl flex items-center gap-2 font-bold shadow-lg shadow-indigo-500/30 transition-all hover:bg-indigo-700"><Sparkles size={18}/> {t.analyze}</button>
              </>
            )}
          </div>
          {cameraActive && <button onClick={stopCamera} className="absolute top-4 right-4 p-2 bg-black/30 text-white rounded-full backdrop-blur-sm"><X size={20}/></button>}
        </div>

        {/* Right Side: Results */}
        <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 min-h-[400px] flex flex-col">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">{t.analysisResults}</h3>
            <div className="flex-1">
              {isLoading && (
                <div className="flex flex-col items-center justify-center h-full text-slate-500">
                  <Loader2 size={48} className="animate-spin text-indigo-500 mb-4" />
                  <p className="font-bold">{t.analyzing}</p>
                </div>
              )}
              {error && !isLoading && (
                  <div className="flex flex-col items-center justify-center h-full text-red-500 bg-red-50 dark:bg-red-900/20 p-6 rounded-lg">
                      <AlertTriangle size={32} className="mb-2"/>
                      <p className="font-bold text-center">{error}</p>
                  </div>
              )}
              {analysisResult && !isLoading && (
                <div className="space-y-4 animate-in fade-in">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">{t.documentType}</p>
                    <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/20 px-3 py-1.5 rounded-lg inline-block">{analysisResult.documentType}</p>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">{t.extractedData}</p>
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
                        {Object.entries(analysisResult.extractedData).map(([key, value]) => (
                            <div key={key} className="flex justify-between items-start bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg text-sm">
                                <span className="font-semibold text-slate-600 dark:text-slate-400">{key}:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200 text-right">{String(value)}</span>
                            </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}
              {!isLoading && !analysisResult && !error && (
                  <div className="flex flex-col items-center justify-center h-full text-slate-400 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                      <p className="font-medium">{lang === 'ar' ? 'النتائج ستظهر هنا' : 'Results will appear here'}</p>
                  </div>
              )}
            </div>
            {analysisResult && !isLoading && (
                <div className="flex gap-4 mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <button onClick={handleCopy} className="flex-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-4 py-2 rounded-lg font-bold flex items-center justify-center gap-2 transition-colors">
                        {isCopied ? <Check size={18} className="text-emerald-500" /> : <Copy size={18} />}
                        {isCopied ? (lang === 'ar' ? 'تم النسخ!' : 'Copied!') : t.copyResults}
                    </button>
                    <button onClick={reset} className="flex-1 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-200 px-4 py-2 rounded-lg font-bold flex items-center justify-center gap-2 transition-colors">{t.scanAnother}</button>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

export default ScanAndAnalyze;