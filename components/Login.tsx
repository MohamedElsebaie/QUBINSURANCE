
import React, { useState } from 'react';
import { auth, db } from '../firebaseConfig';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Lock, Mail, Loader2, ShieldCheck, UserCheck, Zap, UserPlus, WifiOff } from 'lucide-react';
import { UserRole, UserAccount } from '../types';
import useAppStore from '../store/useAppStore';

const Login: React.FC = () => {
  const { lang, setUser } = useAppStore(state => ({
      lang: state.lang,
      setUser: state.setUser
  }));
  const isRTL = lang === 'ar';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [isNetworkError, setIsNetworkError] = useState(false);

  const handleOfflineLogin = (customEmail?: string, customName?: string) => {
    const offlineUser: UserAccount = {
      uid: 'offline-' + Date.now(),
      email: customEmail || email || 'admin@qubi.qa',
      displayName: customName || (email ? email.split('@')[0] : (isRTL ? 'مدير نظام (محلي)' : 'Local Admin')),
      role: 'Admin' as UserRole,
      lastLogin: new Date().toISOString(),
      isOfflineMode: true
    };
    setUser(offlineUser);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setErrorDetail(null);
    setIsNetworkError(false);

    try {
      let userCredential;
      if (isRegistering) {
        userCredential = await createUserWithEmailAndPassword(auth, email, password);
      } else {
        userCredential = await signInWithEmailAndPassword(auth, email, password);
      }
      const user = userCredential.user;
      
      let role = 'Admin';
      let displayName = user.email?.split('@')[0] || 'User';

      try {
        const userDocRef = doc(db, 'users', user.uid);
        const userDocSnap = await getDoc(userDocRef);
        
        if (userDocSnap.exists()) {
            const userData = userDocSnap.data() as UserAccount;
            role = userData.role || role;
            displayName = userData.displayName || displayName;
        } else {
            const newProfile: UserAccount = {
                uid: user.uid,
                email: user.email || '',
                displayName: displayName,
                role: role as any,
                lastLogin: new Date().toISOString(),
                isOfflineMode: false
            };
            await setDoc(userDocRef, newProfile);
        }
      } catch (dbErr) {
        console.warn("Firestore unreachable, using authenticated user profile:", dbErr);
      }

      const appUser: UserAccount = {
          uid: user.uid,
          email: user.email || '',
          displayName: displayName,
          role: role as any,
          lastLogin: new Date().toISOString(),
          isOfflineMode: false
      };
      
      setUser(appUser);
    } catch (err: any) {
      console.error(err);
      const errMsg = err?.message || String(err);
      setErrorDetail(errMsg);

      if (err.code === 'auth/network-request-failed' || errMsg.includes('network-request-failed') || errMsg.includes('network')) {
        setIsNetworkError(true);
        setError(isRTL 
          ? "تعذر الاتصال بسيرفر Firebase (خطأ في شبكة الاتصال). يمكنك الدخول مباشرة بالوضع المحلي بدون اتصال." 
          : "Could not reach Firebase Auth server (Network error). You can login using Local / Offline Mode.");
      } else if (isRegistering) {
        setError(isRTL ? "فشل إنشاء الحساب. تأكد من أن البريد الإلكتروني صحيح وكلمة المرور 6 أحرف على الأقل" : "Registration failed. Verify email format and ensure password is at least 6 characters.");
      } else {
        setError(isRTL ? "خطأ في البريد الإلكتروني أو كلمة المرور" : "Invalid email or password");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setIsLoading(true);
    setError(null);
    setErrorDetail(null);
    setIsNetworkError(false);
    try {
      const demoEmail = 'demo@qubi.qa';
      const demoPassword = 'DemoPassword123!';
      let userCredential;

      try {
        userCredential = await signInWithEmailAndPassword(auth, demoEmail, demoPassword);
      } catch (signInErr: any) {
        if (signInErr.code === 'auth/user-not-found' || signInErr.code === 'auth/invalid-credential' || signInErr.code === 'auth/invalid-login-credentials') {
          userCredential = await createUserWithEmailAndPassword(auth, demoEmail, demoPassword);
        } else {
          throw signInErr;
        }
      }

      const user = userCredential.user;

      const demoUser: UserAccount = {
          uid: user.uid,
          email: 'demo@qubi.qa',
          displayName: isRTL ? 'مدير نظام (سحابي)' : 'Cloud Admin',
          role: 'Admin' as UserRole,
          lastLogin: new Date().toISOString(),
          isOfflineMode: false
      };

      try {
        await setDoc(doc(db, 'users', user.uid), demoUser, { merge: true });
      } catch (dbErr) {
        console.warn("Firestore sync skipped in demo login:", dbErr);
      }

      setUser(demoUser);
    } catch (err: any) {
      console.error(err);
      const errMsg = err?.message || String(err);
      
      // Auto fallback to local offline mode on any network error so user is never blocked!
      if (err.code === 'auth/network-request-failed' || errMsg.includes('network-request-failed') || errMsg.includes('network')) {
        console.warn("Firebase Auth network error detected during Quick Login. Falling back to local offline mode.");
        handleOfflineLogin('demo@qubi.qa', isRTL ? 'مدير نظام (محلي)' : 'Local Admin');
        return;
      }

      setErrorDetail(errMsg);
      setError(isRTL ? "فشل الاتصال بقاعدة البيانات. يمكنك استخدام الدخول السريع بالوضع المحلي." : "Database connection failed. You can use local offline mode.");
      setIsNetworkError(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-[100dvh] w-full bg-slate-950 overflow-y-auto overflow-x-hidden relative font-cairo custom-scrollbar" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px]"></div>
      </div>
      <div className="min-h-full w-full flex items-center justify-center p-4 py-6">
        <div className="w-full max-w-[440px] relative z-10 animate-in fade-in zoom-in duration-500 my-auto">
          <div className="bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[36px] shadow-2xl p-6 sm:p-8 group">
            <div className="flex flex-col items-center text-center mb-6">
              <div className="w-16 h-16 bg-indigo-600 rounded-[22px] flex items-center justify-center text-white mb-4 shadow-2xl shadow-indigo-600/20">
                  <ShieldCheck size={36} />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mb-1">نظام التأمين الموحد</h1>
              <p className="text-slate-400 font-medium text-xs sm:text-sm">QUBI Enterprise Edition</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] px-1">{isRTL ? 'البريد الإلكتروني' : 'Email'}</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full pl-12 pr-5 py-3 bg-white/5 border border-white/10 rounded-2xl text-white font-bold outline-none focus:border-indigo-500 transition-colors" placeholder="admin@qubi.qa" required />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] px-1">{isRTL ? 'كلمة المرور' : 'Password'}</label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full pl-12 pr-5 py-3 bg-white/5 border border-white/10 rounded-2xl text-white font-bold outline-none focus:border-indigo-500 transition-colors" placeholder="••••••••" required />
                </div>
              </div>

              {error && (
                <div className="flex flex-col gap-2 text-rose-400 bg-rose-400/10 p-3.5 rounded-2xl border border-rose-400/20 text-xs sm:text-sm font-bold">
                  <div>{error}</div>
                  {errorDetail && (
                    <div className="text-[11px] font-mono text-rose-300/80 break-all border-t border-rose-400/10 pt-1.5 mt-0.5">
                      {errorDetail}
                    </div>
                  )}
                  {isNetworkError && (
                    <button
                      type="button"
                      onClick={() => handleOfflineLogin(email, email ? email.split('@')[0] : undefined)}
                      className="mt-1.5 w-full py-2.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/30 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all active:scale-95"
                    >
                      <WifiOff size={16} />
                      <span>{isRTL ? 'المتابعة والدخول في الوضع المحلي (Offline Mode)' : 'Continue in Local / Offline Mode'}</span>
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                  <button type="submit" disabled={isLoading} className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black text-base shadow-xl flex items-center justify-center gap-3 active:scale-95 disabled:opacity-50 transition-all">
                    {isLoading ? <Loader2 className="animate-spin" size={22} /> : (isRegistering ? <UserPlus size={22} /> : <UserCheck size={22} />)}
                    <span>{isRegistering ? (isRTL ? 'إنشاء حساب جديد' : 'Create New Account') : (isRTL ? 'تسجيل الدخول' : 'Sign In')}</span>
                  </button>
                  
                  <button type="button" onClick={() => setIsRegistering(!isRegistering)} className="w-full py-2 text-slate-400 hover:text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-colors">
                    <span>{isRegistering ? (isRTL ? 'لديك حساب بالفعل؟ سجل دخولك' : 'Already have an account? Sign In') : (isRTL ? 'ليس لديك حساب؟ سجل حساباً جديداً' : 'Don\'t have an account? Sign Up')}</span>
                  </button>

                  <div className="relative flex py-1 items-center">
                      <div className="flex-grow border-t border-white/10"></div>
                      <span className="flex-shrink mx-4 text-slate-500 text-xs uppercase font-black tracking-widest">{isRTL ? 'أو' : 'OR'}</span>
                      <div className="flex-grow border-t border-white/10"></div>
                  </div>

                  <button type="button" onClick={handleDemoLogin} className="w-full py-3 bg-white/10 text-indigo-300 rounded-2xl font-bold text-sm border border-white/10 flex items-center justify-center gap-2 hover:bg-white/20 active:scale-95 transition-all">
                    <Zap size={16} className="text-amber-400 fill-amber-400" />
                    <span>{isRTL ? 'الدخول السريع (الوضع التلقائي)' : 'Quick Login (Auto Mode)'}</span>
                  </button>

                  <button type="button" onClick={() => handleOfflineLogin()} className="w-full py-2.5 bg-slate-900/60 text-slate-400 hover:text-slate-200 rounded-2xl font-bold text-xs border border-white/5 flex items-center justify-center gap-2 hover:bg-slate-900 transition-all">
                    <WifiOff size={14} />
                    <span>{isRTL ? 'الدخول في الوضع المحلي (بدون شبكة / Offline)' : 'Login in Local Offline Mode'}</span>
                  </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;

