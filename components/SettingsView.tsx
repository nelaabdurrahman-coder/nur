import React from 'react';
import { 
  Bell, Volume2, VolumeX, Timer, Check, Moon, Sun, 
  Languages, Mic, MicOff, Shield, BellOff, Info, Calendar as CalendarIcon,
  ArrowRight
} from 'lucide-react';
import { AppSection, Language, NotificationSettings, RTL_LANGUAGES, ThemeConfig } from '../types';

interface SettingsViewProps {
  lang: Language;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  themeConfig: ThemeConfig;
  setThemeConfig: (config: ThemeConfig) => void;
  predefinedThemes: ThemeConfig[];
  isVoiceActive: boolean;
  setIsVoiceActive: (active: boolean) => void;
  googleTranslateEnabled: boolean;
  setGoogleTranslateEnabled: (enabled: boolean) => void;
  notifSettings: NotificationSettings;
  setNotifSettings: React.Dispatch<React.SetStateAction<NotificationSettings>>;
  setShowLangModal: (show: boolean) => void;
  setSection: (section: AppSection) => void;
  t: (path: string, options?: any) => any;
}

const SettingsView: React.FC<SettingsViewProps> = ({ 
  lang, theme, setTheme, themeConfig, setThemeConfig, predefinedThemes,
  isVoiceActive, setIsVoiceActive, 
  googleTranslateEnabled, setGoogleTranslateEnabled,
  notifSettings, setNotifSettings, setShowLangModal, setSection, t 
}) => {
  const isRTL = RTL_LANGUAGES.includes(lang);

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

  const prayerNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const soundOptions = [
    { id: 'adhan', name: t('settings.sounds.adhan') || 'Adhan (Makkah)', url: 'https://www.islamcan.com/audio/adhan/makkah.mp3' },
    { id: 'beep', name: t('settings.sounds.beep') || 'Digital Beep', url: 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3' },
    { id: 'nature', name: t('settings.sounds.nature') || 'Nature Birds', url: 'https://assets.mixkit.co/active_storage/sfx/2436/2436-preview.mp3' }
  ];

  const playTestSound = (type: string) => {
    const sound = soundOptions.find(s => s.id === type);
    if (sound) {
      const audio = new Audio(sound.url);
      audio.play().catch(e => console.error('Audio play failed:', e));
    }
  };

  return (
    <div className={`max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 ${isRTL ? 'text-right' : 'text-left'}`}>
      <header className="mb-10">
        <h2 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">{t('nav.settings') || 'Settings'}</h2>
        <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium">{t('settings.subtitle') || 'Customize your Nur experience'}</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Prayer Notifications Section */}
        <section className="space-y-6 md:col-span-2">
          <div className={`flex items-center gap-3 mb-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
            <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl">
              <Bell size={24} />
            </div>
            <h3 className="text-xl font-black text-slate-800 dark:text-white">{t('prayer.activeNotifications')}</h3>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 p-8 shadow-sm space-y-8">
            {/* Global Settings */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pb-8 border-b border-slate-100 dark:border-slate-800">
              <div className="space-y-4">
                <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <Timer size={14} className={isRTL ? 'ml-2' : 'mr-2'} /> {t('prayer.reminderOffset')} (Global)
                </label>
                <div className={`flex flex-wrap gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  {[0, 5, 10, 15, 30].map(v => (
                    <button 
                      key={v} 
                      onClick={() => setNotifSettings(prev => ({...prev, defaultOffsetMinutes: v}))} 
                      className={`px-5 py-3 rounded-xl font-black text-xs border-2 transition-all ${notifSettings.defaultOffsetMinutes === v ? 'bg-emerald-600 text-white border-emerald-500 shadow-md' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-slate-100 dark:border-slate-700 hover:border-emerald-200'}`}
                    >
                      {v}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <Volume2 size={14} className={isRTL ? 'ml-2' : 'mr-2'} /> {t('settings.alertSound') || 'Default Alert Sound'}
                </label>
                <div className="flex gap-2">
                  <select
                    value={notifSettings.defaultSound}
                    onChange={(e) => setNotifSettings(prev => ({ ...prev, defaultSound: e.target.value as any }))}
                    className="flex-1 bg-slate-50 dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-bold text-slate-700 dark:text-slate-300 focus:border-emerald-500 outline-none transition-all"
                  >
                    {soundOptions.map(opt => (
                      <option key={opt.id} value={opt.id}>{opt.name}</option>
                    ))}
                  </select>
                  <button 
                    onClick={() => playTestSound(notifSettings.defaultSound)}
                    className="p-3 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl hover:bg-emerald-200 transition-colors"
                  >
                    <Volume2 size={20} />
                  </button>
                </div>
              </div>
            </div>

            {/* Per-Prayer Settings */}
            <div className="space-y-6">
              <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] block ${isRTL ? 'text-right' : ''}`}>
                {t('settings.perPrayerCustomization') || 'Per-Prayer Customization'}
              </label>
              
              <div className="grid grid-cols-1 gap-4">
                {prayerNames.map((p) => {
                  const config = (notifSettings as any)[p];
                  const isEnabled = config?.enabled;
                  
                  return (
                    <div key={p} className={`p-6 rounded-[2rem] border-2 transition-all ${isEnabled ? 'bg-emerald-50/30 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-900/30' : 'bg-slate-50/50 dark:bg-slate-800/30 border-slate-100 dark:border-slate-800'}`}>
                      <div className={`flex flex-col md:flex-row md:items-center justify-between gap-6 ${isRTL ? 'md:flex-row-reverse' : ''}`}>
                        <div className={`flex items-center gap-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <button
                            onClick={() => togglePrayerNotif(p as keyof NotificationSettings)}
                            className={`p-4 rounded-2xl transition-all ${isEnabled ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/20' : 'bg-slate-200 dark:bg-slate-700 text-slate-400'}`}
                          >
                            {isEnabled ? <Bell size={24} /> : <BellOff size={24} />}
                          </button>
                          <div>
                            <h4 className="text-xl font-black text-slate-800 dark:text-white">{t(`prayer.names.${p}`)}</h4>
                            <p className="text-xs text-slate-500 font-medium">{isEnabled ? t('prayer.enabled') : t('prayer.disabled')}</p>
                          </div>
                        </div>

                        {isEnabled && (
                          <div className={`flex flex-wrap items-center gap-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
                            <div className="space-y-2">
                              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Sound</label>
                              <div className="flex gap-2">
                                <select
                                  value={config.sound || ''}
                                  onChange={(e) => setNotifSettings(prev => ({
                                    ...prev,
                                    [p]: { ...config, sound: e.target.value || undefined }
                                  }))}
                                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:border-emerald-500"
                                >
                                  <option value="">Default</option>
                                  {soundOptions.map(opt => (
                                    <option key={opt.id} value={opt.id}>{opt.name}</option>
                                  ))}
                                </select>
                                <button 
                                  onClick={() => playTestSound(config.sound || notifSettings.defaultSound)}
                                  className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-xl hover:bg-slate-200 transition-colors"
                                >
                                  <Volume2 size={16} />
                                </button>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Iqamah Offset (min)</label>
                              <input 
                                type="number"
                                value={config.iqamahOffset}
                                onChange={(e) => setNotifSettings(prev => ({
                                  ...prev,
                                  [p]: { ...config, iqamahOffset: parseInt(e.target.value) || 0 }
                                }))}
                                className="w-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:border-emerald-500"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Theme & Appearance Section */}
        <section className="space-y-6">
          <div className={`flex items-center gap-3 mb-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
            <div className="p-3 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-2xl">
              <Sun size={24} />
            </div>
            <h3 className="text-xl font-black text-slate-800 dark:text-white">{t('settings.theme') || 'Theme & Appearance'}</h3>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 p-8 shadow-sm space-y-8">
            <div className="space-y-4">
              <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                {t('settings.predefinedThemes') || 'Predefined Themes'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {predefinedThemes.map(tConfig => (
                  <button
                    key={tConfig.id}
                    onClick={() => setThemeConfig(tConfig)}
                    className={`flex flex-col items-center p-4 rounded-2xl border-2 transition-all ${themeConfig.id === tConfig.id ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/20' : 'border-slate-100 dark:border-slate-800 hover:border-emerald-200'}`}
                  >
                    <div className="w-10 h-10 rounded-full mb-2 shadow-sm" style={{ backgroundColor: tConfig.primary }} />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{tConfig.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <label className={`text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}>
                {t('settings.customTheme') || 'Custom Primary Color'}
              </label>
              <div className="flex items-center gap-4">
                <input
                  type="color"
                  value={themeConfig.primary}
                  onChange={(e) => setThemeConfig({ ...themeConfig, id: 'custom', name: 'Custom', primary: e.target.value })}
                  className="w-16 h-16 rounded-2xl cursor-pointer border-none bg-transparent"
                />
                <div className="flex-1">
                  <p className="text-sm font-bold text-slate-800 dark:text-white">{t('settings.pickColor') || 'Pick your favorite color'}</p>
                  <p className="text-xs text-slate-500">{t('settings.customDesc') || 'Nur will automatically generate a matching palette'}</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* App Settings */}
        <section className="space-y-6">
          <div className={`flex items-center gap-3 mb-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
            <div className="p-3 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-2xl">
              <Shield size={24} />
            </div>
            <h3 className="text-xl font-black text-slate-800 dark:text-white">{t('settings.app') || 'App Settings'}</h3>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 p-8 shadow-sm space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-400">
                  {theme === 'light' ? <Sun size={20} /> : <Moon size={20} />}
                </div>
                <div>
                  <p className="font-bold text-slate-800 dark:text-white">{t('nav.theme')}</p>
                  <p className="text-xs text-slate-500">{theme === 'light' ? t('nav.theme_light') : t('nav.theme_dark')}</p>
                </div>
              </div>
              <button 
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
                className="w-14 h-8 bg-slate-200 dark:bg-slate-700 rounded-full relative transition-colors"
              >
                <div className={`absolute top-1 w-6 h-6 bg-white rounded-full shadow-sm transition-all ${theme === 'dark' ? 'left-7' : 'left-1'}`} />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-400">
                  {isVoiceActive ? <Mic size={20} /> : <MicOff size={20} />}
                </div>
                <div>
                  <p className="font-bold text-slate-800 dark:text-white">{t('nav.voice_activation')}</p>
                  <p className="text-xs text-slate-500">{t('nav.voice_desc')}</p>
                </div>
              </div>
              <button 
                onClick={() => setIsVoiceActive(!isVoiceActive)}
                className={`w-14 h-8 rounded-full relative transition-colors ${isVoiceActive ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`}
              >
                <div className={`absolute top-1 w-6 h-6 bg-white rounded-full shadow-sm transition-all ${isVoiceActive ? 'left-7' : 'left-1'}`} />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-400">
                  <Languages size={20} />
                </div>
                <div>
                  <p className="font-bold text-slate-800 dark:text-white">{t('ai.googleTranslate')}</p>
                  <p className="text-xs text-slate-500">{t('ai.googleTranslateDesc')}</p>
                </div>
              </div>
              <button 
                onClick={() => setGoogleTranslateEnabled(!googleTranslateEnabled)} 
                className={`w-14 h-8 rounded-full relative transition-colors ${googleTranslateEnabled ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'}`}
              >
                <div className={`absolute top-1 w-6 h-6 bg-white rounded-full shadow-sm transition-all ${googleTranslateEnabled ? 'left-7' : 'left-1'}`} />
              </button>
            </div>

            <button 
              onClick={() => setShowLangModal(true)}
              className="w-full flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              <div className="flex items-center gap-4">
                <Languages size={20} className="text-emerald-600" />
                <span className="font-bold text-slate-800 dark:text-white">{t('nav.language')}</span>
              </div>
              <span className="text-xs font-black text-emerald-600 uppercase tracking-widest">{lang.toUpperCase()}</span>
            </button>

            <button 
              onClick={() => setSection(AppSection.ACCOUNT)}
              className="w-full flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              <div className="flex items-center gap-4">
                <Shield size={20} className="text-emerald-600" />
                <span className="font-bold text-slate-800 dark:text-white">{t('nav.account')}</span>
              </div>
              <ArrowRight size={16} className="text-slate-400" />
            </button>

            <button 
              onClick={() => setSection(AppSection.HIJRI_CONVERTER)}
              className="w-full flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
            >
              <div className="flex items-center gap-4">
                <CalendarIcon size={20} className="text-emerald-600" />
                <span className="font-bold text-slate-800 dark:text-white">Hijri Converter</span>
              </div>
              <ArrowRight size={16} className="text-slate-400" />
            </button>
          </div>
        </section>
      </div>

      <footer className="pt-10 flex items-center justify-center gap-2 text-slate-400">
        <Info size={16} />
        <p className="text-[10px] font-black uppercase tracking-widest">{t('nav.version')}</p>
      </footer>
    </div>
  );
};

export default SettingsView;
