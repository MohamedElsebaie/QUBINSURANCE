
import React, { useState, useEffect, useRef } from 'react';
import { Bot, Send, Loader2, Sparkles, Terminal, Mic, PieChart, BarChart, ChevronRight, Activity, Command } from 'lucide-react';
import { ResponsiveContainer, PieChart as RePie, Pie, Cell, BarChart as ReBar, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import useAppStore from '../store/useAppStore';
import { useToast } from './ToastProvider';

const AgentCommandCenter: React.FC = () => {
    const { executeAgentPrompt, lang, agentWidgetData, clearAgentWidget } = useAppStore(state => ({ 
        executeAgentPrompt: state.executeAgentPrompt,
        lang: state.lang,
        agentWidgetData: state.agentWidgetData,
        clearAgentWidget: state.clearAgentWidget
    }));
    const isRTL = lang === 'ar';
    const { showToast } = useToast();

    const [input, setInput] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [logs, setLogs] = useState<{type: 'user'|'sys'|'error', msg: string, time: string}[]>([
        { type: 'sys', msg: isRTL ? 'نظام الوكيل التنفيذي جاهز...' : 'Executive Agent System Ready...', time: new Date().toLocaleTimeString() }
    ]);
    const scrollRef = useRef<HTMLDivElement>(null);
    
    // Voice Recognition Setup
    const recognitionRef = useRef<any>(null);

    useEffect(() => {
        if ('webkitSpeechRecognition' in window) {
            const SpeechRecognition = (window as any).webkitSpeechRecognition;
            recognitionRef.current = new SpeechRecognition();
            recognitionRef.current.continuous = false;
            recognitionRef.current.interimResults = false;
            recognitionRef.current.lang = isRTL ? 'ar-SA' : 'en-US';

            recognitionRef.current.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript;
                setInput(transcript);
                setIsListening(false);
            };

            recognitionRef.current.onerror = (event: any) => {
                setIsListening(false);
            };
            
            recognitionRef.current.onend = () => setIsListening(false);
        }
    }, [isRTL]);

    const addLog = (type: 'user'|'sys'|'error', msg: string) => {
        setLogs(prev => [...prev, { type, msg, time: new Date().toLocaleTimeString() }]);
    };

    const toggleListening = () => {
        if (!recognitionRef.current) return;
        if (isListening) {
            try { recognitionRef.current.stop(); } catch (e) {}
            setIsListening(false);
        } else {
            try { recognitionRef.current.start(); setIsListening(true); } catch (e) { setIsListening(false); }
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim() || isProcessing) return;

        const userCmd = input;
        setInput('');
        setIsProcessing(true);
        clearAgentWidget(); 
        
        addLog('user', userCmd);

        try {
            await executeAgentPrompt(userCmd);
            addLog('sys', isRTL ? 'تم تنفيذ سلسلة الأوامر بنجاح.' : 'Command chain executed successfully.');
        } catch (error) {
            addLog('error', isRTL ? 'فشل التنفيذ.' : 'Execution failed.');
        } finally {
            setIsProcessing(false);
        }
    };

    useEffect(() => {
        if(scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [logs, agentWidgetData]);

    // Render Widget if data exists
    const renderWidget = () => {
        if (!agentWidgetData) return null;
        
        // Text Analysis
        if (agentWidgetData.type === 'text') {
            return (
                <div className="bg-slate-900 border-l-4 border-indigo-500 p-4 rounded-r-xl my-2 animate-in fade-in">
                    <h4 className="text-indigo-400 font-bold mb-2 text-sm uppercase">{agentWidgetData.title}</h4>
                    <p className="text-slate-300 text-sm whitespace-pre-wrap leading-relaxed">{agentWidgetData.data}</p>
                </div>
            );
        }

        if (!agentWidgetData.data || !Array.isArray(agentWidgetData.data)) return null;
        
        const { type, title, data } = agentWidgetData;
        const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444'];

        return (
            <div className="bg-slate-900 border border-slate-700 p-4 rounded-xl mt-4 animate-in zoom-in-95 w-full">
                <h4 className="text-white font-bold mb-4 text-center text-sm">{title}</h4>
                <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                        {type === 'pie' ? (
                            <RePie>
                                <Pie 
                                    data={data} 
                                    cx="50%" 
                                    cy="50%" 
                                    innerRadius={60} 
                                    outerRadius={80} 
                                    paddingAngle={5} 
                                    dataKey="value"
                                >
                                    {data.map((entry: any, index: number) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip />
                            </RePie>
                        ) : (
                            <ReBar data={data}>
                                <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                                <YAxis stroke="#94a3b8" fontSize={10} />
                                <Tooltip cursor={{fill: '#334155'}} contentStyle={{backgroundColor: '#1e293b', border: 'none'}} />
                                <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
                            </ReBar>
                        )}
                    </ResponsiveContainer>
                </div>
            </div>
        );
    };

    return (
        <div className="flex flex-col h-[650px] bg-[#0d1117] rounded-[40px] border border-slate-800 shadow-2xl overflow-hidden font-mono text-sm" dir={isRTL ? 'rtl' : 'ltr'}>
            {/* Header */}
            <div className="p-5 border-b border-slate-800 bg-[#161b22] flex justify-between items-center">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
                        <Terminal size={20} className="text-white" />
                    </div>
                    <div>
                        <h3 className="text-white font-black text-base tracking-tight">SYSTEM EXECUTIVE TERMINAL</h3>
                        <p className="text-emerald-500 text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
                            <Activity size={10} /> Online • v2.8.8
                        </p>
                    </div>
                </div>
            </div>

            {/* Terminal Output */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-3 custom-scrollbar bg-[#0d1117] text-slate-300">
                {logs.map((log, i) => (
                    <div key={i} className={`flex gap-3 ${log.type === 'user' ? 'flex-row-reverse' : ''} animate-in slide-in-from-bottom-2`}>
                        <span className="text-[10px] text-slate-600 font-bold pt-1">{log.time}</span>
                        <div className={`max-w-[85%] p-3 rounded-lg border ${
                            log.type === 'user' 
                            ? 'bg-indigo-900/20 border-indigo-500/30 text-indigo-200 rounded-tr-none' 
                            : log.type === 'error'
                            ? 'bg-rose-900/20 border-rose-500/30 text-rose-300'
                            : 'bg-slate-800/50 border-slate-700 rounded-tl-none'
                        }`}>
                            <div className="flex items-center gap-2 mb-1 opacity-50 text-[10px] font-bold uppercase tracking-wider">
                                {log.type === 'user' ? <Command size={10}/> : <Bot size={10}/>}
                                {log.type === 'user' ? 'USER_CMD' : 'SYS_OUT'}
                            </div>
                            <p className="whitespace-pre-wrap">{log.msg}</p>
                        </div>
                    </div>
                ))}
                
                {agentWidgetData && (
                    <div className="flex justify-start pl-12 pr-12 animate-in fade-in">
                        {renderWidget()}
                    </div>
                )}

                {isProcessing && (
                    <div className="flex items-center gap-2 text-indigo-400 pl-12">
                        <Loader2 size={14} className="animate-spin" />
                        <span className="text-xs">Processing directives...</span>
                    </div>
                )}
            </div>

            {/* Input Area */}
            <form onSubmit={handleSubmit} className="p-4 bg-[#161b22] border-t border-slate-800">
                <div className="relative flex items-center bg-[#0d1117] rounded-xl border border-slate-700 focus-within:border-indigo-500 transition-colors">
                    <div className="pl-4 pr-2 text-slate-500">
                        <ChevronRight size={18} />
                    </div>
                    <input 
                        type="text" 
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        disabled={isProcessing || isListening}
                        placeholder={isListening ? (isRTL ? "جاري الاستماع..." : "Listening...") : (isRTL ? "أدخل أمر النظام (مثال: أضف موظف، اعرض إحصائيات)..." : "Enter system command (e.g., Add user, Show stats)...")}
                        className="flex-1 bg-transparent border-none text-white px-2 py-4 focus:ring-0 placeholder:text-slate-600 font-bold"
                    />
                    <button 
                        type="button" 
                        onClick={toggleListening}
                        className={`p-3 mx-1 transition-all rounded-lg ${isListening ? 'text-rose-500 bg-rose-500/10 animate-pulse' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}
                    >
                        <Mic size={18} />
                    </button>
                    <button 
                        type="submit" 
                        disabled={!input.trim() || isProcessing}
                        className="p-3 mr-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 disabled:opacity-50 disabled:bg-slate-700 transition-all shadow-lg shadow-indigo-900/20"
                    >
                        <Send size={18} />
                    </button>
                </div>
            </form>
        </div>
    );
};

export default AgentCommandCenter;
