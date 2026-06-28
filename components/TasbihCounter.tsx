import React, { useState, useEffect, useCallback, useRef } from 'react';
import { RotateCcw, Plus, Volume2, VolumeX, Smartphone, Settings2, Sparkles, ChevronDown, Mic, MicOff, Loader2, Check, Trash2, Calendar, Award, Trophy, ChevronRight, BarChart3, PlusCircle, Target, CheckCircle2 } from 'lucide-react';
import { Language } from '../types';
import { updateTasbihStats } from '../src/services/statsService';
import { motion, AnimatePresence } from 'motion/react';

interface TasbihCounterProps { 
  lang: Language; 
  t: (path: string, options?: any) => any; 
}

interface DhikrGoal {
  id: string;
  name: string;
  target: number;
  active: boolean;
}

interface DhikrProgress {
  [date: string]: {
    [dhikrId: string]: number;
  };
}

const DEFAULT_GOALS: DhikrGoal[] = [
  { id: 'subhanAllah', name: 'SubhanAllah', target: 100, active: true },
  { id: 'alhamdulillah', name: 'Alhamdulillah', target: 100, active: true },
  { id: 'allahuAkbar', name: 'AllahuAkbar', target: 100, active: true },
  { id: 'astaghfirullah', name: 'Astaghfirullah', target: 100, active: true },
  { id: 'laIlahaIllallah', name: 'La Ilaha Illallah', target: 100, active: true }
];

const getTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const TasbihCounter: React.FC<TasbihCounterProps> = ({ lang, t }) => {
  const [count, setCount] = useState(() => {
    const saved = localStorage.getItem('nur_tasbih_count');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [target, setTarget] = useState(33);
  const [hapticEnabled, setHapticEnabled] = useState(() => {
    const saved = localStorage.getItem('nur_tasbih_haptic');
    return saved !== null ? saved === 'true' : true;
  });
  const [soundEnabled, setSoundEnabled] = useState(() => {
    const saved = localStorage.getItem('nur_tasbih_sound');
    return saved !== null ? saved === 'true' : false;
  });
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(false);
  const [activeDhikr, setActiveDhikr] = useState('subhanAllah');
  const [isAnimating, setIsAnimating] = useState(false);
  const [isListening, setIsListening] = useState(false);
  
  // Daily Goals States
  const [activeTab, setActiveTab] = useState<'progress' | 'configure' | 'history'>('progress');
  const [goals, setGoals] = useState<DhikrGoal[]>(() => {
    const saved = localStorage.getItem('nur_dhikr_goals');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return DEFAULT_GOALS;
  });

  const [progressData, setProgressData] = useState<DhikrProgress>(() => {
    const saved = localStorage.getItem('nur_dhikr_progress');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return {};
  });

  const [newDhikrName, setNewDhikrName] = useState('');
  const [newDhikrTarget, setNewDhikrTarget] = useState(100);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebratedGoalName, setCelebratedGoalName] = useState('');

  const recognitionRef = useRef<any>(null);

  const dhikrOptions = [
    { id: 'subhanAllah', label: t('tasbih.phrases.subhanAllah') || 'SubhanAllah', triggers: ['subhanallah', 'subhan allah', 'سبحان الله'] },
    { id: 'alhamdulillah', label: t('tasbih.phrases.alhamdulillah') || 'Alhamdulillah', triggers: ['alhamdulillah', 'al hamdulillah', 'الحمد لله'] },
    { id: 'allahuAkbar', label: t('tasbih.phrases.allahuAkbar') || 'AllahuAkbar', triggers: ['allahu akbar', 'allahuakbar', 'الله أكبر'] },
    { id: 'astaghfirullah', label: t('tasbih.phrases.astaghfirullah') || 'Astaghfirullah', triggers: ['astaghfirullah', 'astagfirullah', 'أستغفر الله'] },
    { id: 'laIlahaIllallah', label: t('tasbih.phrases.laIlahaIllallah') || 'La Ilaha Illallah', triggers: ['la ilaha illallah', 'lailahaillallah', 'لا إله إلا الله'] }
  ];

  // Dynamic selector options including active custom Adhkar
  const dynamicDhikrOptions = [
    ...dhikrOptions,
    ...goals
      .filter(g => !['subhanAllah', 'alhamdulillah', 'allahuAkbar', 'astaghfirullah', 'laIlahaIllallah'].includes(g.id))
      .map(g => ({
        id: g.id,
        label: g.name,
        triggers: [g.name.toLowerCase()]
      }))
  ];

  useEffect(() => {
    localStorage.setItem('nur_tasbih_count', count.toString());
    
    // Sync to Firestore every 10 counts
    if (count > 0 && count % 10 === 0) {
      updateTasbihStats(10);
    }
  }, [count]);

  useEffect(() => {
    localStorage.setItem('nur_tasbih_haptic', hapticEnabled.toString());
  }, [hapticEnabled]);

  useEffect(() => {
    localStorage.setItem('nur_tasbih_sound', soundEnabled.toString());
  }, [soundEnabled]);

  useEffect(() => {
    localStorage.setItem('nur_dhikr_goals', JSON.stringify(goals));
  }, [goals]);

  useEffect(() => {
    localStorage.setItem('nur_dhikr_progress', JSON.stringify(progressData));
  }, [progressData]);

  const playClickSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime);
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.1);
    } catch (e) {
      console.warn('Audio feedback failed');
    }
  }, [soundEnabled]);

  const increment = useCallback(() => {
    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 150);
    
    const todayStr = getTodayStr();
    
    setCount(prev => {
      const next = prev + 1;
      if (next % target === 0 && next !== 0) {
        if (hapticEnabled && navigator.vibrate) {
          navigator.vibrate([100, 50, 100]);
        }
        // Cycle active dhikr automatically
        if (activeDhikr === 'subhanAllah') setActiveDhikr('alhamdulillah');
        else if (activeDhikr === 'alhamdulillah') setActiveDhikr('allahuAkbar');
        else if (activeDhikr === 'allahuAkbar') setActiveDhikr('subhanAllah');
      } else if (hapticEnabled && navigator.vibrate) {
        navigator.vibrate(40);
      }
      return next;
    });

    // Update goals progress
    setProgressData(prev => {
      const dayData = prev[todayStr] || {};
      const currentVal = dayData[activeDhikr] || 0;
      const newVal = currentVal + 1;
      
      const updated = {
        ...prev,
        [todayStr]: {
          ...dayData,
          [activeDhikr]: newVal
        }
      };

      // Check if a goal was just completed for a little visual reward
      const goal = goals.find(g => g.id === activeDhikr);
      if (goal && goal.active && newVal === goal.target) {
        if (navigator.vibrate) {
          navigator.vibrate([200, 100, 200, 100, 300]);
        }
        setCelebratedGoalName(goal.id === 'subhanAllah' || goal.id === 'alhamdulillah' || goal.id === 'allahuAkbar' || goal.id === 'astaghfirullah' || goal.id === 'laIlahaIllallah'
          ? (t('tasbih.phrases.' + goal.id) || goal.name)
          : goal.name
        );
        setShowCelebration(true);
      }

      return updated;
    });
    
    playClickSound();
  }, [activeDhikr, hapticEnabled, playClickSound, target, goals, t]);

  // Voice Recognition Setup
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (SpeechRecognition && isVoiceEnabled) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = lang === 'ar' ? 'ar-SA' : 'en-US';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => {
        // Automatically restart if voice is still enabled
        if (isVoiceEnabled) {
          recognition.start();
        } else {
          setIsListening(false);
        }
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase().trim();
        
        // Check if the transcript matches any trigger words for the dynamic dhikr options
        const matched = dynamicDhikrOptions.some(opt => 
          opt.triggers.some(trigger => transcript.includes(trigger))
        );

        if (matched) {
          increment();
        }
      };

      recognition.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        if (event.error === 'not-allowed') setIsVoiceEnabled(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } else {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      setIsListening(false);
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [isVoiceEnabled, lang, increment, dynamicDhikrOptions]);

  const handleReset = () => {
    if (confirm(t('tasbih.reset') + '?')) {
      setCount(0);
      setActiveDhikr('subhanAllah');
    }
  };

  const addCustomDhikr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDhikrName.trim()) return;
    
    const newId = 'custom_' + Date.now();
    const newGoal: DhikrGoal = {
      id: newId,
      name: newDhikrName.trim(),
      target: newDhikrTarget,
      active: true
    };
    
    setGoals(prev => [...prev, newGoal]);
    setNewDhikrName('');
    setNewDhikrTarget(100);
    setActiveTab('progress');
  };

  const deleteCustomDhikr = (id: string) => {
    if (confirm('Delete this custom dhikr goal?')) {
      setGoals(prev => prev.filter(g => g.id !== id));
      if (activeDhikr === id) {
        setActiveDhikr('subhanAllah');
      }
    }
  };

  const toggleGoalActive = (id: string) => {
    setGoals(prev => prev.map(g => g.id === id ? { ...g, active: !g.active } : g));
  };

  const updateGoalTarget = (id: string, newTarget: number) => {
    setGoals(prev => prev.map(g => g.id === id ? { ...g, target: Math.max(1, newTarget) } : g));
  };

  const todayStr = getTodayStr();
  const progress = (count % target) / target * 100;
  const currentSetCount = count % target === 0 && count !== 0 ? target : count % target;

  // History insights calculations
  const past7Days = (() => {
    const list = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const str = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      list.push(str);
    }
    return list;
  })();

  const totalDhikrCountHistory = past7Days.map(day => {
    const dayData = progressData[day] || {};
    const vals = Object.values(dayData) as number[];
    return vals.reduce((sum: number, val: number) => sum + val, 0);
  });

  const activeGoalsCount = goals.filter(g => g.active).length;
  const completedGoalsCountToday = goals.filter(g => {
    if (!g.active) return false;
    const currentCount = progressData[todayStr]?.[g.id] || 0;
    return currentCount >= g.target;
  }).length;

  return (
    <div className="max-w-xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20 pt-4">
      {/* Celebration Alert Modal */}
      <AnimatePresence>
        {showCelebration && (
          <div className="fixed inset-0 flex items-center justify-center bg-black/50 backdrop-blur-md z-50 p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] shadow-2xl border-2 border-emerald-500 text-center max-w-sm w-full space-y-6"
            >
              <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-950/50 rounded-full flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
                <Trophy size={40} className="animate-bounce" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">Goal Achieved!</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  MashAllah, you have completed your daily target for <span className="font-bold text-emerald-600 dark:text-emerald-400">{celebratedGoalName}</span>!
                </p>
              </div>
              <button 
                onClick={() => setShowCelebration(false)}
                className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-widest rounded-2xl transition-all shadow-lg shadow-emerald-500/20 active:scale-[0.98]"
              >
                Alhamdulillah
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="text-center space-y-2 px-4">
        <div className="inline-flex items-center px-4 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase tracking-widest mb-2 border border-emerald-500/20">
          <Sparkles size={12} className="mr-1.5" /> {t('tasbih.stats') || 'Tasbih Tracker'}
        </div>
        <h2 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">{t('tasbih.title')}</h2>
        <p className="text-slate-500 dark:text-slate-400 font-medium">{t('tasbih.subtitle')}</p>
      </div>

      <div className="bg-white dark:bg-slate-900 p-8 md:p-12 rounded-[4rem] shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col items-center space-y-10 transition-all relative overflow-hidden group">
        {/* Background visual progress */}
        <div 
          className="absolute bottom-0 left-0 h-1.5 bg-emerald-500/20 transition-all duration-500" 
          style={{ width: `${progress}%` }} 
        />

        {/* Header Controls */}
        <div className="flex flex-wrap justify-center gap-4 w-full">
          <div className="flex bg-slate-50 dark:bg-slate-800 p-1.5 rounded-2xl border border-slate-100 dark:border-slate-700">
            {[33, 99, 1000].map(v => (
              <button 
                key={v} 
                onClick={() => setTarget(v)} 
                className={`px-5 py-2 rounded-xl text-xs font-black transition-all ${target === v ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-md' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'}`}
              >
                {v === 1000 ? '∞' : v}
              </button>
            ))}
          </div>
          <div className="flex space-x-2">
            <button 
              onClick={() => setIsVoiceEnabled(!isVoiceEnabled)} 
              title="Hands-free Voice Counter"
              className={`p-3 rounded-2xl border transition-all relative ${isVoiceEnabled ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 shadow-lg shadow-indigo-500/10' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700'}`}
            >
              {isVoiceEnabled ? <Mic size={18} className={isListening ? 'animate-pulse' : ''} /> : <MicOff size={18} />}
              {isListening && <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full"></div>}
            </button>
            <button 
              onClick={() => setHapticEnabled(!hapticEnabled)} 
              className={`p-3 rounded-2xl border transition-all ${hapticEnabled ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700'}`}
            >
              <Smartphone size={18} />
            </button>
            <button 
              onClick={() => setSoundEnabled(!soundEnabled)} 
              className={`p-3 rounded-2xl border transition-all ${soundEnabled ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700'}`}
            >
              {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
        </div>

        {/* Listening Indicator */}
        {isVoiceEnabled && (
          <div className="absolute top-24 flex items-center space-x-2 px-4 py-1.5 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900 rounded-full animate-in slide-in-from-top duration-300">
            {isListening ? (
              <>
                <div className="flex space-x-0.5">
                  <div className="w-1 h-3 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                  <div className="w-1 h-3 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                  <div className="w-1 h-3 bg-indigo-400 rounded-full animate-bounce"></div>
                </div>
                <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest">Listening for Dhikr...</span>
              </>
            ) : (
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center">
                <Loader2 size={12} className="mr-1.5 animate-spin" /> Starting Voice Mode...
              </span>
            )}
          </div>
        )}

        {/* Dhikr Selector */}
        <div className="w-full max-w-xs relative">
          <select 
            value={activeDhikr}
            onChange={(e) => setActiveDhikr(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-2xl px-6 py-4 appearance-none font-bold text-slate-700 dark:text-slate-200 text-center focus:ring-4 focus:ring-emerald-500/10 cursor-pointer"
          >
            {dynamicDhikrOptions.map(opt => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
            <ChevronDown size={18} />
          </div>
        </div>

        {/* Feedback Mode Selector */}
        <div className="flex flex-col items-center space-y-2 w-full max-w-xs animate-in fade-in slide-in-from-top-2 duration-300">
          <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <Settings2 size={12} />
            Feedback mode
          </label>
          <div className="flex w-full bg-slate-50 dark:bg-slate-800 p-1 rounded-2xl border border-slate-100 dark:border-slate-700 gap-1 select-none">
            {[
              { id: 'vibration', label: 'Vibration', icon: <Smartphone size={14} /> },
              { id: 'sound', label: 'Sound Only', icon: <Volume2 size={14} /> },
              { id: 'both', label: 'Both', icon: <Sparkles size={14} /> }
            ].map(mode => {
              const isActive = (mode.id === 'vibration' && hapticEnabled && !soundEnabled) ||
                               (mode.id === 'sound' && !hapticEnabled && soundEnabled) ||
                               (mode.id === 'both' && hapticEnabled && soundEnabled);
              return (
                <button
                  key={mode.id}
                  onClick={() => {
                    if (mode.id === 'vibration') {
                      setHapticEnabled(true);
                      setSoundEnabled(false);
                    } else if (mode.id === 'sound') {
                      setHapticEnabled(false);
                      setSoundEnabled(true);
                    } else if (mode.id === 'both') {
                      setHapticEnabled(true);
                      setSoundEnabled(true);
                    }
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-1 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all ${isActive ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-md border-transparent scale-[1.03]' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 border-transparent'}`}
                >
                  {mode.icon}
                  <span>{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Counter UI & Progress */}
        <div className="flex flex-col items-center space-y-6">
          <div className="relative group cursor-pointer" onClick={increment}>
            <div className="absolute inset-0 bg-emerald-500/5 rounded-full blur-3xl group-hover:bg-emerald-500/10 transition-colors" />
            <svg className="w-72 h-72 md:w-80 md:h-80 -rotate-90 relative z-10">
              {/* Background Track */}
              <circle
                className="text-slate-50 dark:text-slate-800"
                strokeWidth="10"
                stroke="currentColor"
                fill="transparent"
                r="130"
                cx="144"
                cy="144"
              />
              {/* Progress Track */}
              <circle
                className="text-emerald-500 transition-all duration-500 ease-out"
                strokeWidth="10"
                strokeDasharray={2 * Math.PI * 130}
                strokeDashoffset={2 * Math.PI * 130 * (1 - progress / 100)}
                strokeLinecap="round"
                stroke="currentColor"
                fill="transparent"
                r="130"
                cx="144"
                cy="144"
                style={{ filter: 'drop-shadow(0 0 8px rgba(16, 185, 129, 0.3))' }}
              />
            </svg>

            {/* Central Number */}
            <div className="absolute inset-0 flex flex-col items-center justify-center space-y-1 z-20">
              <span className={`text-8xl font-black text-slate-800 dark:text-white font-mono transition-transform duration-100 ${isAnimating ? 'scale-110' : 'scale-100'}`}>
                {currentSetCount}
              </span>
              <div className="flex flex-col items-center opacity-40">
                <span className="text-[10px] font-black uppercase tracking-widest">{t('tasbih.total') || 'Total'}</span>
                <span className="text-sm font-bold">{count}</span>
              </div>
            </div>
          </div>

          {/* Reset Button */}
          <button 
            onClick={handleReset} 
            className="flex items-center px-6 py-2 bg-slate-50 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-900/20 text-slate-400 hover:text-rose-500 rounded-full text-[10px] font-black uppercase tracking-widest transition-all border border-slate-100 dark:border-slate-700 hover:border-rose-200"
          >
            <RotateCcw size={14} className="mr-2" /> {t('tasbih.reset')}
          </button>
        </div>

        {/* Main Clickable Area */}
        <div className="flex flex-col w-full">
          <button 
            onClick={increment} 
            className="w-full h-32 md:h-40 bg-emerald-600 dark:bg-emerald-700 rounded-[3rem] shadow-[0_20px_50px_rgba(16,185,129,0.3)] hover:bg-emerald-700 dark:hover:bg-emerald-600 active:scale-[0.98] active:shadow-none transition-all flex flex-col items-center justify-center group relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-tr from-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <Plus size={48} className="text-white mb-1 group-active:scale-125 transition-transform" />
            <span className="text-emerald-100/60 text-[10px] font-black uppercase tracking-[0.3em]">TAP TO COUNT</span>
          </button>
        </div>
      </div>

      {/* Daily Dhikr Goals & Progress Panel */}
      <div className="bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="p-6 bg-slate-50/50 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Target className="text-emerald-600 dark:text-emerald-400" size={20} />
            <span className="font-black text-slate-800 dark:text-white tracking-tight">Daily Dhikr Goals</span>
          </div>

          {/* Goals Navigation Tabs */}
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            {[
              { id: 'progress', label: 'Today', icon: <CheckCircle2 size={12} /> },
              { id: 'configure', label: 'Configure', icon: <Settings2 size={12} /> },
              { id: 'history', label: 'History', icon: <BarChart3 size={12} /> }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${activeTab === tab.id ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'}`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 md:p-8">
          <AnimatePresence mode="wait">
            {/* Today's Goals Progress */}
            {activeTab === 'progress' && (
              <motion.div
                key="progress"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="flex justify-between items-center bg-emerald-500/5 p-4 rounded-2xl border border-emerald-500/10">
                  <div>
                    <h5 className="font-bold text-slate-800 dark:text-white">Goal Completion</h5>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Meticulous tracking brings focus and consistency.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{completedGoalsCountToday}/{activeGoalsCount}</span>
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Completed</span>
                  </div>
                </div>

                {goals.filter(g => g.active).length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    <p className="text-sm">No active dhikr goals today.</p>
                    <button 
                      onClick={() => setActiveTab('configure')}
                      className="mt-2 text-xs font-bold text-emerald-600 hover:underline"
                    >
                      Configure Daily Goals →
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {goals.filter(g => g.active).map(goal => {
                      const currentCount = progressData[todayStr]?.[goal.id] || 0;
                      const pct = Math.min((currentCount / goal.target) * 100, 100);
                      const isCompleted = currentCount >= goal.target;
                      const isCurrentlyActive = activeDhikr === goal.id;

                      const displayName = goal.id === 'subhanAllah' || goal.id === 'alhamdulillah' || goal.id === 'allahuAkbar' || goal.id === 'astaghfirullah' || goal.id === 'laIlahaIllallah'
                        ? (t('tasbih.phrases.' + goal.id) || goal.name)
                        : goal.name;

                      return (
                        <div 
                          key={goal.id}
                          onClick={() => setActiveDhikr(goal.id)}
                          className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4 ${isCurrentlyActive ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500/30 shadow-sm' : 'bg-slate-50/50 dark:bg-slate-800/30 border-transparent hover:border-slate-100 dark:hover:border-slate-800'}`}
                        >
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full ${isCurrentlyActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300 dark:bg-slate-700'}`} />
                                <h6 className="font-bold text-slate-800 dark:text-white">{displayName}</h6>
                                {isCurrentlyActive && <span className="text-[9px] bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded font-black uppercase tracking-wider">Active</span>}
                              </div>
                              <span className="text-xs font-black text-slate-500 dark:text-slate-400 font-mono">
                                {currentCount} / {goal.target} ({Math.round(pct)}%)
                              </span>
                            </div>

                            {/* Custom linear progress bar */}
                            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full transition-all duration-500 ${isCompleted ? 'bg-emerald-500' : 'bg-emerald-600/60'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between md:justify-end gap-2 border-t md:border-t-0 pt-2 md:pt-0 border-slate-100 dark:border-slate-800">
                            {isCompleted ? (
                              <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900 rounded-xl">
                                <Check size={14} strokeWidth={3} />
                                <span className="text-[10px] font-black uppercase tracking-wider">Met</span>
                              </div>
                            ) : (
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">In Progress</span>
                            )}
                            <button className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400">
                              <ChevronRight size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {/* Configure Goals Panel */}
            {activeTab === 'configure' && (
              <motion.div
                key="configure"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                {/* Built-in Goals List */}
                <div className="space-y-4">
                  <h5 className="font-bold text-slate-800 dark:text-white text-sm border-l-4 border-emerald-500 pl-3">Daily Adhkar Targets</h5>
                  <div className="space-y-3">
                    {goals.map(goal => {
                      const isCustom = goal.id.startsWith('custom_');
                      const displayName = goal.id === 'subhanAllah' || goal.id === 'alhamdulillah' || goal.id === 'allahuAkbar' || goal.id === 'astaghfirullah' || goal.id === 'laIlahaIllallah'
                        ? (t('tasbih.phrases.' + goal.id) || goal.name)
                        : goal.name;

                      return (
                        <div 
                          key={goal.id}
                          className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/80 rounded-2xl gap-4 flex-wrap sm:flex-nowrap"
                        >
                          <div className="flex items-center gap-3">
                            <input 
                              type="checkbox"
                              checked={goal.active}
                              onChange={() => toggleGoalActive(goal.id)}
                              className="w-5 h-5 accent-emerald-600 rounded cursor-pointer"
                            />
                            <div className="space-y-0.5">
                              <span className="font-bold text-sm text-slate-800 dark:text-white">{displayName}</span>
                              {isCustom && <span className="ml-2 px-1.5 py-0.5 text-[8px] font-black uppercase bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-md">Custom</span>}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-400 font-medium">Daily Target:</span>
                              <input 
                                type="number"
                                min={1}
                                max={10000}
                                value={goal.target}
                                onChange={(e) => updateGoalTarget(goal.id, parseInt(e.target.value, 10) || 100)}
                                className="w-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1 text-center font-bold text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              />
                            </div>

                            {isCustom && (
                              <button 
                                onClick={() => deleteCustomDhikr(goal.id)}
                                className="p-2 hover:bg-rose-50 dark:hover:bg-rose-950 text-slate-400 hover:text-rose-500 rounded-xl transition-colors"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Add Custom Dhikr Goal Form */}
                <form onSubmit={addCustomDhikr} className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-6">
                  <h5 className="font-bold text-slate-800 dark:text-white text-sm flex items-center gap-2">
                    <PlusCircle size={16} className="text-emerald-500" />
                    Create Custom Dhikr Goal
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">Dhikr Name</label>
                      <input 
                        type="text"
                        placeholder="e.g. Salawat, Astaghfirullah..."
                        value={newDhikrName}
                        onChange={(e) => setNewDhikrName(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl px-4 py-3 text-sm text-slate-700 dark:text-slate-200 font-semibold focus:ring-4 focus:ring-emerald-500/10 placeholder:text-slate-400"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">Daily Target Count</label>
                      <input 
                        type="number"
                        min={1}
                        max={10000}
                        value={newDhikrTarget}
                        onChange={(e) => setNewDhikrTarget(parseInt(e.target.value, 10) || 100)}
                        className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-xl px-4 py-3 text-sm text-slate-700 dark:text-slate-200 font-semibold focus:ring-4 focus:ring-emerald-500/10"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all shadow-md shadow-emerald-500/10 active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <PlusCircle size={14} /> Add Custom Goal
                  </button>
                </form>
              </motion.div>
            )}

            {/* History & Insights */}
            {activeTab === 'history' && (
              <motion.div
                key="history"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <h5 className="font-bold text-slate-800 dark:text-white text-sm border-l-4 border-emerald-500 pl-3">Dhikr Completion Chart</h5>
                  <p className="text-xs text-slate-400">Total counts across all Adhkar over the past 7 days.</p>
                </div>

                {/* 7-Day Chart representation using pure CSS meters */}
                <div className="bg-slate-50/50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800 rounded-3xl p-6 flex flex-col justify-between min-h-[220px]">
                  <div className="flex items-end justify-between gap-2 h-40">
                    {past7Days.map((day, idx) => {
                      const dayCount = totalDhikrCountHistory[idx];
                      const maxHistoryCount = Math.max(...totalDhikrCountHistory, 10);
                      const heightPct = Math.max((dayCount / maxHistoryCount) * 100, 5); // Minimum height for visualization
                      const formattedDate = new Date(day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' });

                      return (
                        <div key={day} className="flex-1 flex flex-col items-center gap-2 group relative">
                          {/* Tooltip on hover */}
                          <div className="absolute -top-12 left-1/2 -translate-x-1/2 px-2.5 py-1.5 bg-slate-900 text-white text-[10px] font-black rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-30 pointer-events-none shadow-md">
                            {dayCount.toLocaleString()} dhikr
                          </div>

                          <div className="w-full bg-slate-100 dark:bg-slate-800/50 rounded-full h-32 flex items-end overflow-hidden">
                            <div 
                              className="w-full bg-emerald-500 rounded-full transition-all duration-1000 ease-out"
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                          
                          <span className="text-[9px] font-black uppercase text-slate-400 tracking-tighter text-center leading-none">
                            {formattedDate}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Insights Summary */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/50 p-5 rounded-2xl text-center space-y-1">
                    <Award className="text-emerald-500 mx-auto" size={24} />
                    <p className="text-xs text-slate-400 font-medium">Life-time Total</p>
                    <p className="text-2xl font-black text-slate-800 dark:text-white font-mono">{count}</p>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/30 border border-slate-100 dark:border-slate-800/50 p-5 rounded-2xl text-center space-y-1">
                    <Calendar className="text-emerald-500 mx-auto" size={24} />
                    <p className="text-xs text-slate-400 font-medium">7-Day Completion Rate</p>
                    <p className="text-2xl font-black text-slate-800 dark:text-white font-mono">
                      {Math.round(totalDhikrCountHistory.reduce((sum: number, cnt: number) => sum + (cnt > 0 ? 1 : 0), 0) / 7 * 100)}%
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Helper Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex items-start space-x-4">
          <div className="p-3 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-2xl">
            <Settings2 size={24} />
          </div>
          <div className="space-y-1">
            <h4 className="font-bold text-slate-800 dark:text-white">Smart Sequencing</h4>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Auto-cycles through SubhanAllah, Alhamdulillah, and AllahuAkbar.
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex items-start space-x-4">
          <div className="p-3 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-2xl">
            <Mic size={24} />
          </div>
          <div className="space-y-1">
            <h4 className="font-bold text-slate-800 dark:text-white">Hands-free Mode</h4>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Say the words aloud to increment. Supports common transliterations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TasbihCounter;
