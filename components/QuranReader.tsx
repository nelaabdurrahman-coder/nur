
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, ChevronLeft, ChevronRight, Loader2, List, Bookmark, Play, Pause,
  Trash2, ArrowRight, X, Volume2, VolumeX, Headphones, Gauge, Book, Info,
  Volume1, Volume, Filter, ChevronDown, Clock, Languages, Check, Plus, Minus,
  Palette, Share2, Copy, Repeat1
} from 'lucide-react';
import { Surah, Language, RTL_LANGUAGES } from '../types';
import { GoogleGenAI } from "@google/genai";
import { updateQuranStats } from '../src/services/statsService';

interface QuranReaderProps {
  lang: Language;
  t: (path: string, options?: any) => any;
}

type ViewMode = 'reader';
type ListTab = 'surahs' | 'juz' | 'bookmarks';
type ReaderTheme = 'white' | 'sepia' | 'dark';

interface SavedBookmark {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  ayahText: string;
  page: number;
}

interface Reciter {
  id: string;
  name: string;
  style?: string;
}

const RECITERS: Reciter[] = [
  { id: 'ar.alafasy', name: 'Mishary Rashid Alafasy' },
  { id: 'ar.abdurrahansudais', name: 'Abdurrahim As-Sudais' },
  { id: 'ar.husary', name: 'Mahmoud Khalil Al-Husary' },
  { id: 'ar.minshawi', name: 'Mohamed Siddiq El-Minshawi' },
  { id: 'ar.mahermuaiqly', name: 'Maher Al Muaiqly' },
  { id: 'ar.abdulsamad', name: 'Abdul Basit Abdul Samad' },
  { id: 'ar.hanirifai', name: 'Hani ar-Rifai' },
  { id: 'ar.hudhaify', name: 'Ali Al-Huthaify' },
];

const AUDIO_TRANSLATIONS = [
  { id: 'en.walk', name: 'English', reciter: 'Ibrahim Walk' },
  { id: 'en.itani', name: 'English', reciter: 'Talal Itani' },
  { id: 'fa.hedayatfard', name: 'Persian', reciter: 'Hedayatfar' },
  { id: 'ur.khan', name: 'Urdu', reciter: 'Shamshad Ali Khan' },
  { id: 'fr.leclerc', name: 'French', reciter: 'Youssouf Leclerc' },
  { id: 'id.indonesian', name: 'Indonesian', reciter: 'Bahasa Indonesia' },
];

const TRANSLATION_EDITIONS = [
  { id: 'en.asad', name: 'English', sub: 'Muhammad Asad' },
  { id: 'en.sahih', name: 'English', sub: 'Sahih International' },
  { id: 'id.indonesian', name: 'Indonesian', sub: 'Bahasa Indonesia' },
  { id: 'fr.hamidullah', name: 'French', sub: 'Muhammad Hamidullah' },
  { id: 'tr.diyanet', name: 'Turkish', sub: 'Diyanet Isleri' },
  { id: 'ru.kuliev', name: 'Russian', sub: 'Elmir Kuliev' },
  { id: 'de.aburida', name: 'German', sub: 'Abu Rida' },
  { id: 'es.cortes', name: 'Spanish', sub: 'Julio Cortes' },
  { id: 'zh.jian', name: 'Chinese', sub: 'Ma Jian' },
  { id: 'ur.ahmedali', name: 'Urdu', sub: 'Ahmed Ali' },
  { id: 'bn.bengali', name: 'Bengali', sub: 'Zohurul Hoque' },
  { id: 'hi.hindi', name: 'Hindi', sub: 'Suhel Farooq Khan' }
];

const JUZ_STARTS = [
  { juz: 1, surah: 1, ayah: 1, name: "Al-Fatihah" },
  { juz: 2, surah: 2, ayah: 142, name: "Al-Baqarah" },
  { juz: 3, surah: 2, ayah: 253, name: "Al-Baqarah" },
  { juz: 4, surah: 3, ayah: 93, name: "Ali 'Imran" },
  { juz: 5, surah: 4, ayah: 24, name: "An-Nisa" },
  { juz: 6, surah: 4, ayah: 148, name: "An-Nisa" },
  { juz: 7, surah: 5, ayah: 82, name: "Al-Ma'idah" },
  { juz: 8, surah: 6, ayah: 111, name: "Al-An'am" },
  { juz: 9, surah: 7, ayah: 88, name: "Al-A'raf" },
  { juz: 10, surah: 8, ayah: 41, name: "Al-Anfal" },
  { juz: 11, surah: 9, ayah: 93, name: "At-Tawbah" },
  { juz: 12, surah: 11, ayah: 6, name: "Hud" },
  { juz: 13, surah: 12, ayah: 53, name: "Yusuf" },
  { juz: 14, surah: 15, ayah: 1, name: "Al-Hijr" },
  { juz: 15, surah: 17, ayah: 1, name: "Al-Isra" },
  { juz: 16, surah: 18, ayah: 75, name: "Al-Kahf" },
  { juz: 17, surah: 21, ayah: 1, name: "Al-Anbiya" },
  { juz: 18, surah: 23, ayah: 1, name: "Al-Mu'minun" },
  { juz: 19, surah: 25, ayah: 21, name: "Al-Furqan" },
  { juz: 20, surah: 27, ayah: 56, name: "An-Naml" },
  { juz: 21, surah: 29, ayah: 46, name: "Al-'Ankabut" },
  { juz: 22, surah: 33, ayah: 31, name: "Al-Ahzab" },
  { juz: 23, surah: 36, ayah: 28, name: "Ya-Sin" },
  { juz: 24, surah: 39, ayah: 32, name: "Az-Zumar" },
  { juz: 25, surah: 41, ayah: 47, name: "Fussilat" },
  { juz: 26, surah: 46, ayah: 1, name: "Al-Ahqaf" },
  { juz: 27, surah: 51, ayah: 31, name: "Adh-Dhariyat" },
  { juz: 28, surah: 58, ayah: 1, name: "Al-Mujadila" },
  { juz: 29, surah: 67, ayah: 1, name: "Al-Mulk" },
  { juz: 30, surah: 78, ayah: 1, name: "An-Naba" },
];

const QuranReader: React.FC<QuranReaderProps> = ({ lang, t }) => {
  const [viewMode, setViewMode] = useState<ViewMode | 'list'>('list');
  const [activeTab, setActiveTab] = useState<ListTab>('surahs');
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [translatedSurahNames, setTranslatedSurahNames] = useState<Record<number, string>>(() => {
    const saved = localStorage.getItem(`surah_names_${lang}`);
    return saved ? JSON.parse(saved) : {};
  });
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [direction, setDirection] = useState(0);
  const [ayahs, setAyahs] = useState<any[]>([]);
  const [translations, setTranslations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [revelationFilter, setRevelationFilter] = useState<'all' | 'Meccan' | 'Medinan'>('all');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>(() => {
    const saved = localStorage.getItem('nur_bookmarks');
    return saved ? JSON.parse(saved) : [];
  });
  const [lastRead, setLastRead] = useState<{page: number, surah: string} | null>(() => {
    const saved = localStorage.getItem('nur_last_read');
    return saved ? JSON.parse(saved) : null;
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>(() => {
    const saved = localStorage.getItem('nur_reader_theme');
    return (saved as ReaderTheme) || 'white';
  });
  const [selectedReciter, setSelectedReciter] = useState<Reciter>(() => {
    const saved = localStorage.getItem('nur_selected_reciter');
    if (saved) {
      const parsed = JSON.parse(saved);
      return RECITERS.find(r => r.id === parsed.id) || RECITERS[0];
    }
    return RECITERS[0];
  });
  const [translationEdition, setTranslationEdition] = useState<string>(() => {
    const saved = localStorage.getItem('nur_translation_edition');
    if (saved) return saved;
    const map: Record<string, string> = {
      'en': 'en.asad', 'ar': 'ar.jalalayn', 'sq': 'sq.ahmeti', 'zh': 'zh.jian', 'tr': 'tr.diyanet', 'fr': 'fr.hamidullah', 'id': 'id.indonesian'
    };
    return map[lang] || 'en.asad';
  });
  const [isTranslationModalOpen, setIsTranslationModalOpen] = useState(false);
  const [isReciterModalOpen, setIsReciterModalOpen] = useState(false);
  const [isJuzModalOpen, setIsJuzModalOpen] = useState(false);
  const [repeatAyah, setRepeatAyah] = useState<boolean>(() => {
    return localStorage.getItem('nur_repeat_ayah') === 'true';
  });
  const [selectedAudioTranslation, setSelectedAudioTranslation] = useState<string | null>(() => {
    return localStorage.getItem('nur_audio_translation');
  });
  const [enableTranslationAudio, setEnableTranslationAudio] = useState<boolean>(() => {
    return localStorage.getItem('nur_enable_translation_audio') === 'true';
  });
  const [autoAdvanceSurah, setAutoAdvanceSurah] = useState<boolean>(() => {
    return localStorage.getItem('nur_auto_advance_surah') === 'true';
  });
  const [pendingPlay, setPendingPlay] = useState(false);
  const [isTranslationPlaying, setIsTranslationPlaying] = useState(false);
  const [useAiTranslation, setUseAiTranslation] = useState<boolean>(() => {
    return localStorage.getItem('nur_use_ai_translation') === 'true';
  });
  const [aiTranslations, setAiTranslations] = useState<Record<number, string>>(() => {
    const saved = localStorage.getItem(`nur_ai_translations_${lang}`);
    return saved ? JSON.parse(saved) : {};
  });
  const [isAiTranslating, setIsAiTranslating] = useState(false);
  const [translatingAyahId, setTranslatingAyahId] = useState<number | null>(null);
  const [contextMenuAyah, setContextMenuAyah] = useState<{ayah: any, group: any} | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<number | null>(null);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [isMemorizationMode, setIsMemorizationMode] = useState(false);
  const [hoveredWordIndex, setHoveredWordIndex] = useState<{ayah: number, word: number} | null>(null);
  
  useEffect(() => {
    localStorage.setItem('nur_reader_theme', readerTheme);
  }, [readerTheme]);

  const theme = useMemo(() => {
    switch (readerTheme) {
      case 'sepia':
        return {
          bg: 'bg-[#f4ecd8]',
          text: 'text-[#5b4636]',
          subtext: 'text-[#8c7a6b]',
          border: 'border-[#e6dec9]',
          accent: 'text-[#a67c52]',
          hover: 'hover:bg-[#ede4cd]',
          active: 'bg-[#a67c52]/10',
          ayahHover: 'hover:bg-[#ede4cd]',
          ayahActive: 'bg-[#a67c52]/10',
          toolbar: 'bg-[#f4ecd8]/95 border-[#e6dec9]',
          footer: 'bg-[#f4ecd8]/95 border-[#e6dec9]',
          card: 'bg-[#f4ecd8] border-[#e6dec9]',
          icon: 'text-[#5b4636]',
          iconHover: 'hover:bg-[#ede4cd]'
        };
      case 'dark':
        return {
          bg: 'bg-[#1a1a1a]',
          text: 'text-[#e0e0e0]',
          subtext: 'text-[#a0a0a0]',
          border: 'border-[#333333]',
          accent: 'text-emerald-500',
          hover: 'hover:bg-[#2a2a2a]',
          active: 'bg-emerald-500/20',
          ayahHover: 'hover:bg-[#2a2a2a]',
          ayahActive: 'bg-emerald-500/20',
          toolbar: 'bg-[#1a1a1a]/95 border-[#333333]',
          footer: 'bg-[#1a1a1a]/95 border-[#333333]',
          card: 'bg-[#1a1a1a] border-[#333333]',
          icon: 'text-[#e0e0e0]',
          iconHover: 'hover:bg-[#2a2a2a]'
        };
      default:
        return {
          bg: 'bg-white dark:bg-slate-950',
          text: 'text-slate-900 dark:text-white',
          subtext: 'text-slate-500 dark:text-slate-400',
          border: 'border-slate-100 dark:border-slate-800',
          accent: 'text-emerald-600',
          hover: 'hover:bg-slate-50 dark:hover:bg-slate-900',
          active: 'bg-emerald-500/10',
          ayahHover: 'hover:bg-slate-50 dark:hover:bg-slate-900',
          ayahActive: 'bg-emerald-500/10',
          toolbar: 'bg-white/95 dark:bg-slate-950/95 border-slate-50 dark:border-slate-900',
          footer: 'bg-white/95 dark:bg-slate-950/95 border-slate-50 dark:border-slate-900',
          card: 'bg-white dark:bg-slate-950 border-slate-100 dark:border-slate-800',
          icon: 'text-slate-500 dark:text-slate-400',
          iconHover: 'hover:bg-slate-100 dark:hover:bg-slate-900'
        };
    }
  }, [readerTheme]);

  // Navigation Logic
  const paginate = (newDirection: number) => {
    if (loading) return;
    const nextPage = currentPage + newDirection;
    if (nextPage < 1 || nextPage > 604) return;
    setDirection(newDirection);
    setCurrentPage(nextPage);
  };

  const goToPage = (page: number) => {
    if (page === currentPage) return;
    setDirection(page > currentPage ? 1 : -1);
    setCurrentPage(page);
  };

  const toggleBookmark = (ayah: any, surahName: string, surahNumber: number) => {
    const finalSurahName = translatedSurahNames[surahNumber] || surahName;
    setBookmarks(prev => {
      const isBookmarked = prev.some(b => b.surahNumber === surahNumber && b.ayahNumber === ayah.numberInSurah);
      if (isBookmarked) {
        return prev.filter(b => !(b.surahNumber === surahNumber && b.ayahNumber === ayah.numberInSurah));
      } else {
        const newBookmark: SavedBookmark = {
          surahNumber,
          surahName: finalSurahName,
          ayahNumber: ayah.numberInSurah,
          ayahText: ayah.text,
          page: currentPage
        };
        return [...prev, newBookmark];
      }
    });
  };

  const pageVariants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 200 : -200,
      rotateY: direction > 0 ? -30 : 30,
      opacity: 0,
      scale: 0.95,
    }),
    center: {
      zIndex: 1,
      x: 0,
      rotateY: 0,
      opacity: 1,
      scale: 1,
    },
    exit: (direction: number) => ({
      zIndex: 0,
      x: direction < 0 ? 200 : -200,
      rotateY: direction < 0 ? -30 : 30,
      opacity: 0,
      scale: 0.95,
    })
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (viewMode !== 'reader') return;
      // In RTL context, ArrowLeft is usually "Next" for Mushaf, but we'll support both based on standard UX
      if (e.key === 'ArrowRight') {
        paginate(1);
      } else if (e.key === 'ArrowLeft') {
        paginate(-1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, currentPage, loading]);

  // Audio State
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentPlayingAyah, setCurrentPlayingAyah] = useState<number | null>(null);
  const [isPageMode, setIsPageMode] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(() => {
    const saved = localStorage.getItem('nur_playback_rate');
    return saved ? parseFloat(saved) : 1;
  });
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const progressIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    localStorage.setItem('nur_playback_rate', playbackRate.toString());
  }, [playbackRate]);

  const copyAyahWithTranslation = (ayah: any, translation: any, surahEn: string, surahNumber?: number) => {
    const surahName = (surahNumber && translatedSurahNames[surahNumber]) || surahEn;
    const text = `${ayah.text}\n\n${translation?.text || ''}\n\n[Quran ${surahName} ${ayah.numberInSurah}]`;
    navigator.clipboard.writeText(text).then(() => {
      setCopyFeedback(ayah.number);
      setTimeout(() => setCopyFeedback(null), 2000);
    });
  };

  const shareAyah = async (ayah: any, translation: any, surahEn: string, surahNumber?: number) => {
    const surahName = (surahNumber && translatedSurahNames[surahNumber]) || surahEn;
    const text = `${ayah.text}\n\n${translation?.text || ''}\n\n[Quran ${surahName} ${ayah.numberInSurah}]`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Quran ${surahName} ${ayah.numberInSurah}`,
          text: text,
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') console.error('Error sharing:', err);
      }
    } else {
      copyAyahWithTranslation(ayah, translation, surahEn, surahNumber);
    }
  };

  useEffect(() => {
    const translateSurahs = async () => {
      if (lang === 'en' || lang === 'ar' || !surahs.length || !process.env.GEMINI_API_KEY) return;
      
      const cacheKey = `surah_names_${lang}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        setTranslatedSurahNames(JSON.parse(cached));
        return;
      }

      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
        // Translate in chunks of 30 to avoid prompt size limits or timeouts
        const chunks = [];
        for (let i = 0; i < surahs.length; i += 30) {
          chunks.push(surahs.slice(i, i + 30));
        }

        let allTranslations = {};
        for (const chunk of chunks) {
          const prompt = `Translate the following Quran Surah meanings from English to ${lang}. 
          Return a JSON object where keys are the surah numbers and values are the translated meanings.
          Surahs:
          ${chunk.map(s => `${s.number}: ${s.englishNameTranslation}`).join('\n')}
          `;

          const response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: prompt,
            config: { responseMimeType: 'application/json' }
          });

          const results = JSON.parse(response.text || '{}');
          allTranslations = { ...allTranslations, ...results };
        }

        setTranslatedSurahNames(allTranslations);
        localStorage.setItem(cacheKey, JSON.stringify(allTranslations));
      } catch (err) {
        console.error('Surah translation error:', err);
      }
    };

    translateSurahs();
  }, [surahs, lang]);

  const isRTL = RTL_LANGUAGES.includes(lang);

  useEffect(() => {
    fetch('https://api.alquran.cloud/v1/surah')
      .then(res => res.json())
      .then(data => {
        setSurahs(data.data);
        setLoading(false);
      });

    return () => {
      stopAudio();
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('nur_bookmarks', JSON.stringify(bookmarks));
  }, [bookmarks]);

  useEffect(() => {
    localStorage.setItem('nur_selected_reciter', JSON.stringify(selectedReciter));
  }, [selectedReciter]);

  useEffect(() => {
    localStorage.setItem('nur_translation_edition', translationEdition);
  }, [translationEdition]);

  useEffect(() => {
    if (selectedAudioTranslation) localStorage.setItem('nur_audio_translation', selectedAudioTranslation);
    else localStorage.removeItem('nur_audio_translation');
  }, [selectedAudioTranslation]);

  useEffect(() => {
    localStorage.setItem('nur_enable_translation_audio', enableTranslationAudio.toString());
  }, [enableTranslationAudio]);

  useEffect(() => {
    localStorage.setItem('nur_auto_advance_surah', autoAdvanceSurah.toString());
  }, [autoAdvanceSurah]);

  useEffect(() => {
    localStorage.setItem('nur_use_ai_translation', useAiTranslation.toString());
    if (useAiTranslation && viewMode === 'reader') {
      translatePage(ayahs);
    }
  }, [useAiTranslation]);

  useEffect(() => {
    localStorage.setItem(`nur_ai_translations_${lang}`, JSON.stringify(aiTranslations));
  }, [aiTranslations, lang]);

  useEffect(() => {
    localStorage.setItem('nur_repeat_ayah', repeatAyah.toString());
  }, [repeatAyah]);

  useEffect(() => {
    if (viewMode === 'reader') fetchPageContent(currentPage);
  }, [currentPage, viewMode, lang, translationEdition]);

  useEffect(() => {
    if (pendingPlay && !loading && ayahs.length > 0) {
      setPendingPlay(false);
      setTimeout(() => togglePlayAyah(ayahs[0].number, true, false), 500);
    }
  }, [loading, ayahs, pendingPlay]);

  const fetchPageContent = async (page: number) => {
    setLoading(true);
    try {
      const [arRes, transRes] = await Promise.all([
        fetch(`https://api.alquran.cloud/v1/page/${page}/quran-uthmani`),
        fetch(`https://api.alquran.cloud/v1/page/${page}/${translationEdition}`)
      ]);
      const arData = await arRes.json();
      const transData = await transRes.json();
      setAyahs(arData.data.ayahs);
      setTranslations(transData.data.ayahs);
      
      if (useAiTranslation) {
        translatePage(arData.data.ayahs);
      }
    } catch (e) { console.error(e); } 
    finally { setLoading(false); }
  };

  const translatePage = async (pageAyahs: any[]) => {
    if (!pageAyahs.length) return;
    
    const untranslated = pageAyahs.filter(a => !aiTranslations[a.number]);
    if (untranslated.length === 0) return;

    setIsAiTranslating(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const model = "gemini-3.1-flash-lite-preview";
      
      const prompt = `Translate the following Quranic verses into ${lang} language. 
      Provide the translation in a clear, respectful manner.
      Return the result as a JSON object where the keys are the verse numbers and the values are the translations.
      Verses:
      ${untranslated.map(a => `[${a.number}] ${a.text}`).join('\n')}`;

      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });

      const result = JSON.parse(response.text || '{}');
      setAiTranslations(prev => ({ ...prev, ...result }));
    } catch (e) {
      console.error("AI Translation Error:", e);
    } finally {
      setIsAiTranslating(false);
    }
  };

  const translateSingleAyah = async (ayah: any) => {
    if (aiTranslations[ayah.number]) {
      setShowTranslation(true);
      return;
    }

    setTranslatingAyahId(ayah.number);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      const model = "gemini-3.1-flash-lite-preview";
      
      const prompt = `Translate the following Quranic verse into ${lang} language. 
      Provide a clear, respectful, and accurate translation of its meaning.
      Verse: ${ayah.text}
      Return only the translated text.`;

      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });

      const result = response.text?.trim() || '';
      if (result) {
        setAiTranslations(prev => ({ ...prev, [ayah.number]: result }));
        setShowTranslation(true);
      }
    } catch (e) {
      console.error("Single Ayah AI Translation Error:", e);
    } finally {
      setTranslatingAyahId(null);
    }
  };

  const handleSurahClick = (surah: Surah) => {
    fetch(`https://api.alquran.cloud/v1/surah/${surah.number}`)
      .then(res => res.json())
      .then(data => {
        goToPage(data.data.ayahs[0].page);
        setViewMode('reader');
      });
  };

  const goToSurah = (surahNumber: number) => {
    if (surahNumber < 1 || surahNumber > 114) return;
    const surah = surahs.find(s => s.number === surahNumber);
    if (surah) {
      handleSurahClick(surah);
    }
  };

  const groupedAyahs = useMemo(() => {
    const groups: any[] = [];
    ayahs.forEach(ayah => {
      const lastGroup = groups[groups.length - 1];
      if (!lastGroup || lastGroup.surahNumber !== ayah.surah?.number) {
        groups.push({
          surahName: ayah.surah.name,
          surahEn: ayah.surah.englishName,
          surahEnTranslation: ayah.surah.englishNameTranslation,
          surahNumber: ayah.surah.number,
          revelationType: ayah.surah.revelationType,
          numberOfAyahs: ayah.surah.numberOfAyahs,
          ayahs: [ayah]
        });
      } else {
        lastGroup.ayahs.push(ayah);
      }
    });
    return groups;
  }, [ayahs]);

  useEffect(() => {
    if (viewMode === 'reader' && groupedAyahs.length > 0) {
      const surahName = translatedSurahNames[groupedAyahs[0].surahNumber] || groupedAyahs[0].surahEn;
      const lastReadData = { page: currentPage, surah: surahName };
      setLastRead(lastReadData);
      localStorage.setItem('nur_last_read', JSON.stringify(lastReadData));
      
      // Update stats in Firestore
      updateQuranStats(1);
    }
  }, [currentPage, viewMode, groupedAyahs, translatedSurahNames]);

  // Audio Logic
  const startProgressTracking = () => {
    if (progressIntervalRef.current) window.clearInterval(progressIntervalRef.current);
    progressIntervalRef.current = window.setInterval(() => {
      if (audioRef.current) {
        setCurrentTime(audioRef.current.currentTime);
      }
    }, 100);
  };

  const stopProgressTracking = () => {
    if (progressIntervalRef.current) {
      window.clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  };

  const togglePlayAyah = (ayahNumber: number, forcePageMode = false, playTranslation = false) => {
    if (currentPlayingAyah === ayahNumber && isPlaying && isTranslationPlaying === playTranslation) {
      audioRef.current?.pause();
      setIsPlaying(false);
      stopProgressTracking();
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
      stopProgressTracking();
    }

    const edition = playTranslation ? selectedAudioTranslation : selectedReciter.id;
    if (!edition) {
      // If translation is requested but not selected, just skip or play Arabic
      if (playTranslation) {
        handleAyahEnded(ayahNumber, forcePageMode, true);
        return;
      }
    }

    const audioUrl = `https://cdn.islamic.network/quran/audio/128/${edition}/${ayahNumber}.mp3`;
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    audio.playbackRate = playbackRate;
    audio.muted = isMuted;
    audio.volume = volume;
    setCurrentPlayingAyah(ayahNumber);
    setIsTranslationPlaying(playTranslation);
    setIsPageMode(forcePageMode || isPageMode);
    
    audio.addEventListener('loadedmetadata', () => {
      setDuration(audio.duration);
    });

    audio.onended = () => {
      handleAyahEnded(ayahNumber, forcePageMode, playTranslation);
    };

    audio.onerror = () => {
      stopProgressTracking();
      setIsPlaying(false);
      setCurrentPlayingAyah(null);
      setIsTranslationPlaying(false);
    };

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch(error => {
        if (error.name === 'AbortError') {
          // Interrupted by a call to pause()
        } else {
          console.error("Playback error:", error);
          setIsPlaying(false);
          setCurrentPlayingAyah(null);
          setIsTranslationPlaying(false);
        }
      });
    }
    setIsPlaying(true);
    startProgressTracking();
  };

  const handleAyahEnded = (ayahNumber: number, forcePageMode: boolean, wasTranslation: boolean) => {
    stopProgressTracking();
    
    // Sequence: Arabic -> Translation -> Next Ayah
    if (!wasTranslation && enableTranslationAudio && selectedAudioTranslation) {
      // Play translation after Arabic
      setTimeout(() => togglePlayAyah(ayahNumber, forcePageMode, true), 200);
    } else if (repeatAyah) {
      // If repeat is on, restart the sequence for the same ayah
      setTimeout(() => togglePlayAyah(ayahNumber, forcePageMode, false), 200);
    } else if (forcePageMode || isPageMode) {
      // Move to next ayah
      const currentIndex = ayahs.findIndex(a => a.number === ayahNumber);
      if (currentIndex !== -1 && currentIndex < ayahs.length - 1) {
        setTimeout(() => togglePlayAyah(ayahs[currentIndex + 1].number, true, false), 100);
      } else {
        // End of page
        if (autoAdvanceSurah) {
          const currentAyah = ayahs.find(a => a.number === ayahNumber);
          if (currentAyah && currentAyah.numberInSurah === currentAyah.surah.numberOfAyahs) {
            // End of Surah, go to next Surah
            if (currentAyah.surah.number < 114) {
              setTimeout(() => {
                goToSurah(currentAyah.surah.number + 1);
                setPendingPlay(true);
              }, 500);
              return;
            }
          } else if (currentPage < 604) {
            // Not end of Surah, but end of page, go to next page
            paginate(1);
            setPendingPlay(true);
            return;
          }
        }
        
        setIsPlaying(false);
        setCurrentPlayingAyah(null);
        setIsPageMode(false);
        setIsTranslationPlaying(false);
      }
    } else {
      setIsPlaying(false);
      setCurrentPlayingAyah(null);
      setIsTranslationPlaying(false);
    }
  };

  const skipNext = () => {
    if (currentPlayingAyah === null) return;
    const currentIndex = ayahs.findIndex(a => a.number === currentPlayingAyah);
    if (currentIndex !== -1 && currentIndex < ayahs.length - 1) {
      togglePlayAyah(ayahs[currentIndex + 1].number, isPageMode, false);
    }
  };

  const skipPrev = () => {
    if (currentPlayingAyah === null) return;
    const currentIndex = ayahs.findIndex(a => a.number === currentPlayingAyah);
    if (currentIndex !== -1 && currentIndex > 0) {
      togglePlayAyah(ayahs[currentIndex - 1].number, isPageMode, false);
    }
  };

  const playEntirePage = () => {
    if (ayahs.length > 0) {
      togglePlayAyah(ayahs[0].number, true);
    }
  };

  const toggleListenPage = () => {
    if (isPlaying) {
      stopAudio();
    } else {
      playEntirePage();
    }
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    stopProgressTracking();
    setIsPlaying(false);
    setCurrentPlayingAyah(null);
    setIsPageMode(false);
    setCurrentTime(0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (audioRef.current) {
      audioRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (audioRef.current) {
      audioRef.current.volume = val;
    }
    if (val > 0 && isMuted) {
      setIsMuted(false);
      if (audioRef.current) audioRef.current.muted = false;
    } else if (val === 0 && !isMuted) {
      setIsMuted(true);
      if (audioRef.current) audioRef.current.muted = true;
    }
  };

  const adjustPlaybackRate = (delta: number) => {
    setPlaybackRate(prev => {
      const nextRate = Math.max(0.5, Math.min(2, prev + delta));
      if (audioRef.current) {
        audioRef.current.playbackRate = nextRate;
      }
      return nextRate;
    });
  };

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (audioRef.current) {
      audioRef.current.muted = nextMuted;
    }
  };

  const formatTime = (time: number) => {
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getVolumeIcon = () => {
    if (isMuted || volume === 0) return <VolumeX size={20} />;
    if (volume < 0.3) return <Volume size={20} />;
    if (volume < 0.7) return <Volume1 size={20} />;
    return <Volume2 size={20} />;
  };

  const filteredSurahs = useMemo(() => {
    return surahs.filter(s => {
      const translatedName = translatedSurahNames[s.number] || '';
      const matchesName = s.englishName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          s.name.includes(searchQuery) ||
                          s.number.toString() === searchQuery ||
                          s.englishNameTranslation.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          translatedName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRevelation = revelationFilter === 'all' || s.revelationType === revelationFilter;
      return matchesName && matchesRevelation;
    });
  }, [surahs, searchQuery, revelationFilter, translatedSurahNames]);

  const filteredJuz = useMemo(() => {
    if (!searchQuery) return JUZ_STARTS;
    const query = searchQuery.toLowerCase();
    return JUZ_STARTS.filter(j => 
      j.juz.toString() === query || 
      j.name.toLowerCase().includes(query) ||
      `juz ${j.juz}`.includes(query) ||
      `juz' ${j.juz}`.includes(query)
    );
  }, [searchQuery]);

  return (
    <div className={`max-w-7xl mx-auto ${isRTL ? 'text-right' : 'text-left'}`}>
      {viewMode === 'list' ? (
        <div className="space-y-6 pb-20">
          {/* App-like Header */}
          <div className="bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 sticky top-0 z-30 px-4 pt-6">
            <div className="flex flex-col gap-4 mb-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Quran</h2>
                <div className="flex items-center gap-2">
                  <button className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
                    <Info size={20} />
                  </button>
                </div>
              </div>
              
              <div className="relative group">
                <Search className={`absolute ${isRTL ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors`} size={18} />
                <input 
                  type="text" 
                  placeholder="Search Surah name, number or Juz..." 
                  className={`w-full ${isRTL ? 'pr-12 pl-4' : 'pl-12 pr-4'} py-3 bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-slate-900 dark:text-white shadow-sm`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button 
                    onClick={() => setSearchQuery('')}
                    className={`absolute ${isRTL ? 'left-4' : 'right-4'} top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200`}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-50 dark:border-slate-800">
              {[
                { id: 'surahs', label: 'SURAHS' },
                { id: 'juz', label: 'JUZ\'' },
                { id: 'bookmarks', label: 'BOOKMARKS' }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as ListTab)}
                  className={`flex-1 py-4 text-xs font-black tracking-widest transition-all relative ${activeTab === tab.id ? 'text-emerald-600' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  {tab.label}
                  {activeTab === tab.id && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-600 rounded-t-full"></div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* List Content */}
          <div className="px-2">
            {activeTab === 'surahs' && (
              <div className="space-y-6">
                {searchQuery && filteredJuz.length > 0 && filteredJuz.length < 5 && (
                  <div className="space-y-4">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-600 px-4">Juz Results</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-2">
                       {filteredJuz.map(item => (
                         <button 
                           key={item.juz}
                           onClick={() => {
                             stopAudio();
                             fetch(`https://api.alquran.cloud/v1/juz/${item.juz}/quran-uthmani`)
                               .then(res => res.json())
                               .then(data => {
                                 goToPage(data.data.ayahs[0].page);
                                 setViewMode('reader');
                               });
                           }}
                           className="flex items-center p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-800/50 hover:bg-emerald-100 transition-all group"
                         >
                           <div className="w-10 h-10 bg-emerald-600 text-white rounded-xl flex items-center justify-center font-black text-sm">
                             {item.juz}
                           </div>
                           <div className="flex-1 px-4 text-left">
                             <h3 className="font-bold text-slate-800 dark:text-white text-sm">Juz' {item.juz}</h3>
                             <p className="text-[8px] text-slate-400 font-black uppercase tracking-widest">{item.name}</p>
                           </div>
                           <ArrowRight size={14} className="text-emerald-600" />
                         </button>
                       ))}
                    </div>
                  </div>
                )}

                <div className="divide-y divide-slate-50 dark:divide-slate-800/50">
                  {filteredSurahs.map((surah) => (
                    <button 
                      key={surah.number} 
                      onClick={() => handleSurahClick(surah)} 
                      className="w-full flex items-center py-5 px-4 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-all group"
                    >
                      <div className="w-10 h-10 flex items-center justify-center relative shrink-0">
                        <div className="absolute inset-0 border border-slate-200 dark:border-slate-700 rotate-45 rounded-lg group-hover:border-emerald-500/50 transition-colors"></div>
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 z-10">{surah.number}</span>
                      </div>
                      <div className={`flex-1 px-6 ${isRTL ? 'text-right' : 'text-left'}`}>
                        <h3 className="font-bold text-slate-800 dark:text-white text-lg">
                          {translatedSurahNames[surah.number] || surah.englishName}
                        </h3>
                        <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">
                          {surah.englishName !== (translatedSurahNames[surah.number] || surah.englishName) && `${surah.englishName} • `}
                          {surah.revelationType} • {surah.numberOfAyahs} Ayahs
                        </p>
                      </div>
                      <p className="font-quran text-3xl text-slate-900 dark:text-emerald-300">{surah.name}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'juz' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
                {filteredJuz.map(item => (
                  <button 
                    key={item.juz}
                    onClick={() => {
                      fetch(`https://api.alquran.cloud/v1/juz/${item.juz}/quran-uthmani`)
                        .then(res => res.json())
                        .then(data => {
                          goToPage(data.data.ayahs[0].page);
                          setViewMode('reader');
                        });
                    }}
                    className="flex items-center p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm hover:border-emerald-500/50 transition-all group"
                  >
                    <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/30 rounded-2xl flex items-center justify-center font-black text-emerald-600 dark:text-emerald-400 text-lg group-hover:bg-emerald-600 group-hover:text-white transition-all">
                      {item.juz}
                    </div>
                    <div className="flex-1 px-5 text-left">
                      <h3 className="font-bold text-slate-800 dark:text-white">Juz' {item.juz}</h3>
                      <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-0.5">
                        Starts with {item.name}
                      </p>
                    </div>
                    <ArrowRight size={18} className="text-slate-300 group-hover:text-emerald-600 transition-colors" />
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'bookmarks' && (
              <div className="space-y-8 pt-4">
                {/* Last Read Section */}
                {lastRead && (
                  <div className="space-y-4">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 px-4">Recent</p>
                    <button 
                      onClick={() => {
                        goToPage(lastRead.page);
                        setViewMode('reader');
                      }}
                      className="w-full flex items-center p-6 bg-emerald-50 dark:bg-emerald-900/20 rounded-[2rem] border border-emerald-100 dark:border-emerald-800/50 transition-all hover:bg-emerald-100 dark:hover:bg-emerald-900/30"
                    >
                      <div className="w-12 h-12 bg-white dark:bg-slate-800 rounded-2xl flex items-center justify-center text-emerald-600 shadow-sm">
                        <Clock size={24} />
                      </div>
                      <div className="flex-1 px-6 text-left">
                        <h3 className="font-bold text-slate-800 dark:text-white">Page {lastRead.page}</h3>
                        <p className="text-xs text-slate-500">
                          {surahs.find(s => s.englishName === lastRead.surah)?.number ? 
                            (translatedSurahNames[surahs.find(s => s.englishName === lastRead.surah)!.number] || lastRead.surah) : 
                            lastRead.surah}
                        </p>
                      </div>
                      <ArrowRight size={20} className="text-emerald-600" />
                    </button>
                  </div>
                )}

                {/* Bookmarks Section */}
                <div className="space-y-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 px-4">Bookmarks</p>
                  {bookmarks.length > 0 ? bookmarks.map((b, idx) => (
                    <div key={idx} className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4 group hover:border-emerald-200 transition-all">
                      <div className="flex justify-between items-center">
                        <div className="px-4 py-1 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full text-[10px] font-black uppercase tracking-widest">
                          {translatedSurahNames[b.surahNumber] || b.surahName} : {b.ayahNumber}
                        </div>
                        <button 
                          onClick={() => setBookmarks(prev => prev.filter(item => !(item.surahNumber === b.surahNumber && item.ayahNumber === b.ayahNumber)))}
                          className="p-2 text-slate-200 hover:text-rose-500 transition-colors"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                      <div className="text-right font-quran text-xl text-slate-800 dark:text-white leading-relaxed" dir="rtl">{b.ayahText}</div>
                      <button 
                        onClick={() => {
                          goToPage(b.page);
                          setViewMode('reader');
                        }}
                        className="w-full py-3 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 hover:text-white transition-all flex items-center justify-center space-x-2"
                      >
                        <span>Go to Page {b.page}</span>
                        <ArrowRight size={14} />
                      </button>
                    </div>
                  )) : (
                    <div className="py-20 flex flex-col items-center justify-center text-slate-400 text-center">
                      <Bookmark size={48} className="mb-4 opacity-10" />
                      <p className="text-sm font-medium">No bookmarks saved yet.</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : viewMode === 'reader' ? (
        <div className={`animate-in fade-in duration-700 max-w-5xl mx-auto ${isFullscreen ? `fixed inset-0 z-[100] ${theme.bg} max-w-none m-0 p-0 overflow-hidden` : 'pb-32 space-y-6'}`}>
          
          {/* Main Mushaf Page Container */}
          <div className={`relative group/mushaf h-full flex flex-col ${isFullscreen ? '' : 'min-h-[90vh]'}`}>
            <div 
              onClick={() => setShowControls(!showControls)}
              className={`${theme.bg} overflow-hidden flex flex-col relative transition-all duration-700 flex-1 ${isFullscreen ? 'rounded-none border-none' : `rounded-xl md:rounded-[2rem] shadow-2xl border ${theme.border}`}`}
            >
              
              {/* Reader Toolbar - Toggleable */}
              <div className={`px-8 py-6 flex items-center justify-between ${theme.icon} text-sm md:text-base border-b ${theme.toolbar} backdrop-blur-md absolute top-0 left-0 right-0 z-40 transition-transform duration-300 ${showControls ? 'translate-y-0' : '-translate-y-full'}`}>
                <div className="w-1/3 text-left font-medium flex items-center gap-4">
                  <button 
                    onClick={(e) => { e.stopPropagation(); stopAudio(); setViewMode('list'); setIsFullscreen(false); }} 
                    className={`p-2 ${theme.iconHover} rounded-full transition-colors`}
                  >
                    <ChevronLeft size={24} />
                  </button>
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={(e) => { e.stopPropagation(); goToSurah((groupedAyahs[0]?.surahNumber || 1) - 1); }} 
                      disabled={!groupedAyahs[0] || groupedAyahs[0].surahNumber <= 1}
                      className={`p-1 ${theme.iconHover} rounded-full disabled:opacity-20 transition-opacity`}
                      title="Previous Surah"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <span className="truncate max-w-[100px] md:max-w-none">{translatedSurahNames[groupedAyahs[0]?.surahNumber] || groupedAyahs[0]?.surahEn}</span>
                    <button 
                      onClick={(e) => { e.stopPropagation(); goToSurah((groupedAyahs[0]?.surahNumber || 1) + 1); }} 
                      disabled={!groupedAyahs[0] || groupedAyahs[0].surahNumber >= 114}
                      className={`p-1 ${theme.iconHover} rounded-full disabled:opacity-20 transition-opacity`}
                      title="Next Surah"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
                <div className="w-1/3 text-center font-medium">
                  <button 
                    onClick={(e) => { e.stopPropagation(); setIsJuzModalOpen(true); }}
                    className={`px-4 py-1.5 ${readerTheme === 'white' ? 'bg-slate-100 dark:bg-slate-900' : theme.hover} rounded-full hover:bg-emerald-600 hover:text-white transition-all flex items-center gap-2 mx-auto`}
                  >
                    <span>Juz {ayahs[0]?.juz}</span>
                    <ChevronDown size={14} />
                  </button>
                </div>
                <div className="w-1/3 text-right font-medium flex items-center justify-end gap-4">
                  <div className="hidden sm:flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full border border-current flex items-center justify-center overflow-hidden">
                      <div className="w-1/2 h-full bg-current"></div>
                    </div>
                    Hizb {Math.ceil((ayahs[0]?.hizbQuarter || 1) / 4)}
                  </div>
                  
                  <div className="relative group/themes">
                    <button 
                      onClick={(e) => { e.stopPropagation(); }} 
                      className={`p-2 ${theme.iconHover} rounded-full transition-colors`}
                    >
                      <Palette size={20} />
                    </button>
                    <div className={`absolute top-full right-0 mt-2 p-2 ${theme.card} shadow-xl rounded-xl border opacity-0 group-hover/themes:opacity-100 transition-all pointer-events-none group-hover/themes:pointer-events-auto flex gap-2 z-[60]`}>
                      {(['white', 'sepia', 'dark'] as ReaderTheme[]).map(t => (
                        <button
                          key={t}
                          onClick={(e) => { e.stopPropagation(); setReaderTheme(t); }}
                          className={`w-8 h-8 rounded-full border-2 transition-all ${readerTheme === t ? 'border-emerald-500 scale-110' : 'border-transparent hover:scale-105'} ${
                            t === 'white' ? 'bg-white' : t === 'sepia' ? 'bg-[#f4ecd8]' : 'bg-[#1a1a1a]'
                          }`}
                          title={t.charAt(0).toUpperCase() + t.slice(1)}
                        />
                      ))}
                    </div>
                  </div>

                  <button 
                    onClick={(e) => { e.stopPropagation(); setIsFullscreen(!isFullscreen); }} 
                    className={`p-2 ${theme.iconHover} rounded-full transition-colors`}
                  >
                    <Gauge size={20} />
                  </button>

                  <button 
                    onClick={(e) => { e.stopPropagation(); setIsMemorizationMode(!isMemorizationMode); }} 
                    className={`p-2 ${isMemorizationMode ? 'bg-indigo-600 text-white shadow-lg' : theme.iconHover} rounded-full transition-all`}
                    title="Memorization Mode (Hides Text)"
                  >
                    <Headphones size={20} />
                  </button>

                  <button 
                    onClick={(e) => { e.stopPropagation(); setIsFocusMode(!isFocusMode); }} 
                    className={`p-2 ${isFocusMode ? 'bg-emerald-600 text-white shadow-lg' : theme.iconHover} rounded-full transition-all`}
                    title="Focus Mode"
                  >
                    <Filter size={20} />
                  </button>

                  <button 
                    onClick={(e) => { e.stopPropagation(); setIsTranslationModalOpen(true); }} 
                    className={`p-2 ${theme.iconHover} rounded-full transition-colors`}
                    title="Translation Settings"
                  >
                    <Languages size={20} />
                  </button>
                </div>
              </div>

              {/* Traditional Arabic Content - White Background */}
              <div className={`flex-1 p-8 md:p-12 lg:p-20 overflow-x-hidden relative ${showControls ? 'pt-24 pb-24' : 'pt-12 pb-12'}`} style={{ perspective: '2000px' }}>
                <AnimatePresence initial={false} custom={direction} mode="wait">
                  {loading ? (
                    <motion.div 
                      key="loader"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex flex-col items-center justify-center h-full space-y-4"
                    >
                      <Loader2 className="animate-spin text-emerald-600" size={48} />
                      <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">Loading Page...</p>
                    </motion.div>
                  ) : (
                    <motion.div
                      key={currentPage}
                      custom={direction}
                      variants={pageVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{
                        x: { type: "spring", stiffness: 300, damping: 30 },
                        opacity: { duration: 0.2 },
                        rotateY: { duration: 0.4 }
                      }}
                      className="max-w-4xl mx-auto w-full"
                    >
                      {groupedAyahs.map((group, gIdx) => (
                        <div key={gIdx} className="space-y-12">
                          {/* Surah Detail Header */}
                          {group.ayahs[0].numberInSurah === 1 && (
                            <div className={`text-center space-y-4 mb-12 border-b ${theme.border} pb-12`}>
                              <div className="flex items-center justify-center gap-4">
                                <div className={`w-12 h-12 rounded-full ${readerTheme === 'white' ? 'bg-emerald-50 dark:bg-emerald-900/30' : theme.active} flex items-center justify-center ${theme.accent} font-bold`}>
                                  {group.surahNumber}
                                </div>
                                <h2 className={`text-4xl md:text-5xl font-quran ${theme.text}`}>{group.surahName}</h2>
                              </div>
                              <div className="space-y-1">
                                <h3 className={`text-xl md:text-2xl font-bold ${theme.text}`}>{translatedSurahNames[group.surahNumber] || group.surahEn}</h3>
                                <p className={`text-sm ${theme.subtext} italic`}>{group.surahEnTranslation}</p>
                              </div>
                              <div className={`flex items-center justify-center gap-6 text-[10px] font-black uppercase tracking-widest ${theme.subtext} opacity-60`}>
                                <div className="flex items-center gap-2">
                                  <List size={14} />
                                  <span>{group.numberOfAyahs} Ayahs</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Filter size={14} />
                                  <span>{group.revelationType}</span>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Bismillah Header */}
                          {group.surahNumber !== 9 && group.ayahs[0].numberInSurah === 1 && (
                            <div className="text-center py-10">
                              <span className={`font-quran text-5xl md:text-6xl ${theme.text}`}>بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span>
                            </div>
                          )}

                          <div className="text-right leading-[3.5] md:leading-[4.5]" dir="rtl">
                            <div className={`inline font-quran text-4xl md:text-5xl lg:text-6xl ${theme.text} transition-colors duration-500 selection:bg-emerald-100 ${isMemorizationMode ? 'opacity-0 hover:opacity-100' : ''}`}>
                              {group.ayahs.map((ayah: any) => {
                                const isActive = currentPlayingAyah === ayah.number;
                                const translation = translations.find((t: any) => t.number === ayah.number);
                                
                                let cleanText = ayah.text;
                                if (ayah.numberInSurah === 1 && group.surahNumber !== 1 && group.surahNumber !== 9) {
                                  cleanText = cleanText.replace(/^(بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ)/, '').trim();
                                }

                                const words = cleanText.split(' ');

                                return (
                                  <React.Fragment key={ayah.number}>
                                    <div className="inline relative group/ayah">
                                      <span 
                                        id={`ayah-${ayah.number}`}
                                        onClick={(e) => { e.stopPropagation(); togglePlayAyah(ayah.number); }}
                                        onContextMenu={(e) => {
                                          e.preventDefault();
                                          setContextMenuAyah({ ayah, group });
                                        }}
                                        className={`cursor-pointer transition-all rounded-lg px-1 ${isActive ? theme.active : theme.ayahHover}`}
                                      >
                                        {words.map((word: string, wIdx: number) => (
                                          <span 
                                            key={wIdx} 
                                            className="inline-block mx-0.5 relative group/word"
                                            onMouseEnter={() => setHoveredWordIndex({ ayah: ayah.number, word: wIdx })}
                                            onMouseLeave={() => setHoveredWordIndex(null)}
                                          >
                                            {word}
                                            {hoveredWordIndex?.ayah === ayah.number && hoveredWordIndex?.word === wIdx && !isMemorizationMode && (
                                              <motion.div 
                                                initial={{ opacity: 0, y: 5 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                className="absolute -bottom-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-slate-900/90 text-white text-[8px] font-bold rounded-md whitespace-nowrap z-50 pointer-events-none font-sans leading-none"
                                              >
                                                Literal Meaning...
                                              </motion.div>
                                            )}
                                          </span>
                                        ))}
                                      </span>
                                      
                                      {/* Ayah Actions (Bookmark & Share) */}
                                      <div className={`absolute -top-10 left-1/2 -translate-x-1/2 flex items-center gap-2 transition-all z-50 ${isFocusMode ? 'opacity-0 pointer-events-none' : 'opacity-0 group-hover/ayah:opacity-100'}`}>
                                        <button
                                          onClick={(e) => { 
                                            e.stopPropagation(); 
                                            translateSingleAyah(ayah);
                                          }}
                                          className={`p-2 rounded-full ${theme.card} shadow-xl border hover:scale-110 transition-transform ${aiTranslations[ayah.number] ? 'text-blue-600' : theme.icon}`}
                                          title="AI Translate Ayah"
                                        >
                                          {translatingAyahId === ayah.number ? (
                                            <Loader2 size={14} className="animate-spin" />
                                          ) : (
                                            <Languages size={14} />
                                          )}
                                        </button>
                                        <button
                                          onClick={(e) => { 
                                            e.stopPropagation(); 
                                            toggleBookmark(ayah, group.surahEn, group.surahNumber); 
                                          }}
                                          className={`p-2 rounded-full ${theme.card} shadow-xl border hover:scale-110 transition-transform ${bookmarks.some(b => b.surahNumber === group.surahNumber && b.ayahNumber === ayah.numberInSurah) ? 'text-emerald-600' : theme.icon}`}
                                          title={bookmarks.some(b => b.surahNumber === group.surahNumber && b.ayahNumber === ayah.numberInSurah) ? 'Remove Bookmark' : 'Bookmark Ayah'}
                                        >
                                          <Bookmark size={14} fill={bookmarks.some(b => b.surahNumber === group.surahNumber && b.ayahNumber === ayah.numberInSurah) ? 'currentColor' : 'none'} />
                                        </button>
                                        <button
                                          onClick={(e) => { 
                                            e.stopPropagation(); 
                                            shareAyah(ayah, translation, group.surahEn, group.surahNumber); 
                                          }}
                                          className={`p-2 rounded-full ${theme.card} shadow-xl border hover:scale-110 transition-transform ${theme.icon}`}
                                          title="Share Ayah"
                                        >
                                          <Share2 size={14} />
                                        </button>
                                      </div>
                                    </div>
                                    <span className={`inline-flex items-center justify-center w-10 h-10 md:w-14 md:h-14 mx-2 relative align-middle ${isFocusMode ? 'hidden' : ''}`}>
                                      <div className={`absolute inset-0 border ${theme.border} rounded-full opacity-40`}></div>
                                      <div className={`absolute inset-1 border ${theme.border} rounded-full opacity-20`}></div>
                                      <span className={`text-xs md:text-base font-bold ${theme.text} opacity-80 z-10`}>
                                        {ayah.numberInSurah}
                                      </span>
                                    </span>
                                    {showTranslation && !isFocusMode && (
                                      <div className={`block text-left font-sans text-sm md:text-base ${theme.subtext} leading-relaxed my-4 border-l-2 border-emerald-500/20 pl-4 py-1 relative group/trans`} dir="ltr">
                                        {useAiTranslation && aiTranslations[ayah.number] ? (
                                          <div className="space-y-2">
                                            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-emerald-600/60">
                                              <Loader2 size={10} className={isAiTranslating ? "animate-spin" : "hidden"} />
                                              <span>AI Translation</span>
                                            </div>
                                            <p>{aiTranslations[ayah.number]}</p>
                                          </div>
                                        ) : (
                                          translation?.text
                                        )}
                                        <a 
                                          href={`https://translate.google.com/?sl=ar&tl=${lang}&text=${encodeURIComponent(ayah.text)}&op=translate`}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className={`absolute right-0 top-0 p-1 opacity-0 group-hover/trans:opacity-100 transition-opacity ${theme.accent} hover:opacity-80`}
                                          title="Translate with Google"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <Languages size={14} />
                                        </a>
                                      </div>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </div>
                          </div>

                          {/* Next Surah Prompt */}
                          {group.ayahs[group.ayahs.length - 1].numberInSurah === group.numberOfAyahs && group.surahNumber < 114 && (
                            <div className={`mt-20 p-12 rounded-[3rem] border-2 border-dashed ${theme.border} flex flex-col items-center justify-center space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700`}>
                              <div className={`w-20 h-20 rounded-full ${theme.active} flex items-center justify-center ${theme.accent}`}>
                                <ArrowRight size={40} />
                              </div>
                              <div className="text-center space-y-2">
                                <p className={`text-[10px] font-black uppercase tracking-[0.3em] ${theme.subtext}`}>End of Surah</p>
                                <h3 className={`text-2xl font-black ${theme.text}`}>Next: {translatedSurahNames[group.surahNumber + 1] || surahs.find(s => s.number === group.surahNumber + 1)?.englishName}</h3>
                              </div>
                              <button 
                                onClick={(e) => { e.stopPropagation(); goToSurah(group.surahNumber + 1); }}
                                className="px-10 py-4 bg-emerald-600 text-white rounded-full font-black text-xs uppercase tracking-widest hover:bg-emerald-700 hover:scale-105 transition-all shadow-xl shadow-emerald-500/20 flex items-center gap-3"
                              >
                                <span>Continue Reading</span>
                                <ChevronRight size={18} />
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Mushaf Page Footer - Minimalist */}
              <div className={`px-12 py-8 flex justify-between items-center ${theme.text} border-t ${theme.footer} backdrop-blur-md absolute bottom-0 left-0 right-0 z-40 transition-transform duration-300 ${showControls ? 'translate-y-0' : 'translate-y-full'}`}>
                 <div className={`text-xs font-black uppercase tracking-widest ${theme.subtext} opacity-60`}>
                   Nur Digital Mushaf
                 </div>
                 <div className="text-2xl font-medium">
                   {currentPage}
                 </div>
              </div>

              {/* Bottom Shortcut Bar - Toggleable */}
              <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center ${theme.card} backdrop-blur-xl border rounded-full shadow-2xl p-2 gap-2 z-50 transition-all duration-300 ${showControls ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10 pointer-events-none'}`}>
                <button 
                  onClick={(e) => { e.stopPropagation(); paginate(-1); }}
                  className={`p-3 ${theme.iconHover} rounded-full transition-all ${theme.icon}`}
                >
                  <ChevronLeft size={20} />
                </button>
                
                <div className={`h-8 w-[1px] ${theme.border} mx-1 opacity-20`}></div>
                
                <button 
                  onClick={(e) => { e.stopPropagation(); setShowTranslation(!showTranslation); }}
                  className={`flex items-center gap-2 px-6 py-3 rounded-full font-black text-[10px] uppercase tracking-widest transition-all ${showTranslation ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/20' : `${theme.icon} ${theme.iconHover}`}`}
                >
                  <Book size={16} />
                  <span>Read</span>
                </button>

                <button 
                  onClick={(e) => { e.stopPropagation(); setUseAiTranslation(!useAiTranslation); }}
                  className={`flex items-center gap-2 px-6 py-3 rounded-full font-black text-[10px] uppercase tracking-widest transition-all ${useAiTranslation ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : `${theme.icon} ${theme.iconHover}`}`}
                  title="Toggle AI Translation"
                >
                  <Loader2 size={16} className={isAiTranslating ? "animate-spin" : ""} />
                  <span>AI</span>
                </button>

                <button 
                  onClick={(e) => { e.stopPropagation(); toggleListenPage(); }}
                  className={`flex items-center gap-2 px-6 py-3 rounded-full font-black text-[10px] uppercase tracking-widest transition-all ${isPlaying ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/20' : `${theme.icon} ${theme.iconHover}`}`}
                >
                  <Headphones size={16} />
                  <span>{isPlaying ? 'Stop' : 'Listen'}</span>
                </button>

                <div className={`h-8 w-[1px] ${theme.border} mx-1 opacity-20`}></div>

                <button 
                  onClick={(e) => { e.stopPropagation(); paginate(1); }}
                  className={`flex items-center gap-2 p-3 ${theme.iconHover} rounded-full transition-all ${theme.icon} group`}
                >
                  <span className="text-[10px] font-black uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity hidden sm:inline">Next</span>
                  <ChevronRight size={20} />
                </button>
              </div>
            </div>
          </div>

          {/* Floating Audio Player */}
          {(currentPlayingAyah !== null) && (
            <div className="fixed bottom-24 left-1/2 -translate-x-1/2 w-[95%] max-w-2xl bg-slate-900/95 backdrop-blur-xl text-white p-6 rounded-[2.5rem] shadow-2xl border border-white/10 z-[60] flex flex-col gap-6 animate-in slide-in-from-bottom-10 duration-500">
              
              {/* Header: Ayah Info & Top Controls */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center space-x-4 min-w-0">
                  <div className={`w-14 h-14 ${isPlaying ? 'bg-emerald-600 shadow-[0_0_20px_rgba(16,185,129,0.5)]' : 'bg-slate-700'} rounded-2xl flex items-center justify-center transition-all ${isPlaying ? 'animate-pulse scale-110' : ''}`}>
                    <Volume2 size={28} />
                  </div>
                  <div className="truncate">
                    <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">
                      {isTranslationPlaying ? 'Reciting Translation' : `Reciting Ayah ${ayahs.find(a => a.number === currentPlayingAyah)?.numberInSurah || ''}`}
                    </p>
                    <p className="text-base font-bold truncate opacity-90">
                      {isTranslationPlaying 
                        ? (AUDIO_TRANSLATIONS.find(t => t.id === selectedAudioTranslation)?.reciter || 'Translation')
                        : selectedReciter.name
                      }
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <button 
                    onClick={() => setRepeatAyah(!repeatAyah)}
                    className={`p-2 rounded-xl transition-all ${repeatAyah ? 'text-emerald-400 bg-emerald-400/10' : 'text-slate-400 hover:text-white'}`}
                    title="Repeat Ayah"
                  >
                    <Repeat1 size={20} className={repeatAyah ? 'animate-pulse' : ''} />
                  </button>
                  <button 
                    onClick={() => setIsReciterModalOpen(true)}
                    className="flex items-center gap-2 px-3 py-2 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 transition-all group"
                    title="Change Reciter"
                  >
                    <Headphones size={16} className="text-emerald-400" />
                    <span className="text-[10px] font-black uppercase tracking-widest hidden sm:inline">{selectedReciter.name.split(' ').pop()}</span>
                  </button>
                  <div className="flex items-center bg-white/5 border border-white/10 p-1.5 rounded-2xl gap-1 sm:gap-2">
                    <button 
                      onClick={() => setEnableTranslationAudio(!enableTranslationAudio)}
                      className={`p-2 rounded-xl transition-all ${enableTranslationAudio ? 'text-emerald-400 bg-emerald-400/10' : 'text-slate-400 hover:text-white'}`}
                      title={enableTranslationAudio ? 'Disable Translation Audio' : 'Enable Translation Audio'}
                    >
                      <Languages size={20} className={enableTranslationAudio && isTranslationPlaying ? 'animate-pulse' : ''} />
                    </button>
                    <button onClick={toggleMute} className={`p-2 rounded-xl transition-all ${isMuted ? 'text-rose-400 bg-rose-400/10' : 'text-slate-400 hover:text-white'}`}>
                      {getVolumeIcon()}
                    </button>
                    <input 
                      type="range" min="0" max="1" step="0.01" 
                      value={volume} onChange={handleVolumeChange}
                      className="hidden sm:block w-20 h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-emerald-500"
                    />
                  </div>
                  <button onClick={stopAudio} className="p-2.5 text-slate-400 hover:text-white transition-colors">
                    <X size={24} />
                  </button>
                </div>
              </div>

              {/* Main Control Row: Play/Pause, Progress, Speed */}
              <div className="flex flex-col md:flex-row items-center gap-6">
                <div className="flex items-center gap-4 w-full flex-1">
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={skipPrev}
                      className="p-2 text-slate-400 hover:text-white transition-colors"
                      title="Previous Ayah"
                    >
                      <ChevronLeft size={24} />
                    </button>
                    <button 
                      onClick={() => {
                        if (audioRef.current) {
                          if (isPlaying) { 
                            audioRef.current.pause(); 
                            setIsPlaying(false); 
                            stopProgressTracking(); 
                          }
                          else { 
                            const p = audioRef.current.play(); 
                            if (p !== undefined) {
                              p.then(() => {
                                setIsPlaying(true); 
                                startProgressTracking(); 
                              }).catch(e => {
                                if (e.name !== 'AbortError') console.error(e);
                              });
                            }
                          }
                        } else if (currentPlayingAyah) {
                          togglePlayAyah(currentPlayingAyah);
                        }
                      }} 
                      className="w-14 h-14 bg-white text-slate-900 rounded-full flex items-center justify-center hover:scale-105 transition-transform shrink-0 shadow-xl"
                    >
                      {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" className="translate-x-0.5" />}
                    </button>
                    <button 
                      onClick={skipNext}
                      className="p-2 text-slate-400 hover:text-white transition-colors"
                      title="Next Ayah"
                    >
                      <ChevronRight size={24} />
                    </button>
                  </div>
                  
                  <div className="flex-1 flex flex-col gap-2">
                    <input 
                      type="range" min="0" max={duration || 0} step="0.01" 
                      value={currentTime} onChange={handleSeek}
                      className="w-full h-2 bg-white/10 rounded-full appearance-none cursor-pointer accent-emerald-500 hover:accent-emerald-400 transition-all"
                    />
                    <div className="flex justify-between text-[10px] font-black text-slate-500 uppercase tracking-widest">
                      <span>{formatTime(currentTime)}</span>
                      <span>{formatTime(duration)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 bg-white/5 border border-white/10 p-1 rounded-2xl">
                  <button 
                    onClick={() => setIsReciterModalOpen(true)}
                    className="flex items-center gap-2 px-3 py-2 hover:bg-white/10 rounded-xl transition-all group"
                    title="Playback Settings"
                  >
                    <div className="flex flex-col items-center min-w-[40px]">
                      <span className="text-[8px] font-black uppercase tracking-widest text-slate-500 group-hover:text-emerald-400 transition-colors">Speed</span>
                      <div className="flex items-center gap-1">
                        <Gauge size={12} className="text-emerald-500" />
                        <span className="text-xs font-black text-white">{playbackRate}x</span>
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {isPageMode && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-emerald-600 text-[10px] font-black px-6 py-1.5 rounded-full uppercase tracking-[0.2em] shadow-xl border border-emerald-500 animate-bounce z-10">
                  Mushaf Autoplay Active
                </div>
              )}
            </div>
          )}

          {/* Translation Selection Modal */}
      <AnimatePresence>
        {isTranslationModalOpen && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsTranslationModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl overflow-hidden border border-slate-100 dark:border-slate-800"
            >
              <div className="p-8 border-b border-slate-50 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold text-slate-800 dark:text-white">Translation</h3>
                  <p className="text-xs text-slate-400 font-medium mt-1 uppercase tracking-widest">Select preferred language</p>
                </div>
                <button 
                  onClick={() => setIsTranslationModalOpen(false)}
                  className="p-3 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl text-slate-400 transition-colors"
                >
                  <X size={24} />
                </button>
              </div>
              
              <div className="p-4 max-h-[60vh] overflow-y-auto custom-scrollbar space-y-6">
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2">Text Translation</p>
                  <div className="grid grid-cols-1 gap-2">
                    {TRANSLATION_EDITIONS.map((edition) => (
                      <button
                        key={edition.id}
                        onClick={() => {
                          setTranslationEdition(edition.id);
                        }}
                        className={`flex items-center justify-between p-4 rounded-2xl transition-all group ${
                          translationEdition === edition.id 
                            ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' 
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border-transparent'
                        } border`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                            translationEdition === edition.id 
                              ? 'bg-emerald-600 text-white' 
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/30 group-hover:text-emerald-600'
                          }`}>
                            <Book size={20} />
                          </div>
                          <div className="text-left">
                            <p className={`font-bold text-sm ${translationEdition === edition.id ? 'text-emerald-600' : 'text-slate-700 dark:text-slate-200'}`}>
                              {edition.name}
                            </p>
                            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{edition.sub}</p>
                          </div>
                        </div>
                        {translationEdition === edition.id && (
                          <div className="w-6 h-6 bg-emerald-600 text-white rounded-full flex items-center justify-center">
                            <Check size={14} />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-50 dark:border-slate-800 pt-6">
                  <div className="flex items-center justify-between px-2 mb-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Audio Translation</p>
                    <button 
                      onClick={() => setEnableTranslationAudio(!enableTranslationAudio)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${enableTranslationAudio ? 'bg-emerald-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enableTranslationAudio ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {AUDIO_TRANSLATIONS.map((trans) => (
                      <button
                        key={trans.id}
                        onClick={() => {
                          setSelectedAudioTranslation(trans.id);
                          if (!enableTranslationAudio) setEnableTranslationAudio(true);
                        }}
                        className={`flex items-center justify-between p-4 rounded-2xl transition-all group ${
                          selectedAudioTranslation === trans.id 
                            ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800' 
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border-transparent'
                        } border`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                            selectedAudioTranslation === trans.id 
                              ? 'bg-blue-600 text-white' 
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/30 group-hover:text-blue-600'
                          }`}>
                            <Headphones size={20} />
                          </div>
                          <div className="text-left">
                            <p className={`font-bold text-sm ${selectedAudioTranslation === trans.id ? 'text-blue-600' : 'text-slate-700 dark:text-slate-200'}`}>
                              {trans.name}
                            </p>
                            <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">{trans.reciter}</p>
                          </div>
                        </div>
                        {selectedAudioTranslation === trans.id && (
                          <div className="w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center">
                            <Check size={14} />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-8 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800">
                <p className="text-[10px] text-slate-400 text-center font-medium uppercase tracking-[0.2em]">
                  Changes will apply to the current page
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
          {isReciterModalOpen && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
              <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[70vh] animate-in zoom-in-95 duration-300">
                <div className="p-6 bg-emerald-900 text-white flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold">Audio Settings</h3>
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400/80 mt-1">Reciters & Translations</p>
                  </div>
                  <button onClick={() => setIsReciterModalOpen(false)} className="p-2 bg-emerald-800 rounded-xl hover:bg-emerald-700 transition-colors">
                    <X size={20} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-6">
                  {/* Arabic Reciters */}
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-2">Arabic Reciters</p>
                    {RECITERS.map(reciter => (
                      <button
                        key={reciter.id}
                        onClick={() => {
                          setSelectedReciter(reciter);
                          if (isPlaying && currentPlayingAyah && !isTranslationPlaying) {
                            setTimeout(() => togglePlayAyah(currentPlayingAyah, isPageMode), 100);
                          }
                        }}
                        className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all ${selectedReciter.id === reciter.id ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                      >
                        <div className="flex items-center space-x-4">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs ${selectedReciter.id === reciter.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                            {reciter.name.charAt(0)}
                          </div>
                          <div className="text-left">
                            <p className="font-bold text-sm">{reciter.name}</p>
                            <p className="text-[10px] opacity-60 uppercase tracking-widest font-black">Arabic Recitation</p>
                          </div>
                        </div>
                        {selectedReciter.id === reciter.id && <Check className="text-emerald-600" size={18} />}
                      </button>
                    ))}
                  </div>

                  {/* Translation Audio */}
                  <div className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-6">
                    <div className="flex items-center justify-between px-2">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Translation Audio</p>
                      <button 
                        onClick={() => setEnableTranslationAudio(!enableTranslationAudio)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${enableTranslationAudio ? 'bg-emerald-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${enableTranslationAudio ? 'translate-x-6' : 'translate-x-1'}`} />
                      </button>
                    </div>

                    <div className="space-y-2">
                      {AUDIO_TRANSLATIONS.map(trans => (
                        <button
                          key={trans.id}
                          onClick={() => {
                            setSelectedAudioTranslation(trans.id);
                            if (!enableTranslationAudio) setEnableTranslationAudio(true);
                            if (isPlaying && currentPlayingAyah && isTranslationPlaying) {
                              setTimeout(() => togglePlayAyah(currentPlayingAyah, isPageMode, true), 100);
                            }
                          }}
                          className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all ${selectedAudioTranslation === trans.id ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400' : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'}`}
                        >
                          <div className="flex items-center space-x-4">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs ${selectedAudioTranslation === trans.id ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                              {trans.name.charAt(0)}
                            </div>
                            <div className="text-left">
                              <p className="font-bold text-sm">{trans.name}</p>
                              <p className="text-[10px] opacity-60 uppercase tracking-widest font-black">{trans.reciter}</p>
                            </div>
                          </div>
                          {selectedAudioTranslation === trans.id && <Check className="text-emerald-600" size={18} />}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Playback Speed */}
                  <div className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-6">
                    <div className="flex items-center justify-between px-2">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Auto-advance Surah</p>
                      <button 
                        onClick={() => setAutoAdvanceSurah(!autoAdvanceSurah)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${autoAdvanceSurah ? 'bg-emerald-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${autoAdvanceSurah ? 'translate-x-6' : 'translate-x-1'}`} />
                      </button>
                    </div>

                    <div className="flex items-center justify-between px-2">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Playback Speed</p>
                      <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                        {[0.5, 1, 1.5, 2].map(speed => (
                          <button
                            key={speed}
                            onClick={() => {
                              setPlaybackRate(speed);
                              if (audioRef.current) {
                                audioRef.current.playbackRate = speed;
                              }
                            }}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${
                              playbackRate === speed 
                                ? 'bg-emerald-600 text-white shadow-sm' 
                                : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                            }`}
                          >
                            {speed}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Juz Selection Modal */}
          {isJuzModalOpen && (
            <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-300">
              <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col h-[70vh] animate-in zoom-in-95 duration-300">
                <div className="p-6 bg-emerald-900 text-white flex items-center justify-between">
                  <div>
                    <h3 className="text-xl font-bold">Jump to Juz</h3>
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400/80 mt-1">Quick Navigation</p>
                  </div>
                  <button onClick={() => setIsJuzModalOpen(false)} className="p-2 bg-emerald-800 rounded-xl hover:bg-emerald-700 transition-colors">
                    <X size={20} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {JUZ_STARTS.map(item => (
                    <button
                      key={item.juz}
                      onClick={() => {
                        setIsJuzModalOpen(false);
                        stopAudio();
                        fetch(`https://api.alquran.cloud/v1/juz/${item.juz}/quran-uthmani`)
                          .then(res => res.json())
                          .then(data => {
                            setCurrentPage(data.data.ayahs[0].page);
                          });
                      }}
                      className={`flex flex-col items-center justify-center p-4 rounded-2xl transition-all ${ayahs[0]?.juz === item.juz ? 'bg-emerald-600 text-white' : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/30'}`}
                    >
                      <span className="text-lg font-black">{item.juz}</span>
                      <span className="text-[8px] font-black uppercase tracking-tighter opacity-60 mt-1 truncate w-full text-center">{item.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="pb-32 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {bookmarks.length > 0 ? bookmarks.map((b, idx) => (
              <div key={idx} className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6 group hover:border-emerald-200 transition-all">
                <div className="flex justify-between items-center">
                  <div className="px-4 py-1.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full text-[10px] font-black uppercase tracking-widest">
                    {b.surahName} : {b.ayahNumber}
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => shareAyah({ text: b.ayahText, numberInSurah: b.ayahNumber }, null, b.surahEn, b.surahNumber)}
                      className="p-2 text-slate-200 hover:text-emerald-500 transition-colors"
                      title="Share Ayah"
                    >
                      <Share2 size={18} />
                    </button>
                    <button 
                      onClick={() => setBookmarks(prev => prev.filter((_, i) => i !== idx))}
                      className="p-2 text-slate-200 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
                <div className="text-right font-quran text-2xl text-slate-800 dark:text-white" dir="rtl">{b.ayahText}</div>
                <button 
                  onClick={() => {
                    setCurrentPage(b.page);
                    setViewMode('reader');
                  }}
                  className="w-full py-4 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 hover:text-white transition-all flex items-center justify-center space-x-2"
                >
                  <span>Go to Page {b.page}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            )) : (
              <div className="col-span-full py-32 flex flex-col items-center justify-center text-slate-400 text-center">
                <Bookmark size={64} className="mb-6 opacity-10" />
                <p className="font-bold">{t('quran.noBookmarks')}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Ayah Context Menu */}
      <AnimatePresence>
        {contextMenuAyah && (
          <div 
            className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setContextMenuAyah(null)}
          >
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className={`${theme.card} w-full max-w-xs rounded-[2.5rem] shadow-2xl border p-6 space-y-4`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-2">
                <div className="flex flex-col">
                  <h4 className={`font-black text-sm uppercase tracking-widest ${theme.text}`}>Ayah Actions</h4>
                  <p className={`text-[10px] font-medium ${theme.subtext}`}>{translatedSurahNames[contextMenuAyah.group.surahNumber] || contextMenuAyah.group.surahEn} : {contextMenuAyah.ayah.numberInSurah}</p>
                </div>
                <button onClick={() => setContextMenuAyah(null)} className={`p-2 ${theme.iconHover} rounded-full transition-colors ${theme.icon}`}>
                  <X size={20} />
                </button>
              </div>
              
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={() => {
                      togglePlayAyah(contextMenuAyah.ayah.number, false, false);
                      setContextMenuAyah(null);
                    }}
                    className={`flex flex-col items-center gap-2 p-4 rounded-2xl ${theme.hover} transition-all group border ${currentPlayingAyah === contextMenuAyah.ayah.number && !isTranslationPlaying ? 'border-emerald-500 bg-emerald-500/10' : 'border-transparent'}`}
                  >
                    <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl group-hover:scale-110 transition-transform">
                      <Play size={20} fill="currentColor" />
                    </div>
                    <span className={`font-bold text-[10px] uppercase tracking-widest ${theme.text}`}>Play Arabic</span>
                  </button>

                  <button 
                    onClick={() => {
                      if (!selectedAudioTranslation) {
                        setIsReciterModalOpen(true);
                      } else {
                        togglePlayAyah(contextMenuAyah.ayah.number, false, true);
                      }
                      setContextMenuAyah(null);
                    }}
                    className={`flex flex-col items-center gap-2 p-4 rounded-2xl ${theme.hover} transition-all group border ${currentPlayingAyah === contextMenuAyah.ayah.number && isTranslationPlaying ? 'border-emerald-500 bg-emerald-500/10' : 'border-transparent'}`}
                  >
                    <div className="p-3 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-xl group-hover:scale-110 transition-transform">
                      <Languages size={20} />
                    </div>
                    <span className={`font-bold text-[10px] uppercase tracking-widest ${theme.text}`}>Play Translation</span>
                  </button>
                </div>

                <button 
                  onClick={() => {
                    translateSingleAyah(contextMenuAyah.ayah);
                    setContextMenuAyah(null);
                  }}
                  className={`w-full flex items-center gap-4 p-4 rounded-2xl ${theme.hover} transition-all group`}
                >
                  <div className={`p-3 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-xl group-hover:scale-110 transition-transform`}>
                    {translatingAyahId === contextMenuAyah.ayah.number ? (
                      <Loader2 size={20} className="animate-spin" />
                    ) : (
                      <Languages size={20} />
                    )}
                  </div>
                  <div className="text-left">
                    <span className={`block font-bold text-sm ${theme.text}`}>AI Translate</span>
                    <span className={`block text-[10px] ${theme.subtext} font-medium`}>Deep translation & meaning</span>
                  </div>
                </button>

                <button 
                  onClick={() => {
                    const translation = translations.find((t: any) => t.number === contextMenuAyah.ayah.number);
                    copyAyahWithTranslation(contextMenuAyah.ayah, translation, contextMenuAyah.group.surahEn, contextMenuAyah.group.surahNumber);
                    setContextMenuAyah(null);
                  }}
                  className={`w-full flex items-center gap-4 p-4 rounded-2xl ${theme.hover} transition-all group`}
                >
                  <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-xl group-hover:scale-110 transition-transform">
                    <Copy size={20} />
                  </div>
                  <div className="text-left">
                    <span className={`block font-bold text-sm ${theme.text}`}>Copy Ayah</span>
                    <span className={`block text-[10px] ${theme.subtext} font-medium`}>With translation & reference</span>
                  </div>
                </button>

                <button 
                  onClick={() => {
                    const translation = translations.find((t: any) => t.number === contextMenuAyah.ayah.number);
                    shareAyah(contextMenuAyah.ayah, translation, contextMenuAyah.group.surahEn, contextMenuAyah.group.surahNumber);
                    setContextMenuAyah(null);
                  }}
                  className={`w-full flex items-center gap-4 p-4 rounded-2xl ${theme.hover} transition-all group`}
                >
                  <div className="p-3 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-xl group-hover:scale-110 transition-transform">
                    <Share2 size={20} />
                  </div>
                  <div className="text-left">
                    <span className={`block font-bold text-sm ${theme.text}`}>Share Ayah</span>
                    <span className={`block text-[10px] ${theme.subtext} font-medium`}>Using system share menu</span>
                  </div>
                </button>

                <button 
                  onClick={() => {
                    toggleBookmark(contextMenuAyah.ayah, contextMenuAyah.group.surahEn, contextMenuAyah.group.surahNumber);
                    setContextMenuAyah(null);
                  }}
                  className={`w-full flex items-center gap-4 p-4 rounded-2xl ${theme.hover} transition-all group`}
                >
                  <div className={`p-3 rounded-xl group-hover:scale-110 transition-transform ${bookmarks.some(b => b.surahNumber === contextMenuAyah.group.surahNumber && b.ayahNumber === contextMenuAyah.ayah.numberInSurah) ? 'bg-rose-100 dark:bg-rose-900/30 text-rose-600' : 'bg-amber-100 dark:bg-amber-900/30 text-amber-600'}`}>
                    <Bookmark size={20} fill={bookmarks.some(b => b.surahNumber === contextMenuAyah.group.surahNumber && b.ayahNumber === contextMenuAyah.ayah.numberInSurah) ? 'currentColor' : 'none'} />
                  </div>
                  <div className="text-left">
                    <span className={`block font-bold text-sm ${theme.text}`}>
                      {bookmarks.some(b => b.surahNumber === contextMenuAyah.group.surahNumber && b.ayahNumber === contextMenuAyah.ayah.numberInSurah) ? 'Remove Bookmark' : 'Bookmark Ayah'}
                    </span>
                    <span className={`block text-[10px] ${theme.subtext} font-medium`}>Save for quick access</span>
                  </div>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Copy Feedback Toast */}
      <AnimatePresence>
        {copyFeedback && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-32 left-1/2 -translate-x-1/2 z-[400] bg-emerald-600 text-white px-6 py-3 rounded-full font-black text-xs uppercase tracking-widest shadow-2xl flex items-center gap-2"
          >
            <Check size={16} />
            <span>Copied to Clipboard</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default QuranReader;
