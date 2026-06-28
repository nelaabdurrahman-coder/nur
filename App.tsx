
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  Home, BookOpen, Clock, Sparkles, Heart, Menu, X, Moon, Sun,
  Library, Coins, Fingerprint, CalendarDays, WifiOff, Languages,
  Search, Check, Loader2, Mic, MicOff, Command, Zap, Settings2, Users, User
} from 'lucide-react';
import Dashboard from './components/Dashboard';
import QuranReader from './components/QuranReader';
import PrayerTimesView from './components/PrayerTimesView';
import NamesOfAllahView from './components/NamesOfAllahView';
import AIAssistant from './components/AIAssistant';
import HadithBrowser from './components/HadithBrowser';
import ZakatCalculator from './components/ZakatCalculator';
import TasbihCounter from './components/TasbihCounter';
import RamadanCalendar from './components/RamadanCalendar';
import SettingsView from './components/SettingsView';
import ThemeCustomizerView from './components/ThemeCustomizerView';
import HijriConverter from './components/HijriConverter';
import GroupStage from './components/GroupStage';
import AccountView from './components/AccountView';
import { AppSection, Language, RTL_LANGUAGES, NotificationSettings, ThemeConfig, DashboardLayout, NavigationLayout } from './types';
import { locales } from './locales';
import { useTranslation } from 'react-i18next';
import { translateLocaleWithAI } from './src/i18n';
import { auth, onAuthStateChanged, User as FirebaseUser, db, doc, getDoc, setDoc, serverTimestamp } from './src/firebase';
import Login from './components/Login';
import Onboarding from './components/Onboarding';
import { updateTimeSpent } from './src/services/statsService';

const ALL_LANGUAGES = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'ar', name: 'Arabic', native: 'العربية' },
  { code: 'sq', name: 'Albanian', native: 'Shqip' },
  { code: 'zh', name: 'Chinese', native: '中文' },
  { code: 'tr', name: 'Turkish', native: 'Türkçe' },
  { code: 'fr', name: 'French', native: 'Français' },
  { code: 'ur', name: 'Urdu', native: 'اردو' },
  { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'ms', name: 'Malay', native: 'Bahasa Melayu' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { code: 'es', name: 'Spanish', native: 'Español' },
  { code: 'de', name: 'German', native: 'Deutsch' },
  { code: 'ru', name: 'Russian', native: 'Русский' },
  { code: 'fa', name: 'Persian', native: 'فارسي' },
  { code: 'ha', name: 'Hausa', native: 'Harshen Hausa' },
  { code: 'sw', name: 'Swahili', native: 'Kiswahili' },
  { code: 'so', name: 'Somali', native: 'Soomaali' },
  { code: 'uz', name: 'Uzbek', native: 'Oʻzbekcha' },
  { code: 'kk', name: 'Kazakh', native: 'Қазақша' },
  { code: 'ps', name: 'Pashto', native: 'پښتو' },
].sort((a, b) => a.name.localeCompare(b.name));

const PREDEFINED_THEMES: ThemeConfig[] = [
  { id: 'emerald', name: 'Emerald', primary: '#10b981', secondary: '#059669', accent: '#34d399' },
  { id: 'indigo', name: 'Indigo', primary: '#6366f1', secondary: '#4f46e5', accent: '#818cf8' },
  { id: 'rose', name: 'Rose', primary: '#f43f5e', secondary: '#e11d48', accent: '#fb7185' },
  { id: 'amber', name: 'Amber', primary: '#f59e0b', secondary: '#d97706', accent: '#fbbf24' },
  { id: 'violet', name: 'Violet', primary: '#8b5cf6', secondary: '#7c3aed', accent: '#a78bfa' },
  { id: 'slate', name: 'Slate', primary: '#475569', secondary: '#334155', accent: '#64748b' },
];

const App: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language as Language;
  
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<AppSection>(AppSection.DASHBOARD);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [location, setLocation] = useState<{lat: number, lon: number} | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('nur_theme') as 'light' | 'dark') || 'light');
  const [themeConfig, setThemeConfig] = useState<ThemeConfig>(() => {
    const saved = localStorage.getItem('nur_theme_config');
    return saved ? JSON.parse(saved) : PREDEFINED_THEMES[0];
  });
  const [showLangModal, setShowLangModal] = useState(false);

  // Theme Color Generation Helpers
  const hexToHSL = (hex: string) => {
    let r = parseInt(hex.slice(1, 3), 16) / 255;
    let g = parseInt(hex.slice(3, 5), 16) / 255;
    let b = parseInt(hex.slice(5, 7), 16) / 255;
    let max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s, l = (max + min) / 2;
    if (max === min) h = s = 0;
    else {
      let d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return { h: h * 360, s: s * 100, l: l * 100 };
  };

  const hslToHex = (h: number, s: number, l: number) => {
    l /= 100;
    const a = s * Math.min(l, 1 - l) / 100;
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  };

  const generateShades = (primaryHex: string) => {
    const { h, s } = hexToHSL(primaryHex);
    return {
      50: hslToHex(h, s, 97),
      100: hslToHex(h, s, 92),
      200: hslToHex(h, s, 85),
      300: hslToHex(h, s, 75),
      400: hslToHex(h, s, 65),
      500: primaryHex,
      600: hslToHex(h, s, 45),
      700: hslToHex(h, s, 35),
      800: hslToHex(h, s, 25),
      900: hslToHex(h, s, 15),
      950: hslToHex(h, s, 10),
    };
  };

  useEffect(() => {
    if (!user) return;
    
    const interval = setInterval(() => {
      updateTimeSpent(1);
    }, 60000); // Every minute
    
    return () => clearInterval(interval);
  }, [user]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const docRef = doc(db, 'users', u.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setUserProfile(docSnap.data());
          } else {
            const profile = {
              uid: u.uid,
              email: u.email,
              displayName: u.displayName || 'User',
              role: u.email === 'nelaabdurrahman@gmail.com' ? 'admin' : 'user',
              onboardingCompleted: false,
              createdAt: serverTimestamp()
            };
            await setDoc(docRef, profile);
            setUserProfile(profile);
          }
        } catch (err) {
          console.error("Error fetching user profile:", err);
        }
      } else {
        setUserProfile(null);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    localStorage.setItem('nur_theme_config', JSON.stringify(themeConfig));
    const shades = generateShades(themeConfig.primary);
    Object.entries(shades).forEach(([shade, hex]) => {
      document.documentElement.style.setProperty(`--primary-${shade}`, hex);
    });
  }, [themeConfig]);

  const [langSearch, setLangSearch] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [prayers, setPrayers] = useState<any>(null);
  const notifiedRef = useRef<Set<string>>(new Set());
  
  // Voice Activation State
  const [isVoiceActive, setIsVoiceActive] = useState(() => {
    const saved = localStorage.getItem('nur_voice_active');
    return saved === null ? true : saved === 'true';
  });
  const [isNurActivated, setIsNurActivated] = useState(false);
  const [isAIListening, setIsAIListening] = useState(false);
  const [lastRecognizedCommand, setLastRecognizedCommand] = useState<string | null>(null);
  const [autoStartAI, setAutoStartAI] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const [googleTranslateEnabled, setGoogleTranslateEnabled] = useState(() => localStorage.getItem('nur_google_translate') === 'true');

  const [dashboardLayout, setDashboardLayout] = useState<DashboardLayout>(() => {
    const saved = localStorage.getItem('nur_dashboard_layout');
    return saved ? JSON.parse(saved) : { 
      widgets: ['next_prayer', 'ai_assistant', 'ramadan', 'daily_ayah', 'hadith'] 
    };
  });

  useEffect(() => {
    localStorage.setItem('nur_dashboard_layout', JSON.stringify(dashboardLayout));
  }, [dashboardLayout]);

  const [navigationLayout, setNavigationLayout] = useState<NavigationLayout>(() => {
    const saved = localStorage.getItem('nur_navigation_layout');
    return saved ? JSON.parse(saved) : { 
      items: [
        AppSection.DASHBOARD, AppSection.PRAYER, AppSection.QURAN, AppSection.GROUPS, AppSection.AI,
        AppSection.ACCOUNT, AppSection.RAMADAN, AppSection.HADITH, 
        AppSection.ZAKAT, AppSection.TASBIH, AppSection.NAMES, 
        AppSection.HIJRI_CONVERTER, AppSection.SETTINGS
      ] 
    };
  });

  useEffect(() => {
    localStorage.setItem('nur_navigation_layout', JSON.stringify(navigationLayout));
  }, [navigationLayout]);

  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(() => {
    const saved = localStorage.getItem('nur_notif_settings');
    const defaultPrayerNotif = { enabled: false, sound: 'adhan', iqamahOffset: 15, iqamahMode: 'offset' as const };
    return saved ? JSON.parse(saved) : { 
      Fajr: { ...defaultPrayerNotif, iqamahOffset: 20 }, 
      Dhuhr: { ...defaultPrayerNotif }, 
      Asr: { ...defaultPrayerNotif }, 
      Maghrib: { ...defaultPrayerNotif, iqamahOffset: 5 }, 
      Isha: { ...defaultPrayerNotif },
      soundEnabled: true, 
      hapticEnabled: true, 
      defaultSound: 'adhan', 
      defaultOffsetMinutes: 0, 
      mosqueName: '',
      myMasjidId: '',
      viewMode: 'both',
      iqamahEnabled: true
    };
  });

  useEffect(() => {
    localStorage.setItem('nur_notif_settings', JSON.stringify(notifSettings));
  }, [notifSettings]);

  // Dynamic Translation Loading
  const changeLanguage = useCallback(async (targetLang: string) => {
    const targetLangName = ALL_LANGUAGES.find(l => l.code === targetLang)?.name || targetLang;
    
    setIsTranslating(true);
    try {
      if (locales[targetLang]) {
        await i18n.changeLanguage(targetLang);
      } else {
        await translateLocaleWithAI(targetLang, targetLangName);
        await i18n.changeLanguage(targetLang);
      }
    } catch (err) {
      console.error('Language change failed:', err);
    } finally {
      setIsTranslating(false);
    }
  }, [i18n]);

  useEffect(() => {
    document.documentElement.dir = RTL_LANGUAGES.includes(lang) ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('nur_theme', theme);
    theme === 'dark' ? document.documentElement.classList.add('dark') : document.documentElement.classList.remove('dark');
  }, [theme]);

  // Global Voice Activation System
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    // CRITICAL: Pause the background listener if the AI Assistant is already active and listening
    // to prevent hardware conflicts (browsers usually only allow one recognition instance)
    const shouldRunBackgroundListener = isVoiceActive && !isAIListening;

    if (shouldRunBackgroundListener) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = lang === 'ar' ? 'ar-SA' : lang === 'sq' ? 'sq-AL' : 'en-US';

      recognition.onresult = (event: any) => {
        const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase().trim();
        console.debug('Global Listener Recognized:', transcript);

        // Broad trigger dictionary for various languages and phonetic matches
        const triggers = [
          'nur', 'hey nur', 'ya nur', 'hej nur', 'يا نور', 'نور', 
          'oh nur', 'new', 'noor', 'nour', 'asistenti nur'
        ];
        
        const quranCmds = ['quran', 'kur\'an', 'القرآن', 'read quran', 'lexo kuran', 'kuran'];
        const prayerCmds = ['prayer', 'namaz', 'صلاة', 'prayer times', 'koha e namazit', 'ezan'];
        const tasbihCmds = ['tasbih', 'tesbih', 'تسبيح', 'counter', 'numëruesi'];
        const calendarCmds = ['calendar', 'ramadan', 'hijri', 'تقويم', 'رمضان', 'kalendar'];
        const settingsCmds = ['settings', 'options', 'إعدادات', 'konfigurimi'];
        const namesCmds = ['names', 'allah', 'أسماء', 'emrat'];
        const zakatCmds = ['zakat', 'calculator', 'زكاة', 'llogaritësi'];
        const openEverythingCmds = ['open everything', 'show all', 'everything', 'كل شيء', 'çdo gjë'];

        const isWakeWord = triggers.some(t => transcript.includes(t));
        const isQuran = quranCmds.some(t => transcript.includes(t));
        const isPrayer = prayerCmds.some(t => transcript.includes(t));
        const isTasbih = tasbihCmds.some(t => transcript.includes(t));
        const isCalendar = calendarCmds.some(t => transcript.includes(t));
        const isSettings = settingsCmds.some(t => transcript.includes(t));
        const isNames = namesCmds.some(t => transcript.includes(t));
        const isZakat = zakatCmds.some(t => transcript.includes(t));
        const isOpenEverything = openEverythingCmds.some(t => transcript.includes(t));

        if (isWakeWord && isSettings) {
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          setIsNurActivated(true);
          setActiveSection(AppSection.SETTINGS);
          setLastRecognizedCommand('Opening Settings');
          setTimeout(() => setIsNurActivated(false), 2000);
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isWakeWord && isQuran) {
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          setIsNurActivated(true);
          setActiveSection(AppSection.QURAN);
          setLastRecognizedCommand('Opening Quran');
          setTimeout(() => setIsNurActivated(false), 2000);
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isWakeWord && isPrayer) {
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          setIsNurActivated(true);
          setActiveSection(AppSection.PRAYER);
          setLastRecognizedCommand('Opening Prayer Times');
          setTimeout(() => setIsNurActivated(false), 2000);
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isWakeWord && isTasbih) {
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          setIsNurActivated(true);
          setActiveSection(AppSection.TASBIH);
          setLastRecognizedCommand('Opening Tasbih');
          setTimeout(() => setIsNurActivated(false), 2000);
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isWakeWord && isCalendar) {
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          setIsNurActivated(true);
          setActiveSection(AppSection.RAMADAN);
          setLastRecognizedCommand('Opening Calendar');
          setTimeout(() => setIsNurActivated(false), 2000);
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isWakeWord && isNames) {
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          setIsNurActivated(true);
          setActiveSection(AppSection.NAMES);
          setLastRecognizedCommand('Opening Names of Allah');
          setTimeout(() => setIsNurActivated(false), 2000);
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isWakeWord && isZakat) {
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          setIsNurActivated(true);
          setActiveSection(AppSection.ZAKAT);
          setLastRecognizedCommand('Opening Zakat Calculator');
          setTimeout(() => setIsNurActivated(false), 2000);
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isWakeWord) {
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          setIsNurActivated(true);
          setActiveSection(AppSection.AI);
          setAutoStartAI(true);
          setLastRecognizedCommand('Nur Shortcut Activated');
          setTimeout(() => setIsNurActivated(false), 2000);
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isQuran) {
          setActiveSection(AppSection.QURAN);
          setLastRecognizedCommand('Opening Quran');
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isPrayer) {
          setActiveSection(AppSection.PRAYER);
          setLastRecognizedCommand('Opening Prayer Times');
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isTasbih) {
          setActiveSection(AppSection.TASBIH);
          setLastRecognizedCommand('Opening Tasbih');
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isCalendar) {
          setActiveSection(AppSection.RAMADAN);
          setLastRecognizedCommand('Opening Calendar');
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isSettings) {
          setActiveSection(AppSection.SETTINGS);
          setLastRecognizedCommand('Opening Settings');
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isNames) {
          setActiveSection(AppSection.NAMES);
          setLastRecognizedCommand('Opening Names of Allah');
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isZakat) {
          setActiveSection(AppSection.ZAKAT);
          setLastRecognizedCommand('Opening Zakat Calculator');
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        } else if (isOpenEverything) {
          setActiveSection(AppSection.AI);
          setAutoStartAI(true);
          setLastRecognizedCommand('Opening AI Assistant');
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        }
      };

      recognition.onend = () => { 
        if (isVoiceActive && activeSection !== AppSection.AI) {
           try { recognition.start(); } catch(e) {}
        }
      };
      recognition.onerror = () => { /* Silently handle background errors */ };
      
      recognitionRef.current = recognition;
      try { recognition.start(); } catch(e) {}
    } else {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    }

    return () => { if (recognitionRef.current) recognitionRef.current.stop(); };
  }, [isVoiceActive, lang, activeSection]);

  useEffect(() => {
    localStorage.setItem('nur_voice_active', isVoiceActive.toString());
  }, [isVoiceActive]);

  // Initialize AI translation for detected language if not supported
  useEffect(() => {
    const initTranslation = async () => {
      if (!locales[lang]) {
        const langObj = ALL_LANGUAGES.find(l => l.code === lang);
        if (langObj) {
          await changeLanguage(lang);
        }
      }
    };
    initTranslation();
  }, []);

  useEffect(() => {
    localStorage.setItem('nur_google_translate', googleTranslateEnabled.toString());
    if (googleTranslateEnabled) {
      const scriptId = 'google-translate-script';
      if (!document.getElementById(scriptId)) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = "//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
        script.async = true;
        document.body.appendChild(script);

        (window as any).googleTranslateElementInit = () => {
          if ((window as any).google && (window as any).google.translate) {
            new (window as any).google.translate.TranslateElement({
              pageLanguage: 'en',
              layout: (window as any).google.translate.TranslateElement.InlineLayout.SIMPLE
            }, 'google_translate_element');
          }
        };
      }
    }
  }, [googleTranslateEnabled]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        () => setLocation({ lat: 21.4225, lon: 39.8262 })
      );
    }
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Fetch Prayer Times for Notifications
  useEffect(() => {
    if (!location) return;

    // Try to load from cache first to avoid "Failed to fetch" impact on startup
    const cached = localStorage.getItem('nur_prayer_view_cache');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed.prayers) setPrayers(parsed.prayers);
      } catch (e) {}
    }

    const fetchPrayers = async () => {
      if (!navigator.onLine) return;
      
      try {
        let pData = null;
        
        // Try MyMasjid if configured
        if (notifSettings.myMasjidId) {
          try {
            const response = await fetch(`https://www.mymasjid.uk/api/v1/masjid/${notifSettings.myMasjidId}/timings`);
            if (response.ok) {
              const data = await response.json();
              if (data && data.timings && data.timings.length > 0) {
                const todayStr = new Date().toISOString().split('T')[0];
                const todayTiming = data.timings.find((t: any) => t.date === todayStr) || data.timings[0];
                pData = {
                  Fajr: todayTiming.fajr,
                  Sunrise: todayTiming.sunrise || '06:00',
                  Dhuhr: todayTiming.dhuhr,
                  Asr: todayTiming.asr,
                  Maghrib: todayTiming.maghrib,
                  Isha: todayTiming.isha
                };
              }
            }
          } catch (e) {
            // Silent fallback
          }
        }

        if (!pData) {
          const method = localStorage.getItem('nur_prayer_method') || '2';
          const response = await fetch(`https://api.aladhan.com/v1/timings?latitude=${location.lat}&longitude=${location.lon}&method=${method}`);
          if (response.ok) {
            const data = await response.json();
            pData = data.data.timings;
          } else {
            throw new Error(`Aladhan API returned ${response.status}`);
          }
        }

        if (pData) {
          setPrayers(pData);
        }
      } catch (err) {
        // Log as warning instead of error to avoid scaring users, especially if we have cached data
        console.warn('Prayer fetch for notifications failed (will retry):', err);
      }
    };

    fetchPrayers();
    // Refresh every 6 hours
    const interval = setInterval(fetchPrayers, 6 * 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [location, notifSettings.myMasjidId]);

  // Notification Logic
  useEffect(() => {
    if (!prayers || !notifSettings.soundEnabled) return;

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

    const checkNotifications = () => {
      const now = new Date();
      const currentTimeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
      
      const prayerNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      
      prayerNames.forEach(name => {
        const prayerNotif = (notifSettings as any)[name];
        if (!prayerNotif || !prayerNotif.enabled) return;

        const adhanTime = prayers[name];
        if (!adhanTime) return;

        // 1. Check Adhan Notification
        const [ah, am] = adhanTime.split(':').map(Number);
        const adhanDate = new Date();
        adhanDate.setHours(ah, am, 0, 0);

        const adhanAlertDate = new Date(adhanDate.getTime() - notifSettings.defaultOffsetMinutes * 60000);
        const adhanAlertTimeStr = `${adhanAlertDate.getHours().toString().padStart(2, '0')}:${adhanAlertDate.getMinutes().toString().padStart(2, '0')}`;

        const adhanKey = `${name}-adhan-${adhanAlertTimeStr}-${now.toDateString()}`;

        if (currentTimeStr === adhanAlertTimeStr && !notifiedRef.current.has(adhanKey)) {
          notifiedRef.current.add(adhanKey);
          triggerNotification(name, adhanTime, 'Adhan', prayerNotif.sound);
        }

        // 2. Check Iqamah Notification
        if (notifSettings.iqamahEnabled) {
          const iqamahTime = getIqamahTime(name, adhanTime);
          if (iqamahTime) {
            const [ih, im] = iqamahTime.split(':').map(Number);
            const iqamahDate = new Date();
            iqamahDate.setHours(ih, im, 0, 0);

            const iqamahTimeStr = `${iqamahDate.getHours().toString().padStart(2, '0')}:${iqamahDate.getMinutes().toString().padStart(2, '0')}`;
            const iqamahKey = `${name}-iqamah-${iqamahTimeStr}-${now.toDateString()}`;

            if (currentTimeStr === iqamahTimeStr && !notifiedRef.current.has(iqamahKey)) {
              notifiedRef.current.add(iqamahKey);
              triggerNotification(name, iqamahTime, 'Iqamah', prayerNotif.sound);
            }
          }
        }
      });
    };

    const triggerNotification = (prayerName: string, time: string, type: string, sound: string) => {
      // Play Sound
      const soundUrls: any = {
        adhan: 'https://www.islamcan.com/audio/adhan/makkah.mp3',
        beep: 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3',
        nature: 'https://assets.mixkit.co/active_storage/sfx/2436/2436-preview.mp3'
      };
      
      const selectedSound = sound || notifSettings.defaultSound || 'adhan';
      const audio = new Audio(soundUrls[selectedSound] || soundUrls.adhan);
      audio.play().catch(e => console.error('Notification audio failed:', e));

      // Haptic Feedback
      if (notifSettings.hapticEnabled && navigator.vibrate) {
        navigator.vibrate([500, 200, 500]);
      }

      // Browser Notification
      if ("Notification" in window) {
        if (Notification.permission === "granted") {
          new Notification(`${t('nav.prayer')} - ${type}`, {
            body: `${t(`prayer.names.${prayerName}`)} ${type} ${t('dashboard.at')} ${time}`,
            icon: '/favicon.ico'
          });
        } else if (Notification.permission !== "denied") {
          Notification.requestPermission();
        }
      }
    };

    const interval = setInterval(checkNotifications, 30000); // Check every 30 seconds
    return () => clearInterval(interval);
  }, [prayers, notifSettings, t]);

  const filteredLanguages = useMemo(() => {
    const s = langSearch.toLowerCase();
    return ALL_LANGUAGES.filter(l => l.name.toLowerCase().includes(s) || l.native.toLowerCase().includes(s));
  }, [langSearch]);

  const ALL_NAV_ITEMS = [
    { id: AppSection.DASHBOARD, icon: Home },
    { id: AppSection.PRAYER, icon: Clock },
    { id: AppSection.RAMADAN, icon: CalendarDays },
    { id: AppSection.QURAN, icon: BookOpen },
    { id: AppSection.HADITH, icon: Library },
    { id: AppSection.ZAKAT, icon: Coins },
    { id: AppSection.TASBIH, icon: Fingerprint },
    { id: AppSection.NAMES, icon: Heart },
    { id: AppSection.GROUPS, icon: Users },
    { id: AppSection.HIJRI_CONVERTER, icon: CalendarDays },
    { id: AppSection.AI, icon: Sparkles },
    { id: AppSection.ACCOUNT, icon: User },
    { id: AppSection.SETTINGS, icon: Settings2 },
  ];

  const navItems = useMemo(() => {
    return navigationLayout.items
      .map(id => ALL_NAV_ITEMS.find(item => item.id === id))
      .filter((item): item is typeof ALL_NAV_ITEMS[0] => !!item);
  }, [navigationLayout]);

  const currentLangObj = ALL_LANGUAGES.find(l => l.code === lang) || ALL_LANGUAGES[0];
  const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');
  const isRTL = RTL_LANGUAGES.includes(lang);

  const renderSection = () => {
    const commonProps = { location, lang, t: t };
    switch (activeSection) {
      case AppSection.DASHBOARD: return <Dashboard setSection={setActiveSection} setAiInitialPrompt={setAiInitialPrompt} notifSettings={notifSettings} dashboardLayout={dashboardLayout} setDashboardLayout={setDashboardLayout} {...commonProps} />;
      case AppSection.QURAN: return <QuranReader {...commonProps} />;
      case AppSection.HADITH: return <HadithBrowser {...commonProps} />;
      case AppSection.PRAYER: return <PrayerTimesView notifSettings={notifSettings} setNotifSettings={setNotifSettings} isAdmin={userProfile?.role === 'admin'} {...commonProps} />;
      case AppSection.ZAKAT: return <ZakatCalculator {...commonProps} />;
      case AppSection.TASBIH: return <TasbihCounter {...commonProps} />;
      case AppSection.NAMES: return <NamesOfAllahView {...commonProps} />;
      case AppSection.AI: return <AIAssistant 
        autoStartVoice={autoStartAI} 
        onVoiceStarted={() => setAutoStartAI(false)} 
        initialPrompt={aiInitialPrompt} 
        onClearInitialPrompt={() => setAiInitialPrompt(null)} 
        onListeningChange={setIsAIListening}
        onNavigate={(section) => {
          setActiveSection(section as AppSection);
          setLastRecognizedCommand(`Navigating to ${section}`);
          setTimeout(() => setLastRecognizedCommand(null), 3000);
        }}
        {...commonProps} 
      />;
      case AppSection.RAMADAN: return <RamadanCalendar {...commonProps} />;
      case AppSection.HIJRI_CONVERTER: return <HijriConverter {...commonProps} />;
      case AppSection.GROUPS: return <GroupStage />;
      case AppSection.ACCOUNT: return <AccountView onBack={() => setActiveSection(AppSection.SETTINGS)} />;
      case AppSection.THEME_CUSTOMIZER: return (
        <ThemeCustomizerView 
          themeConfig={themeConfig} 
          setThemeConfig={setThemeConfig} 
          predefinedThemes={PREDEFINED_THEMES}
          dashboardLayout={dashboardLayout} 
          setDashboardLayout={setDashboardLayout} 
          navigationLayout={navigationLayout}
          setNavigationLayout={setNavigationLayout}
          onBack={() => setActiveSection(AppSection.DASHBOARD)}
          {...commonProps} 
        />
      );
      case AppSection.SETTINGS: return (
        <SettingsView 
          theme={theme} 
          setTheme={setTheme} 
          themeConfig={themeConfig}
          setThemeConfig={setThemeConfig}
          predefinedThemes={PREDEFINED_THEMES}
          isVoiceActive={isVoiceActive} 
          setIsVoiceActive={setIsVoiceActive} 
          googleTranslateEnabled={googleTranslateEnabled}
          setGoogleTranslateEnabled={setGoogleTranslateEnabled}
          notifSettings={notifSettings} 
          setNotifSettings={setNotifSettings} 
          setShowLangModal={setShowLangModal}
          setSection={setActiveSection}
          {...commonProps} 
        />
      );
      default: return <Dashboard setSection={setActiveSection} notifSettings={notifSettings} {...commonProps} />;
    }
  };

  const handleOnboardingComplete = async (layout: DashboardLayout, theme: ThemeConfig) => {
    if (!user) return;
    
    setDashboardLayout(layout);
    setThemeConfig(theme);
    
    const updatedProfile = { ...userProfile, onboardingCompleted: true };
    setUserProfile(updatedProfile);
    
    try {
      await setDoc(doc(db, 'users', user.uid), { onboardingCompleted: true }, { merge: true });
    } catch (err) {
      console.error("Error updating onboarding status:", err);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="relative">
          <div className="w-24 h-24 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin"></div>
          <Sparkles className="absolute inset-0 m-auto text-emerald-400 animate-pulse" size={32} />
        </div>
        <h2 className="mt-8 text-2xl font-black text-slate-900 dark:text-white tracking-tight">Nur Companion</h2>
        <p className="mt-2 text-slate-500 dark:text-slate-400 font-medium">Preparing your spiritual journey...</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  if (userProfile && !userProfile.onboardingCompleted) {
    return <Onboarding onComplete={handleOnboardingComplete} t={t} />;
  }

  return (
    <div className={`min-h-screen bg-slate-50 dark:bg-slate-950 transition-colors duration-500 flex flex-col md:flex-row text-slate-900 dark:text-slate-100 ${isRTL ? 'font-arabic' : ''}`}>
      
      <div id="google_translate_element" className={`fixed bottom-20 md:bottom-6 ${isRTL ? 'left-6' : 'right-6'} z-[100] transition-all duration-500 ${googleTranslateEnabled ? 'opacity-100 scale-100' : 'opacity-0 scale-0 pointer-events-none'}`}></div>

      {/* Nur Activation Flash Effect */}
      {isNurActivated && (
        <div className="fixed inset-0 z-[500] pointer-events-none flex items-center justify-center">
           <div className="absolute inset-0 bg-emerald-500/20 animate-pulse"></div>
           <div className="relative w-64 h-64 bg-emerald-600 rounded-[3rem] shadow-[0_0_100px_rgba(16,185,129,0.8)] flex flex-col items-center justify-center animate-in zoom-in-50 fade-in duration-500">
              <Zap size={80} className="text-white animate-bounce" />
              <p className="text-white font-black text-xl mt-4 uppercase tracking-[0.2em]">Nur Active</p>
           </div>
        </div>
      )}

      {lastRecognizedCommand && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[300] bg-emerald-600 text-white px-8 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-top-4 duration-300">
           <Command size={20} className="animate-pulse" />
           <span className="font-black text-sm uppercase tracking-widest">{lastRecognizedCommand}</span>
        </div>
      )}

      {isTranslating && (
        <div className="fixed inset-0 z-[600] bg-slate-900/80 backdrop-blur-md flex flex-col items-center justify-center text-white p-6 text-center animate-in fade-in duration-500">
          <div className="relative">
            <div className="w-24 h-24 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin"></div>
            <Sparkles className="absolute inset-0 m-auto text-emerald-400 animate-pulse" size={32} />
          </div>
          <h2 className="mt-8 text-3xl font-black tracking-tight">{t('nav.translating') || 'Translating Nur...'}</h2>
          <p className="mt-4 text-emerald-400 font-medium max-w-xs leading-relaxed">
            {t('nav.translating_desc') || 'Our AI is preparing your language experience. This will only take a moment.'}
          </p>
          <div className="mt-8 flex gap-2">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce"></div>
          </div>
        </div>
      )}

      {showLangModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col h-[80vh] animate-in zoom-in-95 duration-300">
            <div className="p-8 bg-emerald-900 text-white flex items-center justify-between">
              <h3 className="text-2xl font-bold">{t('nav.select_lang')}</h3>
              <button onClick={() => setShowLangModal(false)} className="p-2 bg-emerald-800 rounded-xl hover:bg-emerald-700"><X size={24} /></button>
            </div>
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                <input 
                  type="text" placeholder={t('nav.search_lang')}
                  className="w-full pl-12 pr-4 py-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:ring-4 focus:ring-emerald-500/10 transition-all font-medium text-slate-900 dark:text-white"
                  value={langSearch} onChange={(e) => setLangSearch(e.target.value)} autoFocus
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-1">
              {filteredLanguages.map(l => (
                <button
                  key={l.code}
                  onClick={() => { changeLanguage(l.code); setShowLangModal(false); setLangSearch(''); }}
                  className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all ${lang === l.code ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                >
                  <div className="flex items-center space-x-4">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs ${lang === l.code ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>{l.code.toUpperCase()}</div>
                    <div className="text-left">
                      <div className="flex items-center gap-2">
                        <p className="font-bold">{l.name}</p>
                        {!locales[l.code] && (
                          <span className="text-[8px] bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded-md font-black uppercase tracking-tighter flex items-center gap-1">
                            <Sparkles size={8} /> AI
                          </span>
                        )}
                      </div>
                      <p className="text-xs opacity-60">{l.native}</p>
                    </div>
                  </div>
                  {lang === l.code && <Check className="text-emerald-600" size={20} />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <nav className={`hidden md:flex flex-col w-64 bg-emerald-900 text-white fixed h-full shadow-xl overflow-y-auto ${isRTL ? 'right-0' : 'left-0'}`}>
        <div className="p-8 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className={`w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg transition-all ${isVoiceActive ? 'animate-pulse ring-4 ring-emerald-400/30' : ''}`}><Moon className="text-white fill-current" size={24} /></div>
            <h1 className="text-2xl font-bold tracking-tight">Nur</h1>
          </div>
        </div>
        <div className="px-4 mb-6">
          <div className="flex items-center justify-between bg-emerald-800/40 rounded-2xl p-1.5 border border-emerald-700/50">
            <button 
              onClick={() => setIsVoiceActive(!isVoiceActive)} 
              className={`flex-1 flex flex-col items-center py-2.5 rounded-xl transition-all ${isVoiceActive ? 'bg-emerald-500 text-emerald-950 shadow-lg' : 'text-emerald-300 hover:bg-emerald-800/60'}`}
              title={t('nav.voice_activation')}
            >
              {isVoiceActive ? <Mic size={18} className="animate-pulse" /> : <MicOff size={18} />}
              <span className="text-[8px] font-black uppercase mt-1 tracking-tighter">Voice</span>
            </button>
            <button 
              onClick={() => setShowLangModal(true)} 
              className="flex-1 flex flex-col items-center py-2.5 text-emerald-300 hover:bg-emerald-800/60 rounded-xl transition-all"
              title={t('nav.language')}
            >
              <Languages size={18} />
              <span className="text-[8px] font-black uppercase mt-1 tracking-tighter">Lang</span>
            </button>
            <button 
              onClick={() => setActiveSection(AppSection.THEME_CUSTOMIZER)} 
              className="flex-1 flex flex-col items-center py-2.5 text-emerald-300 hover:bg-emerald-800/60 rounded-xl transition-all"
              title={t('nav.theme')}
            >
              {theme === 'light' ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-indigo-400" />}
              <span className="text-[8px] font-black uppercase mt-1 tracking-tighter">Theme</span>
            </button>
            <button 
              onClick={() => setActiveSection(AppSection.SETTINGS)} 
              className={`flex-1 flex flex-col items-center py-2.5 rounded-xl transition-all ${activeSection === AppSection.SETTINGS ? 'bg-emerald-500 text-emerald-950 shadow-lg' : 'text-emerald-300 hover:bg-emerald-800/60'}`}
              title={t('nav.settings')}
            >
              <Settings2 size={18} />
              <span className="text-[8px] font-black uppercase mt-1 tracking-tighter">Set</span>
            </button>
          </div>
        </div>
        <div className="flex-1 px-4 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveSection(item.id)}
              className={`w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg transition-all duration-200 ${activeSection === item.id ? 'bg-emerald-800 text-white shadow-inner' : 'text-emerald-100 hover:bg-emerald-800/50'}`}
            >
              <item.icon size={18} className={activeSection === item.id ? 'text-emerald-400' : 'text-emerald-300'} />
              <span className="font-medium text-sm">{t(`nav.${item.id}`)}</span>
            </button>
          ))}
        </div>
        <div className="p-6 border-t border-emerald-800/50">
          <p className="text-[10px] text-emerald-400 text-center uppercase tracking-widest font-black">{t('nav.version')}</p>
        </div>
      </nav>

      <header className="md:hidden flex items-center justify-between p-4 bg-emerald-900 text-white sticky top-0 z-50">
        <div className="flex items-center space-x-2">
          <div className={`w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center ${isVoiceActive ? 'animate-pulse ring-2 ring-emerald-400' : ''}`}>
            <Moon className="text-white fill-current" size={18} />
          </div>
          <span className="text-xl font-bold">Nur</span>
        </div>
        <div className="flex items-center bg-emerald-800/50 backdrop-blur-md rounded-2xl p-1 border border-emerald-700/50">
          <button 
            onClick={() => setIsVoiceActive(!isVoiceActive)} 
            className={`p-2 rounded-xl transition-all ${isVoiceActive ? 'bg-emerald-500 text-emerald-950 shadow-sm' : 'text-emerald-300 hover:bg-emerald-800'}`}
            title={t('nav.voice_activation')}
          >
            {isVoiceActive ? <Mic size={18} /> : <MicOff size={18} />}
          </button>
          <button 
            onClick={() => setActiveSection(AppSection.THEME_CUSTOMIZER)} 
            className="p-2 text-emerald-300 hover:bg-emerald-800 rounded-xl transition-all"
            title={t('nav.theme')}
          >
            {theme === 'light' ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-indigo-400" />}
          </button>
          <button 
            onClick={() => setShowLangModal(true)} 
            className="p-2 text-emerald-300 hover:bg-emerald-800 rounded-xl transition-all"
            title={t('nav.language')}
          >
            <Languages size={18} />
          </button>
          <button 
            onClick={() => setActiveSection(AppSection.SETTINGS)} 
            className={`p-2 rounded-xl transition-all ${activeSection === AppSection.SETTINGS ? 'bg-emerald-500 text-emerald-950 shadow-sm' : 'text-emerald-300 hover:bg-emerald-800'}`}
            title={t('nav.settings')}
          >
            <Settings2 size={18} />
          </button>
          <div className="w-px h-4 bg-emerald-700/50 mx-1"></div>
          <button 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} 
            className="p-2 text-white hover:bg-emerald-800 rounded-xl transition-all"
          >
            {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-emerald-900 text-white flex flex-col p-8 pt-20 overflow-y-auto animate-in slide-in-from-right duration-300">
          {navItems.map((item) => (
            <button key={item.id} onClick={() => { setActiveSection(item.id); setIsMobileMenuOpen(false); }} className="flex items-center space-x-4 py-4 border-b border-emerald-800 text-lg">
              <item.icon size={24} className="text-emerald-400" />
              <span>{t(`nav.${item.id}`)}</span>
            </button>
          ))}
        </div>
      )}

      <main className={`flex-1 ${isRTL ? 'md:pr-64' : 'md:pl-64'} p-4 md:p-8 lg:p-12 overflow-y-auto pb-20 md:pb-8 transition-colors duration-500`}>
        <div className="max-w-6xl mx-auto">
          {renderSection()}
        </div>
      </main>

      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t dark:border-slate-800 flex justify-around p-2 z-50 transition-colors duration-500">
        {[AppSection.DASHBOARD, AppSection.PRAYER, AppSection.QURAN, AppSection.GROUPS, AppSection.AI].map((sectionId) => {
          const item = ALL_NAV_ITEMS.find(i => i.id === sectionId);
          if (!item) return null;
          return (
            <button key={item.id} onClick={() => setActiveSection(item.id)} className={`flex flex-col items-center p-2 flex-1 ${activeSection === item.id ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`}>
              <item.icon size={20} /><span className="text-[10px] mt-1 font-bold">{t(`nav.${item.id}`)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default App;
