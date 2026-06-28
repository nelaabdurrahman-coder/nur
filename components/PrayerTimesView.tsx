import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Clock, Bell, MapPin, Calendar, Info, Settings2, CloudLightning, BellOff, Volume2, VolumeX, Timer, X, Check, Zap, Smartphone, RefreshCw } from 'lucide-react';
import { PrayerTimes, IslamicDate, Language, NotificationSettings, RTL_LANGUAGES } from '../types';

interface PrayerTimesViewProps {
  location: { lat: number; lon: number } | null;
  lang: Language;
  notifSettings: NotificationSettings;
  setNotifSettings: React.Dispatch<React.SetStateAction<NotificationSettings>>;
  t: (path: string, options?: any) => any;
  isAdmin?: boolean;
}

const PrayerTimesView: React.FC<PrayerTimesViewProps> = ({ location, lang, notifSettings, setNotifSettings, t, isAdmin }) => {
  const [prayers, setPrayers] = useState<PrayerTimes | null>(null);
  const [dateInfo, setDateInfo] = useState<{ hijri: IslamicDate, gregorian: any } | null>(null);
  const [cityName, setCityName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [method, setMethod] = useState(() => {
    const saved = localStorage.getItem('nur_prayer_method');
    return saved ? parseInt(saved, 10) : 2;
  });
  const [manualLocation, setManualLocation] = useState<{lat: number; lon: number} | null>(() => {
    const saved = localStorage.getItem('nur_manual_location');
    return saved ? JSON.parse(saved) : null;
  });
  const [latInput, setLatInput] = useState('');
  const [lonInput, setLonInput] = useState('');
  const [isCached, setIsCached] = useState(false);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [nextPrayer, setNextPrayer] = useState<{ name: string; time: string; remaining: string } | null>(null);
  const [showJummah, setShowJummah] = useState(() => {
    const saved = localStorage.getItem('nur_show_jummah');
    return saved ? JSON.parse(saved) : true;
  });
  const [selectedJummah, setSelectedJummah] = useState(() => {
    return localStorage.getItem('nur_selected_jummah') || '13:30';
  });

  const jummahOptions = ['13:00', '13:15', '13:30', '13:45', '14:00', '14:15', '14:30'];

  const isRTL = RTL_LANGUAGES.includes(lang);

  const activeLocation = manualLocation || location;

  useEffect(() => {
    localStorage.setItem('nur_prayer_method', method.toString());
  }, [method]);

  useEffect(() => {
    if (manualLocation) {
      localStorage.setItem('nur_manual_location', JSON.stringify(manualLocation));
    } else {
      localStorage.removeItem('nur_manual_location');
    }
  }, [manualLocation]);

  useEffect(() => {
    const cached = localStorage.getItem('nur_prayer_view_cache');
    let skipFetch = false;
    
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed.method === method && 
          (!activeLocation || (parsed.lat === activeLocation.lat && parsed.lon === activeLocation.lon))) {
        setPrayers(parsed.prayers);
        setDateInfo(parsed.dateInfo);
        setCityName(parsed.cityName);
        setIsCached(true);
        setLoading(false);
        skipFetch = true;
      }
    }

    if (skipFetch) return;

    const fetchData = async () => {
      if (!activeLocation && !notifSettings.myMasjidId) return;
      setLoading(true);
      try {
        if (notifSettings.myMasjidId) {
          // Fetch from MyMasjid
          const response = await fetch(`https://www.mymasjid.uk/api/v1/masjid/${notifSettings.myMasjidId}/timings`);
          const data = await response.json();
          
          if (data && data.timings && data.timings.length > 0) {
            // Find today's timing
            const todayStr = new Date().toISOString().split('T')[0];
            const todayTiming = data.timings.find((t: any) => t.date === todayStr) || data.timings[0];
            
            const pData = {
              Fajr: todayTiming.fajr,
              Sunrise: todayTiming.sunrise || '06:00', // MyMasjid might not have sunrise
              Dhuhr: todayTiming.dhuhr,
              Asr: todayTiming.asr,
              Maghrib: todayTiming.maghrib,
              Isha: todayTiming.isha
            };
            
            // Update Iqamah times if enabled
            if (notifSettings.iqamahEnabled) {
              setNotifSettings(prev => ({
                ...prev,
                Fajr: { ...prev.Fajr, iqamahMode: 'fixed', iqamahFixedTime: todayTiming.fajr_j },
                Dhuhr: { ...prev.Dhuhr, iqamahMode: 'fixed', iqamahFixedTime: todayTiming.dhuhr_j },
                Asr: { ...prev.Asr, iqamahMode: 'fixed', iqamahFixedTime: todayTiming.asr_j },
                Maghrib: { ...prev.Maghrib, iqamahMode: 'fixed', iqamahFixedTime: todayTiming.maghrib_j },
                Isha: { ...prev.Isha, iqamahMode: 'fixed', iqamahFixedTime: todayTiming.isha_j }
              }));
            }

            setPrayers(pData);
            setCityName(data.masjid?.name || 'MyMasjid');
            setIsCached(false);
            return;
          }
        }

        // Fallback to Aladhan
        if (!activeLocation) return;
        const response = await fetch(`https://api.aladhan.com/v1/timings?latitude=${activeLocation.lat}&longitude=${activeLocation.lon}&method=${method}`);
        const data = await response.json();
        const pData = data.data.timings;
        const dData = { hijri: data.data.date.hijri, gregorian: data.data.date.gregorian };
        
        const detectedCity = data.data.meta.timezone.split('/').pop()?.replace('_', ' ') || 'Nearby City';
        
        setPrayers(pData);
        setDateInfo(dData);
        setCityName(detectedCity);
        setIsCached(false);
        localStorage.setItem('nur_prayer_view_cache', JSON.stringify({ 
          prayers: pData, 
          dateInfo: dData, 
          method,
          cityName: detectedCity,
          lat: activeLocation.lat,
          lon: activeLocation.lon
        }));
      } catch (err) { 
        console.error(err); 
      } finally { 
        setLoading(false); 
      }
    };
    fetchData();
  }, [activeLocation, method]);

  useEffect(() => {
    localStorage.setItem('nur_show_jummah', JSON.stringify(showJummah));
  }, [showJummah]);

  useEffect(() => {
    localStorage.setItem('nur_selected_jummah', selectedJummah);
  }, [selectedJummah]);

  // Helper to calculate Iqamah time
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

  // Next Prayer Calculation (including Iqamah)
  useEffect(() => {
    if (!prayers) return;

    const updateNextPrayer = () => {
      const now = new Date();
      const prayerNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      const events: { name: string; time: string; type: 'adhan' | 'iqamah'; date: Date }[] = [];

      prayerNames.forEach(name => {
        const adhanTime = (prayers as any)[name];
        const [ah, am] = adhanTime.split(':').map(Number);
        const aDate = new Date();
        aDate.setHours(ah, am, 0, 0);
        events.push({ name, time: adhanTime, type: 'adhan', date: aDate });

        if (notifSettings.iqamahEnabled) {
          const iqamahTime = getIqamahTime(name, adhanTime);
          if (iqamahTime) {
            const [ih, im] = iqamahTime.split(':').map(Number);
            const iDate = new Date();
            iDate.setHours(ih, im, 0, 0);
            events.push({ name, time: iqamahTime, type: 'iqamah', date: iDate });
          }
        }
      });

      // Sort events by time
      events.sort((a, b) => a.date.getTime() - b.date.getTime());

      let next = events.find(e => e.date > now);

      if (!next) {
        // Next is Fajr tomorrow
        const adhanTime = prayers.Fajr;
        const [ah, am] = adhanTime.split(':').map(Number);
        const aDate = new Date();
        aDate.setDate(aDate.getDate() + 1);
        aDate.setHours(ah, am, 0, 0);
        next = { name: 'Fajr', time: adhanTime, type: 'adhan', date: aDate };
      }

      const diff = next.date.getTime() - now.getTime();
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setNextPrayer({
        name: next.name,
        time: next.time,
        remaining: `${hours}h ${minutes}m ${seconds}s`
      });
    };

    updateNextPrayer();
    const interval = setInterval(updateNextPrayer, 1000);
    return () => clearInterval(interval);
  }, [prayers, notifSettings]);

  if (loading && !prayers) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <Clock className="absolute inset-0 m-auto text-emerald-500/30" size={24} />
        </div>
        <p className="mt-6 text-slate-500 font-bold uppercase tracking-widest text-xs animate-pulse">{t('prayer.updating')}</p>
      </div>
    );
  }

  const prayerList = prayers ? [
    { name: 'Fajr', time: prayers.Fajr, icon: '🌅' },
    { name: 'Sunrise', time: prayers.Sunrise, icon: '☀️', isOptional: true },
    { name: 'Dhuhr', time: prayers.Dhuhr, icon: '🌞' },
    { name: 'Asr', time: prayers.Asr, icon: '🌇' },
    { name: 'Maghrib', time: prayers.Maghrib, icon: '🌆' },
    { name: 'Isha', time: prayers.Isha, icon: '🌙' },
  ] : [];

  const togglePrayerNotif = (name: keyof NotificationSettings) => {
    const current = (notifSettings as any)[name];
    if (current && typeof current === 'object' && 'enabled' in current) {
      setNotifSettings(prev => ({
        ...prev,
        [name]: {
          ...current,
          enabled: !current.enabled
        }
      }));
    }
  };

  const updateIqamahMode = (prayerName: string, mode: 'offset' | 'fixed') => {
    const current = (notifSettings as any)[prayerName];
    setNotifSettings(prev => ({
      ...prev,
      [prayerName]: { ...current, iqamahMode: mode }
    }));
  };

  const updateIqamahValue = (prayerName: string, value: any) => {
    const current = (notifSettings as any)[prayerName];
    if (current.iqamahMode === 'offset') {
      setNotifSettings(prev => ({
        ...prev,
        [prayerName]: { ...current, iqamahOffset: parseInt(value, 10) }
      }));
    } else {
      setNotifSettings(prev => ({
        ...prev,
        [prayerName]: { ...current, iqamahFixedTime: value }
      }));
    }
  };

  return (
    <div className={`space-y-8 animate-in fade-in duration-500 ${isRTL ? 'text-right' : 'text-left'}`}>
      <div className={`flex flex-col md:flex-row ${isRTL ? 'md:flex-row-reverse' : ''} md:items-end justify-between gap-6`}>
        <div className={`flex items-center space-x-4 ${isRTL ? 'space-x-reverse' : ''}`}>
          <div>
            <h2 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">{notifSettings.mosqueName || t('prayer.title')}</h2>
            <p className="text-slate-500 dark:text-slate-400 mt-1 font-medium">{cityName || t('prayer.subtitle')}</p>
          </div>
          {isCached && (
            <div className="px-3 py-1 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-full text-[10px] font-black uppercase flex items-center border border-amber-100 dark:border-amber-800">
               <CloudLightning size={10} className={isRTL ? 'ml-1' : 'mr-1'} /> {t('prayer.cached')}
            </div>
          )}
        </div>
        <div className={`flex items-center space-x-3 ${isRTL ? 'space-x-reverse' : ''}`}>
          <button 
            onClick={() => setShowNotifPanel(!showNotifPanel)} 
            className={`p-4 rounded-[1.5rem] border-2 transition-all shadow-lg active:scale-95 ${showNotifPanel ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400'}`}
          >
            <Settings2 size={24} />
          </button>
          <div className="bg-emerald-900 text-emerald-100 px-6 py-3 rounded-[1.5rem] text-sm font-black shadow-xl border border-emerald-800">
            {dateInfo?.hijri.day} {dateInfo?.hijri.month[lang === 'ar' ? 'ar' : 'en'] || dateInfo?.hijri.month.en} {dateInfo?.hijri.year} {t('prayer.hijriLabel')}
          </div>
        </div>
      </div>

      {showNotifPanel && (
        <div className="bg-white dark:bg-slate-900 p-8 md:p-10 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-2xl space-y-10 animate-in slide-in-from-top-6 duration-500 relative overflow-hidden">
           <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none"><Settings2 size={120} /></div>
           
           <div className={`flex items-center justify-between relative z-10 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <h3 className={`text-2xl font-black text-slate-800 dark:text-white flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                <Bell className={`${isRTL ? 'ml-3' : 'mr-3'} text-emerald-600`} size={28} />
                {t('prayer.settingsTitle')}
              </h3>
              <button onClick={() => setShowNotifPanel(false)} className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors">
                <X size={24} className="text-slate-400" />
              </button>
           </div>

           <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 relative z-10">
              <div className="space-y-8">
                  <div className="space-y-4">
                    <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                      <Smartphone size={14} className={isRTL ? 'ml-2' : 'mr-2'} /> MyMasjid Sync
                    </label>
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder="Enter MyMasjid ID (e.g. 123)" 
                        value={notifSettings.myMasjidId || ''} 
                        onChange={(e) => setNotifSettings(prev => ({ ...prev, myMasjidId: e.target.value }))}
                        disabled={!isAdmin}
                        className="flex-1 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50"
                      />
                      <button 
                        onClick={() => {
                          localStorage.removeItem('nur_prayer_view_cache');
                          window.location.reload();
                        }}
                        className="p-3 bg-emerald-600 text-white rounded-2xl hover:bg-emerald-700 transition-all"
                      >
                        <RefreshCw size={20} />
                      </button>
                    </div>
                    {!isAdmin && <p className="text-[10px] text-rose-500 font-bold">Only admins can change the Masjid ID</p>}
                    <p className="text-[10px] text-slate-400 font-medium">Syncs Adhan and Iqamah times directly from the MyMasjid app.</p>
                 </div>

                 <div className="space-y-4">
                    <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                      <MapPin size={14} className={isRTL ? 'ml-2' : 'mr-2'} /> {t('prayer.mosqueName')}
                    </label>
                    <input 
                      type="text" 
                      placeholder="Enter Mosque Name" 
                      value={notifSettings.mosqueName || ''} 
                      onChange={(e) => setNotifSettings(prev => ({ ...prev, mosqueName: e.target.value }))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500/20"
                    />
                 </div>

                 <div className="space-y-4">
                    <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                      <Timer size={14} className={isRTL ? 'ml-2' : 'mr-2'} /> {t('prayer.iqamahSettings')}
                    </label>
                    <button 
                      onClick={() => setNotifSettings(prev => ({ ...prev, iqamahEnabled: !prev.iqamahEnabled }))} 
                      className={`w-full py-4 rounded-2xl font-black border-2 transition-all flex items-center justify-center space-x-3 ${notifSettings.iqamahEnabled ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border-emerald-100 dark:border-emerald-900' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700'}`}
                    >
                      {notifSettings.iqamahEnabled ? <Check size={20} className="mr-2" /> : <X size={20} className="mr-2" />}
                      {notifSettings.iqamahEnabled ? 'Iqamah Times Enabled' : 'Iqamah Times Disabled'}
                    </button>
                 </div>

                 {notifSettings.iqamahEnabled && (
                   <div className="space-y-4 bg-slate-50 dark:bg-slate-800/50 p-6 rounded-3xl border border-slate-100 dark:border-slate-800">
                     <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Configure Iqamah</p>
                     <div className="space-y-6">
                       {['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map(p => {
                         const settings = (notifSettings as any)[p];
                         return (
                           <div key={p} className="flex flex-col gap-3">
                             <div className="flex items-center justify-between">
                               <span className="font-bold text-sm">{t(`prayer.names.${p}`)}</span>
                               <div className="flex bg-slate-200 dark:bg-slate-700 rounded-lg p-1">
                                 <button 
                                   onClick={() => updateIqamahMode(p, 'offset')}
                                   className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${settings.iqamahMode === 'offset' ? 'bg-white dark:bg-slate-600 shadow-sm' : 'text-slate-500'}`}
                                 >
                                   Offset
                                 </button>
                                 <button 
                                   onClick={() => updateIqamahMode(p, 'fixed')}
                                   className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${settings.iqamahMode === 'fixed' ? 'bg-white dark:bg-slate-600 shadow-sm' : 'text-slate-500'}`}
                                 >
                                   Fixed
                                 </button>
                               </div>
                             </div>
                             {settings.iqamahMode === 'offset' ? (
                               <div className="flex items-center gap-3">
                                 <input 
                                   type="range" min="0" max="60" step="5"
                                   value={settings.iqamahOffset}
                                   onChange={(e) => updateIqamahValue(p, e.target.value)}
                                   className="flex-1 accent-emerald-600"
                                 />
                                 <span className="text-xs font-mono font-bold w-12 text-right">+{settings.iqamahOffset}m</span>
                               </div>
                             ) : (
                               <input 
                                 type="time"
                                 value={settings.iqamahFixedTime || ''}
                                 onChange={(e) => updateIqamahValue(p, e.target.value)}
                                 className="w-full bg-white dark:bg-slate-700 border-none rounded-xl px-4 py-2 text-sm"
                               />
                             )}
                           </div>
                         );
                       })}
                     </div>
                   </div>
                 )}

                 <div className="space-y-4">
                    <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                      <Settings2 size={14} className={isRTL ? 'ml-2' : 'mr-2'} /> {t('prayer.calcMethod')}
                    </label>
                    <select 
                      value={method}
                      onChange={(e) => setMethod(parseInt(e.target.value, 10))}
                      className="w-full bg-slate-50 dark:bg-slate-800 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500/20 appearance-none cursor-pointer"
                    >
                      {(() => {
                        const methods = t('prayer.methods', { returnObjects: true });
                        const methodsObj = (methods && typeof methods === 'object' && !Array.isArray(methods)) ? methods : {};
                        return Object.entries(methodsObj).map(([id, name]) => (
                          <option key={id} value={id}>{name as string}</option>
                        ));
                      })()}
                    </select>
                 </div>
              </div>

              <div className="space-y-8">
                 <div className="space-y-4">
                    <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                      <MapPin size={14} className={isRTL ? 'ml-2' : 'mr-2'} /> {t('prayer.currentLoc')}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <input 
                        type="number" 
                        placeholder="Latitude" 
                        value={latInput} 
                        onChange={(e) => setLatInput(e.target.value)}
                        className="bg-slate-50 dark:bg-slate-800 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500/20"
                      />
                      <input 
                        type="number" 
                        placeholder="Longitude" 
                        value={lonInput} 
                        onChange={(e) => setLonInput(e.target.value)}
                        className="bg-slate-50 dark:bg-slate-800 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500/20"
                      />
                    </div>
                    <button 
                      onClick={() => {
                        if (navigator.geolocation) {
                          navigator.geolocation.getCurrentPosition((pos) => {
                            const lat = pos.coords.latitude;
                            const lon = pos.coords.longitude;
                            setManualLocation({ lat, lon });
                            setLatInput(lat.toString());
                            setLonInput(lon.toString());
                          });
                        }
                      }}
                      className="w-full py-3 border-2 border-emerald-100 dark:border-emerald-900 text-emerald-600 dark:text-emerald-400 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all flex items-center justify-center gap-2"
                    >
                      <Zap size={14} /> Detect My Location
                    </button>
                 </div>

                 <div className="space-y-4">
                    <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                      <Bell size={14} className={isRTL ? 'ml-2' : 'mr-2'} /> {t('prayer.activeNotifications')}
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((p) => {
                        const isActive = (notifSettings as any)[p]?.enabled;
                        return (
                          <button
                            key={p}
                            onClick={() => togglePrayerNotif(p as keyof NotificationSettings)}
                            className={`flex items-center justify-between px-5 py-4 rounded-2xl border-2 font-bold text-sm transition-all ${isActive ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700'}`}
                          >
                            <span>{t(`prayer.names.${p}`)}</span>
                            {isActive ? <Check size={16} /> : <div className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600" />}
                          </button>
                        );
                      })}
                    </div>
                 </div>

                 <div className="space-y-4">
                    <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                      {notifSettings.soundEnabled ? <Volume2 size={14} className={isRTL ? 'ml-2' : 'mr-2'} /> : <VolumeX size={14} className={isRTL ? 'ml-2' : 'mr-2'} />}
                      {t('prayer.soundEnabled')}
                    </label>
                    <button 
                      onClick={() => setNotifSettings(prev => ({ ...prev, soundEnabled: !prev.soundEnabled }))} 
                      className={`w-full py-5 rounded-2xl font-black border-2 transition-all flex items-center justify-center space-x-3 ${notifSettings.soundEnabled ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border-emerald-100 dark:border-emerald-900' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700'}`}
                    >
                      {notifSettings.soundEnabled ? <Check size={20} className="mr-2" /> : <VolumeX size={20} className="mr-2" />}
                      {notifSettings.soundEnabled ? t('prayer.enabled') : t('prayer.muted')}
                    </button>
                 </div>
              </div>
           </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <AnimatePresence mode="popLayout">
            {prayerList.map((prayer, index) => {
              const iqamahTime = getIqamahTime(prayer.name, prayer.time);
              return (
                <motion.div 
                  key={prayer.name}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.4, delay: index * 0.05 }}
                  className="bg-white dark:bg-slate-900 p-6 md:p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 flex items-center justify-between shadow-sm group hover:shadow-xl transition-all"
                >
                  <div className={`flex items-center ${isRTL ? 'flex-row-reverse space-x-reverse' : 'space-x-5'}`}>
                    <div className="w-14 h-14 md:w-16 md:h-16 rounded-[1.5rem] bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-2xl md:text-3xl group-hover:scale-110 transition-transform">{prayer.icon}</div>
                    <div className={isRTL ? 'pr-5' : ''}>
                      <h4 className="font-black text-slate-800 dark:text-white text-lg md:text-xl">{t(`prayer.names.${prayer.name}`)}</h4>
                      <div className="flex items-center mt-1">
                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{t('prayer.dailyPrayerLabel')}</p>
                        { (notifSettings as any)[prayer.name]?.enabled && (
                          <Bell size={10} className="ml-2 text-emerald-500 animate-pulse" />
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-8 md:gap-12">
                    <div className="flex flex-col items-center">
                      <span className="text-2xl md:text-3xl font-mono font-black text-slate-800 dark:text-white">{prayer.time}</span>
                      <span className="text-[8px] font-black uppercase text-slate-400 tracking-tighter">Adhan</span>
                    </div>
                    {iqamahTime && !prayer.isOptional && (
                      <div className="flex flex-col items-center border-l border-slate-100 dark:border-slate-800 pl-8 md:pl-12">
                        <span className="text-2xl md:text-3xl font-mono font-black text-emerald-600 dark:text-emerald-400">{iqamahTime}</span>
                        <span className="text-[8px] font-black uppercase text-emerald-500 tracking-tighter">Iqamah</span>
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {showJummah && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-indigo-600 dark:bg-indigo-900 p-8 rounded-[2.5rem] border border-indigo-500 dark:border-indigo-800 flex items-center justify-between shadow-xl group hover:scale-[1.02] transition-all text-white relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none transform rotate-12"><Calendar size={120} /></div>
              <div className={`flex items-center relative z-10 ${isRTL ? 'flex-row-reverse space-x-reverse' : 'space-x-5'}`}>
                <div className="w-16 h-16 rounded-[1.5rem] bg-white/20 backdrop-blur-md flex items-center justify-center text-3xl">🕌</div>
                <div className={isRTL ? 'pr-5' : ''}>
                  <h4 className="font-black text-white text-xl">{t('prayer.jummahTitle')}</h4>
                  <div className="flex items-center mt-1">
                    <p className="text-[10px] text-indigo-200 font-black uppercase tracking-widest">{t('prayer.jummahSubtitle')}</p>
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-end relative z-10">
                <span className="text-3xl font-mono font-black">{selectedJummah}</span>
                <span className="text-[10px] font-black uppercase tracking-tighter opacity-60">{t('prayer.preferredTime')}</span>
              </div>
            </motion.div>
          )}
        </div>
        
        <div className="space-y-6">
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-slate-900 dark:bg-slate-800 text-white p-10 rounded-[3rem] shadow-2xl relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform duration-[5s]"><Clock size={160} /></div>
            <div className={`relative z-10 space-y-8 ${isRTL ? 'text-right' : ''}`}>
              {nextPrayer && (
                <motion.div 
                  key={nextPrayer.name}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-emerald-500/20 backdrop-blur-xl p-8 rounded-[2rem] border border-emerald-500/30 animate-in fade-in slide-in-from-bottom-4 duration-700"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] text-emerald-400 uppercase tracking-[0.2em] font-black">{t('prayer.upcoming')}</div>
                    <Timer size={16} className="text-emerald-400 animate-pulse" />
                  </div>
                  <div className="text-4xl font-black mt-2">{t(`prayer.names.${nextPrayer.name}`)}</div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-emerald-400 font-mono text-xl">{nextPrayer.time}</span>
                    <span className="text-xs opacity-60 font-medium">({nextPrayer.remaining})</span>
                  </div>
                </motion.div>
              )}
              <div className="bg-white/5 backdrop-blur-xl p-8 rounded-[2rem] border border-white/10">
                <div className="text-[10px] text-emerald-400 uppercase tracking-[0.2em] font-black">{t('prayer.today')}</div>
                <div className="text-2xl font-black mt-2">{dateInfo?.gregorian.weekday.en}, {dateInfo?.gregorian.day} {dateInfo?.gregorian.month.en}</div>
              </div>
              <div className="bg-white/5 backdrop-blur-xl p-8 rounded-[2rem] border border-white/10">
                <div className="text-[10px] text-emerald-400 uppercase tracking-[0.2em] font-black">{t('prayer.currentLoc')}</div>
                <div className={`text-2xl font-black mt-2 flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <MapPin size={24} className={`${isRTL ? 'ml-3' : 'mr-3'} text-emerald-400`} />
                  <div className="flex flex-col">
                    <span>{cityName || 'Unknown City'}</span>
                    <span className="text-[10px] font-mono opacity-40">{activeLocation ? `${activeLocation.lat.toFixed(4)}°N, ${activeLocation.lon.toFixed(4)}°E` : '---'}</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className={`bg-white dark:bg-slate-900 p-10 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-sm relative overflow-hidden ${isRTL ? 'text-right' : ''}`}
          >
            <div className="absolute top-0 right-0 p-4 opacity-5"><Info size={80} /></div>
            <h4 className={`font-black text-slate-800 dark:text-white mb-4 flex items-center text-lg ${isRTL ? 'flex-row-reverse' : ''}`}>
               <Info className={`text-emerald-500 ${isRTL ? 'ml-3' : 'mr-3'}`} size={24} />
               {t('prayer.spiritualTip')}
            </h4>
            <p className="text-slate-600 dark:text-slate-400 leading-relaxed italic text-lg">
              {t('prayer.quote')}
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default PrayerTimesView;