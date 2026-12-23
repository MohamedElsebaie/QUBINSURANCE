import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChatGroup, ChatMessage, Employee, UserAccount } from '../types';
import { translations, normalizeName } from '../utils/translations';
import { useToast } from './ToastProvider';
import useAppStore from '../store/useAppStore';
import { Plus, Send, Video, Users, X, Check, Search, MessageSquare, AtSign, ChevronDown, MessageCircle, Copy, AlertCircle, UserPlus, KeyRound, RefreshCw, UserCheck, Loader2, Sparkles, Calendar, CheckSquare, Phone, Contact, QrCode, Link, ToggleRight, Trash2 } from 'lucide-react';
import { GoogleGenAI, FunctionDeclaration, Type } from "@google/genai";
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';


const getMaleAvatarUrl = (name: string) => {
    const maleParams = "topType=shortHair,shaggy,shaggyMullet,shortCurly,shortFlat,shortRound,shortWaved,sides,theCaesar,theCaesarWithSidePart,bald&facialHairProbability=100&facialHairType=beardLight,beardMajestic,beardMedium,moustacheFancy,moustacheMagnum&accessoriesType=none&clotheType=shirtCrewNeck,graphicShirt";
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}&${maleParams}`;
};

const MessageList = ({ messages, currentUser }: { messages: ChatMessage[], currentUser: UserAccount | null }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-slate-50 dark:bg-slate-950">
      {messages.length > 0 ? (
        messages.map((msg) => {
          const isMe = msg.senderId === currentUser?.uid;
          return (
            <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[70%] rounded-2xl p-4 shadow-sm ${isMe ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-white rounded-bl-none border border-slate-100 dark:border-slate-700'}`}>
                {!isMe && <p className="text-[10px] font-bold text-indigo-500 mb-1">{msg.senderName}</p>}
                <p className="text-sm font-medium whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                <p className={`text-[9px] font-bold mt-2 text-end ${isMe ? 'text-indigo-200' : 'text-slate-400'}`}>
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          );
        })
      ) : (
        <div className="flex flex-col items-center justify-center h-full text-slate-400 opacity-50">
            <MessageSquare size={48} className="mb-4" />
            <p className="font-bold text-sm">No messages yet. Start the conversation!</p>
        </div>
      )}
      <div ref={scrollRef} />
    </div>
  );
};

const MessageInput = ({ groupId, sendMessage, t, activeMessages, isRTL, autoSyncToWhatsApp }: { groupId: string, sendMessage: (gid: string, txt: string) => Promise<void>, t: any, activeMessages: ChatMessage[], isRTL: boolean, autoSyncToWhatsApp: boolean }) => {
  const [text, setText] = useState('');
  const [showActions, setShowActions] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [suggestedActions, setSuggestedActions] = useState<any[]>([]);
  const { showToast } = useToast();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-focus on input when group changes
  useEffect(() => {
      if (textareaRef.current) {
          textareaRef.current.focus();
      }
  }, [groupId]);

  const handleSend = async () => {
    if (!text.trim()) return;
    
    const messageToSend = text;
    setText(''); // Optimistic clear
    
    await sendMessage(groupId, messageToSend);
    
    // Auto-Sync to WhatsApp Feature
    if (autoSyncToWhatsApp) {
        const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(messageToSend)}`;
        window.open(whatsappUrl, '_blank');
        showToast(isRTL ? '🚀 تم فتح واتساب للإرسال' : '🚀 Opening WhatsApp', 'success');
    }

    if (textareaRef.current) {
        textareaRef.current.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const onGenerateActions = async () => {
    if (activeMessages.length < 1) {
        showToast(isRTL ? 'لا يوجد سياق كافٍ لتحليله' : 'Not enough context to analyze', 'info');
        return;
    }
    setShowActions(true);
    setIsGenerating(true);
    setSuggestedActions([]);
    
    try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const conversationHistory = activeMessages.slice(-10).map(m => `${m.senderName}: ${m.text}`).join('\n');
        
        const tools: FunctionDeclaration[] = [
            { name: 'create_meeting', parameters: { type: Type.OBJECT, properties: { topic: { type: Type.STRING }, participants: { type: Type.ARRAY, items: { type: Type.STRING } } }, required: ['topic'] } },
            { name: 'create_task', parameters: { type: Type.OBJECT, properties: { task_description: { type: Type.STRING }, assignee: { type: Type.STRING } }, required: ['task_description'] } },
            { name: 'suggest_reply', parameters: { type: Type.OBJECT, properties: { context: { type: Type.STRING } }, required: ['context'] } }
        ];

        const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: `Analyze this conversation and suggest a next action based on function calling:\n\n${conversationHistory}`,
            config: { tools: [{ functionDeclarations: tools }] }
        });
        
        if (response.functionCalls && response.functionCalls.length > 0) {
            setSuggestedActions(response.functionCalls);
        } else {
            showToast(isRTL ? 'لم يجد الذكاء الاصطناعي أي إجراءات مقترحة' : 'AI found no suggested actions', 'info');
            setShowActions(false);
        }

    } catch (err) {
        console.error(err);
        showToast(isRTL ? 'فشل تحليل المحادثة' : 'Failed to analyze conversation', 'error');
        setShowActions(false);
    } finally {
        setIsGenerating(false);
    }
  };

  const handleActionClick = (action: any) => {
      let message = '';
      switch (action.name) {
          case 'create_meeting':
              message = isRTL ? `🗓️ تم إنشاء اجتماع بخصوص: "${action.args.topic}"` : `🗓️ Meeting scheduled for: "${action.args.topic}"`;
              break;
          case 'create_task':
              message = isRTL ? `✅ تم إنشاء مهمة: "${action.args.task_description}"` : `✅ Task created: "${action.args.task_description}"`;
              break;
          case 'suggest_reply':
              message = isRTL ? '💬 جاري صياغة رد...' : '💬 Drafting reply...';
              break;
      }
      showToast(message, 'success');
      setShowActions(false);
  };

  const getActionIcon = (name: string) => {
      switch (name) {
          case 'create_meeting': return <Calendar size={16} />;
          case 'create_task': return <CheckSquare size={16} />;
          case 'suggest_reply': return <MessageSquare size={16} />;
          default: return <Sparkles size={16} />;
      }
  };

  return (
    <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 relative shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-20">
      {showActions && (
          <div className="absolute bottom-full left-4 right-4 mb-2 bg-white dark:bg-slate-800 p-3 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 animate-in slide-in-from-bottom-4 z-30">
              <div className="flex justify-between items-center mb-2">
                  <h4 className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">{isRTL ? 'الإجراءات الذكية المقترحة' : 'Suggested Smart Actions'}</h4>
                  <button onClick={() => setShowActions(false)}><X size={16} className="text-slate-400" /></button>
              </div>
              {isGenerating ? (
                  <div className="flex items-center justify-center gap-2 p-4 text-slate-500"><Loader2 size={16} className="animate-spin" /> <span className="text-sm font-bold">{isRTL ? '...يتم التحليل' : 'Analyzing...'}</span></div>
              ) : (
                  <div className="space-y-2">
                      {suggestedActions.map((action, i) => (
                          <button key={i} onClick={() => handleActionClick(action)} className="w-full flex items-center gap-3 p-3 rounded-lg text-sm font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors">
                              <span className="text-indigo-500">{getActionIcon(action.name)}</span>
                              <span>{action.args.topic || action.args.task_description || action.args.context}</span>
                          </button>
                      ))}
                  </div>
              )}
          </div>
      )}
      <div className="flex items-end gap-2 bg-slate-50 dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700 focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all relative z-20">
        <button onClick={onGenerateActions} className="p-3 bg-amber-400 hover:bg-amber-500 text-white rounded-xl transition-all shadow-md active:scale-95 shrink-0" title={isRTL ? "إجراءات AI" : "AI Actions"}>
            <Sparkles size={18} />
        </button>
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t.typeMessage}
          className="flex-1 bg-transparent border-none outline-none resize-none max-h-32 min-h-[44px] py-2.5 px-3 text-sm font-medium text-slate-800 dark:text-white placeholder:text-slate-400 custom-scrollbar z-20"
          rows={1}
        />
        <button 
            onClick={handleSend} 
            disabled={!text.trim()}
            className="p-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl transition-all shadow-md active:scale-95 shrink-0"
        >
            <Send size={18} />
        </button>
      </div>
    </div>
  );
};

// Main Component
const TeamHub: React.FC = () => {
  const lang = useAppStore(state => state.lang);
  const user = useAppStore(state => state.user);
  const allEmployees = useAppStore(state => state.allEmployees);
  const seedDefaultData = useAppStore(state => state.seedDefaultData);
  const allUsers = useAppStore(state => state.allUsers);
  const chatGroups = useAppStore(state => state.chatGroups);
  const messagesByGroup = useAppStore(state => state.messagesByGroup);
  const activeChatGroupId = useAppStore(state => state.activeChatGroupId);
  const createChatGroup = useAppStore(state => state.createChatGroup);
  const sendMessage = useAppStore(state => state.sendMessage);
  const setActiveChatGroupId = useAppStore(state => state.setActiveChatGroupId);
  const findOrCreateDirectChat = useAppStore(state => state.findOrCreateDirectChat);
  const handleClearChatGroups = useAppStore(state => state.handleClearChatGroups);

  const t = translations[lang].teamHub;
  const isRTL = lang === 'ar';
  const { showToast } = useToast();
  
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [isCallDropdownOpen, setIsCallDropdownOpen] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [activeSideTab, setActiveSideTab] = useState<'chats' | 'contacts'>('chats');
  const [contactSearch, setContactSearch] = useState('');
  
  // New State for Auto-Sync
  const [autoSyncToWhatsApp, setAutoSyncToWhatsApp] = useState(false);
  
  const callDropdownRef = useRef<HTMLDivElement>(null);
  
  const activeGroup = useMemo(() => chatGroups.find(g => g.id === activeChatGroupId), [chatGroups, activeChatGroupId]);
  const activeMessages = useMemo(() => (activeChatGroupId ? messagesByGroup[activeChatGroupId] || [] : []), [messagesByGroup, activeChatGroupId]);
  
  // Ensure data exists
  useEffect(() => {
      if (allEmployees.length === 0) {
          seedDefaultData();
      }
  }, [allEmployees.length, seedDefaultData]);

  // Safe filtering logic
  const filteredEmployees = useMemo(() => {
      return allEmployees.filter(emp => {
          const name = emp.name ? emp.name.toLowerCase() : '';
          const role = emp.role ? emp.role.toLowerCase() : '';
          const search = contactSearch.toLowerCase();
          return name.includes(search) || role.includes(search);
      });
  }, [allEmployees, contactSearch]);

  // Handle outside click for call dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (callDropdownRef.current && !callDropdownRef.current.contains(event.target as Node)) setIsCallDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleStartChat = async (employeeId: string) => {
    await findOrCreateDirectChat(employeeId);
    setActiveSideTab('chats');
  };
  
  const getGroupName = (group: ChatGroup): string => {
    if (!group.isDirectMessage || !user) return group.name;
    const otherMemberId = group.memberIds.find(id => id !== user.uid);
    if (!otherMemberId) return group.name;
    const otherUser = allUsers.find(u => u.uid === otherMemberId);
    return otherUser ? otherUser.displayName : group.name;
  };

  const handleWhatsApp = (phone?: string) => {
      if (!phone || phone.length < 8) return;
      window.open(`https://wa.me/${phone.replace(/\D/g, '')}`, '_blank');
  };

  const updateGroupLink = async (groupId: string, link: string) => {
      if (!user || user.isOfflineMode) return;
      try {
          await updateDoc(doc(db, 'chat_groups', groupId), { whatsAppInviteLink: link });
      } catch (e) {
          console.error("Error updating link", e);
      }
  };

  const onClearAll = async () => {
      if (window.confirm(isRTL ? 'هل أنت متأكد من مسح جميع المجموعات والرسائل؟' : 'Are you sure you want to clear all groups and messages?')) {
          try {
              await handleClearChatGroups();
              showToast(isRTL ? 'تم مسح جميع المحادثات' : 'All chats cleared', 'success');
          } catch (e) {
              showToast(isRTL ? 'فشل المسح' : 'Failed to clear', 'error');
          }
      }
  };

  return (
    <div className="flex h-[calc(100vh-128px)] bg-white dark:bg-slate-900 rounded-[32px] shadow-xl border border-slate-200 dark:border-slate-800 overflow-hidden" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Sidebar */}
      <div className="w-1/3 min-w-[340px] bg-slate-50 dark:bg-slate-950 border-e border-slate-200 dark:border-slate-800 flex flex-col">
        <div className="p-6 pb-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex justify-between items-center mb-4">
            <div>
                <h2 className="font-black text-xl text-slate-800 dark:text-white tracking-tight">{t.title}</h2>
                <p className="text-xs font-bold text-slate-400 mt-1">{t.subtitle}</p>
            </div>
            <div className="flex gap-2">
                <button onClick={onClearAll} className="bg-rose-50 hover:bg-rose-100 text-rose-600 p-2.5 rounded-xl transition-all active:scale-95" title={isRTL ? 'مسح الكل' : 'Clear All'}><Trash2 size={20} /></button>
                <button onClick={() => setShowCreateGroupModal(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white p-2.5 rounded-xl shadow-lg shadow-indigo-500/20 transition-all active:scale-95" title={isRTL ? 'إنشاء مجموعة' : 'Create Group'}><Plus size={20} /></button>
            </div>
          </div>
          
          <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-2">
              <button 
                onClick={() => setActiveSideTab('chats')} 
                className={`flex-1 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-2 ${activeSideTab === 'chats' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              >
                  <MessageSquare size={14} /> {isRTL ? 'المحادثات' : 'Chats'}
              </button>
              <button 
                onClick={() => setActiveSideTab('contacts')} 
                className={`flex-1 py-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-2 ${activeSideTab === 'contacts' ? 'bg-white dark:bg-slate-700 text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              >
                  <Contact size={14} /> {isRTL ? 'جهات الاتصال' : 'Contacts'}
              </button>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
          {activeSideTab === 'chats' ? (
              chatGroups.length > 0 ? chatGroups.map(group => (
                <button key={group.id} onClick={() => setActiveChatGroupId(group.id)} className={`w-full text-start p-3.5 flex items-center gap-4 rounded-2xl transition-all group ${activeChatGroupId === group.id ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30' : 'hover:bg-white dark:hover:bg-slate-800 hover:shadow-md border border-transparent hover:border-slate-100 dark:hover:border-slate-700'}`}>
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-lg shrink-0 ${activeChatGroupId === group.id ? 'bg-white/20 text-white' : 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600'}`}>
                      {getGroupName(group).charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center mb-1">
                          <p className={`font-black text-sm truncate ${activeChatGroupId === group.id ? 'text-white' : 'text-slate-800 dark:text-white'}`}>{getGroupName(group)}</p>
                          {group.lastMessageTimestamp && <span className={`text-[10px] font-bold ${activeChatGroupId === group.id ? 'text-indigo-200' : 'text-slate-400'}`}>{new Date(group.lastMessageTimestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>}
                      </div>
                      <p className={`text-xs truncate font-medium ${activeChatGroupId === group.id ? 'text-indigo-100' : 'text-slate-500'}`}>{group.lastMessage || (isRTL ? 'لا رسائل بعد' : 'No messages yet')}</p>
                  </div>
                </button>
              )) : (
                <div className="flex flex-col items-center justify-center h-64 text-slate-400 opacity-60">
                    <MessageSquare size={48} className="mb-4" />
                    <p className="font-bold text-sm text-center px-6">{isRTL ? 'ابدأ محادثة جديدة عبر تبويب جهات الاتصال' : 'Start a new chat via Contacts tab'}</p>
                </div>
              )
          ) : (
              // Contacts List
              <div className="space-y-4">
                  <div className="relative px-2">
                      <Search size={16} className="absolute start-5 top-1/2 -translate-y-1/2 text-slate-400"/>
                      <input 
                        type="text" 
                        value={contactSearch}
                        onChange={e => setContactSearch(e.target.value)}
                        placeholder={isRTL ? 'بحث عن موظف...' : 'Search employee...'}
                        className="w-full ps-10 p-3 bg-white dark:bg-slate-800 rounded-xl text-sm font-bold outline-none border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500/20"
                      />
                  </div>
                  <div className="space-y-2">
                      {filteredEmployees.length > 0 ? filteredEmployees.map(emp => (
                          <div key={emp.id} className="p-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center justify-between group hover:border-indigo-200 dark:hover:border-indigo-900 transition-colors">
                              <div className="flex items-center gap-3">
                                  <div className="relative">
                                      <img src={emp.avatarUrl || getMaleAvatarUrl(emp.name)} className="w-10 h-10 rounded-full bg-slate-100" />
                                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"></div>
                                  </div>
                                  <div>
                                      <p className="font-bold text-sm text-slate-800 dark:text-white">{emp.name}</p>
                                      <p className="text-[10px] text-slate-400">{emp.role}</p>
                                  </div>
                              </div>
                              <div className="flex gap-1">
                                  <button onClick={() => handleWhatsApp(emp.phone)} className={`p-2 rounded-xl text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 transition-colors ${(!emp.phone || emp.phone.length < 8) ? 'opacity-30 cursor-not-allowed' : ''}`}><MessageCircle size={16}/></button>
                                  <button onClick={() => window.open(`tel:${emp.phone}`, '_self')} className="p-2 rounded-xl text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-colors md:hidden"><Phone size={16}/></button>
                                  <button onClick={() => handleStartChat(emp.id)} className="p-2 rounded-xl text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"><MessageSquare size={16}/></button>
                              </div>
                          </div>
                      )) : (
                          <div className="text-center py-10 text-slate-400 font-bold opacity-60">
                              <Search size={32} className="mx-auto mb-2 opacity-50"/>
                              <p>{isRTL ? 'جاري تحميل الموظفين...' : 'Loading employees...'}</p>
                          </div>
                      )}
                  </div>
              </div>
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col bg-white dark:bg-slate-900 relative">
        {activeGroup ? (
          <>
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-white/80 dark:bg-slate-900/80 backdrop-blur-md z-10 sticky top-0">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/50 rounded-full flex items-center justify-center font-black text-indigo-600">
                    {getGroupName(activeGroup).charAt(0)}
                </div>
                <div>
                    <h3 className="font-black text-lg text-slate-800 dark:text-white leading-none flex items-center gap-2">
                        {getGroupName(activeGroup)}
                        {/* Auto-Sync Toggle in Header */}
                        <button 
                            onClick={() => setAutoSyncToWhatsApp(!autoSyncToWhatsApp)} 
                            className={`p-1 rounded-full transition-colors ${autoSyncToWhatsApp ? 'text-green-500 bg-green-50' : 'text-slate-300 hover:text-slate-500'}`}
                            title={isRTL ? 'مزامنة تلقائية للواتساب' : 'Auto-Sync to WhatsApp'}
                        >
                            <ToggleRight size={20} className={autoSyncToWhatsApp ? 'rotate-0' : 'rotate-180 opacity-50'} />
                        </button>
                    </h3>
                    <p className="text-xs font-bold text-slate-400 mt-1 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                        {t.members}: {activeGroup.memberIds.length}
                    </p>
                </div>
              </div>
              <div className="flex items-center gap-2" ref={callDropdownRef}>
                <button 
                    onClick={() => setShowWhatsAppModal(true)} 
                    className="p-2.5 bg-green-50 hover:bg-green-100 text-green-600 rounded-xl transition-all"
                    title={isRTL ? 'مجموعة الواتساب' : 'WhatsApp Group'}
                >
                    <QrCode size={18} />
                </button>
                <div className="relative">
                    <button onClick={() => setIsCallDropdownOpen(p => !p)} className="bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-white px-4 py-2.5 rounded-xl flex items-center gap-2 font-bold text-xs shadow-sm border border-slate-200 dark:border-slate-700 transition-all">
                    <Video size={16} className="text-indigo-500" /> {t.startCall} <ChevronDown size={14} className={`transition-transform ${isCallDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isCallDropdownOpen && (
                        <div className={`absolute top-full mt-2 w-56 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 z-20 p-1.5 space-y-1 animate-in fade-in zoom-in-95 ${isRTL ? 'start-0' : 'end-0'}`}>
                            <button onClick={() => { window.open('https://meet.google.com/new', '_blank'); setIsCallDropdownOpen(false); }} className="w-full flex items-center gap-3 p-3 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"><Video size={16} className="text-blue-500"/> {t.googleMeet}</button>
                        </div>
                    )}
                </div>
              </div>
            </div>
            
            <MessageList messages={activeMessages} currentUser={user} />
            
            <MessageInput groupId={activeGroup.id} sendMessage={sendMessage} t={t} activeMessages={activeMessages} isRTL={isRTL} autoSyncToWhatsApp={autoSyncToWhatsApp} />
          </>
        ) : activeChatGroupId ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
                <Loader2 size={32} className="animate-spin mb-4 text-indigo-500" />
                <p className="font-bold text-sm">{isRTL ? 'جاري تحميل المحادثة...' : 'Loading chat...'}</p>
            </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-300">
              <div className="w-24 h-24 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6 animate-pulse">
                  <MessageSquare size={40} />
              </div>
              <p className="font-black text-xl text-slate-400">{t.selectChat}</p>
          </div>
        )}
      </div>
      
      {showCreateGroupModal && <CreateGroupModal onClose={() => setShowCreateGroupModal(false)} allEmployees={allEmployees} allUsers={allUsers} createGroup={createChatGroup} t={t} isRTL={isRTL} user={user} setActiveChatGroupId={setActiveChatGroupId}/>}
      {showWhatsAppModal && activeGroup && <WhatsAppGroupModal onClose={() => setShowWhatsAppModal(false)} activeGroup={activeGroup} allUsers={allUsers} allEmployees={allEmployees} t={t} isRTL={isRTL} updateGroupLink={updateGroupLink} />}
    </div>
  );
};

const CreateGroupModal = ({ onClose, allEmployees, allUsers, createGroup, t, isRTL, user, setActiveChatGroupId }: any) => {
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => { const handleClickOutside = (event: MouseEvent) => { if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) setIsDropdownOpen(false); }; document.addEventListener('mousedown', handleClickOutside); return () => document.removeEventListener('mousedown', handleClickOutside); }, []);
  
  const filteredEmployees = allEmployees.filter((emp: Employee) => 
    normalizeName(emp.name) !== normalizeName(user?.displayName) && 
    emp.name && 
    typeof emp.name === 'string' && 
    emp.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedEmployeeObjects = useMemo(() => allEmployees.filter((emp: Employee) => selectedMembers.includes(emp.id)), [allEmployees, selectedMembers]);
  const toggleMember = (empId: string) => setSelectedMembers(prev => prev.includes(empId) ? prev.filter(id => id !== empId) : [...prev, empId]);

  useEffect(() => { if (selectedEmployeeObjects.length > 0) { const names = selectedEmployeeObjects.map((emp: Employee) => emp.name.split(' ')[0]); let autoName = ''; if (names.length > 2) autoName = isRTL ? `${names.slice(0, 2).join('، ')} وآخرون` : `${names.slice(0, 2).join(', ')} & others`; else autoName = names.join(isRTL ? ' و ' : ' & '); setGroupName(autoName); } else setGroupName(''); }, [selectedEmployeeObjects, isRTL]);
  
  const handleCreate = async () => { 
      if (groupName.trim() && selectedMembers.length > 0) { 
          const newId = await createGroup(groupName, selectedMembers); 
          if(newId) setActiveChatGroupId(newId);
          onClose(); 
      } 
  };

  return (
    <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[1000] flex items-center justify-center p-4" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[40px] shadow-2xl animate-in zoom-in-95 overflow-hidden">
        <div className="p-8 bg-slate-900 text-white flex justify-between items-center"><h3 className="font-black text-xl text-slate-800 dark:text-white">{t.createGroupTitle}</h3><button onClick={onClose} className="p-2 hover:bg-white dark:hover:bg-slate-800 rounded-full transition-colors"><X size={20} /></button></div>
        <div className="p-8 space-y-6">
            <div className="space-y-2"><label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">{t.groupName}</label><input type="text" value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder={t.groupNamePlaceholder} className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-indigo-500/20 rounded-2xl font-black text-slate-800 dark:text-white outline-none transition-all" /></div>
            <div className="space-y-2 relative" ref={dropdownRef}>
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">{t.selectMembers}</label>
                <button type="button" onClick={() => setIsDropdownOpen(prev => !prev)} className="w-full flex justify-between items-center px-5 py-4 bg-slate-50 dark:bg-slate-800 border-2 border-transparent hover:border-slate-200 dark:hover:border-slate-700 rounded-2xl font-bold text-left text-slate-800 dark:text-white transition-all"><span>{selectedMembers.length > 0 ? (isRTL ? `${selectedMembers.length} أعضاء تم اختيارهم` : `${selectedMembers.length} members selected`) : (isRTL ? 'اختر الأعضاء...' : 'Select members...')}</span><ChevronDown size={20} className={`text-slate-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} /></button>
                {isDropdownOpen && (
                    <div className="absolute top-full mt-2 w-full bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 z-10 p-3 space-y-3 animate-in fade-in zoom-in-95">
                        <div className="relative"><Search size={16} className="absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" /><input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder={isRTL ? 'ابحث عن موظفين...' : 'Search employees...'} className="w-full ps-10 p-3 bg-slate-100 dark:bg-slate-800 border-none rounded-xl font-bold text-sm outline-none focus:ring-2 focus:ring-indigo-500/20" /></div>
                        <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-1">
                            {filteredEmployees.length > 0 ? filteredEmployees.map((emp: Employee) => (
                                    <button key={emp.id} onClick={() => toggleMember(emp.id)} className={`w-full flex items-center justify-between p-2 rounded-xl text-start transition-colors ${selectedMembers.includes(emp.id) ? 'bg-indigo-50 dark:bg-indigo-900/30 ring-1 ring-indigo-500' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                                        <div className="flex items-center gap-3">
                                            <div className="relative"><img src={emp.avatarUrl || getMaleAvatarUrl(emp.name)} className="w-9 h-9 rounded-full border border-slate-200" alt={emp.name} /></div>
                                            <div className="flex flex-col"><span className="font-bold text-sm text-slate-800 dark:text-white">{emp.name}</span></div>
                                        </div>
                                        {selectedMembers.includes(emp.id) && <div className="w-6 h-6 bg-indigo-600 text-white rounded-full flex items-center justify-center"><Check size={12} /></div>}
                                    </button>
                                )) : (<div className="text-center py-8 text-sm text-slate-400 font-bold flex flex-col items-center gap-3"><Search size={32} className="opacity-30" /><span>{isRTL ? 'لم يتم العثور على موظفين' : 'No employees found'}</span></div>)}
                        </div>
                    </div>
                )}
            </div>
            {selectedMembers.length > 0 && (
                <div className="pt-2">
                    <div className="flex flex-wrap gap-2 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800">
                        {selectedEmployeeObjects.map((emp: Employee) => (
                            <div key={emp.id} className="flex items-center gap-2 bg-white dark:bg-slate-700 rounded-full py-1.5 ps-1.5 pe-3 shadow-sm border border-slate-100 dark:border-slate-600 animate-in zoom-in-95">
                                <img src={emp.avatarUrl || getMaleAvatarUrl(emp.name)} className="w-6 h-6 rounded-full" alt={emp.name}/>
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{emp.name}</span>
                                <button type="button" onClick={() => toggleMember(emp.id)} className="p-0.5 hover:bg-rose-100 text-slate-400 hover:text-rose-500 rounded-full transition-colors"><X size={12} /></button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
        <div className="p-8 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800 flex gap-4">
            <button onClick={onClose} className="flex-1 py-4 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-2xl font-black hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors">{t.cancel}</button>
            <button onClick={handleCreate} disabled={!groupName.trim() || selectedMembers.length === 0} className="flex-1 py-4 bg-indigo-600 text-white rounded-2xl font-black shadow-xl shadow-indigo-500/30 hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all">{t.create}</button>
        </div>
      </div>
    </div>
  );
};

const WhatsAppGroupModal = ({ onClose, activeGroup, allUsers, allEmployees, t, isRTL, updateGroupLink }: any) => {
    const { showToast } = useToast();
    const [inviteLink, setInviteLink] = useState(activeGroup.whatsAppInviteLink || '');
    
    // Determine link for QR Code: Prefer the saved group link, otherwise fallback to a generic wa.me
    const qrData = inviteLink || "https://wa.me/";

    const groupMembers = useMemo(() => {
        if (!activeGroup) return [];
        return activeGroup.memberIds.map((uid: string) => {
            const user = allUsers.find((u: UserAccount) => u.uid === uid);
            if (!user) return null;
            return allEmployees.find((emp: Employee) => normalizeName(emp.name) === normalizeName(user.displayName));
        }).filter(Boolean);
    }, [activeGroup, allUsers, allEmployees]);

    const phoneNumbers = useMemo(() => groupMembers.map((emp: Employee) => emp.phone?.replace(/\D/g, '')).filter(Boolean).join(','), [groupMembers]);

    const handleCopy = () => {
        navigator.clipboard.writeText(phoneNumbers);
        showToast(t.copied);
    };

    const handleSaveLink = () => {
        updateGroupLink(activeGroup.id, inviteLink);
        showToast(isRTL ? 'تم حفظ رابط المجموعة' : 'Group Link Saved', 'success');
    };

    return (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-[1000] flex items-center justify-center p-4" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[40px] shadow-2xl animate-in zoom-in-95 overflow-hidden">
                <div className="p-8 bg-slate-900 text-white flex justify-between items-center">
                    <h3 className="font-black text-xl flex items-center gap-3"><MessageCircle size={24} className="text-green-400"/> {t.whatsAppModalTitle}</h3>
                    <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors"><X size={24} /></button>
                </div>
                
                <div className="p-8 space-y-6">
                    {/* QR Code Section */}
                    <div className="flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-800/50 p-6 rounded-3xl border border-slate-100 dark:border-slate-800">
                        <img 
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(qrData)}`} 
                            alt="WhatsApp QR Code" 
                            className="w-40 h-40 rounded-xl shadow-sm border-4 border-white dark:border-slate-700"
                        />
                        <p className="mt-4 text-xs font-bold text-slate-500 text-center">
                            {inviteLink ? (isRTL ? 'امسح الرمز للانضمام للمجموعة' : 'Scan to join group') : (isRTL ? 'أضف رابط المجموعة لتفعيل الباركود' : 'Add Group Link to enable QR')}
                        </p>
                    </div>

                    {/* Link Input Section */}
                    <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1 flex items-center gap-2"><Link size={12}/> {isRTL ? 'رابط دعوة المجموعة' : 'Group Invite Link'}</label>
                        <div className="flex gap-2">
                            <input 
                                type="text" 
                                value={inviteLink} 
                                onChange={(e) => setInviteLink(e.target.value)} 
                                placeholder="https://chat.whatsapp.com/..." 
                                className="flex-1 px-4 py-3 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-green-500/20 rounded-xl font-bold text-sm text-slate-800 dark:text-white outline-none transition-all"
                            />
                            <button onClick={handleSaveLink} className="bg-slate-100 hover:bg-green-100 text-slate-600 hover:text-green-700 p-3 rounded-xl transition-all"><Check size={18}/></button>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">{t.groupMembersList}</label>
                        <div className="max-h-40 overflow-y-auto custom-scrollbar space-y-2 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                            {groupMembers.length > 0 ? groupMembers.map((emp: Employee) => (
                                <div key={emp.id} className="flex items-center justify-between p-3 bg-white dark:bg-slate-700 rounded-xl shadow-sm border border-slate-100 dark:border-slate-600">
                                    <div className="flex items-center gap-3">
                                        <img src={emp.avatarUrl || getMaleAvatarUrl(emp.name)} className="w-8 h-8 rounded-full border border-slate-100" alt={emp.name}/>
                                        <span className="text-sm font-bold text-slate-800 dark:text-white">{emp.name}</span>
                                    </div>
                                    <span className="text-xs font-mono font-bold text-slate-400 bg-slate-50 dark:bg-slate-800 px-2 py-1 rounded-lg">{emp.phone || (isRTL ? 'لا يوجد رقم' : 'No Number')}</span>
                                </div>
                            )) : <p className="text-center text-xs text-slate-400 py-8 font-bold opacity-50">{t.noPhonesAvailable}</p>}
                        </div>
                    </div>
                </div>
                <div className="p-8 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800">
                    <button onClick={handleCopy} disabled={!phoneNumbers} className="w-full py-4 bg-green-500 hover:bg-green-600 text-white rounded-2xl font-black flex items-center justify-center gap-2 shadow-lg shadow-green-500/30 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                        <Copy size={20}/> {t.copyNumbers}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default TeamHub;