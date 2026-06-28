import React, { useState, useEffect, useMemo } from 'react';
import { 
  Clock, MapPin, Calendar as CalendarIcon, ArrowRight, BookOpen, Library,
  ShieldCheck, Coins, Fingerprint, CalendarDays, Star, CloudLightning, Sparkles, Bot,
  ArrowRightLeft, User as UserIcon, AlertCircle, Settings2, X, Plus, ChevronUp, ChevronDown, Trash2, Heart
} from 'lucide-react';
import { 
  AppSection, 
  PrayerTimes, 
  IslamicDate, 
  Language, 
  RTL_LANGUAGES, 
  DashboardLayout, 
  NotificationSettings 
} from '../types';
import { auth, db, doc, getDoc } from '../src/firebase';
import { motion } from 'motion/react';

interface DashboardProps {
  setSection: (section: AppSection) => void;
  setAiInitialPrompt: (prompt: string | null) => void;
  location: { lat: number; lon: number } | null;
  lang: Language;
  t: (path: string, options?: any) => any;
  dashboardLayout: DashboardLayout;
  setDashboardLayout: (layout: DashboardLayout) => void;
  notifSettings: NotificationSettings;
}

const ALL_WIDGETS = [
  { id: 'next_prayer', name: 'Next Prayer Card' },
  { id: 'ai_assistant', name: 'AI Assistant' },
  { id: 'ramadan', name: 'Ramadan Countdown' },
  { id: 'daily_ayah', name: 'Daily Ayah' },
  { id: 'hadith', name: 'Daily Hadith' },
  { id: 'tasbih_quick', name: 'Quick Tasbih' },
  { id: 'names_of_allah', name: 'Names of Allah' },
  { id: 'zakat_reminder', name: 'Zakat Reminder' }
];

const NAMES_DATA = [
  { number: 1, name: 'ٱلرحمن', transliteration: 'Ar-Rahman', meaning: 'The Beneficent' },
  { number: 2, name: 'ٱلرحيم', transliteration: 'Ar-Raheem', meaning: 'The Merciful' },
  { number: 3, name: 'ٱلملك', transliteration: 'Al-Malik', meaning: 'The King' },
  { number: 4, name: 'ٱلقدوس', transliteration: 'Al-Quddus', meaning: 'The Most Holy' },
  { number: 5, name: 'ٱلسلام', transliteration: 'As-Salam', meaning: 'The Source of Peace' }
];

const Dashboard: React.FC<DashboardProps> = ({ setSection, setAiInitialPrompt, location, lang, t, dashboardLayout, setDashboardLayout, notifSettings }) => {
  const [prayers, setPrayers] = useState<PrayerTimes | null>(null);
  const [hijriDate, setHijriDate] = useState<IslamicDate | null>(null);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [nextPrayer, setNextPrayer] = useState<{name: string, time: string, type: 'adhan' | 'iqamah'} | null>(null);
  const [isCached, setIsCached] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [quickTasbih, setQuickTasbih] = useState(0);
  const [randomName] = useState(() => NAMES_DATA[Math.floor(Math.random() * NAMES_DATA.length)]);

  useEffect(() => {
    const fetchUserProfile = async () => {
      const user = auth.currentUser;
      if (user) {
        try {
          const docRef = doc(db, 'users', user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setUserProfile(docSnap.data());
          } else {
            setUserProfile({ displayName: user.displayName });
          }
        } catch (e) {
          console.error("Error fetching user profile in dashboard:", e);
        }
      }
    };
    fetchUserProfile();
  }, []);

  useEffect(() => {
    const cachedData = localStorage.getItem('nur_dashboard_data');
    if (cachedData) {
      try {
        const parsed = JSON.parse(cachedData);
        setPrayers(parsed.prayers);
        setHijriDate(parsed.hijriDate);
        setLocationName(parsed.locationName);
        setIsCached(true);
        calculateNextPrayer(parsed.prayers);
        setLoading(false);
      } catch (e) { console.error(e); }
    }
    const fetchData = async () => {
      if (!location && !notifSettings.myMasjidId) return;
      try {
        if (notifSettings.myMasjidId) {
          const response = await fetch(`https://www.mymasjid.uk/api/v1/masjid/${notifSettings.myMasjidId}/timings`);
          const data = await response.json();
          if (data && data.timings && data.timings.length > 0) {
            const todayStr = new Date().toISOString().split('T')[0];
            const todayTiming = data.timings.find((t: any) => t.date === todayStr) || data.timings[0];
            const newPrayers = {
              Fajr: todayTiming.fajr,
              Sunrise: todayTiming.sunrise || '06:00',
              Dhuhr: todayTiming.dhuhr,
              Asr: todayTiming.asr,
              Maghrib: todayTiming.maghrib,
              Isha: todayTiming.isha
            };
            const cityName = data.masjid?.name || 'MyMasjid';
            setPrayers(newPrayers);
            setLocationName(cityName);
            setIsCached(false);
            calculateNextPrayer(newPrayers);
            return;
          }
        }

        if (!location) return;
        const response = await fetch(`https://api.aladhan.com/v1/timings?latitude=${location.lat}&longitude=${location.lon}&method=2`);
        const data = await response.json();
        const newPrayers = data.data.timings;
        const newHijri = data.data.date.hijri;
        
        // Use a simpler approach for city name from the API meta if available
        const cityName = data.data.meta.timezone.split('/').pop()?.replace('_', ' ') || 'Local City';
        
        setPrayers(newPrayers);
        setHijriDate(newHijri);
        setLocationName(cityName);
        setIsCached(false);
        localStorage.setItem('nur_dashboard_data', JSON.stringify({ 
          prayers: newPrayers, 
          hijriDate: newHijri,
          locationName: cityName 
        }));
        calculateNextPrayer(newPrayers);
      } catch (err) { console.warn(err); } 
      finally { setLoading(false); }
    };
    fetchData();
  }, [location, notifSettings.iqamahEnabled]);

  const getIqamahTime = (prayerName: string, adhanTime: string) => {
    if (!notifSettings.iqamahEnabled) return null;
    const settings = (notifSettings as any)[prayerName];
    if (!settings) return null;

    if (settings.iqamahMode === 'fixed' && settings.iqamahFixedTime) {
      return settings.iqamahFixedTime;
    }

    const [h, m] = adhanTime.split(':').map(Number);
    const date = new Date();
    date.setHours(h, m + (settings.iqamahOffset || 0), 0, 0);
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  };

  const calculateNextPrayer = (timings: PrayerTimes) => {
    if (!timings) return;
    const now = new Date();
    const curr = now.getHours() * 60 + now.getMinutes();
    
    const prayerNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    const events: { name: string; time: string; type: 'adhan' | 'iqamah'; totalMinutes: number }[] = [];

    prayerNames.forEach(name => {
      const adhanTime = (timings as any)[name];
      const [ah, am] = adhanTime.split(':').map(Number);
      events.push({ name, time: adhanTime, type: 'adhan', totalMinutes: ah * 60 + am });

      if (notifSettings.iqamahEnabled) {
        const iqamahTime = getIqamahTime(name, adhanTime);
        if (iqamahTime) {
          const [ih, im] = iqamahTime.split(':').map(Number);
          events.push({ name, time: iqamahTime, type: 'iqamah', totalMinutes: ih * 60 + im });
        }
      }
    });

    // Sort events by time
    events.sort((a, b) => a.totalMinutes - b.totalMinutes);

    let next = events.find(e => e.totalMinutes > curr);
    if (!next) {
      next = events[0]; // Fajr tomorrow
    }
    setNextPrayer(next);
  };

  const getTranslatedPrayerName = (name: string) => {
    return t(`prayer.names.${name}`) as string;
  };

  const profileCompletion = useMemo(() => {
    if (!userProfile) return 0;
    const fields = [userProfile.displayName, userProfile.photoURL, userProfile.email];
    return (fields.filter(Boolean).length / 3) * 100;
  }, [userProfile]);

  const moveWidget = (index: number, direction: 'up' | 'down') => {
    const newWidgets = [...dashboardLayout.widgets];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newWidgets.length) return;
    
    [newWidgets[index], newWidgets[targetIndex]] = [newWidgets[targetIndex], newWidgets[index]];
    setDashboardLayout({ widgets: newWidgets });
  };

  const toggleWidget = (widgetId: string) => {
    const newWidgets = [...dashboardLayout.widgets];
    if (newWidgets.includes(widgetId)) {
      setDashboardLayout({ widgets: newWidgets.filter(id => id !== widgetId) });
    } else {
      setDashboardLayout({ widgets: [...newWidgets, widgetId] });
    }
  };

  const hiddenWidgets = ALL_WIDGETS.filter(w => !dashboardLayout.widgets.includes(w.id));

  if (loading && !prayers) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-500 dark:text-slate-400 font-medium">{t('dashboard.loading')}</p>
      </div>
    );
  }

  const isRTL = RTL_LANGUAGES.includes(lang);

  const renderWidget = (widgetId: string, index: number) => {
    let content = null;
    switch (widgetId) {
      case 'next_prayer':
        content = (
          <div key="next_prayer" className="relative overflow-hidden rounded-[3rem] bg-emerald-900 text-white p-8 lg:p-12 shadow-2xl">
            <div className={`relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-8 ${isRTL ? 'md:flex-row-reverse' : ''}`}>
              <div className="space-y-4">
                <div className={`inline-flex items-center px-4 py-2 rounded-full bg-emerald-800/50 backdrop-blur-sm border border-emerald-700/50 text-emerald-300 text-[10px] font-black uppercase tracking-widest ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <Clock size={16} className={isRTL ? 'ml-2' : 'mr-2'} />
                  {notifSettings.mosqueName || t('prayer.my_mosque')}
                </div>
                <div>
                  <h3 className="text-6xl font-black tracking-tighter">
                    {nextPrayer ? getTranslatedPrayerName(nextPrayer.name) : '...'}
                    {nextPrayer?.type === 'iqamah' && <span className={`text-xl opacity-70 ${isRTL ? 'mr-4' : 'ml-4'}`}>{t('dashboard.iqamahLabel')}</span>}
                  </h3>
                  <p className={`text-2xl text-emerald-400 mt-2 font-bold font-mono ${isRTL ? 'flex flex-row-reverse justify-end' : ''}`}>
                    <span className="mx-1">{t('dashboard.at')}</span> {nextPrayer ? nextPrayer.time : '--:--'}
                  </p>
                </div>
                <button onClick={() => setSection(AppSection.PRAYER)} className="mt-4 px-6 py-2 bg-emerald-500/20 hover:bg-emerald-500/40 border border-emerald-500/50 text-emerald-200 rounded-2xl text-xs font-black uppercase tracking-widest transition-all">
                  {t('dashboard.viewFull')}
                </button>
              </div>
              <div className={`flex space-x-4 overflow-x-auto pb-2 md:pb-0 scrollbar-hide ${isRTL ? 'space-x-reverse' : ''}`}>
                {prayers && (Object.entries(prayers) as [string, string][]).filter(([k]) => ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].includes(k)).map(([name, time]) => {
                  const iqamahTime = getIqamahTime(name, time);
                  return (
                    <div key={name} className={`min-w-[120px] p-5 rounded-3xl flex flex-col items-center transition-all ${nextPrayer?.name === name ? 'bg-emerald-500 text-white shadow-xl scale-110' : 'bg-emerald-800/40 text-emerald-400'}`}>
                      <span className="text-[10px] font-black uppercase tracking-[0.2em]">{getTranslatedPrayerName(name)}</span>
                      <div className="flex flex-col items-center mt-2">
                        <span className="text-base font-black font-mono">{time}</span>
                        {iqamahTime && (
                          <span className={`text-[10px] font-bold ${nextPrayer?.name === name ? 'text-emerald-100' : 'text-emerald-500/70'}`}>Iq: {iqamahTime}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
        break;
      case 'ai_assistant':
        content = (
          <div key="ai_assistant" className="bg-gradient-to-br from-indigo-900 via-indigo-800 to-indigo-950 rounded-[3rem] p-8 md:p-12 text-white relative overflow-hidden group shadow-2xl border border-white/5">
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform duration-1000">
              <Sparkles size={220} />
            </div>
            <div className={`relative z-10 flex flex-col md:flex-row items-center gap-8 ${isRTL ? 'md:flex-row-reverse' : ''}`}>
              <div className="w-20 h-20 bg-indigo-500/30 backdrop-blur-xl rounded-[2rem] flex items-center justify-center border border-indigo-400/30">
                <Bot size={40} className="text-indigo-200" />
              </div>
              <div className={`flex-1 text-center md:text-left space-y-3 ${isRTL ? 'md:text-right' : ''}`}>
                <div className="inline-flex items-center px-4 py-1.5 rounded-full bg-emerald-500 text-emerald-950 text-[10px] font-black uppercase tracking-widest mb-2">
                  {t('dashboard.aiBadge')}
                </div>
                <h3 className="text-3xl font-black tracking-tight">{t('dashboard.aiTitle')}</h3>
                <p className="text-indigo-100/70 text-sm font-medium max-w-xl">{t('dashboard.aiDesc')}</p>
                <div className={`flex flex-wrap justify-center md:justify-start gap-4 pt-4 ${isRTL ? 'md:justify-end' : ''}`}>
                  <button 
                    onClick={() => {
                      setAiInitialPrompt(null);
                      setSection(AppSection.AI);
                    }} 
                    className={`px-8 py-3.5 bg-white text-indigo-900 rounded-2xl font-black text-sm shadow-xl hover:bg-indigo-50 transition-all flex items-center group ${isRTL ? 'flex-row-reverse' : ''}`}
                  >
                    {t('dashboard.startConv')} <ArrowRight className={`${isRTL ? 'mr-2 rotate-180' : 'ml-2'} group-hover:translate-x-1 transition-transform`} size={18} />
                  </button>
                  <button 
                    onClick={() => {
                      setAiInitialPrompt(t('ai.reflectionPrompt'));
                      setSection(AppSection.AI);
                    }} 
                    className={`px-8 py-3.5 bg-indigo-500/30 backdrop-blur-md text-white border border-indigo-400/30 rounded-2xl font-black text-sm shadow-xl hover:bg-indigo-500/50 transition-all flex items-center group ${isRTL ? 'flex-row-reverse' : ''}`}
                  >
                    <Sparkles className={isRTL ? 'ml-2' : 'mr-2'} size={18} /> {t('ai.dailyReflection')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
        break;
      case 'ramadan':
        content = (
          <div key="ramadan" className="bg-gradient-to-br from-emerald-600 to-emerald-800 text-white p-8 rounded-[3rem] shadow-xl relative overflow-hidden group">
            <CalendarDays className="absolute -right-6 -bottom-6 text-white/10 group-hover:scale-110 transition-transform duration-700" size={160} />
            <div className="relative z-10">
              <div className={`flex items-center space-x-2 mb-2 ${isRTL ? 'space-x-reverse' : ''}`}>
                <Star className="text-emerald-300 fill-current" size={16} />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-300">{t('dashboard.ramadanCountdown')}</span>
              </div>
              <h4 className="font-black text-3xl mb-1">{t('dashboard.ramadanTitle')}</h4>
              <p className="text-emerald-100 text-xs mb-8 font-medium">{t('dashboard.ramadanStarts')}</p>
              <button onClick={() => setSection(AppSection.RAMADAN)} className={`px-8 py-3 bg-white text-emerald-900 rounded-2xl font-black text-sm shadow-xl hover:bg-emerald-50 transition-all flex items-center group ${isRTL ? 'flex-row-reverse' : ''}`}>
                {t('dashboard.fullCalendar')} <ArrowRight className={`${isRTL ? 'mr-2 rotate-180' : 'ml-2'} group-hover:translate-x-1 transition-transform`} size={18} />
              </button>
            </div>
          </div>
        );
        break;
      case 'daily_ayah':
        content = (
          <div key="daily_ayah" className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col group hover:border-emerald-200 dark:hover:border-emerald-900 transition-all">
            <div className={`flex items-center justify-between mb-6 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <h4 className={`font-black text-slate-800 dark:text-slate-100 flex items-center text-lg ${isRTL ? 'flex-row-reverse' : ''}`}>
                <BookOpen className={`${isRTL ? 'ml-3' : 'mr-3'} text-emerald-600 dark:text-emerald-400`} size={24} />
                {t('dashboard.dailyAyah')}
              </h4>
            </div>
            <p className={`text-slate-600 dark:text-slate-400 italic leading-relaxed text-sm flex-1 transition-colors ${isRTL ? 'text-right' : ''}`}>
              "Allah! S'ka zot tjetër përveç Atij, i Gjalli, i Përhershmi..."
            </p>
            <button onClick={() => setSection(AppSection.QURAN)} className={`mt-8 flex items-center text-emerald-600 dark:text-emerald-400 font-black text-xs uppercase tracking-widest hover:translate-x-2 transition-transform ${isRTL ? 'flex-row-reverse self-start' : ''}`}>
              {t('dashboard.readFullSurah')} <ArrowRight className={`ml-2 ${isRTL ? 'rotate-180' : 'ml-2'}`} size={14} />
            </button>
          </div>
        );
        break;
      case 'hadith':
        content = (
          <div key="hadith" className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col group hover:border-emerald-200 dark:hover:border-emerald-900 transition-all">
            <div className={`flex items-center mb-6 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <Library className={`${isRTL ? 'ml-3' : 'mr-3'} text-emerald-600 dark:text-emerald-400`} size={24} />
              <h4 className="font-black text-slate-800 dark:text-white text-lg">{t('dashboard.hadithTitle')}</h4>
            </div>
            <p className={`text-slate-600 dark:text-slate-400 text-sm flex-1 leading-relaxed transition-colors ${isRTL ? 'text-right' : ''}`}>
              "Më i miri prej jush është ai që e mëson Kur'anin dhe ua mëson të tjerëve."
            </p>
            <button onClick={() => setSection(AppSection.HADITH)} className="mt-8 w-full py-4 bg-emerald-600 dark:bg-emerald-700 text-white rounded-2xl font-black text-sm shadow-lg hover:bg-emerald-700 dark:hover:bg-emerald-600 transition-colors">
              {t('dashboard.exploreLibrary')}
            </button>
          </div>
        );
        break;
      case 'tasbih_quick':
        content = (
          <div key="tasbih_quick" className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col group hover:border-emerald-200 dark:hover:border-emerald-900 transition-all">
            <div className={`flex items-center justify-between mb-6 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <h4 className={`font-black text-slate-800 dark:text-slate-100 flex items-center text-lg ${isRTL ? 'flex-row-reverse' : ''}`}>
                <Fingerprint className={`${isRTL ? 'ml-3' : 'mr-3'} text-emerald-600 dark:text-emerald-400`} size={24} />
                {t('dashboard.quickTasbih') || 'Quick Tasbih'}
              </h4>
              <button 
                onClick={() => setQuickTasbih(0)}
                className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-rose-500 transition-colors"
              >
                {t('common.reset') || 'Reset'}
              </button>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center space-y-4">
              <div className="text-5xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                {quickTasbih}
              </div>
              <button 
                onClick={() => setQuickTasbih(prev => prev + 1)}
                className="w-24 h-24 rounded-full bg-emerald-50 dark:bg-emerald-900/30 border-4 border-emerald-100 dark:border-emerald-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:scale-110 active:scale-95 transition-all shadow-inner"
              >
                <Plus size={32} />
              </button>
            </div>
            <button onClick={() => setSection(AppSection.TASBIH)} className={`mt-8 flex items-center text-emerald-600 dark:text-emerald-400 font-black text-xs uppercase tracking-widest hover:translate-x-2 transition-transform ${isRTL ? 'flex-row-reverse self-start' : ''}`}>
              {t('dashboard.fullCounter') || 'Full Counter'} <ArrowRight className={`ml-2 ${isRTL ? 'rotate-180' : 'ml-2'}`} size={14} />
            </button>
          </div>
        );
        break;
      case 'names_of_allah':
        content = (
          <div key="names_of_allah" className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col group hover:border-emerald-200 dark:hover:border-emerald-900 transition-all">
            <div className={`flex items-center mb-6 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <Heart className={`${isRTL ? 'ml-3' : 'mr-3'} text-emerald-600 dark:text-emerald-400`} size={24} />
              <h4 className="font-black text-slate-800 dark:text-white text-lg">{t('dashboard.namesOfAllah') || 'Names of Allah'}</h4>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="font-quran text-5xl text-emerald-900 dark:text-emerald-300 mb-2">
                {randomName.name}
              </div>
              <h5 className="font-black text-xl text-slate-800 dark:text-white">{randomName.transliteration}</h5>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-1 font-medium">{randomName.meaning}</p>
            </div>
            <button onClick={() => setSection(AppSection.NAMES)} className="mt-8 w-full py-4 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl font-black text-sm hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:text-emerald-600 transition-all">
              {t('dashboard.viewAllNames') || 'View All 99 Names'}
            </button>
          </div>
        );
        break;
      case 'zakat_reminder':
        content = (
          <div key="zakat_reminder" className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col group hover:border-emerald-200 dark:hover:border-emerald-900 transition-all">
            <div className={`flex items-center mb-6 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <Coins className={`${isRTL ? 'ml-3' : 'mr-3'} text-emerald-600 dark:text-emerald-400`} size={24} />
              <h4 className="font-black text-slate-800 dark:text-white text-lg">{t('dashboard.zakatReminder') || 'Zakat Reminder'}</h4>
            </div>
            <p className={`text-slate-600 dark:text-slate-400 text-sm flex-1 leading-relaxed transition-colors ${isRTL ? 'text-right' : ''}`}>
              {t('dashboard.zakatDesc') || 'Charity does not decrease wealth. Have you calculated your Zakat for this year?'}
            </p>
            <button onClick={() => setSection(AppSection.ZAKAT)} className="mt-8 w-full py-4 bg-emerald-600 dark:bg-emerald-700 text-white rounded-2xl font-black text-sm shadow-lg hover:bg-emerald-700 dark:hover:bg-emerald-600 transition-colors">
              {t('dashboard.calculateNow') || 'Calculate Now'}
            </button>
          </div>
        );
        break;
      default:
        return null;
    }

    if (isCustomizing) {
      return (
        <div key={widgetId} className="relative group/widget">
          <div className="absolute inset-0 bg-emerald-500/5 dark:bg-emerald-500/10 border-2 border-dashed border-emerald-500/30 rounded-[3rem] z-20 pointer-events-none"></div>
          <div className="absolute top-4 right-4 z-30 flex items-center gap-2">
            <button 
              onClick={() => moveWidget(index, 'up')}
              disabled={index === 0}
              className="p-2.5 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl shadow-xl border border-slate-100 dark:border-slate-700 hover:text-emerald-600 disabled:opacity-30 transition-all"
              title="Move Up"
            >
              <ChevronUp size={20} />
            </button>
            <button 
              onClick={() => moveWidget(index, 'down')}
              disabled={index === dashboardLayout.widgets.length - 1}
              className="p-2.5 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl shadow-xl border border-slate-100 dark:border-slate-700 hover:text-emerald-600 disabled:opacity-30 transition-all"
              title="Move Down"
            >
              <ChevronDown size={20} />
            </button>
            <button 
              onClick={() => toggleWidget(widgetId)}
              className="p-2.5 bg-rose-500 text-white rounded-xl shadow-xl hover:bg-rose-600 transition-all"
              title="Remove Widget"
            >
              <Trash2 size={20} />
            </button>
          </div>
          <div className="opacity-40 grayscale-[0.5] pointer-events-none scale-[0.98] transition-all">
            {content}
          </div>
        </div>
      );
    }

    return content;
  };

  return (
    <div className={`space-y-8 animate-in fade-in duration-700 pb-12 ${isRTL ? 'text-right' : 'text-left'}`}>
      <div className={`flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${isRTL ? 'lg:flex-row-reverse' : ''}`}>
        <div className="space-y-1">
          <h2 className="text-4xl font-black text-slate-800 dark:text-slate-100 tracking-tight">
            {userProfile?.displayName ? `${t('dashboard.welcome')}, ${userProfile.displayName}` : t('dashboard.welcome')}
          </h2>
          <p className="text-slate-500 dark:text-slate-400 font-medium italic">"{t('dashboard.quote')}"</p>
        </div>
        <div className={`flex flex-wrap items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
          <button 
            onClick={() => setIsCustomizing(!isCustomizing)}
            className={`px-4 py-2 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-2 transition-all ${isCustomizing ? 'bg-emerald-600 text-white shadow-lg' : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-800 hover:bg-slate-50'}`}
          >
            <Settings2 size={14} />
            {isCustomizing ? t('common.done') || 'Done' : t('dashboard.customize') || 'Customize Layout'}
          </button>
          {locationName && (
            <div className="px-4 py-1.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full text-[10px] font-black uppercase flex items-center border border-emerald-100 dark:border-emerald-800">
               <MapPin size={12} className={isRTL ? 'ml-1.5' : 'mr-1.5'} /> {t('dashboard.detectedCity')}: {locationName}
            </div>
          )}
          {(isCached || !navigator.onLine) && (
            <div className="px-3 py-1.5 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-full text-[10px] font-black uppercase flex items-center border border-amber-100 dark:border-amber-800">
               <CloudLightning size={12} className={isRTL ? 'ml-1' : 'mr-1'} /> {t('dashboard.offline')}
            </div>
          )}
          <div className={`bg-white dark:bg-slate-900 px-5 py-3 rounded-[1.5rem] shadow-sm border border-slate-100 dark:border-slate-800 flex items-center space-x-3 transition-colors ${isRTL ? 'space-x-reverse' : ''}`}>
            <CalendarIcon className="text-emerald-600 dark:text-emerald-400" size={20} />
            <div className="text-sm">
              <p className="font-black text-slate-800 dark:text-slate-100">{hijriDate ? `${hijriDate.day} ${hijriDate.month[lang === 'ar' ? 'ar' : 'en'] || hijriDate.month.en} ${hijriDate.year}` : '...'}</p>
              <div className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                <p className="text-slate-400 dark:text-slate-500 text-[10px] font-bold uppercase tracking-widest">{t('dashboard.hijriLabel')}</p>
                <button 
                  onClick={() => setSection(AppSection.HIJRI_CONVERTER)}
                  className="flex items-center gap-1 text-[9px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest hover:underline"
                >
                  <ArrowRightLeft size={10} />
                  {t('dashboard.convert') || 'Convert'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Completion Reminder */}
      {userProfile && profileCompletion < 100 && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800 rounded-[2rem] p-6 flex flex-col md:flex-row items-center justify-between gap-4"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-2xl">
              <AlertCircle size={24} />
            </div>
            <div>
              <h4 className="font-black text-slate-800 dark:text-white">{t('dashboard.completeProfile') || 'Complete Your Profile'}</h4>
              <p className="text-sm text-slate-500 dark:text-slate-400">{t('dashboard.completeProfileDesc') || 'Add a profile picture to personalize your Nur experience.'}</p>
            </div>
          </div>
          <button 
            onClick={() => setSection(AppSection.ACCOUNT)}
            className="px-6 py-3 bg-amber-600 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg shadow-amber-500/20 hover:bg-amber-700 transition-all"
          >
            {t('dashboard.goToAccount') || 'Go to Account'}
          </button>
        </motion.div>
      )}

      {dashboardLayout.widgets.map((widgetId, index) => renderWidget(widgetId, index))}

      {isCustomizing && hiddenWidgets.length > 0 && (
        <div className="mt-12 p-8 bg-slate-50 dark:bg-slate-900/50 rounded-[3rem] border-2 border-dashed border-slate-200 dark:border-slate-800 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-6 text-center">{t('dashboard.hiddenWidgets') || 'Hidden Widgets'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {hiddenWidgets.map(widget => (
              <button 
                key={widget.id}
                onClick={() => toggleWidget(widget.id)}
                className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold text-sm flex items-center justify-between hover:border-emerald-500 transition-all group"
              >
                {widget.name}
                <Plus size={16} className="text-emerald-500 group-hover:scale-125 transition-transform" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
