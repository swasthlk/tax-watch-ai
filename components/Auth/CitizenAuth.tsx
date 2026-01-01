
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface CitizenAuthProps {
  onSuccess: (user: any) => void;
}

const CitizenAuth: React.FC<CitizenAuthProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [formData, setFormData] = useState({ username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (mode === 'login') {
        if (!formData.email || !formData.password) throw new Error('Fill all fields');
        // In a real app, we'd verify password. Here we check if profile exists
        const savedProfile = localStorage.getItem(`profile_${formData.email}`);
        if (!savedProfile && formData.email !== 'guest@citizen.org') {
           throw new Error('Account not found. Please sign up first.');
        }
        const profile = savedProfile ? JSON.parse(savedProfile) : { name: formData.username || 'Citizen' };
        onSuccess({ email: formData.email, name: profile.name });
      } else if (mode === 'signup') {
        if (!formData.username || !formData.email || !formData.password) throw new Error('Fill all fields');
        
        // Check for existing account
        const existingAccount = localStorage.getItem(`profile_${formData.email}`);
        if (existingAccount) {
          throw new Error('An account with this email already exists. Try logging in.');
        }

        onSuccess({ email: formData.email, name: formData.username, isNewUser: true });
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full max-w-md p-8 rounded-[2.5rem] bg-zinc-900/50 border border-white/10 backdrop-blur-xl shadow-2xl"
    >
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-black mb-2 tracking-tighter">
          {mode === 'login' ? 'Citizen Login' : mode === 'signup' ? 'Join the Registry' : 'Identity Recovery'}
        </h2>
        <p className="text-zinc-500 text-[10px] font-black uppercase tracking-[0.2em]">National Transparency Portal</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'signup' && (
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-zinc-500 mb-2 font-black">Full Name</label>
            <input 
              type="text" 
              required
              className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-4 focus:outline-none focus:border-emerald-500/50 transition-colors text-sm font-bold"
              placeholder="Jane Doe"
              value={formData.username}
              onChange={(e) => setFormData({...formData, username: e.target.value})}
            />
          </div>
        )}
        <div>
          <label className="block text-[10px] uppercase tracking-widest text-zinc-500 mb-2 font-black">Sync Email</label>
          <input 
            type="email" 
            required
            className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-4 focus:outline-none focus:border-emerald-500/50 transition-colors text-sm font-bold"
            placeholder="citizen@gov.org"
            value={formData.email}
            onChange={(e) => setFormData({...formData, email: e.target.value})}
          />
        </div>
        {mode !== 'forgot' && (
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-zinc-500 mb-2 font-black">Biometric Passcode</label>
            <input 
              type="password" 
              required
              className="w-full bg-black/40 border border-white/5 rounded-2xl px-5 py-4 focus:outline-none focus:border-emerald-500/50 transition-colors text-sm font-bold"
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => setFormData({...formData, password: e.target.value})}
            />
          </div>
        )}

        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl"
            >
              <p className="text-red-400 text-xs font-bold leading-relaxed">{error}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <button 
          disabled={isLoading}
          className="w-full py-5 rounded-2xl bg-emerald-500 text-black font-black text-xs uppercase tracking-widest mt-4 hover:opacity-90 active:scale-95 transition-all flex justify-center items-center gap-2 shadow-xl shadow-emerald-500/20"
        >
          {isLoading ? 'SYNCING...' : mode === 'login' ? 'Enter Dashboard' : mode === 'signup' ? 'Publish Identity' : 'Send Recovery Sync'}
        </button>
      </form>

      <div className="mt-8 pt-6 border-t border-white/5 text-center space-y-4">
        {mode === 'login' && (
          <>
            <button onClick={() => setMode('signup')} className="text-[10px] font-black uppercase text-zinc-500 hover:text-white tracking-widest">New Citizen? <span className="text-emerald-400">Register Here</span></button>
            <br/>
            <button onClick={() => setMode('forgot')} className="text-[9px] font-black uppercase text-zinc-600 hover:text-zinc-400 tracking-widest">Lost Access Key?</button>
          </>
        )}
        {mode === 'signup' && (
          <button onClick={() => setMode('login')} className="text-[10px] font-black uppercase text-zinc-500 hover:text-white tracking-widest">Returning Citizen? <span className="text-emerald-400">Login Here</span></button>
        )}
        {mode === 'forgot' && (
          <button onClick={() => setMode('login')} className="text-[10px] font-black uppercase text-zinc-500 hover:text-white tracking-widest">Return to <span className="text-emerald-400">Login Sync</span></button>
        )}
      </div>
    </motion.div>
  );
};

export default CitizenAuth;
