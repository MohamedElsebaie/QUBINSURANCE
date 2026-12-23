
import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Trash2, ShieldAlert } from 'lucide-react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
}

class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false
  };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("🚨 Critical System Failure:", error, errorInfo);
    // Here you would send logs to a service like Sentry
  }

  handleHardReset = () => {
    if (window.confirm("تحذير: سيتم مسح الذاكرة المؤقتة وإعادة تحميل النظام. هل أنت متأكد؟\nWarning: This will clear local cache and reload. Continue?")) {
        localStorage.clear();
        sessionStorage.clear();
        window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white p-6 text-center font-sans" dir="ltr">
          <div className="bg-slate-900 border border-rose-900/50 p-10 rounded-[40px] shadow-2xl max-w-2xl w-full relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-rose-600 via-orange-600 to-rose-600 animate-pulse"></div>
            
            <div className="w-24 h-24 bg-rose-500/10 rounded-full flex items-center justify-center mb-6 mx-auto border border-rose-500/20">
              <ShieldAlert size={48} className="text-rose-500" />
            </div>
            
            <h1 className="text-3xl font-black mb-2 tracking-tight text-white">System Protection Mode</h1>
            <p className="text-slate-400 font-medium mb-8">
              The application encountered a critical error and stopped to protect data integrity.
            </p>
            
            <div className="bg-black/50 p-6 rounded-2xl text-left font-mono text-xs text-rose-300 overflow-auto max-h-48 mb-8 border border-white/5 custom-scrollbar">
                <p className="mb-2 font-bold text-rose-500">// ERROR TRACE:</p>
                {this.state.error?.message || "Unknown Error"}
                {this.state.error?.stack && (
                    <div className="mt-4 opacity-70 whitespace-pre-wrap">{this.state.error.stack}</div>
                )}
            </div>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button
                    onClick={() => window.location.reload()}
                    className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white px-8 py-4 rounded-xl font-bold transition-all active:scale-95 shadow-lg shadow-indigo-900/20"
                >
                    <RefreshCw size={20} />
                    <span>System Reload</span>
                </button>
                
                <button
                    onClick={this.handleHardReset}
                    className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-rose-900/30 text-rose-400 border border-slate-700 hover:border-rose-800 px-8 py-4 rounded-xl font-bold transition-all active:scale-95"
                >
                    <Trash2 size={20} />
                    <span>Emergency Reset</span>
                </button>
            </div>
            
            <p className="mt-8 text-[10px] text-slate-600 font-bold uppercase tracking-[0.3em]">QUBI SafeGuard Protocol v2.8.8</p>
          </div>
        </div>
      );
    }

    return (this as any).props.children;
  }
}

export default ErrorBoundary;
