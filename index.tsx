
import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { motion, AnimatePresence } from 'framer-motion';

// Components
import CitizenAuth from './components/Auth/CitizenAuth';
import OfficialAuth from './components/Auth/OfficialAuth';
import CitizenDashboard from './components/Dashboard/CitizenDashboard';
import OfficialDashboard from './components/Dashboard/OfficialDashboard';
import DottedGlowBackground from './components/DottedGlowBackground';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  read: boolean;
  timestamp: number;
}

function App() {
  const [view, setView] = useState<'landing' | 'citizen-auth' | 'official-auth' | 'citizen-dash' | 'official-dash'>('landing');
  const [user, setUser] = useState<any>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    document.body.className = theme === 'light' ? 'light-theme' : '';
  }, [theme]);

  // Mock initial notification
  useEffect(() => {
    if (user) {
      const welcome: Notification = {
        id: 'n1',
        title: 'Security Sync',
        message: 'Your biometric watch-session is now active.',
        type: 'success',
        read: false,
        timestamp: Date.now()
      };
      setNotifications([welcome]);
    }
  }, [user]);

  const handleAuthSuccess = (role: 'citizen' | 'official', userData: any) => {
    setUser(userData);
    setView(role === 'citizen' ? 'citizen-dash' : 'official-dash');
  };

  const logout = () => {
    setUser(null);
    setView('landing');
    setShowLogoutModal(false);
  };

  const deleteAccount = () => {
    // Permanent deletion logic
    localStorage.removeItem(`profile_${user?.email}`);
    localStorage.removeItem(`tax_watch_reports_${user?.email}`);
    logout();
    setShowDeleteModal(false);
  };

  const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');

  return (
    <div className={`min-h-screen w-full relative overflow-hidden font-sans theme-transition`}>
      <DottedGlowBackground 
        gap={30} 
        radius={1.2} 
        color={theme === 'dark' ? "rgba(16, 185, 129, 0.05)" : "rgba(16, 185, 129, 0.1)"}
        glowColor="rgba(16, 185, 129, 0.2)" 
      />

      <nav className="fixed top-0 w-full z-50 p-6 flex justify-between items-center backdrop-blur-md border-b border-white/5">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => !user && setView('landing')}>
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center font-bold text-black shadow-lg shadow-emerald-500/20">T</div>
          <span className={`text-xl font-bold tracking-tight ${theme === 'light' ? 'text-zinc-900' : 'text-white'}`}>Tax Watch</span>
        </div>
        
        <div className="flex items-center gap-4">
          <button 
            onClick={toggleTheme}
            className="p-2 rounded-full border border-zinc-500/10 hover:bg-zinc-500/5 transition-colors"
            title="Toggle Theme"
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>

          {user ? (
            <div className="flex items-center gap-4">
              <div className="relative cursor-pointer group">
                <span className="text-xl">🔔</span>
                {notifications.some(n => !n.read) && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-zinc-900 animate-pulse" />
                )}
                {/* Simple Notification Dropdown */}
                <div className="absolute top-full right-0 w-64 bg-zinc-900 border border-white/10 rounded-2xl p-4 mt-2 opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all shadow-2xl">
                  <p className="text-[10px] font-black uppercase text-zinc-500 mb-2">Notifications</p>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-zinc-600 italic">No new alerts</p>
                  ) : (
                    notifications.map(n => (
                      <div key={n.id} className="py-2 border-b border-white/5 last:border-0">
                        <p className="text-xs font-bold text-emerald-400">{n.title}</p>
                        <p className="text-[10px] text-zinc-400">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
              <button 
                onClick={() => setShowLogoutModal(true)}
                className="px-4 py-2 rounded-full border border-zinc-500/10 hover:bg-zinc-500/5 transition-colors text-sm font-bold"
              >
                Logout
              </button>
            </div>
          ) : (
            view !== 'landing' && (
               <button onClick={() => setView('landing')} className="text-sm text-zinc-400 hover:text-emerald-500 transition-colors">Back Home</button>
            )
          )}
        </div>
      </nav>

      <main className="relative z-10 pt-24 min-h-screen flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          {view === 'landing' && (
            <motion.div 
              key="landing"
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
              className="text-center max-w-4xl px-6"
            >
              <h1 className={`text-6xl md:text-8xl font-black mb-6 tracking-tighter ${theme === 'light' ? 'text-zinc-900' : 'bg-gradient-to-br from-white via-white to-zinc-500 bg-clip-text text-transparent'}`}>
                Transparency <br/> for the People.
              </h1>
              <p className="text-xl text-zinc-400 mb-12 max-w-2xl mx-auto leading-relaxed">
                Join the national movement to track tax spending, fight corruption, and ensure every cent is accounted for.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button 
                  onClick={() => setView('citizen-auth')}
                  className="px-10 py-5 rounded-2xl bg-emerald-500 text-black font-black text-lg hover:scale-105 transition-transform shadow-xl shadow-emerald-500/20"
                >
                  Citizen Portal
                </button>
                <button 
                  onClick={() => setView('official-auth')}
                  className="px-10 py-5 rounded-2xl bg-zinc-800 text-white font-black text-lg hover:bg-zinc-700 transition-colors"
                >
                  Official Gateway
                </button>
              </div>
            </motion.div>
          )}

          {view === 'citizen-auth' && <CitizenAuth key="citizen-auth" onSuccess={(u) => handleAuthSuccess('citizen', u)} />}
          {view === 'official-auth' && <OfficialAuth key="official-auth" onSuccess={(u) => handleAuthSuccess('official', u)} />}
          
          {view === 'citizen-dash' && (
            <CitizenDashboard 
              key="citizen-dash" 
              user={user} 
              onDeleteAccount={() => setShowDeleteModal(true)} 
            />
          )}
          
          {view === 'official-dash' && (
            <OfficialDashboard 
              key="official-dash" 
              user={user} 
              onDeleteAccount={() => setShowDeleteModal(true)}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Confirmation Modals */}
      <AnimatePresence>
        {showLogoutModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="bg-zinc-900 border border-white/10 p-8 rounded-3xl max-w-sm w-full text-center">
              <h3 className="text-xl font-bold mb-4">Confirm Logout?</h3>
              <p className="text-zinc-400 text-sm mb-8">You will need to re-authenticate to access your watchdog tools.</p>
              <div className="flex gap-4">
                <button onClick={() => setShowLogoutModal(false)} className="flex-1 py-3 bg-zinc-800 rounded-xl text-xs font-bold">Stay Active</button>
                <button onClick={logout} className="flex-1 py-3 bg-emerald-500 text-black rounded-xl text-xs font-black uppercase">Yes, Logout</button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {showDeleteModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="bg-zinc-900 border border-red-500/20 p-10 rounded-[3rem] max-w-md w-full text-center shadow-2xl">
              <div className="w-16 h-16 bg-red-500/10 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6 text-2xl">⚠️</div>
              <h3 className="text-2xl font-black mb-4">Irreversible Deletion</h3>
              <p className="text-zinc-500 text-sm mb-8 leading-relaxed">
                This will permanently scrub all your reports, evidence, profile data, and messages from the Registry. This action cannot be undone.
              </p>
              <div className="space-y-3">
                <button onClick={deleteAccount} className="w-full py-4 bg-red-500 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-red-600">Permanently Delete</button>
                <button onClick={() => setShowDeleteModal(false)} className="w-full py-4 bg-zinc-800 text-white rounded-2xl font-bold text-xs uppercase">Cancel</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <footer className="fixed bottom-6 left-6 z-50 text-[10px] text-zinc-600 uppercase tracking-widest pointer-events-none">
        Registry Security: Grade A | Decentralized P2P
      </footer>
    </div>
  );
}

const rootElement = document.getElementById('root');
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(<App />);
}
