
import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Camera, RefreshCw, UserCheck, ShieldCheck, AlertCircle, X, Loader2, Sparkles, Scan, Bot, CheckCircle } from 'lucide-react';
import useAppStore from '../store/useAppStore';
import { useToast } from './ToastProvider';
import { AttendanceStatus } from '../types';
import { callGeminiProxy, cleanJsonResponse, isQuotaError } from '../services/geminiService';

const FaceAttendance: React.FC = () => {
    const { lang, allEmployees, handleUpdateRecord, speak } = useAppStore(state => ({
        lang: state.lang,
        allEmployees: state.allEmployees,
        handleUpdateRecord: state.handleUpdateRecord,
        speak: state.speak
    }));

    const isRTL = lang === 'ar';
    const { showToast } = useToast();
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    
    const [isCameraReady, setIsCameraReady] = useState(false);
    const [isScanning, setIsScanning] = useState(false);
    const [identifiedEmployee, setIdentifiedEmployee] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);

    const startCamera = async () => {
        try {
            setError(null);
            const stream = await navigator.mediaDevices.getUserMedia({ 
                video: { facingMode: 'user', width: 640, height: 480 } 
            });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                setIsCameraReady(true);
            }
        } catch (err) {
            setError(isRTL ? "فشل الوصول للكاميرا" : "Camera access denied");
        }
    };

    useEffect(() => {
        startCamera();
        return () => {
            if (videoRef.current?.srcObject) {
                (videoRef.current.srcObject as MediaStream).getTracks().forEach(t => t.stop());
            }
        };
    }, []);

    const captureAndIdentify = async () => {
        if (!videoRef.current || !canvasRef.current || isScanning) return;
        
        setIsScanning(true);
        setIdentifiedEmployee(null);
        
        const video = videoRef.current;
        const canvas = canvasRef.current;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const base64Image = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];

        try {
            const prompt = `
                Analyze this face image. Compare it to the staff list provided below.
                STAFF LIST: ${JSON.stringify(allEmployees.map(e => ({id: e.id, name: e.name, role: e.role})))}
                
                Your Task:
                1. Determine if this person is one of the staff.
                2. If yes, return their ID and Name.
                3. If no, return identified: false.
                
                RETURN ONLY JSON: {"identified": boolean, "employeeId": "string", "name": "string", "confidence": number}
            `;

            const response = await callGeminiProxy({
                model: 'gemini-3.7-flash',
                contents: { parts: [{ inlineData: { mimeType: 'image/jpeg', data: base64Image } }, { text: prompt }] },
                config: {
                    responseMimeType: "application/json"
                }
            });

            const result = cleanJsonResponse(response.text || '{}');

            if (result && result.identified && result.employeeId) {
                const emp = allEmployees.find(e => e.id === result.employeeId);
                if (emp) {
                    setIdentifiedEmployee(emp);
                    const today = new Date().toISOString().split('T')[0];
                    await handleUpdateRecord({
                        id: `${emp.id}_${today}`,
                        employeeId: emp.id,
                        date: today,
                        status: AttendanceStatus.PRESENT,
                        checkInTime: new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' })
                    });
                    
                    const msg = isRTL ? `أهلاً بك يا ${emp.name}، تم تسجيل حضورك بنجاح.` : `Welcome ${emp.name}, your attendance is recorded.`;
                    speak(msg);
                    showToast(msg, "success");
                }
            } else {
                showToast(isRTL ? "عذراً، لم أتمكن من التعرف على الوجه" : "Face not recognized", "error");
            }
        } catch (err: any) {
            console.error(err);
            if (isQuotaError(err)) {
                showToast(isRTL ? "تم تجاوز حد الاستخدام اليومي للذكاء الاصطناعي" : "AI Quota Exceeded. Try again later.", "error");
            } else {
                showToast(isRTL ? "حدث خطأ أثناء فحص الوجه بالذكاء الاصطناعي" : "AI Vision Error", "error");
            }
        } finally {
            setIsScanning(false);
        }
    };

    return (
        <div className="space-y-8 animate-fade-in pb-20 max-w-4xl mx-auto" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row justify-between items-center gap-6 text-start">
                <div className="flex items-center gap-6">
                    <div className="w-16 h-16 bg-indigo-600 rounded-3xl flex items-center justify-center text-white shadow-xl">
                        <Scan size={32} />
                    </div>
                    <div>
                        <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">{isRTL ? 'التعرف الذكي على الوجوه' : 'AI Face Recognition'}</h2>
                        <p className="text-slate-500 font-medium">نظام تسجيل الحضور البيومتري عبر Vision AI</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
                <div className="bg-slate-950 rounded-[48px] overflow-hidden relative border-4 border-slate-800 shadow-2xl aspect-square lg:aspect-auto h-[500px]">
                    <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover grayscale-[0.3]" />
                    
                    {/* Overlay Effects */}
                    <div className="absolute inset-0 border-[20px] border-black/20 pointer-events-none"></div>
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 border-2 border-indigo-500/50 rounded-full animate-pulse pointer-events-none"></div>
                    <div className="absolute top-0 left-0 w-full h-1 bg-indigo-500/50 shadow-[0_0_20px_rgba(79,70,229,0.5)] animate-scanline"></div>

                    {!isCameraReady && (
                        <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center text-white gap-4">
                            <Loader2 className="animate-spin text-indigo-500" size={48} />
                            <p className="font-bold">{isRTL ? 'جاري تشغيل الكاميرا...' : 'Starting Camera...'}</p>
                        </div>
                    )}

                    <div className="absolute bottom-10 left-1/2 -translate-x-1/2">
                        <button 
                            onClick={captureAndIdentify}
                            disabled={isScanning || !isCameraReady}
                            className="bg-white hover:bg-indigo-50 text-slate-900 px-10 py-5 rounded-[24px] font-black text-xl shadow-2xl transform active:scale-95 transition-all flex items-center gap-3 disabled:opacity-50"
                        >
                            {isScanning ? <Loader2 size={24} className="animate-spin text-indigo-600" /> : <ShieldCheck size={24} className="text-indigo-600" />}
                            <span>{isRTL ? 'تحقق من الهوية' : 'Verify Identity'}</span>
                        </button>
                    </div>
                </div>

                <div className="flex flex-col gap-6">
                    <div className="bg-white dark:bg-slate-900 p-8 rounded-[40px] border border-slate-100 dark:border-slate-800 shadow-xl flex-1 flex flex-col items-center justify-center text-center">
                        {isScanning ? (
                            <div className="space-y-6">
                                <div className="w-32 h-32 bg-indigo-50 dark:bg-indigo-900/20 rounded-full flex items-center justify-center mx-auto border-4 border-indigo-500 border-t-transparent animate-spin"></div>
                                <div>
                                    <h3 className="text-2xl font-black text-indigo-600">{isRTL ? 'جاري مطابقة الملامح...' : 'Matching Features...'}</h3>
                                    <p className="text-slate-400 font-bold mt-2 uppercase tracking-widest text-[10px]">Gemini Vision AI engine active</p>
                                </div>
                            </div>
                        ) : identifiedEmployee ? (
                            <div className="animate-in zoom-in-95 duration-500 space-y-6">
                                <div className="relative inline-block">
                                    <img src={identifiedEmployee.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${identifiedEmployee.name}`} className="w-40 h-40 rounded-[40px] border-8 border-emerald-100 shadow-2xl mx-auto object-cover" />
                                    <div className="absolute -bottom-2 -right-2 bg-emerald-500 text-white p-3 rounded-2xl shadow-lg border-4 border-white">
                                        <CheckCircle size={28} />
                                    </div>
                                </div>
                                <div>
                                    <h3 className="text-4xl font-black text-slate-800 dark:text-white mb-2">{identifiedEmployee.name}</h3>
                                    <p className="text-emerald-600 font-black text-lg uppercase tracking-tighter">{identifiedEmployee.role}</p>
                                </div>
                                <div className="bg-emerald-50 text-emerald-700 px-6 py-3 rounded-2xl font-black inline-block border border-emerald-100">
                                    {isRTL ? 'تم تسجيل الحضور: ' : 'Attendance Registered: '} {new Date().toLocaleTimeString()}
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-6 opacity-30">
                                <Bot size={120} className="mx-auto text-slate-300" />
                                <p className="text-xl font-black text-slate-400 max-w-[200px] mx-auto leading-relaxed">
                                    {isRTL ? 'قف أمام الكاميرا للتحقق من هويتك' : 'Stand in front of the camera to verify'}
                                </p>
                            </div>
                        )}
                    </div>

                    <div className="bg-indigo-600 p-8 rounded-[40px] text-white shadow-xl shadow-indigo-500/20 relative overflow-hidden">
                        <Sparkles size={80} className="absolute -right-5 -bottom-5 opacity-10" />
                        <h4 className="text-lg font-black mb-2 flex items-center gap-2">
                             <ShieldCheck size={20} />
                             {isRTL ? 'بروتوكول الأمان المتقدم' : 'Advanced Security'}
                        </h4>
                        <p className="text-indigo-100 text-sm font-medium leading-relaxed">
                            {isRTL 
                            ? 'يعمل هذا النظام بمجرد النظر. لا حاجة لكلمات مرور أو أجهزة خارجية، يتم تسجيلك مباشرة في قاعدة بيانات المكتب.' 
                            : 'This system uses visual verification. No passwords needed, you are logged directly into the bureau database.'}
                        </p>
                    </div>
                </div>
            </div>
            <canvas ref={canvasRef} className="hidden" />
        </div>
    );
};

export default FaceAttendance;
