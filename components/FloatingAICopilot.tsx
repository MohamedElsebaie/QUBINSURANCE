
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, Mic, X, Sparkles, Send, Loader2, Waves, CheckCircle, Volume2, VolumeX, Keyboard, Headphones, MessageCircle } from 'lucide-react';
import useAppStore from '../store/useAppStore';
import { useToast } from './ToastProvider';
import { generateSpeech, isQuotaError } from '../services/geminiService';

function decodeBase64Audio(base64: string) {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

const FloatingAICopilot: React.FC = () => {
    const { executeAgentPrompt, lang, activeTab, voiceQueue, popVoiceQueue, isAIVoiceEnabled, toggleAIVoice } = useAppStore(state => ({
        executeAgentPrompt: state.executeAgentPrompt,
        lang: state.lang,
        activeTab: state.activeTab,
        voiceQueue: state.voiceQueue,
        popVoiceQueue: state.popVoiceQueue,
        isAIVoiceEnabled: state.isAIVoiceEnabled,
        toggleAIVoice: state.toggleAIVoice
    }));

    const isRTL = lang === 'ar';
    const { showToast } = useToast();

    const [isOpen, setIsOpen] = useState(false);
    const [isListening, setIsListening] = useState(false);
    const [input, setInput] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [lastResponse, setLastResponse] = useState<string | null>(null);
    const [isSpeaking, setIsSpeaking] = useState(false);
    
    const recognitionRef = useRef<any>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const isPlayingRef = useRef(false);

    const playVoiceResponse = useCallback(async (text: string) => {
        if (!isAIVoiceEnabled) return;
        try {
            if (!audioContextRef.current) {
                audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            }
            if (audioContextRef.current.state === 'suspended') await audioContextRef.current.resume();

            setIsSpeaking(true);
            isPlayingRef.current = true;

            const base64Audio = await generateSpeech(text, lang);
            if (base64Audio) {
                const audioBytes = decodeBase64Audio(base64Audio);
                const audioBuffer = await decodeAudioData(audioBytes, audioContextRef.current, 24000, 1);
                const source = audioContextRef.current.createBufferSource();
                source.buffer = audioBuffer;
                source.connect(audioContextRef.current.destination);
                
                source.onended = () => {
                    setIsSpeaking(false);
                    isPlayingRef.current = false;
                };

                source.start();
            } else {
                setIsSpeaking(false);
                isPlayingRef.current = false;
            }
        } catch (err) {
            console.error("Audio Error:", err);
            setIsSpeaking(false);
            isPlayingRef.current = false;
        }
    }, [isAIVoiceEnabled, lang]);

    useEffect(() => {
        if (voiceQueue.length > 0 && !isPlayingRef.current && isAIVoiceEnabled) {
            const nextText = voiceQueue[0];
            playVoiceResponse(nextText);
            popVoiceQueue();
        }
    }, [voiceQueue, isAIVoiceEnabled, playVoiceResponse, popVoiceQueue]);

    const handleExecute = useCallback(async (cmd: string) => {
        if (!cmd.trim() || isProcessing) return;
        setIsProcessing(true);
        setLastResponse(null);
        
        try {
            await executeAgentPrompt(cmd);
            const successMsg = isRTL ? "تم تنفيذ طلبك بنجاح" : "Action completed successfully";
            setLastResponse(successMsg);
            setTimeout(() => { if (!input) setLastResponse(null); }, 3000);
        } catch (error) {
            if (isQuotaError(error)) {
                setLastResponse(isRTL ? "⚠️ تم تجاوز الحد اليومي للذكاء الاصطناعي." : "⚠️ AI Quota reached.");
            } else {
                setLastResponse(isRTL ? "عذراً، فشل تنفيذ هذا الطلب" : "Execution failed");
            }
        } finally {
            setIsProcessing(false);
        }
    }, [executeAgentPrompt, input, isProcessing, isRTL]);

    useEffect(() => {
        if ('webkitSpeechRecognition' in window) {
            const SpeechRecognition = (window as any).webkitSpeechRecognition;
            recognitionRef.current = new SpeechRecognition();
            recognitionRef.current.continuous = false;
            recognitionRef.current.interimResults = false;
            recognitionRef.current.lang = isRTL ? 'ar-SA' : 'en-US';

            recognitionRef.current.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript;
                if (transcript) {
                    setInput(transcript);
                    setIsListening(false);
                    handleExecute(transcript);
                }
            };
            recognitionRef.current.onerror = () => setIsListening(false);
            recognitionRef.current.onend = () => setIsListening(false);
        }

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.altKey && (e.key === 's' || e.key === 'س')) {
                e.preventDefault();
                toggleListening();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isRTL, handleExecute]);

    const toggleListening = useCallback(() => {
        if (!recognitionRef.current) {
            showToast(isRTL ? "المتصفح لا يدعم التعرف الصوتي" : "Speech not supported", "error");
            return;
        }
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        }

        if (isListening) {
            recognitionRef.current.stop();
        } else {
            setInput('');
            setLastResponse(null);
            recognitionRef.current.start();
            setIsListening(true);
        }
    }, [isListening, isRTL, isOpen, showToast]);

    return (
        <div className="fixed bottom-6 right-6 z-[5000] print:hidden font-cairo" dir={isRTL ? 'rtl' : 'ltr'}>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.5, y: 50, x: isRTL ? 50 : -50 }}
                        animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
                        exit={{ opacity: 0, scale: 0.5, y: 50 }}
                        className="absolute bottom-24 right-0 w-80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-white/20 dark:border-slate-800 rounded-[32px] shadow-2xl overflow-hidden"
                    >
                        <div className="p-4 bg-indigo-600 text-white flex justify-between items-center">
                            <div className="flex items-center gap-2">
                                <Headphones size={16} />
                                <span className="font-black text-sm uppercase">AI Proxy</span>
                            </div>
                            <button onClick={() => setIsOpen(false)}><X size={18}/></button>
                        </div>
                        <div className="p-6 space-y-4">
                            {isListening ? <div className="flex justify-center p-4"><Waves className="animate-pulse text-indigo-500" /></div> : null}
                            <input 
                                type="text" 
                                value={input} 
                                onChange={e => setInput(e.target.value)} 
                                onKeyDown={e => e.key === 'Enter' && handleExecute(input)}
                                placeholder="..." 
                                className="w-full p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl outline-none" 
                            />
                            {lastResponse && <p className="text-xs text-center font-bold text-indigo-600">{lastResponse}</p>}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
            <button onClick={() => setIsOpen(!isOpen)} className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center text-white shadow-xl">
                <Bot size={28}/>
            </button>
        </div>
    );
};

export default FloatingAICopilot;
