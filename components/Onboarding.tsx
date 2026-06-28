import React, { useState } from 'react';
import { Layout, Palette, Check, ArrowRight, Sparkles, Home, Clock, BookOpen, CalendarDays, Heart, Coins, Fingerprint, Library } from 'lucide-react';
import { DashboardLayout, ThemeConfig, AppSection } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface OnboardingProps {
  onComplete: (layout: DashboardLayout, theme: ThemeConfig) => void;
  t: (path: string, options?: any) => any;
}

const WIDGET_OPTIONS = [
  { id: 'next_prayer', label: 'Next Prayer', icon: Clock, color: 'emerald' },
  { id: 'ai_assistant', label: 'AI Assistant', icon: Sparkles, color: 'blue' },
  { id: 'ramadan', label: 'Calendar', icon: CalendarDays, color: 'rose' },
  { id: 'daily_ayah', label: 'Daily Ayah', icon: BookOpen, color: 'amber' },
  { id: 'hadith', label: 'Daily Hadith', icon: Library, color: 'indigo' },
  { id: 'names_of_allah', label: 'Names of Allah', icon: Heart, color: 'pink' },
  { id: 'zakat_card', label: 'Zakat Tracker', icon: Coins, color: 'yellow' },
  { id: 'tasbih_card', label: 'Tasbih', icon: Fingerprint, color: 'teal' },
];

const COLOR_OPTIONS = [
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Violet', hex: '#8b5cf6' },
  { name: 'Sky', hex: '#0ea5e9' },
  { name: 'Slate', hex: '#475569' },
];

const Onboarding: React.FC<OnboardingProps> = ({ onComplete, t }) => {
  const [step, setStep] = useState(1);
  const [selectedWidgets, setSelectedWidgets] = useState<string[]>(['next_prayer', 'ai_assistant', 'ramadan']);
  const [selectedColor, setSelectedColor] = useState(COLOR_OPTIONS[0].hex);

  const toggleWidget = (id: string) => {
    setSelectedWidgets(prev => 
      prev.includes(id) ? prev.filter(w => w !== id) : [...prev, id]
    );
  };

  const handleFinish = () => {
    const layout: DashboardLayout = { widgets: selectedWidgets };
    const theme: ThemeConfig = {
      primary: selectedColor,
      borderRadius: '2xl',
      glassmorphism: true,
      fontFamily: 'sans'
    };
    onComplete(layout, theme);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
      <div className="max-w-2xl w-full bg-white dark:bg-slate-900 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">
        <div className="p-8 md:p-12 space-y-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg">
                <Sparkles size={20} />
              </div>
              <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">Welcome to Nur</h2>
            </div>
            <div className="flex gap-1">
              {[1, 2].map(i => (
                <div key={i} className={`w-8 h-1.5 rounded-full transition-all ${step === i ? 'bg-emerald-600 w-12' : 'bg-slate-200 dark:bg-slate-800'}`}></div>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {step === 1 ? (
              <motion.div 
                key="step1"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="space-y-2">
                  <h3 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">Personalize your Dashboard</h3>
                  <p className="text-slate-500 font-medium">Select the widgets you want to see when you open the app.</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {WIDGET_OPTIONS.map(opt => {
                    const isSelected = selectedWidgets.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        onClick={() => toggleWidget(opt.id)}
                        className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-3 text-center group ${isSelected ? 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-500 text-emerald-700 dark:text-emerald-400' : 'bg-slate-50 dark:bg-slate-800/50 border-transparent text-slate-500 hover:border-slate-200'}`}
                      >
                        <div className={`p-3 rounded-xl transition-all ${isSelected ? 'bg-emerald-600 text-white shadow-lg' : 'bg-white dark:bg-slate-800 text-slate-400 group-hover:text-slate-600'}`}>
                          <opt.icon size={20} />
                        </div>
                        <span className="text-xs font-black uppercase tracking-widest">{opt.label}</span>
                        {isSelected && (
                          <div className="absolute top-2 right-2 bg-emerald-600 text-white rounded-full p-0.5">
                            <Check size={10} />
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button 
                  onClick={() => setStep(2)}
                  className="w-full py-5 bg-slate-900 dark:bg-emerald-600 text-white rounded-2xl font-black text-lg shadow-xl hover:bg-slate-800 dark:hover:bg-emerald-700 transition-all flex items-center justify-center gap-3"
                >
                  Next Step <ArrowRight size={20} />
                </button>
              </motion.div>
            ) : (
              <motion.div 
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-8"
              >
                <div className="space-y-2">
                  <h3 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">Choose your Vibe</h3>
                  <p className="text-slate-500 font-medium">Pick a primary color that suits your style.</p>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-7 gap-4">
                  {COLOR_OPTIONS.map(color => (
                    <button
                      key={color.hex}
                      onClick={() => setSelectedColor(color.hex)}
                      className={`w-full aspect-square rounded-2xl transition-all flex items-center justify-center relative group ${selectedColor === color.hex ? 'ring-4 ring-offset-4 ring-emerald-500 dark:ring-offset-slate-900' : 'hover:scale-110'}`}
                      style={{ backgroundColor: color.hex }}
                    >
                      {selectedColor === color.hex && <Check className="text-white" size={24} />}
                      <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-[10px] font-black uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap text-slate-500">{color.name}</span>
                    </button>
                  ))}
                </div>

                <div className="pt-8 space-y-4">
                  <div className="p-6 bg-slate-50 dark:bg-slate-800/50 rounded-[2rem] border border-slate-100 dark:border-slate-700 flex items-center gap-6">
                    <div className="w-16 h-16 rounded-2xl shadow-lg flex items-center justify-center text-white" style={{ backgroundColor: selectedColor }}>
                      <Home size={32} />
                    </div>
                    <div>
                      <h4 className="text-lg font-black text-slate-800 dark:text-white">Preview</h4>
                      <p className="text-sm text-slate-500 font-medium">This is how your primary buttons and icons will look.</p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <button 
                      onClick={() => setStep(1)}
                      className="flex-1 py-5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl font-black text-lg hover:bg-slate-200 transition-all"
                    >
                      Back
                    </button>
                    <button 
                      onClick={handleFinish}
                      className="flex-[2] py-5 bg-emerald-600 text-white rounded-2xl font-black text-lg shadow-xl hover:bg-emerald-700 transition-all flex items-center justify-center gap-3"
                    >
                      Get Started <Check size={20} />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
