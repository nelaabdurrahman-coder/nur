import React, { useState, useEffect } from 'react';
import { Calendar, ArrowRightLeft, Loader2, ChevronLeft, ChevronRight, Info, RotateCcw } from 'lucide-react';
import { Language, RTL_LANGUAGES } from '../types';

interface HijriConverterProps {
  lang: Language;
  t: (path: string, options?: any) => any;
}

const HijriConverter: React.FC<HijriConverterProps> = ({ lang, t }) => {
  const isRTL = RTL_LANGUAGES.includes(lang);
  const [mode, setMode] = useState<'gToH' | 'hToG'>('gToH');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Gregorian inputs
  const [gDate, setGDate] = useState({
    day: new Date().getDate().toString().padStart(2, '0'),
    month: (new Date().getMonth() + 1).toString().padStart(2, '0'),
    year: new Date().getFullYear().toString()
  });

  // Hijri inputs
  const [hDate, setHDate] = useState({
    day: '01',
    month: '01',
    year: '1447'
  });

  const convert = async () => {
    setLoading(true);
    setError(null);
    try {
      let url = '';
      if (mode === 'gToH') {
        url = `https://api.aladhan.com/v1/gToH?date=${gDate.day}-${gDate.month}-${gDate.year}`;
      } else {
        url = `https://api.aladhan.com/v1/hToG?date=${hDate.day}-${hDate.month}-${hDate.year}`;
      }
      const res = await fetch(url);
      const data = await res.json();
      if (data.code === 200) {
        setResult(data.data);
      } else {
        setError(t('hijri_converter.error') || 'Conversion failed');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const setToday = () => {
    const today = new Date();
    setGDate({
      day: today.getDate().toString().padStart(2, '0'),
      month: (today.getMonth() + 1).toString().padStart(2, '0'),
      year: today.getFullYear().toString()
    });
    if (mode === 'hToG') {
      setMode('gToH');
    } else {
      convert();
    }
  };

  useEffect(() => {
    convert();
  }, [mode]);

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 p-8 shadow-sm space-y-8">
        <div className={`flex flex-col sm:flex-row items-center justify-between gap-4 ${isRTL ? 'sm:flex-row-reverse' : ''}`}>
          <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse text-right' : ''}`}>
            <div className="p-4 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl shadow-inner">
              <Calendar size={28} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
                {t('hijri_converter.title') || 'Hijri Converter'}
              </h3>
              <p className="text-sm text-slate-500 font-medium">
                {t('hijri_converter.subtitle') || 'Convert between Gregorian and Hijri calendars'}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={setToday}
              className="p-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl hover:bg-emerald-100 dark:hover:bg-emerald-900/30 hover:text-emerald-600 transition-all flex items-center gap-2 group"
              title="Today's Date"
            >
              <RotateCcw size={20} className="group-hover:rotate-[-45deg] transition-transform" />
              <span className="text-[10px] font-black uppercase tracking-widest">Today</span>
            </button>
            <button 
              onClick={() => setMode(mode === 'gToH' ? 'hToG' : 'gToH')}
              className="p-3 bg-emerald-600 text-white rounded-2xl hover:bg-emerald-700 shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2"
            >
              <ArrowRightLeft size={20} />
              <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">
                {mode === 'gToH' ? t('hijri_converter.gToH') : t('hijri_converter.hToG')}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Input Section */}
          <div className="space-y-8">
            <div className="space-y-4">
              <label className={`text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] block ${isRTL ? 'text-right' : ''}`}>
                {mode === 'gToH' ? t('hijri_converter.gDate') : t('hijri_converter.hDate')}
              </label>
              <div className={`flex gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                <div className="flex-1 space-y-2">
                  <span className={`text-[9px] font-bold text-slate-400 uppercase block ${isRTL ? 'text-right' : 'ml-1'}`}>
                    {t('hijri_converter.day') || 'Day'}
                  </span>
                  <input 
                    type="number" 
                    min="1" max="31"
                    value={mode === 'gToH' ? gDate.day : hDate.day}
                    onChange={(e) => {
                      const val = e.target.value.padStart(2, '0');
                      if (mode === 'gToH') setGDate({...gDate, day: val});
                      else setHDate({...hDate, day: val});
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-2xl px-5 py-4 text-lg font-black text-slate-700 dark:text-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all"
                  />
                </div>
                <div className="flex-1 space-y-2">
                  <span className={`text-[9px] font-bold text-slate-400 uppercase block ${isRTL ? 'text-right' : 'ml-1'}`}>
                    {t('hijri_converter.month') || 'Month'}
                  </span>
                  <input 
                    type="number" 
                    min="1" max="12"
                    value={mode === 'gToH' ? gDate.month : hDate.month}
                    onChange={(e) => {
                      const val = e.target.value.padStart(2, '0');
                      if (mode === 'gToH') setGDate({...gDate, month: val});
                      else setHDate({...hDate, month: val});
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-2xl px-5 py-4 text-lg font-black text-slate-700 dark:text-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all"
                  />
                </div>
                <div className="flex-[1.5] space-y-2">
                  <span className={`text-[9px] font-bold text-slate-400 uppercase block ${isRTL ? 'text-right' : 'ml-1'}`}>
                    {t('hijri_converter.year') || 'Year'}
                  </span>
                  <input 
                    type="number" 
                    value={mode === 'gToH' ? gDate.year : hDate.year}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (mode === 'gToH') setGDate({...gDate, year: val});
                      else setHDate({...hDate, year: val});
                    }}
                    className="w-full bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-2xl px-5 py-4 text-lg font-black text-slate-700 dark:text-slate-300 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            <button 
              onClick={convert}
              disabled={loading}
              className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black text-base shadow-xl shadow-emerald-600/20 hover:bg-emerald-700 hover:-translate-y-1 active:translate-y-0 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {loading ? <Loader2 className="animate-spin" size={24} /> : (
                <>
                  <ArrowRightLeft size={20} />
                  {t('hijri_converter.convert') || 'Convert Date'}
                </>
              )}
            </button>

            {error && (
              <div className="p-5 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl text-sm font-bold border border-rose-100 dark:border-rose-800 flex items-center gap-3">
                <div className="w-2 h-2 bg-rose-500 rounded-full animate-pulse"></div>
                {error}
              </div>
            )}
          </div>

          {/* Result Section */}
          <div className="relative group">
            <div className="absolute -inset-4 bg-gradient-to-tr from-emerald-500/10 to-blue-500/10 rounded-[3rem] blur-2xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div className="relative bg-slate-50 dark:bg-slate-800/50 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-[2.5rem] p-10 flex flex-col items-center justify-center text-center min-h-[320px] overflow-hidden">
              {loading ? (
                <div className="flex flex-col items-center gap-4">
                  <div className="w-16 h-16 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin"></div>
                  <p className="text-xs font-black text-emerald-600 uppercase tracking-widest animate-pulse">Calculating...</p>
                </div>
              ) : result ? (
                <div className="space-y-6 animate-in fade-in zoom-in duration-500">
                  <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em]">
                    {t('hijri_converter.resultTitle') || 'Converted Date'}
                  </p>
                  {mode === 'gToH' ? (
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <h4 className="text-5xl font-black text-slate-800 dark:text-white tracking-tighter">
                          {result.hijri.day} {result.hijri.month.en}
                        </h4>
                        <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                          {result.hijri.year} {result.hijri.designation.abbreviated}
                        </p>
                      </div>
                      <div className="pt-6 flex flex-wrap justify-center gap-3">
                        <span className="px-5 py-2 bg-white dark:bg-slate-800 rounded-2xl text-xs font-black text-slate-600 dark:text-slate-300 shadow-sm border border-slate-100 dark:border-slate-700">
                          {result.hijri.weekday.en}
                        </span>
                        <span className="px-5 py-2 bg-emerald-500 text-white rounded-2xl text-xs font-black shadow-lg shadow-emerald-500/20">
                          {result.hijri.month.ar}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="space-y-1">
                        <h4 className="text-5xl font-black text-slate-800 dark:text-white tracking-tighter">
                          {result.gregorian.day} {result.gregorian.month.en}
                        </h4>
                        <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                          {result.gregorian.year}
                        </p>
                      </div>
                      <div className="pt-6 flex flex-wrap justify-center gap-3">
                        <span className="px-5 py-2 bg-white dark:bg-slate-800 rounded-2xl text-xs font-black text-slate-600 dark:text-slate-300 shadow-sm border border-slate-100 dark:border-slate-700">
                          {result.gregorian.weekday.en}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-slate-400 flex flex-col items-center max-w-[200px]">
                  <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6">
                    <Info size={32} className="opacity-20" />
                  </div>
                  <p className="text-sm font-bold leading-relaxed">
                    {t('hijri_converter.placeholder') || 'Enter a date to convert'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* Quick Info Card */}
      <div className="bg-emerald-600 rounded-[2rem] p-8 text-white flex flex-col sm:flex-row items-center gap-6 shadow-xl shadow-emerald-600/20">
        <div className="p-4 bg-white/10 rounded-2xl backdrop-blur-md">
          <Info size={24} />
        </div>
        <div>
          <h4 className="text-lg font-black tracking-tight">Did you know?</h4>
          <p className="text-sm text-emerald-50 font-medium leading-relaxed opacity-90">
            The Hijri calendar is a lunar calendar consisting of 12 months in a year of 354 or 355 days. It is used to determine the proper days of Islamic holidays and rituals.
          </p>
        </div>
      </div>
    </div>
  );
};

export default HijriConverter;
