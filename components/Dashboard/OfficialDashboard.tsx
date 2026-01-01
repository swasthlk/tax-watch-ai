
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI } from '@google/genai';

interface OfficialReply {
  text: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  officialName: string;
  officialId: string;
  timestamp: number;
}

interface Report {
  id: string;
  creatorName: string;
  description: string;
  category: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  timestamp: number;
  status: 'submitted' | 'ongoing' | 'resolved' | 'denied';
  officialReply?: OfficialReply;
  social?: {
    reportCount: number;
    likes: string[];
  };
}

interface Budget {
  assigned: number;
  used: number;
  remaining: number;
  proofUrl?: string;
}

interface Task {
  id: string;
  title: string;
  category: string;
  budget: Budget;
}

interface OfficialDashboardProps {
  user: any;
}

const TAX_CATEGORIES = [
  "Infrastructure", "Education", "Healthcare", "Public Safety", "Environment", "Social Services"
];

const OfficialDashboard: React.FC<OfficialDashboardProps> = ({ user }) => {
  const [reports, setReports] = useState<Report[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [view, setView] = useState<'overview' | 'category' | 'scams'>('overview');
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyMedia, setReplyMedia] = useState<string | null>(null);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  
  // Budget Editing
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replyFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Load reports from global storage
    const savedReports = localStorage.getItem('tax_watch_all_reports');
    if (savedReports) {
      setReports(JSON.parse(savedReports));
    }

    // Initialize Mock Tasks
    const initialTasks: Task[] = TAX_CATEGORIES.map(cat => ({
      id: `task_${cat.toLowerCase()}`,
      title: `${cat} Maintenance & Audit`,
      category: cat,
      budget: {
        assigned: 1000000,
        used: 450000,
        remaining: 550000
      }
    }));
    setTasks(initialTasks);
  }, []);

  const syncReports = (updated: Report[]) => {
    setReports(updated);
    localStorage.setItem('tax_watch_all_reports', JSON.stringify(updated));
  };

  const handleStatusChange = async (reportId: string, newStatus: Report['status']) => {
    setIsSubmittingReply(true);
    // Artificial delay
    await new Promise(r => setTimeout(r, 1000));

    const updated = reports.map(r => {
      if (r.id === reportId) {
        return {
          ...r,
          status: newStatus,
          officialReply: {
            text: replyText,
            mediaUrl: replyMedia || undefined,
            officialName: user.name || 'Official Inspector',
            officialId: user.id,
            timestamp: Date.now()
          }
        };
      }
      return r;
    });

    syncReports(updated);
    setReplyText('');
    setReplyMedia(null);
    setSelectedReport(null);
    setIsSubmittingReply(false);
  };

  const handleBudgetUpdate = (taskId: string, field: keyof Budget, value: number) => {
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        const newBudget = { ...t.budget, [field]: value };
        newBudget.remaining = newBudget.assigned - newBudget.used;
        return { ...t, budget: newBudget };
      }
      return t;
    }));
  };

  const handleProofUpload = (e: React.ChangeEvent<HTMLInputElement>, taskId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, budget: { ...t.budget, proofUrl: reader.result as string } } : t));
    };
    reader.readAsDataURL(file);
  };

  const handleScamAction = (id: string, action: 'keep' | 'delete') => {
    if (action === 'delete') {
      syncReports(reports.filter(r => r.id !== id));
    } else {
      // Clear reports/flags
      syncReports(reports.map(r => r.id === id ? { ...r, social: { ...r.social!, reportCount: 0 } } : r));
    }
  };

  const pendingCountByCat = (cat: string) => reports.filter(r => r.category === cat && r.status === 'submitted').length;
  const flaggedReports = reports.filter(r => (r.social?.reportCount || 0) >= 5);

  return (
    <div className="w-full max-w-7xl px-6 py-10 min-h-screen">
      
      {/* Top Navigation */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 mb-12">
        <div>
           <h2 className="text-4xl font-black tracking-tighter mb-2">Registry Command</h2>
           <p className="text-zinc-500">Authorized Investigator: <span className="text-emerald-400 font-mono">{user.id}</span></p>
        </div>
        <div className="flex items-center gap-2 p-1 bg-zinc-900 border border-white/5 rounded-2xl">
          <button 
            onClick={() => { setView('overview'); setActiveCategory(null); }}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${view === 'overview' ? 'bg-emerald-500 text-black' : 'text-zinc-400 hover:text-white'}`}
          >
            Overview
          </button>
          <button 
            onClick={() => setView('scams')}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all relative ${view === 'scams' ? 'bg-red-500 text-white' : 'text-zinc-400 hover:text-white'}`}
          >
            Scam Alerts
            {flaggedReports.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-600 text-white text-[8px] flex items-center justify-center rounded-full border border-zinc-900 font-bold">
                {flaggedReports.length}
              </span>
            )}
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {view === 'overview' && (
          <motion.div 
            key="overview"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {TAX_CATEGORIES.map((cat, i) => (
              <motion.div
                key={cat}
                whileHover={{ scale: 1.02 }}
                onClick={() => { setActiveCategory(cat); setView('category'); }}
                className="p-8 rounded-[2.5rem] bg-zinc-900 border border-white/5 hover:border-emerald-500/30 cursor-pointer transition-all relative group overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-8">
                   {pendingCountByCat(cat) > 0 && (
                     <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black text-emerald-500 uppercase">Pending</span>
                        <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                     </div>
                   )}
                </div>
                <h4 className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-2">Category</h4>
                <h3 className="text-2xl font-black mb-6">{cat}</h3>
                <div className="space-y-4">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-zinc-500 uppercase">Public Reports</span>
                    <span className="text-white">{reports.filter(r => r.category === cat).length}</span>
                  </div>
                  <div className="w-full h-1 bg-black rounded-full">
                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.random() * 100}%` }} />
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}

        {view === 'category' && activeCategory && (
          <motion.div 
            key="category-view"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-10"
          >
            {/* Reports Column */}
            <div className="lg:col-span-2 space-y-6">
              <div className="flex justify-between items-center mb-4">
                 <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Public Reports for {activeCategory}</h3>
                 <span className="text-[10px] font-mono text-zinc-600">{reports.filter(r => r.category === activeCategory).length} Found</span>
              </div>
              
              <div className="space-y-4">
                {reports.filter(r => r.category === activeCategory).length === 0 ? (
                  <div className="p-12 border border-dashed border-white/10 rounded-3xl text-center">
                    <p className="text-zinc-500 text-sm">No public reports filed in this category.</p>
                  </div>
                ) : (
                  reports.filter(r => r.category === activeCategory).map(report => (
                    <motion.div 
                      key={report.id}
                      onClick={() => setSelectedReport(report)}
                      className={`p-6 rounded-3xl border cursor-pointer transition-all ${selectedReport?.id === report.id ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-zinc-900/50 border-white/5 hover:border-white/20'}`}
                    >
                      <div className="flex gap-4">
                        <div className="w-20 h-20 rounded-2xl bg-black border border-white/10 overflow-hidden flex-shrink-0">
                          {report.mediaUrl ? <img src={report.mediaUrl} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-zinc-800" />}
                        </div>
                        <div className="flex-1">
                          <div className="flex justify-between mb-2">
                             <span className="text-[10px] font-black text-emerald-500 uppercase">{report.status}</span>
                             <span className="text-[9px] font-mono text-zinc-600 uppercase">By {report.creatorName}</span>
                          </div>
                          <p className="text-sm text-zinc-300 line-clamp-2 leading-relaxed">{report.description}</p>
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>

            {/* Tasks & Budget Column */}
            <div className="space-y-8">
              <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Assigned Tasks & Budget</h3>
              {tasks.filter(t => t.category === activeCategory).map(task => (
                <div key={task.id} className="p-8 rounded-[2.5rem] bg-black border border-white/5 space-y-6">
                   <div className="flex justify-between items-start">
                      <h4 className="text-lg font-black leading-tight">{task.title}</h4>
                      <button onClick={() => setEditingTask(task)} className="p-2 hover:bg-white/5 rounded-full text-zinc-500 hover:text-white">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" strokeWidth={2} /></svg>
                      </button>
                   </div>

                   <div className="space-y-4">
                      <div>
                        <div className="flex justify-between text-[10px] font-black text-zinc-500 uppercase mb-2">
                          <span>Budget Spent</span>
                          <span className="text-emerald-500">${task.budget.used.toLocaleString()}</span>
                        </div>
                        <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${(task.budget.used / task.budget.assigned) * 100}%` }}
                            className="h-full bg-emerald-500" 
                          />
                        </div>
                      </div>
                      <div className="flex justify-between text-xs font-mono py-2 border-t border-white/5">
                        <span className="text-zinc-600 uppercase">Remaining</span>
                        <span className="text-white font-bold">${task.budget.remaining.toLocaleString()}</span>
                      </div>
                   </div>

                   {task.budget.proofUrl && (
                     <div className="pt-4 border-t border-white/5">
                        <p className="text-[10px] font-black text-zinc-500 uppercase mb-2">Expenditure Proof</p>
                        <div className="aspect-video rounded-xl overflow-hidden bg-zinc-900 border border-white/10">
                           <img src={task.budget.proofUrl} className="w-full h-full object-cover" />
                        </div>
                     </div>
                   )}
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {view === 'scams' && (
          <motion.div 
            key="scams-view"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="space-y-8"
          >
            <div className="p-12 rounded-[3rem] bg-red-500/5 border border-red-500/20 text-center">
               <h3 className="text-xl font-black mb-2">Scam & Flagged Reports</h3>
               <p className="text-zinc-500 text-sm">Reports and profiles flagged by more than 5 citizens for investigation.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {flaggedReports.length === 0 ? (
                <div className="md:col-span-2 p-20 text-center opacity-30 italic">No flagged items at this time.</div>
              ) : (
                flaggedReports.map(report => (
                  <div key={report.id} className="p-8 rounded-[2.5rem] bg-zinc-900/50 border border-red-500/10 flex flex-col gap-6">
                    <div className="flex justify-between items-start">
                       <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-red-500/10 flex items-center justify-center text-red-500">
                             <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" strokeWidth={2} /></svg>
                          </div>
                          <div>
                             <h4 className="font-bold text-sm">Flagged Report</h4>
                             <p className="text-[10px] font-mono text-zinc-500 uppercase">Flags: {report.social?.reportCount}</p>
                          </div>
                       </div>
                    </div>
                    <p className="text-sm text-zinc-300 leading-relaxed italic">"{report.description}"</p>
                    <div className="grid grid-cols-2 gap-4">
                       <button onClick={() => handleScamAction(report.id, 'delete')} className="py-3 rounded-xl bg-red-500/10 text-red-500 font-bold text-xs uppercase hover:bg-red-500 transition-all hover:text-white">Delete Report</button>
                       <button onClick={() => handleScamAction(report.id, 'keep')} className="py-3 rounded-xl bg-zinc-800 text-white font-bold text-xs uppercase hover:bg-zinc-700 transition-all">Keep / Verified</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Report Processing Modal */}
      <AnimatePresence>
        {selectedReport && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-xl flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="bg-zinc-900 border border-white/10 rounded-[3rem] w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
            >
               <div className="p-8 border-b border-white/5 flex justify-between items-center">
                  <div className="flex items-center gap-4">
                     <span className="px-3 py-1 bg-emerald-500/10 text-emerald-500 rounded-lg text-[10px] font-black uppercase">{selectedReport.category}</span>
                     <h3 className="text-2xl font-black">Official Response</h3>
                  </div>
                  <button onClick={() => setSelectedReport(null)} className="text-zinc-500 hover:text-white transition-colors">✕</button>
               </div>

               <div className="flex-1 overflow-y-auto p-8 lg:p-12">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                     <div className="space-y-6">
                        <div className="aspect-square rounded-3xl bg-black border border-white/5 overflow-hidden">
                           {selectedReport.mediaUrl ? <img src={selectedReport.mediaUrl} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-zinc-700">No Image Evidence</div>}
                        </div>
                        <div>
                           <p className="text-[10px] font-black text-zinc-500 uppercase mb-2">Public Description</p>
                           <p className="text-zinc-200 leading-relaxed">{selectedReport.description}</p>
                        </div>
                     </div>

                     <div className="space-y-6">
                        <div>
                           <label className="block text-[10px] font-black text-zinc-500 uppercase mb-3">Official Response Text</label>
                           <textarea 
                             value={replyText}
                             onChange={(e) => setReplyText(e.target.value)}
                             placeholder="Detail the steps taken or the reason for the decision..."
                             className="w-full h-40 bg-black border border-white/10 rounded-2xl p-4 focus:outline-none focus:border-emerald-500/30 text-sm resize-none"
                           />
                        </div>

                        <div>
                           <label className="block text-[10px] font-black text-zinc-500 uppercase mb-3">Response Evidence (Photo/Video)</label>
                           <div 
                             onClick={() => replyFileRef.current?.click()}
                             className="w-full h-32 border-2 border-dashed border-white/5 rounded-2xl flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-emerald-500/30 transition-all bg-black/20 group"
                           >
                              {replyMedia ? (
                                <img src={replyMedia} className="w-full h-full object-cover rounded-2xl" />
                              ) : (
                                <>
                                  <svg className="w-6 h-6 text-zinc-600 group-hover:text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" strokeWidth={2}/></svg>
                                  <span className="text-[10px] font-black uppercase text-zinc-600 group-hover:text-emerald-500">Attach Resolution Evidence</span>
                                </>
                              )}
                           </div>
                           <input type="file" ref={replyFileRef} className="hidden" accept="image/*,video/*" onChange={(e) => {
                             const f = e.target.files?.[0]; if(!f) return;
                             const r = new FileReader(); r.onloadend = () => setReplyMedia(r.result as string); r.readAsDataURL(f);
                           }} />
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                           <button onClick={() => handleStatusChange(selectedReport.id, 'resolved')} className="py-4 bg-emerald-500 text-black font-black text-[10px] uppercase rounded-xl hover:scale-105 transition-transform shadow-lg shadow-emerald-500/20">Mark Resolved</button>
                           <button onClick={() => handleStatusChange(selectedReport.id, 'ongoing')} className="py-4 bg-amber-500 text-black font-black text-[10px] uppercase rounded-xl hover:scale-105 transition-transform">Ongoing Work</button>
                           <button onClick={() => handleStatusChange(selectedReport.id, 'denied')} className="py-4 bg-red-500 text-white font-black text-[10px] uppercase rounded-xl hover:scale-105 transition-transform">Deny / Void</button>
                        </div>
                     </div>
                  </div>
               </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Budget Edit Modal */}
      <AnimatePresence>
        {editingTask && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-6"
          >
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="bg-zinc-900 border border-white/10 rounded-[3rem] w-full max-w-md p-10 space-y-8 relative shadow-2xl">
               <button onClick={() => setEditingTask(null)} className="absolute top-6 right-8 text-zinc-500 hover:text-white">✕</button>
               <h3 className="text-2xl font-black">Adjust Task Budget</h3>
               
               <div className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black text-zinc-500 uppercase mb-2">Total Assigned ($)</label>
                    <input 
                      type="number" 
                      value={editingTask.budget.assigned}
                      onChange={(e) => handleBudgetUpdate(editingTask.id, 'assigned', Number(e.target.value))}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 font-mono text-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-zinc-500 uppercase mb-2">Total Used ($)</label>
                    <input 
                      type="number" 
                      value={editingTask.budget.used}
                      onChange={(e) => handleBudgetUpdate(editingTask.id, 'used', Number(e.target.value))}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 font-mono text-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-zinc-500 uppercase mb-3">Upload Bill/Invoice Proof</label>
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-4 bg-zinc-800 text-white rounded-xl font-bold text-xs hover:bg-zinc-700 transition-colors"
                    >
                      {editingTask.budget.proofUrl ? 'Change Proof Document' : 'Attach New Bill Photo'}
                    </button>
                    <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={(e) => handleProofUpload(e, editingTask.id)} />
                  </div>
               </div>

               <button onClick={() => setEditingTask(null)} className="w-full py-4 bg-emerald-500 text-black font-black uppercase tracking-widest text-xs rounded-2xl shadow-xl shadow-emerald-500/20">Save Adjustments</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default OfficialDashboard;
