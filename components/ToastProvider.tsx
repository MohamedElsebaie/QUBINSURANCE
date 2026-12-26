import React, { useState, createContext, useContext, useCallback } from 'react';
import { CheckCircle, AlertCircle, X, Info } from 'lucide-react';
import useAppStore from '../store/useAppStore';

type ToastType = 'success' | 'error' | 'info';

export interface ToastHistoryItem {
  id: string;
  message: string;
  type: ToastType;
  timestamp: string;
}

interface Toast extends ToastHistoryItem {}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
  history: ToastHistoryItem[];
  clearHistory: () => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
};

const HISTORY_STORAGE_KEY = 'qubi_notification_history_v1';

const loadInitialHistory = (): ToastHistoryItem[] => {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 50) : [];
  } catch {
    return [];
  }
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [history, setHistory] = useState<ToastHistoryItem[]>(loadInitialHistory);

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const entry: ToastHistoryItem = {
      id,
      message,
      type,
      timestamp: new Date().toISOString()
    };

    setHistory(prev => {
      const next = [entry, ...prev].slice(0, 50);
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    // Always show error toasts; respect in-app notification toggle for success/info
    const inAppEnabled = useAppStore.getState().systemSettings?.notifications?.inAppEnabled !== false;
    if (type !== 'error' && !inAppEnabled) return;

    setToasts(prev => [...prev, entry]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, history, clearHistory }}>
      {children}
      <div className="fixed bottom-5 end-5 z-[9999] flex flex-col gap-2.5 pointer-events-none max-w-sm w-full px-4 sm:px-0">
        {toasts.map(toast => (
          <div
            key={toast.id}
            role="status"
            aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
            className={`
              flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border pointer-events-auto transition-all duration-200
              ${toast.type === 'success' ? 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-800/80 text-slate-900 dark:text-slate-100' : ''}
              ${toast.type === 'error' ? 'bg-white dark:bg-slate-900 border-rose-200 dark:border-rose-800/80 text-slate-900 dark:text-slate-100' : ''}
              ${toast.type === 'info' ? 'bg-white dark:bg-slate-900 border-indigo-200 dark:border-indigo-800/80 text-slate-900 dark:text-slate-100' : ''}
            `}
          >
            {toast.type === 'success' && <CheckCircle size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />}
            {toast.type === 'error' && <AlertCircle size={18} className="text-rose-600 dark:text-rose-400 shrink-0" />}
            {toast.type === 'info' && <Info size={18} className="text-indigo-600 dark:text-indigo-400 shrink-0" />}
            <span className="font-semibold text-sm flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors p-1 rounded-lg shrink-0"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
