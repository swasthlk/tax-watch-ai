
import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI, Type } from '@google/genai';

interface UserProfile {
  email: string;
  name: string;
  nickname: string;
  photoUrl: string;
  isPrivate: boolean;
  resolvedCount: number;
  impactScore: number;
  isFlagged: boolean;
  reportCount: number;
  nameChangeCount: number;
  lastChangeWeek: number;
  isNewUser?: boolean;
}

interface SocialData {
  likes: string[];
  comments: Comment[];
  reportCount: number;
}

interface Comment {
  id: string;
  userName: string;
  text: string;
  timestamp: number;
}

interface Report {
  id: string;
  creatorName: string;
  creatorEmail: string; 
  description: string;
  category: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  timestamp: number;
  status: 'submitted' | 'ongoing' | 'resolved' | 'denied';
  officialReply?: any;
  social: SocialData;
  summary?: string;
}

interface GlobalWatchItem {
  id: string;
  title: string;
  description: string;
  sources: { title: string; uri: string }[];
}

interface SectorStat {
  name: string;
  collected: number; // in billions
  utilized: number;  // in billions
  color: string;
}

interface CitizenDashboardProps {
  user: any;
  onDeleteAccount: () => void;
}

const TAX_CATEGORIES = ["Infrastructure", "Education", "Healthcare", "Public Safety", "Environment", "Social Services"];

const INITIAL_SECTOR_STATS: SectorStat[] = [
  { name: "Infrastructure", collected: 450, utilized: 390, color: "#10b981" },
  { name: "Education", collected: 380, utilized: 375, color: "#3b82f6" },
  { name: "Healthcare", collected: 520, utilized: 410, color: "#ef4444" },
  { name: "Public Safety", collected: 290, utilized: 285, color: "#f59e0b" },
  { name: "Environment", collected: 150, utilized: 80, color: "#8b5cf6" },
  { name: "Social Services", collected: 210, utilized: 195, color: "#ec4899" },
];

const compressImage = (base64Str: string, maxWidth = 800, maxHeight = 800): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      if (width > height) {
        if (width > maxWidth) {
          height *= maxWidth / width;
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width *= maxHeight / height;
          height = maxHeight;
        }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
  });
};

const CitizenDashboard: React.FC<CitizenDashboardProps> = ({ user, onDeleteAccount }) => {
  const [reports, setReports] = useState<Report[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<'home' | 'explorer' | 'my-issues' | 'profile'>('home');
  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  
  const [reportText, setReportText] = useState('');
  const [reportCategory, setReportCategory] = useState(TAX_CATEGORIES[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reportImage, setReportImage] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);

  const [editName, setEditName] = useState('');
  const [editNickname, setEditNickname] = useState('');
  const [editPhoto, setEditPhoto] = useState('');

  const [globalWatchItems, setGlobalWatchItems] = useState<GlobalWatchItem[]>([]);
  const [isFetchingGlobal, setIsFetchingGlobal] = useState(false);
  const [sectorInsights, setSectorInsights] = useState<Record<string, { summary: string, news: any[] }>>({});

  const profilePicRef = useRef<HTMLInputElement>(null);
  const reportMediaRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const savedProfile = localStorage.getItem(`profile_${user.email}`);
    if (savedProfile) {
      const parsed = JSON.parse(savedProfile);
      setProfile(parsed);
      // Check if this user was marked as new during this session but profile says they've seen tutorial
      if (user.isNewUser && parsed.isNewUser !== false) {
        setShowTutorial(true);
      }
    } else {
      const initProfile: UserProfile = {
        email: user.email,
        name: user.name || 'Citizen',
        nickname: user.name?.toLowerCase().replace(/\s/g, '_') || 'watcher',
        photoUrl: '',
        isPrivate: false,
        resolvedCount: 0,
        impactScore: 1000,
        isFlagged: false,
        reportCount: 0,
        nameChangeCount: 0,
        lastChangeWeek: 1,
        isNewUser: true
      };
      setProfile(initProfile);
      localStorage.setItem(`profile_${user.email}`, JSON.stringify(initProfile));
      if (user.isNewUser) setShowTutorial(true);
    }
    
    const savedReports = localStorage.getItem('tax_watch_all_reports');
    if (savedReports) setReports(JSON.parse(savedReports));

    const cachedNews = localStorage.getItem('global_watch_cache');
    if (cachedNews) setGlobalWatchItems(JSON.parse(cachedNews));
  }, [user.email, user.isNewUser]);

  useEffect(() => {
    if (isEditingProfile && profile) {
      setEditName(profile.name);
      setEditNickname(profile.nickname);
      setEditPhoto(profile.photoUrl);
    }
  }, [isEditingProfile, profile]);

  const syncReports = (updated: Report[]) => {
    try {
      setReports(updated);
      localStorage.setItem('tax_watch_all_reports', JSON.stringify(updated));
    } catch (e: any) {
      if (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
        alert("Storage full. Please clear some older reports.");
      }
    }
  };

  const myReports = useMemo(() => reports.filter(r => r.creatorEmail === user.email), [reports, user.email]);
  
  const explorerReports = useMemo(() => {
    if (!selectedSector) return reports;
    return reports.filter(r => r.category === selectedSector);
  }, [reports, selectedSector]);

  const getBadge = () => {
    const score = profile?.impactScore || 0;
    if (score > 200000) return { name: 'Sentinel Vanguard', icon: '💎' };
    if (score > 100000) return { name: 'Vanguard', icon: '🛡️' };
    if (score > 50000) return { name: 'Sentinel', icon: '👁️' };
    return { name: 'Watcher', icon: '🔭' };
  };

  const closeTutorial = () => {
    setShowTutorial(false);
    if (profile) {
      const updatedProfile = { ...profile, isNewUser: false };
      setProfile(updatedProfile);
      localStorage.setItem(`profile_${user.email}`, JSON.stringify(updatedProfile));
    }
  };

  const fetchSectorInsight = async (sectorName: string) => {
    if (sectorInsights[sectorName]) return;
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Research the current state of public ${sectorName} spending and news. List 3 key findings or recent controversies about budget transparency in this sector. For each, mention the impact on the public.`,
        config: { tools: [{ googleSearch: {} }] }
      });

      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources = groundingChunks.filter((c: any) => c.web).map((c: any) => c.web);

      setSectorInsights(prev => ({
        ...prev,
        [sectorName]: {
          summary: response.text || "No insights available.",
          news: sources
        }
      }));
    } catch (err) {
      console.error(err);
    }
  };

  const fetchGlobalWatchList = async () => {
    setIsFetchingGlobal(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: "List 4 significant and recent global news stories about government tax transparency, corruption investigations, or public budget audits. Include citations.",
        config: { tools: [{ googleSearch: {} }] }
      });
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources = groundingChunks.filter((c: any) => c.web).map((c: any) => ({ title: c.web.title, uri: c.web.uri }));
      const newItem: GlobalWatchItem = { id: Date.now().toString(), title: "World Transparency Update", description: response.text || "Data unavailable.", sources };
      const updatedList = [newItem, ...globalWatchItems].slice(0, 5);
      setGlobalWatchItems(updatedList);
      localStorage.setItem('global_watch_cache', JSON.stringify(updatedList));
    } catch (err) {
      console.error(err);
    } finally {
      setIsFetchingGlobal(false);
    }
  };

  const handleLike = (reportId: string) => {
    const updated = reports.map(r => {
      if (r.id === reportId) {
        const hasLiked = r.social.likes.includes(user.email);
        const likes = hasLiked 
          ? r.social.likes.filter(e => e !== user.email) 
          : [...r.social.likes, user.email];
        return { ...r, social: { ...r.social, likes } };
      }
      return r;
    });
    syncReports(updated);
  };

  const handleSummarize = async (reportId: string) => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const report = reports.find(r => r.id === reportId);
    if (!report) return;
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Summarize this citizen report into a catchy 15-word headline: ${report.description}`,
      });
      const updated = reports.map(r => r.id === reportId ? { ...r, summary: response.text } : r);
      syncReports(updated);
    } catch (err) { console.error(err); }
  };

  const analyzeEvidence = async (base64: string) => {
    setIsAnalyzingImage(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: [
          { inlineData: { mimeType: 'image/jpeg', data: base64.split(',')[1] } },
          { text: "Analyze this image for potential tax-funded project discrepancies or infrastructure issues. Describe what you see briefly and professionally for a registry report." }
        ]
      });
      if (response.text) {
        setReportText(prev => prev + (prev ? "\n\n" : "") + "[AI Audit Analysis]: " + response.text);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  const handleFormSubmit = async () => {
    if (!reportText.trim()) return;
    setIsSubmitting(true);
    const newId = `TX-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    const newReport: Report = {
      id: newId,
      creatorName: profile?.name || user.name || 'Citizen',
      creatorEmail: user.email,
      description: reportText,
      category: reportCategory,
      mediaUrl: reportImage || '',
      mediaType: 'image',
      timestamp: Date.now(),
      status: 'submitted',
      social: { likes: [], comments: [], reportCount: 0 }
    };

    const updated = [newReport, ...reports];
    syncReports(updated);
    
    if (profile) {
      const updatedProfile = { 
        ...profile, 
        reportCount: profile.reportCount + 1,
        impactScore: profile.impactScore + 500 
      };
      setProfile(updatedProfile);
      localStorage.setItem(`profile_${user.email}`, JSON.stringify(updatedProfile));
    }

    setSubmissionSuccess(newId);
    setReportText('');
    setReportImage(null);
    setIsFormOpen(false);
    setIsSubmitting(false);
  };

  const handleSaveProfile = () => {
    if (!profile) return;
    const updated: UserProfile = { 
      ...profile, 
      name: editName || profile.name, 
      nickname: editNickname || profile.nickname, 
      photoUrl: editPhoto || profile.photoUrl 
    };
    setProfile(updated);
    localStorage.setItem(`profile_${user.email}`, JSON.stringify(updated));
    setIsEditingProfile(false);
  };

  const renderDetailedGraph = () => {
    const maxVal = Math.max(...INITIAL_SECTOR_STATS.map(s => s.collected), 1) * 1.1;
    const width = 800;
    const height = 300;
    const padding = 50;
    
    const getX = (i: number) => padding + (i * (width - padding * 2) / (INITIAL_SECTOR_STATS.length - 1));
    const getY = (val: number) => height - padding - (val * (height - padding * 2) / maxVal);

    const collectedPoints = INITIAL_SECTOR_STATS.map((s, i) => `${getX(i)},${getY(s.collected)}`).join(' ');
    const utilizedPoints = INITIAL_SECTOR_STATS.map((s, i) => `${getX(i)},${getY(s.utilized)}`).join(' ');

    const collectedPath = `M ${collectedPoints}`;
    const utilizedPath = `M ${utilizedPoints}`;

    const collectedArea = `${collectedPath} L ${getX(INITIAL_SECTOR_STATS.length - 1)},${height - padding} L ${getX(0)},${height - padding} Z`;
    const utilizedArea = `${utilizedPath} L ${getX(INITIAL_SECTOR_STATS.length - 1)},${height - padding} L ${getX(0)},${height - padding} Z`;

    return (
      <div className="w-full relative overflow-x-auto no-scrollbar py-6">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[600px] h-auto overflow-visible drop-shadow-2xl">
          <defs>
            <linearGradient id="gradCollected" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="gradUtilized" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Grid Lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((p, i) => {
            const y = getY(maxVal * p);
            return (
              <g key={i}>
                <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                <text x={padding - 10} y={y} fill="rgba(255,255,255,0.2)" fontSize="9" textAnchor="end" className="font-mono">${Math.round(maxVal * p)}B</text>
              </g>
            );
          })}

          {/* Area Fills */}
          <motion.path 
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.5, ease: "easeInOut" }}
            d={collectedArea} fill="url(#gradCollected)" 
          />
          <motion.path 
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.5, ease: "easeInOut", delay: 0.2 }}
            d={utilizedArea} fill="url(#gradUtilized)" 
          />

          {/* Lines */}
          <motion.polyline 
            points={collectedPoints} fill="none" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" 
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.5, ease: "easeInOut" }}
          />
          <motion.polyline 
            points={utilizedPoints} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2" strokeDasharray="4 4" 
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.5, ease: "easeInOut", delay: 0.3 }}
          />

          {/* Data Nodes */}
          {INITIAL_SECTOR_STATS.map((s, i) => (
            <g 
              key={s.name} 
              className="cursor-pointer group"
              onClick={() => { setSelectedSector(s.name); setActiveTab('explorer'); fetchSectorInsight(s.name); }}
            >
              {/* Collected Node */}
              <motion.circle 
                cx={getX(i)} cy={getY(s.collected)} r="5" fill="#10b981" 
                initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1 + (i * 0.1) }}
                whileHover={{ r: 8 }}
              />
              {/* Labels */}
              <text 
                x={getX(i)} y={height - 20} 
                fill={selectedSector === s.name ? "#10b981" : "rgba(255,255,255,0.4)"} 
                fontSize="8" textAnchor="middle" 
                className={`font-black uppercase tracking-tighter transition-colors ${selectedSector === s.name ? 'scale-110' : ''}`}
              >
                {s.name}
              </text>
              
              {/* Hover Box */}
              <rect x={getX(i) - 40} y={getY(s.collected) - 35} width="80" height="25" rx="4" fill="#000" className="opacity-0 group-hover:opacity-100 transition-opacity" />
              <text x={getX(i)} y={getY(s.collected) - 18} fill="#fff" fontSize="8" textAnchor="middle" className="opacity-0 group-hover:opacity-100 font-bold font-mono">
                ${s.collected}B / ${s.utilized}B
              </text>
            </g>
          ))}
        </svg>
      </div>
    );
  };

  const TUTORIAL_STEPS = [
    {
      title: "The Registry Monitor",
      desc: "This dashboard displays the live aggregate tax collection for the nation. Every dollar shown is synchronized across decentralized ledgers for absolute transparency.",
      icon: "📊"
    },
    {
      title: "Deep Dive Analytics",
      desc: "Use the interactive graph to compare 'Collected' vs 'Utilized' funds. Large gaps between lines indicate potential discrepancies requiring citizen auditing.",
      icon: "📈"
    },
    {
      title: "Publish Evidence",
      desc: "If you spot public works projects that seem delayed or overpriced, use the 'Publish Evidence' tool to upload photographic proof directly to the national log.",
      icon: "📸"
    },
    {
      title: "Global Intelligence",
      desc: "The Global Transparency feed uses AI to pull real-time news about fiscal accountability from around the world to keep you informed.",
      icon: "🌍"
    }
  ];

  return (
    <div className="w-full max-w-6xl px-6 py-10 flex flex-col gap-8 pb-32">
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-black tracking-tight">Citizen Portal</h1>
          <p className="text-[10px] font-black uppercase text-zinc-500 tracking-widest mt-1">Registry Role: {getBadge().name} {getBadge().icon}</p>
        </div>
        <div className="flex items-center gap-2 p-1 bg-zinc-900 border border-white/5 rounded-2xl overflow-x-auto max-w-full no-scrollbar">
          {['home', 'explorer', 'my-issues', 'profile'].map((t) => (
            <button key={t} onClick={() => setActiveTab(t as any)} className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === t ? 'bg-emerald-500 text-black' : 'text-zinc-400 hover:text-white'}`}>
              {t.replace('-', ' ')}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'home' && (
          <motion.div key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-8">
               <div className="p-10 rounded-[3rem] bg-emerald-500 text-black shadow-2xl relative overflow-hidden group">
                  <div className="relative z-10">
                    <h3 className="text-[10px] font-black uppercase mb-2 opacity-70 tracking-widest">Total Monitored Collection</h3>
                    <p className="text-5xl font-black mb-4">$2,345,102,000</p>
                    <p className="text-sm font-bold opacity-80 max-w-xs">Aggregate tax collection across all sectors this fiscal year.</p>
                  </div>
                  <div className="absolute -bottom-10 -right-10 text-[140px] opacity-10 group-hover:scale-110 transition-transform">📊</div>
               </div>

               <div className="p-6 md:p-10 rounded-[3rem] bg-zinc-900 border border-white/5 space-y-8 shadow-xl">
                  <div className="flex justify-between items-center">
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Sector Collection Analytics</h3>
                    <div className="flex items-center gap-4">
                       <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-emerald-500" /> <span className="text-[8px] font-bold text-zinc-500 uppercase">Collected</span></div>
                       <div className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-white/30" /> <span className="text-[8px] font-bold text-zinc-500 uppercase">Utilized</span></div>
                    </div>
                  </div>
                  {renderDetailedGraph()}
               </div>

               <div className="space-y-4">
                  <div className="flex justify-between items-end">
                    <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Global Transparency Feed</h3>
                    <button onClick={fetchGlobalWatchList} disabled={isFetchingGlobal} className="text-[10px] font-black uppercase text-emerald-500 px-3 py-1 rounded-full border border-emerald-500/20 hover:bg-emerald-500/5 transition-all">
                      {isFetchingGlobal ? "Updating Registry..." : "Fetch World News"}
                    </button>
                  </div>
                  <div className="space-y-4">
                    {globalWatchItems.map(item => (
                      <div key={item.id} className="p-8 rounded-[2.5rem] bg-zinc-900 border border-emerald-500/10 group shadow-lg">
                         <h4 className="text-lg font-black mb-3 text-white">{item.title}</h4>
                         <p className="text-sm text-zinc-400 leading-relaxed mb-6">{item.description}</p>
                         <div className="flex flex-wrap gap-2 pt-6 border-t border-white/5">
                            {item.sources.map((s, idx) => (
                              <a key={idx} href={s.uri} target="_blank" rel="noreferrer" className="text-[9px] font-black uppercase text-zinc-500 bg-black px-3 py-1 rounded-full hover:text-emerald-400 transition-colors">
                                Source: {s.title}
                              </a>
                            ))}
                         </div>
                      </div>
                    ))}
                  </div>
               </div>
            </div>
            
            <div className="space-y-6">
              <div className="p-8 rounded-[2.5rem] bg-zinc-900 border border-white/5 text-center shadow-xl">
                <div className="relative w-24 h-24 mx-auto mb-6">
                  <div className="w-full h-full rounded-full bg-emerald-500/10 border-2 border-emerald-500/20 overflow-hidden flex items-center justify-center">
                    {profile?.photoUrl ? <img src={profile.photoUrl} className="w-full h-full object-cover" /> : <span className="text-4xl">{getBadge().icon}</span>}
                  </div>
                </div>
                <h4 className="text-xl font-black">{profile?.name}</h4>
                <p className="text-xs text-zinc-500 mb-8 font-mono tracking-tighter">@{profile?.nickname}</p>
                <button onClick={() => setIsFormOpen(true)} className="w-full py-4 bg-emerald-500 text-black font-black uppercase text-xs rounded-2xl shadow-xl shadow-emerald-500/30 hover:scale-[1.02] transition-transform">Publish Evidence</button>
              </div>

              <div className="p-8 rounded-[2.5rem] bg-black border border-white/5">
                 <h4 className="text-[10px] font-black uppercase text-zinc-500 mb-6 tracking-widest">Recent Registry Entries</h4>
                 <div className="space-y-4">
                   {reports.slice(0, 4).map(r => (
                     <div key={r.id} className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-white/5 overflow-hidden flex-shrink-0">
                           {r.mediaUrl ? <img src={r.mediaUrl} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-emerald-500/10" />}
                        </div>
                        <div className="min-w-0 flex-1">
                           <p className="text-[10px] font-black text-white truncate uppercase">{r.description}</p>
                           <p className="text-[8px] text-zinc-600 font-mono uppercase tracking-widest mt-0.5">FROM {r.creatorName}</p>
                        </div>
                     </div>
                   ))}
                 </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'explorer' && (
          <motion.div key="explorer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-8">
             <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-2">
                <button 
                   onClick={() => setSelectedSector(null)}
                   className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${!selectedSector ? 'bg-emerald-500 text-black border-emerald-500' : 'bg-zinc-900 text-zinc-600 border-white/5'}`}
                >
                   All Data
                </button>
                {TAX_CATEGORIES.map(cat => (
                  <button 
                    key={cat} 
                    onClick={() => { setSelectedSector(cat); fetchSectorInsight(cat); }}
                    className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all whitespace-nowrap ${selectedSector === cat ? 'bg-emerald-500 text-black border-emerald-500' : 'bg-zinc-900 text-zinc-600 border-white/5'}`}
                  >
                    {cat}
                  </button>
                ))}
             </div>

             <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                <div className="lg:col-span-2 space-y-6">
                   {selectedSector && (
                     <div className="p-10 rounded-[3rem] bg-emerald-500/5 border border-emerald-500/20 space-y-6 shadow-2xl">
                        <div className="flex justify-between items-center">
                           <h2 className="text-3xl font-black text-white">{selectedSector} Insight</h2>
                           <span className="text-[10px] font-black uppercase text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-full">AI AUDIT</span>
                        </div>
                        {sectorInsights[selectedSector] ? (
                          <>
                            <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-wrap">{sectorInsights[selectedSector].summary}</p>
                            <div className="flex flex-wrap gap-2 pt-6 border-t border-white/5">
                               {sectorInsights[selectedSector].news.map((n, i) => (
                                 <a key={i} href={n.uri} target="_blank" rel="noreferrer" className="text-[9px] font-black uppercase text-emerald-400 bg-emerald-400/10 px-4 py-2 rounded-xl hover:bg-emerald-400 hover:text-black transition-all">
                                   {n.title}
                                 </a>
                               ))}
                            </div>
                          </>
                        ) : (
                          <div className="py-20 text-center animate-pulse">
                             <p className="text-emerald-500 font-black uppercase tracking-widest text-xs">Fetching decentralized spending news...</p>
                          </div>
                        )}
                     </div>
                   )}

                   <div className="space-y-4">
                      <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Community Evidence Pool</h3>
                      {explorerReports.length === 0 ? (
                        <div className="p-24 text-center border border-dashed border-white/10 rounded-[3rem] bg-zinc-900/20">
                           <p className="text-zinc-600 font-bold italic">No citizen reports recorded for this category yet.</p>
                        </div>
                      ) : (
                        explorerReports.map(r => (
                          <div key={r.id} className="p-8 rounded-[3rem] bg-zinc-900 border border-white/5 space-y-6 hover:border-emerald-500/30 transition-all shadow-xl">
                             <div className="flex justify-between items-center">
                                <div className="flex items-center gap-3">
                                   <div className="w-10 h-10 rounded-full bg-zinc-800" />
                                   <div className="flex flex-col">
                                      <span className="text-xs font-black text-white">@{r.creatorName}</span>
                                      <span className="text-[9px] font-mono text-zinc-600 uppercase tracking-widest">{new Date(r.timestamp).toLocaleDateString()}</span>
                                   </div>
                                </div>
                                <div className="flex items-center gap-3">
                                   <button onClick={() => handleSummarize(r.id)} className="text-[9px] font-black uppercase bg-white/5 text-zinc-400 px-3 py-1 rounded-full hover:bg-emerald-500 hover:text-black transition-all">AI Headline</button>
                                   <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border tracking-tighter ${r.status === 'resolved' ? 'border-emerald-500 text-emerald-500 bg-emerald-500/5' : 'border-zinc-700 text-zinc-500'}`}>{r.status}</span>
                                </div>
                             </div>
                             {r.mediaUrl && <img src={r.mediaUrl} className="w-full aspect-video object-cover rounded-[2rem] border border-white/5 shadow-2xl" alt="Evidence" />}
                             <div className="space-y-4">
                                {r.summary && (
                                  <div className="p-5 bg-emerald-500/10 border-l-4 border-emerald-500 rounded-r-2xl">
                                     <p className="text-[10px] font-black uppercase text-emerald-500 mb-1 tracking-widest">AI Summary</p>
                                     <p className="text-sm italic font-bold text-zinc-200">"{r.summary}"</p>
                                  </div>
                                )}
                                <p className="text-sm text-zinc-400 leading-relaxed">{r.description}</p>
                             </div>

                             {r.officialReply && (
                               <div className="mt-6 p-6 bg-black/40 rounded-3xl border border-white/5 space-y-3">
                                  <div className="flex items-center gap-2">
                                     <div className="w-6 h-6 rounded bg-emerald-500 flex items-center justify-center font-black text-black text-[9px]">G</div>
                                     <span className="text-[10px] font-black uppercase text-emerald-500 tracking-widest">Official Audit Record</span>
                                  </div>
                                  <p className="text-xs text-zinc-500 italic">"The reported discrepancy has been logged and the designated contractor has been notified for remedial action."</p>
                               </div>
                             )}

                             <div className="flex items-center gap-8 pt-6 border-t border-white/5">
                                <button onClick={() => handleLike(r.id)} className={`flex items-center gap-2 text-[10px] font-black transition-colors ${r.social.likes.includes(user.email) ? 'text-emerald-500' : 'text-zinc-600 hover:text-emerald-400'}`}>
                                   <svg className="w-4 h-4" fill={r.social.likes.includes(user.email) ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor"><path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" strokeWidth={2}/></svg>
                                   {r.social.likes.length} LIKES
                                </button>
                             </div>
                          </div>
                        ))
                      )}
                   </div>
                </div>

                <div className="space-y-8">
                   <div className="p-8 rounded-[3rem] bg-zinc-900 border border-white/5 space-y-6 shadow-xl">
                      <h3 className="text-xs font-black uppercase tracking-widest text-zinc-500">Official Sector Stats</h3>
                      <div className="space-y-4">
                         {INITIAL_SECTOR_STATS.find(s => s.name === selectedSector) ? (
                            <div className="space-y-4">
                               <div className="flex justify-between items-center">
                                  <span className="text-[10px] font-black text-zinc-500 uppercase">Assigned Budget</span>
                                  <span className="text-xl font-black text-white">${INITIAL_SECTOR_STATS.find(s => s.name === selectedSector)?.collected}B</span>
                               </div>
                               <div className="flex justify-between items-center">
                                  <span className="text-[10px] font-black text-zinc-500 uppercase">Utilized to Date</span>
                                  <span className="text-xl font-black text-emerald-500">${INITIAL_SECTOR_STATS.find(s => s.name === selectedSector)?.utilized}B</span>
                               </div>
                               <div className="w-full h-2 bg-black rounded-full overflow-hidden mt-4">
                                  <motion.div 
                                     initial={{ width: 0 }}
                                     animate={{ width: `${((INITIAL_SECTOR_STATS.find(s => s.name === selectedSector)?.utilized || 0) / (INITIAL_SECTOR_STATS.find(s => s.name === selectedSector)?.collected || 1)) * 100}%` }}
                                     className="h-full bg-emerald-500"
                                  />
                               </div>
                            </div>
                         ) : <p className="text-xs text-zinc-600 italic">Select a sector to view verified budget data.</p>}
                      </div>
                   </div>
                </div>
             </div>
          </motion.div>
        )}

        {activeTab === 'my-issues' && (
          <motion.div key="my-issues" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-4xl mx-auto w-full space-y-10">
            <div className="flex justify-between items-center">
               <h2 className="text-3xl font-black">Personal Registry</h2>
               <span className="text-[10px] font-black uppercase text-zinc-500 tracking-widest">{myReports.length} Reports Logged</span>
            </div>
            {myReports.length === 0 ? (
              <div className="p-24 text-center border border-dashed border-white/10 rounded-[3rem] bg-zinc-900/30">
                 <p className="text-zinc-500 font-bold mb-8 text-sm uppercase tracking-widest">No evidence files recorded.</p>
                 <button onClick={() => setIsFormOpen(true)} className="px-10 py-4 bg-emerald-500 text-black rounded-2xl font-black uppercase text-xs shadow-xl shadow-emerald-500/20">Open New Report</button>
              </div>
            ) : (
              <div className="space-y-6">
                {myReports.map(r => (
                  <div key={r.id} className="p-10 rounded-[3rem] bg-zinc-900 border border-white/5 flex flex-col md:flex-row gap-10 items-start group hover:border-emerald-500/30 transition-all shadow-xl">
                     <div className="w-full md:w-56 aspect-square rounded-[2rem] overflow-hidden bg-black flex-shrink-0 border border-white/5 shadow-inner">
                        {r.mediaUrl ? <img src={r.mediaUrl} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-zinc-700 text-[10px] font-black uppercase">Awaiting Media</div>}
                     </div>
                     <div className="flex-1 space-y-6">
                        <div className="flex justify-between items-start">
                           <div className="space-y-2">
                              <span className="text-[10px] font-black uppercase text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-full">{r.category}</span>
                              <h4 className="text-2xl font-black tracking-tight">Report #{r.id}</h4>
                           </div>
                           <div className={`px-5 py-2 rounded-full text-[10px] font-black uppercase border tracking-widest ${r.status === 'resolved' ? 'border-emerald-500 text-emerald-500 bg-emerald-500/5' : 'border-zinc-700 text-zinc-500'}`}>
                              {r.status}
                           </div>
                        </div>
                        <p className="text-base text-zinc-400 leading-relaxed line-clamp-3">{r.description}</p>
                        <div className="flex items-center gap-6 text-[10px] font-mono text-zinc-600 border-t border-white/5 pt-6 uppercase tracking-widest">
                           <span>SYNCED: {new Date(r.timestamp).toLocaleDateString()}</span>
                           <span className="flex items-center gap-2"><div className={`w-2 h-2 rounded-full ${r.status === 'resolved' ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-700'}`} /> {r.status}</span>
                        </div>
                     </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'profile' && profile && (
          <motion.div key="profile" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-xl mx-auto w-full space-y-10">
            <div className="p-12 rounded-[4rem] bg-zinc-900 border border-white/5 text-center shadow-2xl relative">
               <button onClick={() => setIsEditingProfile(true)} className="absolute top-10 right-10 p-4 bg-white/5 hover:bg-white/10 rounded-full transition-colors text-emerald-500 shadow-xl border border-white/5"><svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" strokeWidth={2}/></svg></button>
               <div className="w-40 h-40 rounded-full bg-emerald-500/10 mx-auto mb-10 border-4 border-emerald-500/20 flex items-center justify-center text-5xl font-black text-emerald-500 overflow-hidden shadow-2xl">
                 {profile.photoUrl ? <img src={profile.photoUrl} className="w-full h-full object-cover" /> : profile.name[0]}
               </div>
               <h3 className="text-4xl font-black mb-2 tracking-tight">{profile.name}</h3>
               <p className="text-zinc-600 text-sm mb-12 font-mono tracking-tighter uppercase font-black tracking-widest">@{profile.nickname}</p>
               <div className="grid grid-cols-2 gap-6">
                  <div className="p-8 rounded-[2.5rem] bg-black border border-white/5 shadow-inner"><p className="text-[10px] font-black text-zinc-600 uppercase mb-4 tracking-widest">Resolutions</p><p className="text-4xl font-black text-emerald-500">{profile.resolvedCount}</p></div>
                  <div className="p-8 rounded-[2.5rem] bg-black border border-white/5 shadow-inner"><p className="text-[10px] font-black text-zinc-600 uppercase mb-4 tracking-widest">Impact Score</p><p className="text-4xl font-black text-emerald-500">{Math.floor(profile.impactScore / 1000)}k</p></div>
               </div>
               <div className="pt-12 mt-12 border-t border-white/5"><button onClick={onDeleteAccount} className="w-full py-6 rounded-3xl bg-red-500/10 text-red-500 border border-red-500/20 font-black text-[10px] uppercase tracking-widest hover:bg-red-500 hover:text-white transition-all shadow-2xl shadow-red-500/10">Permanently Scrub Registry ID</button></div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isFormOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-2xl flex items-center justify-center p-6 overflow-y-auto">
            <div className="bg-zinc-900 border border-white/10 rounded-[4rem] w-full max-w-3xl p-12 shadow-2xl relative shadow-[0_0_100px_rgba(16,185,129,0.1)]">
              <button onClick={() => setIsFormOpen(false)} className="absolute top-10 right-12 text-zinc-600 hover:text-white transition-colors text-2xl font-black">✕</button>
              <h2 className="text-4xl font-black mb-4 tracking-tight">Open Investigation</h2>
              <p className="text-zinc-500 mb-10 text-sm font-bold uppercase tracking-widest">Submit evidence to the public transparency log</p>
              
              <div className="space-y-10 mt-8">
                <div>
                   <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-4 ml-1">Spending Sector</label>
                   <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                     {TAX_CATEGORIES.map(cat => (
                       <button key={cat} onClick={() => setReportCategory(cat)} className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest border transition-all ${reportCategory === cat ? 'bg-emerald-500 text-black border-emerald-500 shadow-xl shadow-emerald-500/20' : 'bg-black text-zinc-500 border-white/5 hover:border-white/10'}`}>{cat}</button>
                     ))}
                   </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div onClick={() => reportMediaRef.current?.click()} className="h-56 bg-black border-2 border-dashed border-white/5 rounded-[2.5rem] flex flex-col items-center justify-center cursor-pointer hover:border-emerald-500/30 transition-all relative overflow-hidden shadow-inner group">
                    {reportImage ? <img src={reportImage} className="w-full h-full object-cover" /> : <><span className="text-4xl mb-4 grayscale group-hover:grayscale-0 transition-all">📸</span><span className="text-[10px] font-black uppercase text-zinc-600 tracking-widest">Evidence Upload</span></>}
                    {isAnalyzingImage && <div className="absolute inset-0 bg-black/70 flex items-center justify-center"><div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>}
                  </div>
                  <input type="file" ref={reportMediaRef} className="hidden" accept="image/*" onChange={(e) => {
                    const f = e.target.files?.[0]; if(!f) return;
                    const r = new FileReader(); r.onloadend = async () => { const b64 = r.result as string; setReportImage(await compressImage(b64)); analyzeEvidence(b64); }; r.readAsDataURL(f);
                  }} />
                  <div className="h-56 flex flex-col justify-center p-8 bg-emerald-500/5 border border-emerald-500/10 rounded-[2.5rem] shadow-lg">
                     <p className="text-[10px] font-black uppercase text-emerald-500 mb-3 tracking-[0.2em]">AI Audit Assistance</p>
                     <p className="text-xs text-zinc-500 italic leading-relaxed font-bold">"Uploading photographic evidence triggers our Pro Vision audit sequence to extract key discrepancy markers."</p>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-4 ml-1">Case Description</label>
                  <textarea value={reportText} onChange={(e) => setReportText(e.target.value)} className="w-full h-40 bg-black border border-white/10 rounded-[2rem] p-8 focus:outline-none focus:border-emerald-500/30 text-base leading-relaxed text-white shadow-inner resize-none" placeholder="Provide detailed audit notes..." />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <button onClick={() => setIsFormOpen(false)} className="py-5 bg-zinc-800 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-zinc-700 transition-all">Cancel Case</button>
                  <button disabled={isSubmitting || !reportText.trim()} onClick={handleFormSubmit} className="py-5 bg-emerald-500 text-black font-black uppercase tracking-widest text-xs rounded-2xl shadow-2xl shadow-emerald-500/30 disabled:opacity-50 hover:scale-[1.01] transition-transform">{isSubmitting ? 'Auditing...' : 'Sync to Registry'}</button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isEditingProfile && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-3xl flex items-center justify-center p-6">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="bg-zinc-900 border border-white/10 rounded-[4rem] p-12 max-w-md w-full relative shadow-2xl">
               <div className="text-center mb-10"><h3 className="text-3xl font-black tracking-tight">Modify Identity</h3></div>
               <div className="space-y-8">
                  <div className="flex flex-col items-center">
                     <div onClick={() => profilePicRef.current?.click()} className="w-32 h-32 rounded-full bg-black border-2 border-emerald-500/20 flex items-center justify-center text-emerald-500 overflow-hidden cursor-pointer hover:border-emerald-500 transition-all shadow-xl">
                        {editPhoto ? <img src={editPhoto} className="w-full h-full object-cover" /> : <span className="text-3xl">📷</span>}
                     </div>
                     <input type="file" ref={profilePicRef} className="hidden" accept="image/*" onChange={(e) => {
                       const f = e.target.files?.[0]; if(!f) return;
                       const r = new FileReader(); r.onloadend = async () => setEditPhoto(await compressImage(r.result as string)); r.readAsDataURL(f);
                     }} />
                  </div>
                  <input type="text" value={editName} onChange={e => setEditName(e.target.value)} className="w-full bg-black border border-white/10 rounded-2xl px-6 py-4 focus:outline-none text-white font-bold" placeholder="Full Name" />
                  <input type="text" value={editNickname} onChange={e => setEditNickname(e.target.value)} className="w-full bg-black border border-white/10 rounded-2xl px-6 py-4 focus:outline-none font-mono text-emerald-400" placeholder="Nickname" />
                  <div className="flex gap-4 pt-4"><button onClick={() => setIsEditingProfile(false)} className="flex-1 py-5 bg-zinc-800 rounded-2xl font-black text-xs uppercase tracking-widest">Close</button><button onClick={handleSaveProfile} className="flex-1 py-5 bg-emerald-500 text-black font-black uppercase text-xs rounded-2xl shadow-xl shadow-emerald-500/20">Apply Sync</button></div>
               </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {submissionSuccess && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[300] bg-black/95 backdrop-blur-3xl flex items-center justify-center p-6 text-center">
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="bg-zinc-900 border border-emerald-500/30 rounded-[4rem] p-16 max-w-sm w-full shadow-2xl relative shadow-[0_0_150px_rgba(16,185,129,0.1)]">
              <div className="w-24 h-24 bg-emerald-500/10 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-10 text-5xl shadow-xl shadow-emerald-500/10 border border-emerald-500/20">✓</div>
              <h3 className="text-4xl font-black mb-6 tracking-tight">Hashed & Sync'd</h3>
              <p className="text-zinc-500 text-sm mb-12 font-bold uppercase tracking-widest leading-loose">Your evidence has been integrated into the national transparency log.</p>
              <div className="bg-black border border-white/5 rounded-3xl p-8 mb-12 font-mono shadow-inner"><p className="text-[10px] text-zinc-600 uppercase mb-4 tracking-widest">Public ID</p><p className="text-emerald-400 font-black text-xl tracking-tighter">{submissionSuccess}</p></div>
              <button onClick={() => setSubmissionSuccess(null)} className="w-full py-6 bg-emerald-500 text-black font-black uppercase text-[10px] tracking-widest rounded-3xl shadow-2xl shadow-emerald-500/30 hover:scale-[1.02] transition-transform">Audit Complete</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tutorial Overlay */}
      <AnimatePresence>
        {showTutorial && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }} 
            className="fixed inset-0 z-[1000] bg-black/90 backdrop-blur-lg flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} 
              animate={{ scale: 1, y: 0 }} 
              className="w-full max-w-xl bg-zinc-900 border border-white/10 rounded-[3rem] p-12 text-center shadow-[0_0_100px_rgba(16,185,129,0.15)] relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-white/5">
                <motion.div 
                  initial={{ width: 0 }} 
                  animate={{ width: `${((tutorialStep + 1) / TUTORIAL_STEPS.length) * 100}%` }}
                  className="h-full bg-emerald-500"
                />
              </div>

              <div className="text-6xl mb-8 grayscale hover:grayscale-0 transition-all cursor-default">
                {TUTORIAL_STEPS[tutorialStep].icon}
              </div>
              
              <h3 className="text-3xl font-black mb-4 tracking-tight">{TUTORIAL_STEPS[tutorialStep].title}</h3>
              <p className="text-zinc-400 text-sm leading-relaxed mb-12 min-h-[80px]">
                {TUTORIAL_STEPS[tutorialStep].desc}
              </p>

              <div className="flex gap-4">
                {tutorialStep > 0 && (
                  <button 
                    onClick={() => setTutorialStep(prev => prev - 1)}
                    className="flex-1 py-5 rounded-2xl bg-zinc-800 text-zinc-400 font-black text-[10px] uppercase tracking-widest hover:text-white transition-colors"
                  >
                    Previous
                  </button>
                )}
                <button 
                  onClick={() => {
                    if (tutorialStep < TUTORIAL_STEPS.length - 1) {
                      setTutorialStep(prev => prev + 1);
                    } else {
                      closeTutorial();
                    }
                  }}
                  className="flex-[2] py-5 rounded-2xl bg-emerald-500 text-black font-black text-[10px] uppercase tracking-widest shadow-xl shadow-emerald-500/20 hover:scale-[1.02] transition-transform"
                >
                  {tutorialStep === TUTORIAL_STEPS.length - 1 ? "Initialize Portal" : "Next Module"}
                </button>
              </div>

              <button 
                onClick={closeTutorial}
                className="mt-8 text-[9px] font-black uppercase text-zinc-600 hover:text-zinc-400 tracking-[0.3em]"
              >
                Skip Induction
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CitizenDashboard;
