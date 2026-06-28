
import React, { useState, useEffect, useMemo } from 'react';
import { CalendarDays, Star, Search, X, Filter, Clock, Moon, Sun, Info, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';
import { Language, RTL_LANGUAGES } from '../types';

interface RamadanCalendarProps { 
  location: { lat: number; lon: number } | null; 
  lang: Language; 
  t: (path: string, options?: any) => any; 
}

const IslamicCalendar: React.FC<RamadanCalendarProps> = ({ location, lang, t }) => {
  const [days, setDays] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState<number>(1447); 
  const [selectedMonth, setSelectedMonth] = useState<number>(9); 
  const [searchQuery, setSearchQuery] = useState('');
  const [isInitialized, setIsInitialized] = useState(false);
  
  const isRTL = RTL_LANGUAGES.includes(lang);

  const months = [
    { id: 1, name: 'Muharram' },
    { id: 2, name: 'Safar' },
    { id: 3, name: 'Rabi\' al-awwal' },
    { id: 4, name: 'Rabi\' al-thani' },
    { id: 5, name: 'Jumada al-ula' },
    { id: 6, name: 'Jumada al-akhira' },
    { id: 7, name: 'Rajab' },
    { id: 8, name: 'Sha\'ban' },
    { id: 9, name: 'Ramadan' },
    { id: 10, name: 'Shawwal' },
    { id: 11, name: 'Dhu al-Qi\'dah' },
    { id: 12, name: 'Dhu al-Hijjah' }
  ];

  // Initialize with current Hijri date
  useEffect(() => {
    const initHijriDate = async () => {
      try {
        const res = await fetch('https://api.aladhan.com/v1/gToH');
        const data = await res.json();
        if (data.data && data.data.hijri) {
          setSelectedMonth(parseInt(data.data.hijri.month.number));
          setSelectedYear(parseInt(data.data.hijri.year));
        }
      } catch (err) {
        console.error('Failed to fetch current Hijri date:', err);
      } finally {
        setIsInitialized(true);
      }
    };
    initHijriDate();
  }, []);

  useEffect(() => {
    const fetchCalendarData = async () => {
      if (!location || !isInitialized) return;
      setLoading(true);
      try {
        const res = await fetch(`https://api.aladhan.com/v1/hijriCalendar/${selectedYear}/${selectedMonth}?latitude=${location.lat}&longitude=${location.lon}&method=2`);
        const data = await res.json();
        setDays(data.data || []);
      } catch (err) { 
        console.error(err); 
      } finally { 
        setLoading(false); 
      }
    };
    fetchCalendarData();
  }, [location, selectedYear, selectedMonth, isInitialized]);

  const filteredDays = useMemo(() => {
    if (!searchQuery.trim()) return days;
    const q = searchQuery.toLowerCase();
    return days.filter(day => {
      const gDate = `${day.date.gregorian.day} ${day.date.gregorian.month.en} ${day.date.gregorian.weekday.en}`.toLowerCase();
      const hDate = day.date.hijri.day.toString();
      const suhoor = day.timings.Fajr.toLowerCase();
      const iftar = day.timings.Maghrib.toLowerCase();
      const holiday = (day.date.hijri.holidays || []).join(' ').toLowerCase();
      
      return gDate.includes(q) || 
             hDate.includes(q) || 
             suhoor.includes(q) || 
             iftar.includes(q) ||
             holiday.includes(q);
    });
  }, [days, searchQuery]);

  // Detect if it's the last day of Sha'ban (Eve of Ramadan)
  const isEveOfRamadan = (day: any) => {
    return selectedMonth === 8 && parseInt(day.date.hijri.day) === days.length;
  };

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear(prev => prev - 1);
    } else {
      setSelectedMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear(prev => prev + 1);
    } else {
      setSelectedMonth(prev => prev + 1);
    }
  };

  return (
    <div className={`space-y-8 animate-in fade-in duration-500 pb-20 ${isRTL ? 'text-right' : 'text-left'}`}>
      {/* Header Section */}
      <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${isRTL ? 'lg:flex-row-reverse' : ''}`}>
        <div className={`flex items-center space-x-4 ${isRTL ? 'space-x-reverse' : ''}`}>
          <div className="p-4 bg-emerald-600 rounded-[1.5rem] text-white shadow-lg shadow-emerald-500/20">
            <CalendarDays size={28} />
          </div>
          <div>
            <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">
              {months[selectedMonth - 1].name} {selectedYear} AH
            </h2>
            <div className="flex items-center gap-4 mt-2">
              <button 
                onClick={handlePrevMonth}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-500"
              >
                <ChevronLeft size={20} />
              </button>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setSelectedYear(prev => prev - 1)}
                  className="text-[10px] font-black text-slate-400 hover:text-emerald-500 transition-colors"
                >
                  {selectedYear - 1}
                </button>
                <span className="w-1 h-1 bg-slate-200 rounded-full" />
                <button 
                  onClick={() => setSelectedYear(prev => prev + 1)}
                  className="text-[10px] font-black text-slate-400 hover:text-emerald-500 transition-colors"
                >
                  {selectedYear + 1}
                </button>
              </div>
              <button 
                onClick={handleNextMonth}
                className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors text-slate-500"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-2">
          {months.map(m => (
            <button
              key={m.id}
              onClick={() => setSelectedMonth(m.id)}
              className={`px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all shrink-0 border ${
                selectedMonth === m.id 
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg shadow-emerald-500/20' 
                  : 'bg-white dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700 hover:border-emerald-200'
              }`}
            >
              {m.name}
            </button>
          ))}
        </div>

        {/* Search Bar Container */}
        <div className="relative w-full max-w-md group">
          <div className="absolute inset-0 bg-emerald-500/5 blur-2xl group-focus-within:bg-emerald-500/10 transition-all rounded-full" />
          <div className="relative flex items-center">
            <Search className={`absolute ${isRTL ? 'right-5' : 'left-5'} text-slate-400 group-focus-within:text-emerald-500 transition-colors`} size={20} />
            <input 
              type="text"
              placeholder={t('ramadan.searchPlaceholder') || "Search by date or time..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full py-4 ${isRTL ? 'pr-14 pl-12 text-right' : 'pl-14 pr-12'} bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 rounded-[2rem] shadow-sm focus:outline-none focus:border-emerald-500 dark:focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/5 transition-all font-medium text-slate-900 dark:text-white`}
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className={`absolute ${isRTL ? 'left-4' : 'right-4'} p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors`}
              >
                <X size={18} className="text-slate-400" />
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-32 space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 font-black text-xs uppercase tracking-widest">Loading Calendar...</p>
        </div>
      ) : filteredDays.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-[3rem] p-20 border border-slate-100 dark:border-slate-800 text-center space-y-4 shadow-sm animate-in zoom-in-95 duration-300">
           <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto text-slate-300">
             <Filter size={32} />
           </div>
           <div>
             <h3 className="text-xl font-bold text-slate-800 dark:text-white">No dates found</h3>
             <p className="text-slate-500 text-sm">Try searching for a specific day number or month name.</p>
           </div>
           <button 
             onClick={() => setSearchQuery('')}
             className="px-6 py-2 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-emerald-700 transition-colors"
           >
             Clear Search
           </button>
        </div>
      ) : searchQuery.trim() ? (
        /* Filtered Search Results View - Modern List */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {filteredDays.map((day, idx) => {
            const isEve = isEveOfRamadan(day);
            return (
              <div key={idx} className={`bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border ${isEve ? 'border-indigo-500 ring-4 ring-indigo-500/5 shadow-indigo-100 dark:shadow-indigo-950/20' : 'border-slate-100 dark:border-slate-800'} shadow-sm hover:shadow-xl hover:border-emerald-200 transition-all group overflow-hidden relative`}>
                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none group-hover:scale-110 transition-transform"><Moon size={64} /></div>
                <div className={`flex items-start justify-between mb-6 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-2xl ${isEve ? 'bg-indigo-600 text-white' : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400'} flex items-center justify-center font-black text-lg`}>
                      {day.date.hijri.day}
                    </div>
                    <div className={isRTL ? 'text-right' : 'text-left'}>
                      <p className="font-black text-slate-800 dark:text-white text-sm">{isEve ? t('ramadan.eve') : `${months[selectedMonth - 1].name} Day`}</p>
                      <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{day.date.gregorian.weekday.en}</p>
                    </div>
                  </div>
                  <div className="text-right">
                     <p className="text-xs font-bold text-slate-500">{day.date.gregorian.day} {day.date.gregorian.month.en}</p>
                  </div>
                </div>
                
                {isEve ? (
                  <div className="w-full bg-indigo-50 dark:bg-indigo-950/20 p-6 rounded-2xl border border-indigo-100 dark:border-indigo-900/50 flex flex-col items-center space-y-2">
                    <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                      <Sparkles size={16} />
                      <span className="text-xs font-black uppercase tracking-widest">{t('ramadan.tarawih')}</span>
                    </div>
                    <span className="text-3xl font-black text-indigo-700 dark:text-indigo-400 font-mono">{day.timings.Isha.split(' ')[0]}</span>
                    <p className="text-[10px] text-indigo-500/60 font-bold uppercase tracking-widest">Starts after Isha</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 flex flex-col items-center">
                      <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                        <Sun size={12} />
                        <span className="text-[10px] font-black uppercase tracking-widest">Suhoor</span>
                      </div>
                      <span className="text-lg font-black text-slate-800 dark:text-white font-mono">{day.timings.Fajr.split(' ')[0]}</span>
                    </div>
                    <div className="bg-emerald-50 dark:bg-emerald-950/20 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 flex flex-col items-center">
                      <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 mb-1">
                        <Moon size={12} />
                        <span className="text-[10px] font-black uppercase tracking-widest">Iftar</span>
                      </div>
                      <span className="text-lg font-black text-emerald-700 dark:text-emerald-400 font-mono">{day.timings.Maghrib.split(' ')[0]}</span>
                    </div>
                  </div>
                )}
                
                {day.date.hijri.holidays && day.date.hijri.holidays.length > 0 && (
                  <div className="mt-4 flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-900/50 rounded-xl text-amber-700 dark:text-amber-400 text-[10px] font-black uppercase tracking-widest">
                    <Info size={14} />
                    {day.date.hijri.holidays.join(', ')}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Full Calendar View - Table */
        <div className="bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden animate-in fade-in duration-700">
          <div className="overflow-x-auto">
            <table className="w-full text-left min-w-[650px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                  <th className={`px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest ${isRTL ? 'text-right' : ''}`}>{months[selectedMonth - 1].name} Day</th>
                  <th className={`px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest ${isRTL ? 'text-right' : ''}`}>{t('ramadan.colDate')}</th>
                  <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">{t('ramadan.colSuhoor')}</th>
                  <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">{t('ramadan.colIftar')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                {days.map((day, idx) => {
                  const isFriday = day.date.gregorian.weekday.en === 'Friday';
                  const isEve = isEveOfRamadan(day);
                  return (
                    <tr key={idx} className={`hover:bg-slate-50/40 dark:hover:bg-slate-800/40 transition-all ${isFriday ? 'bg-emerald-50/10 dark:bg-emerald-900/5' : ''} ${isEve ? 'bg-indigo-50/30 dark:bg-indigo-900/10' : ''}`}>
                      <td className="px-8 py-5">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold ${isEve ? 'bg-indigo-600 text-white shadow-lg' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'}`}>
                          {day.date.hijri.day}
                        </div>
                      </td>
                      <td className={`px-8 py-5 ${isRTL ? 'text-right' : ''}`}>
                        <div className="flex flex-col">
                          <p className="text-sm font-black text-slate-800 dark:text-slate-200">{day.date.gregorian.day} {day.date.gregorian.month.en}</p>
                          <p className="text-[10px] text-slate-400 uppercase font-black">{day.date.gregorian.weekday.en}</p>
                          {isEve && (
                            <span className="mt-1 text-[9px] font-black text-indigo-500 uppercase tracking-[0.2em]">{t('ramadan.eve')}</span>
                          )}
                        </div>
                      </td>
                      {isEve ? (
                        <td colSpan={2} className="px-8 py-5 text-center">
                          <div className="inline-flex items-center gap-3 px-10 py-3 rounded-2xl bg-indigo-600 text-white shadow-lg border border-indigo-500 animate-pulse-soft">
                             <Sparkles size={18} />
                             <span className="text-sm font-black uppercase tracking-widest">{t('ramadan.tarawih')}: {day.timings.Isha.split(' ')[0]}</span>
                          </div>
                        </td>
                      ) : (
                        <>
                          <td className="px-8 py-5 text-center">
                            <div className="inline-flex items-center gap-2 font-mono font-black text-lg text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 px-4 py-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm">
                              <Sun size={14} className="text-amber-500" />
                              {day.timings.Fajr.split(' ')[0]}
                            </div>
                          </td>
                          <td className="px-8 py-5 text-center">
                            <div className="inline-flex items-center gap-2 font-mono font-black text-lg px-4 py-2 rounded-2xl border bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-800/50">
                              <Moon size={14} className="text-emerald-500" />
                              {day.timings.Maghrib.split(' ')[0]}
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      
      {/* Footer Info */}
      <div className="flex items-center justify-center space-x-2 text-slate-400 text-[10px] font-black uppercase tracking-widest pt-4">
        <Clock size={12} />
        <span>Timings are based on your current location and method 2 (Islamic Society of North America)</span>
      </div>
    </div>
  );
};

export default IslamicCalendar;
