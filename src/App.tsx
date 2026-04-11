import React, { useState, useEffect, useRef } from 'react';
import { 
  auth, 
  db, 
  googleProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  FirebaseUser,
  handleFirestoreError,
  OperationType
} from './lib/firebase';
import { 
  doc, 
  setDoc, 
  getDoc, 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  Timestamp,
  serverTimestamp
} from 'firebase/firestore';
import { GoogleGenAI } from '@google/genai';
import CameraView from './components/CameraView';
import Dashboard from './components/Dashboard';
import { 
  Eye, 
  LogOut, 
  Play, 
  Square, 
  LayoutDashboard, 
  Camera as CameraIcon,
  Settings,
  User as UserIcon,
  Brain
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSession, setActiveSession] = useState<string | null>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [view, setView] = useState<'camera' | 'dashboard' | 'settings'>('camera');
  const [eyeHealthScore, setEyeHealthScore] = useState(100);
  const [safeThreshold, setSafeThreshold] = useState(25);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Session tracking refs
  const sessionStartTime = useRef<number | null>(null);
  const sessionDistances = useRef<number[]>([]);
  const sessionWarnings = useRef(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        // Fetch user profile and sessions
        fetchUserData(u.uid);
        subscribeToSessions(u.uid);
      }
    });
    return unsubscribe;
  }, []);

  const fetchUserData = async (uid: string) => {
    try {
      const userDoc = await getDoc(doc(db, 'users', uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setEyeHealthScore(data.eyeHealthScore || 100);
        setSafeThreshold(data.safeThreshold || 25);
      } else {
        // Create initial user profile
        await setDoc(doc(db, 'users', uid), {
          uid,
          email: auth.currentUser?.email,
          displayName: auth.currentUser?.displayName,
          eyeHealthScore: 100,
          totalScreenTime: 0,
          lastUpdated: serverTimestamp()
        });
      }
    } catch (e) {
      console.error("Error fetching user data", e);
    }
  };

  const subscribeToSessions = (uid: string) => {
    const q = query(
      collection(db, 'sessions'),
      where('uid', '==', uid),
      orderBy('startTime', 'desc')
    );
    return onSnapshot(q, (snapshot) => {
      const sessionData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setSessions(sessionData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'sessions');
    });
  };

  const startSession = () => {
    if (window.navigator && window.navigator.vibrate) window.navigator.vibrate(10);
    sessionStartTime.current = Date.now();
    sessionDistances.current = [];
    sessionWarnings.current = 0;
    setActiveSession('active');
  };

  const stopSession = async () => {
    if (window.navigator && window.navigator.vibrate) window.navigator.vibrate(10);
    if (!sessionStartTime.current || !user) return;

    const endTime = Date.now();
    const duration = (endTime - sessionStartTime.current) / 60000; // minutes
    const avgDistance = sessionDistances.current.length > 0 
      ? sessionDistances.current.reduce((a, b) => a + b, 0) / sessionDistances.current.length 
      : 0;

    setIsAnalyzing(true);
    
    // Use Gemini to predict risk level and eye health score impact
    try {
      const prediction = await predictRisk(duration, avgDistance, sessionWarnings.current);
      
      const sessionData = {
        uid: user.uid,
        startTime: Timestamp.fromMillis(sessionStartTime.current),
        endTime: Timestamp.fromMillis(endTime),
        duration,
        avgDistance,
        warningCount: sessionWarnings.current,
        riskLevel: prediction.riskLevel,
      };

      await addDoc(collection(db, 'sessions'), sessionData);

      // Update user profile
      const newScore = Math.max(0, Math.min(100, eyeHealthScore + prediction.scoreImpact));
      setEyeHealthScore(newScore);
      await setDoc(doc(db, 'users', user.uid), {
        eyeHealthScore: newScore,
        lastUpdated: serverTimestamp()
      }, { merge: true });

    } catch (e) {
      console.error("Error saving session", e);
    } finally {
      setIsAnalyzing(false);
      setActiveSession(null);
      sessionStartTime.current = null;
    }
  };

  const predictRisk = async (duration: number, avgDistance: number, warnings: number) => {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze screen usage data and return risk level (Safe, Moderate, High Risk) and eye health score impact (integer between -10 and +2).
        Data: Duration: ${duration} mins, Avg Distance: ${avgDistance} cm, Warnings: ${warnings}.
        Return JSON format: { "riskLevel": "...", "scoreImpact": ... }`,
        config: { responseMimeType: "application/json" }
      });
      
      const text = response.text;
      if (!text) throw new Error("Empty AI response");
      
      try {
        return JSON.parse(text);
      } catch (parseError) {
        console.error("Failed to parse AI response:", text);
        // Fallback logic if JSON is malformed
        if (text.includes("High Risk")) return { riskLevel: "High Risk", scoreImpact: -3 };
        if (text.includes("Moderate")) return { riskLevel: "Moderate", scoreImpact: -1 };
        return { riskLevel: "Safe", scoreImpact: 0 };
      }
    } catch (e) {
      console.error("AI Prediction failed", e);
      return { riskLevel: "Moderate", scoreImpact: -1 };
    }
  };

  const handleDistanceUpdate = (distance: number) => {
    if (activeSession) {
      sessionDistances.current.push(distance);
      if (distance < safeThreshold) {
        sessionWarnings.current += 1;
      }
    }
  };

  const login = () => signInWithPopup(auth, googleProvider);
  const logout = () => signOut(auth);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-center">
          <Eye className="w-16 h-16 text-blue-500 animate-pulse mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white">SafeVision AI</h1>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-slate-900 p-8 rounded-3xl border border-slate-800 shadow-2xl text-center"
        >
          <div className="w-20 h-20 bg-blue-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <Eye className="w-10 h-10 text-blue-500" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">SafeVision AI</h1>
          <p className="text-slate-400 mb-8">Protect your eyes with smart distance detection and real-time health analytics.</p>
          <button 
            onClick={login}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-3 shadow-lg shadow-blue-500/20"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-6 h-6 bg-white rounded-full p-1" alt="Google" />
            Continue with Google
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <div className="bg-blue-600 p-1.5 rounded-lg">
            <Eye className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-slate-900 text-lg hidden sm:inline">SafeVision AI</span>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-xs font-semibold text-slate-600">AI Monitoring Active</span>
          </div>
          <button onClick={logout} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-500">
            <LogOut className="w-5 h-5" />
          </button>
          <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-white shadow-sm">
            <img src={user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`} alt="Profile" />
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 max-w-7xl mx-auto w-full pb-24 sm:pb-6">
        <AnimatePresence mode="wait">
          {view === 'camera' ? (
            <motion.div 
              key="camera"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Vision Monitor</h2>
                  <p className="text-slate-500">Real-time screen distance tracking</p>
                </div>
                {!activeSession ? (
                  <button 
                    onClick={startSession}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-lg shadow-blue-500/20 transition-all active:scale-95"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    Start Session
                  </button>
                ) : (
                  <button 
                    onClick={stopSession}
                    disabled={isAnalyzing}
                    className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-lg shadow-red-500/20 transition-all active:scale-95 disabled:opacity-50"
                  >
                    {isAnalyzing ? (
                      <div className="animate-spin rounded-full h-5 w-5 border-2 border-white/30 border-t-white"></div>
                    ) : (
                      <Square className="w-5 h-5 fill-current" />
                    )}
                    {isAnalyzing ? 'Analyzing...' : 'Stop Session'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <CameraView onDistanceUpdate={handleDistanceUpdate} safeThreshold={safeThreshold} />
                </div>
                <div className="space-y-6">
                  <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                    <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2">
                      <Brain className="w-5 h-5 text-purple-500" />
                      Live Insights
                    </h3>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl">
                        <span className="text-sm text-slate-600">Warnings</span>
                        <span className={`font-mono font-bold ${sessionWarnings.current > 5 ? 'text-red-500' : 'text-slate-900'}`}>
                          {sessionWarnings.current}
                        </span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl">
                        <span className="text-sm text-slate-600">Session Time</span>
                        <span className="font-mono font-bold text-slate-900">
                          {activeSession ? `${Math.floor((Date.now() - (sessionStartTime.current || 0)) / 1000)}s` : '0s'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 rounded-3xl shadow-lg text-white">
                    <h3 className="font-bold mb-2">Eye Health Tip</h3>
                    <p className="text-blue-100 text-sm leading-relaxed">
                      Follow the 20-20-20 rule: Every 20 minutes, look at something 20 feet away for 20 seconds.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : view === 'dashboard' ? (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-slate-900">Health Analytics</h2>
                <p className="text-slate-500">Insights from your usage patterns</p>
              </div>
              <Dashboard sessions={sessions} eyeHealthScore={eyeHealthScore} />
            </motion.div>
          ) : view === 'settings' ? (
            <motion.div 
              key="settings"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-2xl mx-auto"
            >
              <div className="mb-8">
                <h2 className="text-2xl font-bold text-slate-900">System Settings</h2>
                <p className="text-slate-500">Customize your monitoring experience</p>
              </div>

              <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="p-8 space-y-8">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <div>
                        <h4 className="font-bold text-slate-900">Safe Distance Threshold</h4>
                        <p className="text-sm text-slate-500">Minimum distance before triggering an alert</p>
                      </div>
                      <span className="text-2xl font-mono font-bold text-blue-600">{safeThreshold}cm</span>
                    </div>
                    <input 
                      type="range" 
                      min="15" 
                      max="50" 
                      value={safeThreshold} 
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setSafeThreshold(val);
                        if (user) {
                          setDoc(doc(db, 'users', user.uid), { safeThreshold: val }, { merge: true });
                        }
                      }}
                      className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                    <div className="flex justify-between text-xs text-slate-400 font-medium">
                      <span>15cm (Close)</span>
                      <span>50cm (Far)</span>
                    </div>
                  </div>

                  <hr className="border-slate-100" />

                  <div className="space-y-4">
                    <h4 className="font-bold text-slate-900">Profile Information</h4>
                    <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-2xl">
                      <img src={user.photoURL || ''} alt="" className="w-12 h-12 rounded-full" />
                      <div>
                        <p className="font-bold text-slate-900">{user.displayName}</p>
                        <p className="text-sm text-slate-500">{user.email}</p>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="bg-slate-50 p-6 flex justify-between items-center">
                  <p className="text-xs text-slate-400">Settings are automatically saved to your profile.</p>
                  <button 
                    onClick={() => setView('camera')}
                    className="text-sm font-bold text-blue-600 hover:text-blue-700"
                  >
                    Back to Monitor
                  </button>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </main>

      {/* Bottom Navigation (Android Material 3 Style) */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-slate-100 px-4 py-3 pb-safe flex justify-around items-center z-40 sm:hidden shadow-[0_-4px_20px_rgba(0,0,0,0.03)]">
        <NavButton 
          active={view === 'camera'} 
          onClick={() => setView('camera')} 
          icon={<CameraIcon />} 
          label="Monitor" 
        />
        <NavButton 
          active={view === 'dashboard'} 
          onClick={() => setView('dashboard')} 
          icon={<LayoutDashboard />} 
          label="Stats" 
        />
        <NavButton 
          active={view === 'settings'} 
          onClick={() => setView('settings')} 
          icon={<Settings />} 
          label="Settings" 
        />
      </nav>

      {/* Sidebar Navigation (Desktop) */}
      <div className="hidden sm:flex fixed left-0 top-20 bottom-0 w-20 bg-white border-r border-slate-200 flex-col items-center py-8 gap-8 z-20">
        <SideButton 
          active={view === 'camera'} 
          onClick={() => setView('camera')} 
          icon={<CameraIcon />} 
          tooltip="Monitor"
        />
        <SideButton 
          active={view === 'dashboard'} 
          onClick={() => setView('dashboard')} 
          icon={<LayoutDashboard />} 
          tooltip="Analytics"
        />
        <SideButton 
          active={view === 'settings'} 
          onClick={() => setView('settings')} 
          icon={<Settings />} 
          tooltip="Settings"
        />
      </div>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={() => {
        if (window.navigator && window.navigator.vibrate) window.navigator.vibrate(5);
        onClick();
      }}
      className="flex flex-col items-center gap-1 flex-1 relative py-1"
    >
      <div className={`px-5 py-1 rounded-full transition-all duration-300 ${active ? 'bg-blue-100 text-blue-700' : 'text-slate-500'}`}>
        {React.cloneElement(icon as React.ReactElement, { className: 'w-6 h-6' } as any)}
      </div>
      <span className={`text-[11px] font-medium transition-colors ${active ? 'text-blue-700 font-bold' : 'text-slate-500'}`}>{label}</span>
    </button>
  );
}

function SideButton({ active, onClick, icon, tooltip }: { active: boolean, onClick: () => void, icon: React.ReactNode, tooltip: string }) {
  return (
    <button 
      onClick={onClick}
      className={`p-3 rounded-2xl transition-all group relative ${active ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/30' : 'text-slate-400 hover:bg-slate-100'}`}
    >
      {React.cloneElement(icon as React.ReactElement, { className: 'w-6 h-6' } as any)}
      <span className="absolute left-full ml-4 px-2 py-1 bg-slate-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap">
        {tooltip}
      </span>
    </button>
  );
}
