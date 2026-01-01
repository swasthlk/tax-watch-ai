import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface OfficialAuthProps {
  onSuccess: (user: any) => void;
}

// Added React.FC type to ensure standard React props like 'key' are recognized
const OfficialAuth: React.FC<OfficialAuthProps> = ({ onSuccess }) => {
  const [formData, setFormData] = useState({ id: '', password: '' });
  const [error, setError] = useState('');
  const [showHint, setShowHint] = useState(false);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Check pattern: off.<number> and off.123
    const idPattern = /^off\.\d+$/;
    if (idPattern.test(formData.id) && formData.password === 'off.123') {
      onSuccess({ id: formData.id, role: 'official' });
    } else {
      setError('Wrong user ID or password');
    }
  };

  return (
    <div className="relative">
      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md p-10 rounded-3xl bg-zinc-900 border border-emerald-500/20 shadow-2xl shadow-emerald-500/5"
      >
        <div className="mb-8 text-center">
          <div className="w-12 h-12 bg-zinc-800 rounded-full mx-auto mb-4 flex items-center justify-center border border-white/5">
            <svg className="w-6 h-6 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-3xl font-bold mb-2">Internal Access</h2>
          <p className="text-zinc-500 text-sm">Official Regulatory Gateway</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-zinc-500 mb-2 font-black">Official ID</label>
            <input 
              type="text" 
              required
              className="w-full bg-black border border-white/5 rounded-xl px-5 py-4 focus:outline-none focus:border-emerald-500/30 transition-all font-mono text-emerald-400"
              placeholder="off.001"
              value={formData.id}
              onChange={(e) => setFormData({...formData, id: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-widest text-zinc-500 mb-2 font-black">Secure Pass</label>
            <input 
              type="password" 
              required
              className="w-full bg-black border border-white/5 rounded-xl px-5 py-4 focus:outline-none focus:border-emerald-500/30 transition-all"
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => setFormData({...formData, password: e.target.value})}
            />
          </div>

          {error && <p className="text-red-500 text-xs font-bold text-center">{error}</p>}

          <button 
            className="w-full py-5 rounded-xl bg-zinc-100 text-black font-black uppercase tracking-tighter hover:bg-white active:scale-95 transition-all shadow-xl"
          >
            Authorize Access
          </button>
        </form>
      </motion.div>

      <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 w-full text-center">
        <button 
          onClick={() => setShowHint(true)}
          className="text-[10px] text-zinc-600 hover:text-emerald-500 transition-colors uppercase tracking-[0.2em]"
        >
          For Judges / Debug
        </button>
      </div>

      <AnimatePresence>
        {showHint && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md"
            onClick={() => setShowHint(false)}
          >
            <div className="bg-zinc-900 border border-white/10 p-8 rounded-3xl max-w-sm w-full text-center" onClick={e => e.stopPropagation()}>
              <h3 className="text-lg font-bold mb-4">Official Credentials</h3>
              <p className="text-zinc-400 text-sm mb-6">Standard testing IDs for regulatory officials:</p>
              <div className="bg-black p-4 rounded-xl font-mono text-left mb-6 border border-emerald-500/20">
                <p className="text-emerald-500"><span className="text-zinc-500">ID:</span> off.001</p>
                <p className="text-emerald-500"><span className="text-zinc-500">Pass:</span> off.123</p>
              </div>
              <button onClick={() => setShowHint(false)} className="w-full py-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors text-sm">Close</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default OfficialAuth;