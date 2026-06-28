
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, Library, ChevronLeft, Loader2, RefreshCw, AlertCircle, BookOpen, Heart, Bookmark, X, Filter, ArrowUpDown, Languages, Sparkles, Users, ShieldCheck, ShieldAlert, ShieldQuestion, Info } from 'lucide-react';
import { Language, RTL_LANGUAGES } from '../types';
import { GoogleGenAI } from '@google/genai';

interface HadithCollection {
  name: string;
  id: string;
  count: number;
}

interface Hadith {
  number: number;
  hadith: string;
  arab: string;
  collectionId?: string;
  collectionName?: string;
  translation?: string;
}

interface HadithBrowserProps {
  lang: Language;
  t: (path: string, options?: any) => any;
}

const COMMON_NARRATORS = [
  'Abu Hurairah',
  'Aisha',
  'Abdullah bin Umar',
  'Anas bin Malik',
  'Abdullah bin Abbas',
  'Jabir bin Abdullah',
  'Abu Sa\'id al-Khudri',
  'Umar bin Khattab',
  'Ali bin Abi Thalib'
];

const HadithBrowser: React.FC<HadithBrowserProps> = ({ lang, t }) => {
  const [collections, setCollections] = useState<HadithCollection[]>([]);
  const [selectedCollection, setSelectedCollection] = useState<HadithCollection | null>(null);
  const [hadiths, setHadiths] = useState<Hadith[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<Hadith[]>(() => {
    const saved = localStorage.getItem('nur_hadith_bookmarks');
    return saved ? JSON.parse(saved) : [];
  });
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchNumber, setSearchNumber] = useState('');
  const [filterNarrator, setFilterNarrator] = useState('');
  const [filterGrade, setFilterGrade] = useState('all');
  const [filterCollection, setFilterCollection] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  const [sortBy, setSortBy] = useState<'number' | 'narrator' | 'authenticity' | 'relevance'>('number');
  const [translating, setTranslating] = useState<Record<number, boolean>>({});
  const [isTranslatingPage, setIsTranslatingPage] = useState(false);
  const itemsPerPage = 20;

  const totalPages = useMemo(() => {
    if (!selectedCollection) return 0;
    return Math.ceil(selectedCollection.count / itemsPerPage);
  }, [selectedCollection]);

  const isRTL = RTL_LANGUAGES.includes(lang);

  const getNarrator = (text: string) => {
    const patterns = [
      /^Narrated\s+(.*?):/i,
      /^Reported\s+by\s+(.*?):/i,
      /^(.*?)\s+reported\s+that/i,
      /^(.*?)\s+narrated\s+that/i,
      /^(.*?)\s+said:/i,
      /^\[(.*?)\]/i,
      // Indonesian patterns
      /^Dari\s+(.*?)\s+bahwa/i,
      /^Dari\s+(.*?)\s+berkata/i,
      /^Dari\s+(.*?):/i,
      /Telah\s+menceritakan\s+kepada\s+kami\s+(.*?)\s+telah/i,
      /Telah\s+menceritakan\s+kepada\s+kami\s+(.*?)\s+ia\s+berkata/i,
      /Telah\s+menceritakan\s+kepada\s+kami\s+(.*?)\s+menceritakan/i
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        let name = match[1].trim();
        // Clean up common Indonesian suffixes/prefixes in names
        name = name.replace(/radhiyallahu\s+'anhu/gi, '').trim();
        name = name.replace(/radhiyallahu\s+'anha/gi, '').trim();
        return name;
      }
    }
    return text.split(/[.:]/)[0].trim();
  };

  const getGrade = (h: Hadith) => {
    const text = h.hadith.toLowerCase();
    const arab = h.arab;
    const colId = (h.collectionId || selectedCollection?.id)?.toLowerCase();

    // Bukhari and Muslim are Sahih by definition
    if (colId === 'bukhari' || colId === 'muslim') {
      return { 
        label: 'Sahih', 
        color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', 
        border: 'border-emerald-500/20',
        bar: 'bg-emerald-500',
        icon: <ShieldCheck size={14} />,
        level: 4 
      };
    }

    // Check Arabic text for common grading terms
    if (arab.includes('صحيح')) return { label: 'Sahih', color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', border: 'border-emerald-500/20', bar: 'bg-emerald-500', icon: <ShieldCheck size={14} />, level: 3 };
    if (arab.includes('حسن')) return { label: 'Hasan', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', border: 'border-amber-500/20', bar: 'bg-amber-500', icon: <ShieldCheck size={14} />, level: 2 };
    if (arab.includes('ضعيف')) return { label: 'Da\'if', color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400', border: 'border-rose-500/20', bar: 'bg-rose-500', icon: <ShieldAlert size={14} />, level: 1 };
    if (arab.includes('موضوع')) return { label: 'Maudu', color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400', border: 'border-slate-500/20', bar: 'bg-slate-500', icon: <ShieldAlert size={14} />, level: -1 };

    // Check Indonesian/English text
    if (text.includes('sahih') || text.includes('shahih')) return { label: 'Sahih', color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', border: 'border-emerald-500/20', bar: 'bg-emerald-500', icon: <ShieldCheck size={14} />, level: 3 };
    if (text.includes('hasan')) return { label: 'Hasan', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', border: 'border-amber-500/20', bar: 'bg-amber-500', icon: <ShieldCheck size={14} />, level: 2 };
    if (text.includes('daif') || text.includes('dhaif') || text.includes('lemah')) return { label: 'Da\'if', color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400', border: 'border-rose-500/20', bar: 'bg-rose-500', icon: <ShieldAlert size={14} />, level: 1 };
    if (text.includes('maudu') || text.includes('fabricated') || text.includes('palsu')) return { label: 'Maudu', color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400', border: 'border-slate-500/20', bar: 'bg-slate-500', icon: <ShieldAlert size={14} />, level: -1 };
    
    return { 
      label: 'Unknown', 
      color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400', 
      border: 'border-slate-200 dark:border-slate-800',
      bar: 'bg-slate-300 dark:bg-slate-700',
      icon: <ShieldQuestion size={14} />,
      level: 0 
    };
  };

  const availableCollections: HadithCollection[] = [
    { name: 'Bukhari', id: 'bukhari', count: 7008 },
    { name: 'Muslim', id: 'muslim', count: 5362 },
    { name: 'Abu Dawud', id: 'abu-daud', count: 4419 },
    { name: 'Tirmidhi', id: 'tirmidzi', count: 3625 },
    { name: 'Nasai', id: 'nasai', count: 5364 },
    { name: 'Ibn Majah', id: 'ibnu-majah', count: 4285 }
  ];

  useEffect(() => {
    // Artificial slight delay for smooth transition
    const timer = setTimeout(() => {
      setCollections(availableCollections);
      setLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem('nur_hadith_bookmarks', JSON.stringify(bookmarks));
  }, [bookmarks]);

  // Auto-translate current view (including bookmarks) when language changes or view changes
  useEffect(() => {
    if (lang === 'id' || !process.env.GEMINI_API_KEY) return;

    const currentList = showBookmarks ? filteredBookmarks : hadiths;
    if (currentList.length === 0) return;

    const needsTranslation = currentList.filter(h => {
      const colId = h.collectionId || selectedCollection?.id;
      const cacheKey = `hadith_trans_${lang}_${colId}_${h.number}`;
      return !localStorage.getItem(cacheKey);
    });

    if (needsTranslation.length > 0) {
      translateBatch(needsTranslation);
    }
  }, [lang, showBookmarks, hadiths.length, bookmarks.length]);

  const toggleBookmark = (hadith: Hadith) => {
    const isBookmarked = bookmarks.some(b => b.number === hadith.number && b.collectionId === (hadith.collectionId || selectedCollection?.id));
    if (isBookmarked) {
      setBookmarks(prev => prev.filter(b => !(b.number === hadith.number && b.collectionId === (hadith.collectionId || selectedCollection?.id))));
    } else {
      setBookmarks(prev => [...prev, { 
        ...hadith, 
        collectionId: hadith.collectionId || selectedCollection?.id,
        collectionName: hadith.collectionName || selectedCollection?.name
      }]);
    }
  };

  const isHadithBookmarked = (num: number, colId?: string) => {
    const targetColId = colId || selectedCollection?.id;
    return bookmarks.some(b => b.number === num && b.collectionId === targetColId);
  };

  const fetchHadiths = useCallback(async (collectionId: string, pageNum: number) => {
    setLoading(true);
    setError(null);
    try {
      const start = (pageNum - 1) * itemsPerPage + 1;
      const end = pageNum * itemsPerPage;
      
      const res = await fetch(`https://api.hadith.gading.dev/books/${collectionId}?range=${start}-${end}`);
      if (!res.ok) throw new Error('Failed to fetch hadiths');
      
      const data = await res.json();
      
      if (data.data && data.data.hadiths) {
        const fetchedHadiths = data.data.hadiths.map((h: any) => ({
          ...h,
          collectionId
        }));
        setHadiths(fetchedHadiths);
        
        // Auto-translate if language is not Indonesian
        if (lang !== 'id') {
          translateBatch(fetchedHadiths);
        }
      } else {
        throw new Error('No hadith data found');
      }
    } catch (err) {
      console.error('Hadith API Error:', err);
      setError('Hadith service is temporarily unavailable. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [lang]);

  const translateBatch = async (batch: Hadith[]) => {
    if (!process.env.GEMINI_API_KEY || batch.length === 0) return;
    
    setIsTranslatingPage(true);
    // Check cache first
    const updatedBatch = [...batch];
    const toTranslate: Hadith[] = [];
    
    updatedBatch.forEach((h, idx) => {
      const colId = h.collectionId || selectedCollection?.id;
      const cacheKey = `hadith_trans_${lang}_${colId}_${h.number}`;
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        updatedBatch[idx].translation = cached;
      } else {
        toTranslate.push(h);
      }
    });

    // Update state with cached translations immediately
    if (showBookmarks) {
      // For bookmarks, we don't want to overwrite the whole bookmarks state 
      // but we want the UI to reflect the cached translations
    } else {
      setHadiths(updatedBatch);
    }

    if (toTranslate.length === 0) {
      setIsTranslatingPage(false);
      return;
    }

    // Set translating state for individual items
    const newTranslating = { ...translating };
    toTranslate.forEach(h => newTranslating[h.number] = true);
    setTranslating(newTranslating);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `Translate the following hadiths from Arabic to ${lang}. 
      Return a JSON object where keys are the hadith numbers and values are the translations.
      Hadiths:
      ${toTranslate.map(h => `#${h.number}: ${h.arab}`).join('\n')}
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { responseMimeType: 'application/json' }
      });

      const results = JSON.parse(response.text || '{}');
      
      toTranslate.forEach(h => {
        const trans = results[h.number] || results[String(h.number)];
        if (trans) {
          const colId = h.collectionId || selectedCollection?.id;
          const cacheKey = `hadith_trans_${lang}_${colId}_${h.number}`;
          localStorage.setItem(cacheKey, trans);
          
          const idx = updatedBatch.findIndex(item => item.number === h.number && (item.collectionId || selectedCollection?.id) === colId);
          if (idx !== -1) updatedBatch[idx].translation = trans;
        }
      });

      if (!showBookmarks) {
        setHadiths(updatedBatch);
      } else {
        // Force re-render for bookmarks to pick up new localStorage items
        setBookmarks(prev => [...prev]);
      }
    } catch (err) {
      console.error('Translation error:', err);
    } finally {
      setTranslating(prev => {
        const next = { ...prev };
        toTranslate.forEach(h => delete next[h.number]);
        return next;
      });
      setIsTranslatingPage(false);
    }
  };

  const translateSingle = async (hadith: Hadith) => {
    if (!process.env.GEMINI_API_KEY) return;
    
    const colId = hadith.collectionId || selectedCollection?.id;
    const cacheKey = `hadith_trans_${lang}_${colId}_${hadith.number}`;
    
    // Check cache first
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      if (showBookmarks) {
        setBookmarks(prev => [...prev]);
      } else {
        setHadiths(prev => prev.map(h => 
          (h.number === hadith.number && (h.collectionId || selectedCollection?.id) === colId) 
            ? { ...h, translation: cached } : h
        ));
      }
      return;
    }

    setTranslating(prev => ({ ...prev, [hadith.number]: true }));
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Translate this hadith from Arabic to ${lang}. Output ONLY the translation. Hadith: ${hadith.arab}`,
      });

      const trans = response.text;
      if (trans) {
        localStorage.setItem(cacheKey, trans);
        
        if (showBookmarks) {
          setBookmarks(prev => [...prev]);
        } else {
          setHadiths(prev => prev.map(h => 
            (h.number === hadith.number && (h.collectionId || selectedCollection?.id) === colId) 
              ? { ...h, translation: trans } : h
          ));
        }
      }
    } catch (err) {
      console.error('Single translation error:', err);
    } finally {
      setTranslating(prev => {
        const next = { ...prev };
        delete next[hadith.number];
        return next;
      });
    }
  };

  const searchByNumber = async () => {
    if (!selectedCollection || !searchNumber) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`https://api.hadith.gading.dev/books/${selectedCollection.id}/${searchNumber}`);
      if (!res.ok) throw new Error('Hadith not found');
      const data = await res.json();
      if (data.data && data.data.contents) {
        setHadiths([data.data.contents]);
        setPage(1); // Reset page view but we are in "search result" mode
      } else {
        throw new Error('Hadith not found');
      }
    } catch (err) {
      setError(`Hadith #${searchNumber} not found in Sahih ${selectedCollection.name}`);
    } finally {
      setLoading(false);
    }
  };

  const jumpToHadith = async (h: Hadith) => {
    const colId = h.collectionId;
    const col = availableCollections.find(c => c.id === colId);
    if (!col) return;
    
    setSelectedCollection(col);
    setShowBookmarks(false);
    setSearchNumber(h.number.toString());
    setSearchQuery('');
    setLoading(true);
    setError(null);
    
    try {
      const res = await fetch(`https://api.hadith.gading.dev/books/${col.id}/${h.number}`);
      if (!res.ok) throw new Error('Hadith not found');
      const data = await res.json();
      if (data.data && data.data.contents) {
        setHadiths([{ ...data.data.contents, collectionId: col.id }]);
        setPage(1);
      } else {
        throw new Error('Hadith not found');
      }
    } catch (err) {
      setError(`Hadith #${h.number} not found in Sahih ${col.name}`);
    } finally {
      setLoading(false);
    }
  };

  const handleGlobalSearch = async () => {
    if (!searchQuery || !process.env.GEMINI_API_KEY) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const prompt = `Find the most relevant Hadith from the major collections (Bukhari, Muslim, Abu Dawud, Tirmidhi, Nasai, Ibn Majah) for the following query: "${searchQuery}".
      Return a JSON object with:
      - collectionId: one of ['bukhari', 'muslim', 'abu-daud', 'tirmidzi', 'nasai', 'ibnu-majah']
      - hadithNumber: the number of the hadith
      - reasoning: why this hadith is relevant
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { responseMimeType: 'application/json' }
      });

      const result = JSON.parse(response.text || '{}');
      if (result.collectionId && result.hadithNumber) {
        const col = availableCollections.find(c => c.id === result.collectionId);
        if (col) {
          setSelectedCollection(col);
          setSearchNumber(result.hadithNumber.toString());
          // Fetch the specific hadith
          const res = await fetch(`https://api.hadith.gading.dev/books/${col.id}/${result.hadithNumber}`);
          if (res.ok) {
            const data = await res.json();
            if (data.data && data.data.contents) {
              setHadiths([{ ...data.data.contents, collectionId: col.id }]);
              setPage(1);
              setSearchQuery(''); // Clear search query to show the result
              return;
            }
          }
        }
      }
      throw new Error('No relevant hadith found');
    } catch (err) {
      console.error('Global search error:', err);
      setError('Could not find a specific hadith for your search. Try searching by number or browsing collections.');
    } finally {
      setLoading(false);
    }
  };

  const filteredBookmarks = useMemo(() => {
    if (!showBookmarks) return [];
    let result = [...bookmarks];
    
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(h => {
        const narrator = getNarrator(h.hadith).toLowerCase();
        const translation = h.translation?.toLowerCase() || '';
        return h.hadith.toLowerCase().includes(q) || 
               h.arab.includes(q) ||
               h.number.toString().includes(q) ||
               h.collectionName?.toLowerCase().includes(q) ||
               narrator.includes(q) ||
               translation.includes(q)
      });
    }

    if (filterCollection !== 'all') {
      result = result.filter(h => h.collectionId === filterCollection);
    }

    if (filterNarrator) {
      const q = filterNarrator.toLowerCase();
      result = result.filter(h => getNarrator(h.hadith).toLowerCase().includes(q));
    }

    if (filterGrade !== 'all') {
      result = result.filter(h => getGrade(h).label.toLowerCase() === filterGrade.toLowerCase());
    }

    // Sort
    result.sort((a, b) => {
      if (sortBy === 'number') return a.number - b.number;
      
      if (sortBy === 'narrator') {
        return getNarrator(a.hadith).localeCompare(getNarrator(b.hadith));
      }
      
      if (sortBy === 'authenticity') {
        const gradeA = getGrade(a).level;
        const gradeB = getGrade(b).level;
        
        if (gradeA !== gradeB) return gradeB - gradeA;
        return a.number - b.number;
      }
      
      if (sortBy === 'relevance' && searchQuery) {
        const q = searchQuery.toLowerCase();
        const score = (h: Hadith) => {
          let s = 0;
          const narrator = getNarrator(h.hadith).toLowerCase();
          const translation = h.translation?.toLowerCase() || '';
          
          if (h.hadith.toLowerCase().startsWith(q)) s += 10;
          if (h.hadith.toLowerCase().includes(q)) s += 5;
          if (translation.includes(q)) s += 5;
          if (narrator.includes(q)) s += 8;
          if (h.arab.includes(q)) s += 5;
          return s;
        };
        return score(b) - score(a);
      }
      
      return 0;
    });

    return result;
  }, [bookmarks, searchQuery, showBookmarks, filterCollection, filterNarrator, filterGrade, sortBy]);

  const filteredHadiths = useMemo(() => {
    let result = [...hadiths];
    
    // Filter by search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(h => {
        const narrator = getNarrator(h.hadith).toLowerCase();
        const translation = h.translation?.toLowerCase() || '';
        return h.hadith.toLowerCase().includes(q) || 
               h.arab.includes(q) ||
               h.number.toString().includes(q) ||
               narrator.includes(q) ||
               translation.includes(q)
      });
    }

    // Filter by narrator
    if (filterNarrator) {
      const q = filterNarrator.toLowerCase();
      result = result.filter(h => getNarrator(h.hadith).toLowerCase().includes(q));
    }

    // Filter by grade
    if (filterGrade !== 'all') {
      result = result.filter(h => getGrade(h).label.toLowerCase() === filterGrade.toLowerCase());
    }

    // Sort
    result.sort((a, b) => {
      if (sortBy === 'number') return a.number - b.number;
      
      if (sortBy === 'narrator') {
        return getNarrator(a.hadith).localeCompare(getNarrator(b.hadith));
      }
      
      if (sortBy === 'authenticity') {
        const gradeA = getGrade(a).level;
        const gradeB = getGrade(b).level;
        
        if (gradeA !== gradeB) return gradeB - gradeA;
        return a.number - b.number; // Secondary sort by number
      }
      
      if (sortBy === 'relevance' && searchQuery) {
        const q = searchQuery.toLowerCase();
        const score = (h: Hadith) => {
          let s = 0;
          const narrator = getNarrator(h.hadith).toLowerCase();
          const translation = h.translation?.toLowerCase() || '';
          
          if (h.hadith.toLowerCase().startsWith(q)) s += 10;
          if (h.hadith.toLowerCase().includes(q)) s += 5;
          if (translation.includes(q)) s += 5;
          if (narrator.includes(q)) s += 8;
          if (h.arab.includes(q)) s += 5;
          return s;
        };
        return score(b) - score(a);
      }
      
      return 0;
    });

    return result;
  }, [hadiths, searchQuery, sortBy]);

  const handleCollectionSelect = (col: HadithCollection) => {
    setSelectedCollection(col);
    setPage(1);
    setHadiths([]);
    setSearchQuery('');
    setSearchNumber('');
    setShowBookmarks(false);
    fetchHadiths(col.id, 1);
  };

  const changePage = (delta: number) => {
    if (!selectedCollection) return;
    const nextPage = page + delta;
    if (nextPage < 1) return;
    setPage(nextPage);
    fetchHadiths(selectedCollection.id, nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading && !selectedCollection) {
    return (
      <div className="flex flex-col items-center justify-center py-32 space-y-6">
        <div className="relative">
          <Loader2 className="w-16 h-16 text-emerald-500 animate-spin" />
          <Library className="absolute inset-0 m-auto w-6 h-6 text-emerald-600/50" />
        </div>
        <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">{t('hadith.loadingCol')}</p>
      </div>
    );
  }

  return (
    <div className={`space-y-8 animate-in fade-in duration-500 pb-20 ${isRTL ? 'text-right' : 'text-left'}`}>
      <div className={`flex flex-col md:flex-row md:items-center justify-between gap-6 ${isRTL ? 'md:flex-row-reverse' : ''}`}>
        <div className="space-y-1">
          <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">
            {showBookmarks ? 'My Bookmarks' : selectedCollection ? `Sahih ${selectedCollection.name}` : t('hadith.title')}
          </h2>
          <p className="text-slate-500 dark:text-slate-400 font-medium">
            {showBookmarks ? `${bookmarks.length} saved narrations` : t('hadith.subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!selectedCollection && !showBookmarks && (
            <button 
              onClick={() => setShowBookmarks(true)}
              className="px-6 py-3 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/30 rounded-2xl flex items-center shadow-sm hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors font-bold"
            >
              <Heart size={18} className="mr-2 fill-current" />
              Bookmarks ({bookmarks.length})
            </button>
          )}
          {(selectedCollection || showBookmarks) && (
            <button 
              onClick={() => {
                setSelectedCollection(null);
                setShowBookmarks(false);
                setSearchQuery('');
                setSearchNumber('');
              }} 
              className={`px-6 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl flex items-center w-fit shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${isRTL ? 'flex-row-reverse' : ''}`}
            >
              <ChevronLeft size={18} className={isRTL ? 'ml-2 rotate-180' : 'mr-2'} /> 
              {t('hadith.backToCol')}
            </button>
          )}
        </div>
      </div>

      {showBookmarks && (
        <div className="flex flex-col space-y-4 bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text"
                placeholder="Search in bookmarks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-emerald-500/20 transition-all text-sm"
              />
            </div>
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className={`p-3 rounded-2xl transition-all ${showFilters ? 'bg-emerald-600 text-white' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-slate-600'}`}
              title="Toggle Filters"
            >
              <Filter size={20} />
            </button>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-50 dark:border-slate-800 animate-in slide-in-from-top-2 duration-300">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Collection</label>
                <select 
                  value={filterCollection}
                  onChange={(e) => setFilterCollection(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-xs font-bold focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="all">All Collections</option>
                  {availableCollections.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Narrator</label>
                  {filterNarrator && (
                    <button onClick={() => setFilterNarrator('')} className="text-[10px] font-bold text-rose-500 hover:underline">Clear</button>
                  )}
                </div>
                <div className="relative">
                  <input 
                    type="text"
                    placeholder="Filter by narrator..."
                    value={filterNarrator}
                    onChange={(e) => setFilterNarrator(e.target.value)}
                    className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-xs font-bold focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {COMMON_NARRATORS.slice(0, 4).map(name => (
                    <button
                      key={name}
                      onClick={() => setFilterNarrator(name)}
                      className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${filterNarrator === name ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600'}`}
                    >
                      {name.split(' ').pop()}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5 col-span-full">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Authenticity Grade</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'all', label: 'All Grades', icon: <Filter size={14} /> },
                    { id: 'sahih', label: 'Sahih', icon: <ShieldCheck size={14} /> },
                    { id: 'hasan', label: 'Hasan', icon: <ShieldCheck size={14} /> },
                    { id: 'da\'if', label: 'Da\'if', icon: <ShieldAlert size={14} /> },
                    { id: 'maudu', label: 'Maudu', icon: <ShieldAlert size={14} /> },
                    { id: 'unknown', label: 'Unknown', icon: <ShieldQuestion size={14} /> }
                  ].map(grade => (
                    <button
                      key={grade.id}
                      onClick={() => setFilterGrade(grade.id)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                        filterGrade === grade.id 
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-500/20' 
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-100 dark:border-slate-700 hover:border-emerald-500'
                      }`}
                    >
                      {grade.icon}
                      {grade.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-50 dark:border-slate-800 pt-4">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center">
                <ArrowUpDown size={12} className="mr-1.5" /> Sort By:
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'number', label: 'Number' },
                  { id: 'narrator', label: 'Narrator' },
                  { id: 'authenticity', label: 'Authenticity' },
                  { id: 'relevance', label: 'Relevance' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    onClick={() => setSortBy(opt.id as any)}
                    className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${sortBy === opt.id ? 'bg-emerald-600 text-white' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-slate-600'}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedCollection && !showBookmarks && (
        <div className="flex flex-col space-y-4 bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input 
                type="text"
                placeholder="Filter current page..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-emerald-500/20 transition-all text-sm"
              />
            </div>
            <div className={`flex gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <div className="relative flex-1">
                <BookOpen className={`absolute ${isRTL ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-slate-400`} size={18} />
                <input 
                  type="number"
                  placeholder={isRTL ? "انتقل إلى رقم" : "Jump to #"}
                  value={searchNumber}
                  min={1}
                  max={selectedCollection.count}
                  onChange={(e) => setSearchNumber(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && searchByNumber()}
                  className={`w-full ${isRTL ? 'pr-12 pl-4 text-right' : 'pl-12 pr-4'} py-3 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-emerald-500/20 transition-all text-sm`}
                />
                <span className={`absolute ${isRTL ? 'left-4' : 'right-4'} top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400`}>
                  1-{selectedCollection.count}
                </span>
              </div>
              <button 
                onClick={searchByNumber}
                className="px-6 py-3 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-colors text-sm whitespace-nowrap"
              >
                {isRTL ? 'اذهب' : 'Go'}
              </button>
            </div>
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center justify-center gap-2 px-4 py-3 rounded-2xl font-bold transition-all ${showFilters ? 'bg-emerald-600 text-white' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100'}`}
            >
              <Filter size={18} />
              <span className="text-sm">Filters</span>
            </button>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-50 dark:border-slate-800 animate-in slide-in-from-top-2 duration-300">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Narrator</label>
                  {filterNarrator && (
                    <button onClick={() => setFilterNarrator('')} className="text-[10px] font-bold text-rose-500 hover:underline">Clear</button>
                  )}
                </div>
                <div className="relative">
                  <input 
                    type="text"
                    placeholder="Filter by narrator (e.g. Abu Hurairah)..."
                    value={filterNarrator}
                    onChange={(e) => setFilterNarrator(e.target.value)}
                    className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-xs font-bold focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div className="flex flex-wrap gap-1 mt-2">
                  {COMMON_NARRATORS.slice(0, 5).map(name => (
                    <button
                      key={name}
                      onClick={() => setFilterNarrator(name)}
                      className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${filterNarrator === name ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600'}`}
                    >
                      {name.split(' ').pop()}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5 col-span-full">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Authenticity Grade</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'all', label: 'All Grades', icon: <Filter size={14} /> },
                    { id: 'sahih', label: 'Sahih', icon: <ShieldCheck size={14} /> },
                    { id: 'hasan', label: 'Hasan', icon: <ShieldCheck size={14} /> },
                    { id: 'da\'if', label: 'Da\'if', icon: <ShieldAlert size={14} /> },
                    { id: 'maudu', label: 'Maudu', icon: <ShieldAlert size={14} /> },
                    { id: 'unknown', label: 'Unknown', icon: <ShieldQuestion size={14} /> }
                  ].map(grade => (
                    <button
                      key={grade.id}
                      onClick={() => setFilterGrade(grade.id)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
                        filterGrade === grade.id 
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-lg shadow-emerald-500/20' 
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-100 dark:border-slate-700 hover:border-emerald-500'
                      }`}
                    >
                      {grade.icon}
                      {grade.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
          
          <div className="flex items-center justify-between border-t border-slate-50 dark:border-slate-800 pt-4">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center">
                <ArrowUpDown size={12} className="mr-1.5" /> Sort By:
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'number', label: 'Number' },
                  { id: 'narrator', label: 'Narrator' },
                  { id: 'authenticity', label: 'Authenticity' },
                  { id: 'relevance', label: 'Relevance' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    onClick={() => setSortBy(opt.id as any)}
                    className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${sortBy === opt.id ? 'bg-emerald-600 text-white' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-slate-600'}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {lang !== 'id' && (
              <button
                onClick={() => translateBatch(hadiths)}
                disabled={isTranslatingPage || hadiths.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all disabled:opacity-50"
              >
                {isTranslatingPage ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                Translate Page
              </button>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="bg-rose-50 dark:bg-rose-900/10 p-8 rounded-[2.5rem] border border-rose-100 dark:border-rose-900/30 flex flex-col items-center text-center space-y-4">
          <AlertCircle className="text-rose-500" size={48} />
          <div className="space-y-1">
            <h3 className="font-bold text-rose-800 dark:text-rose-200">Error Loading Hadith</h3>
            <p className="text-rose-600 dark:text-rose-400 text-sm max-w-sm">{error}</p>
          </div>
          <button 
            onClick={() => selectedCollection && fetchHadiths(selectedCollection.id, page)}
            className="flex items-center space-x-2 px-6 py-2.5 bg-rose-600 text-white rounded-xl font-bold shadow-lg shadow-rose-200 dark:shadow-none hover:bg-rose-700 transition-colors"
          >
            <RefreshCw size={16} />
            <span>Retry Fetch</span>
          </button>
        </div>
      )}

      {!selectedCollection && !showBookmarks ? (
        <div className="space-y-8">
          <div className="bg-white dark:bg-slate-900 p-6 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="relative">
              <Search className={`absolute ${isRTL ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-slate-400`} size={20} />
              <input 
                type="text"
                placeholder={t('hadith.searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleGlobalSearch()}
                className={`w-full ${isRTL ? 'pr-12 pl-4' : 'pl-12 pr-4'} py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl focus:ring-2 focus:ring-emerald-500/20 transition-all text-sm font-medium`}
              />
              {searchQuery && (
                <button 
                  onClick={handleGlobalSearch}
                  className={`absolute ${isRTL ? 'left-2' : 'right-2'} top-1/2 -translate-y-1/2 px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition-all`}
                >
                  {t('hadith.searchBtn')}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {collections.map((col) => (
            <button 
              key={col.id} 
              onClick={() => handleCollectionSelect(col)} 
              className="group bg-white dark:bg-slate-900 p-8 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl hover:border-emerald-200 dark:hover:border-emerald-900/50 transition-all text-left flex flex-col items-start relative overflow-hidden"
            >
              <div className="w-16 h-16 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-3xl flex items-center justify-center mb-8 shadow-inner group-hover:scale-110 transition-transform">
                <Library size={32} />
              </div>
              <h3 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">Sahih {col.name}</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 font-medium">{col.count.toLocaleString()} {t('hadith.narrations')}</p>
              
              <div className="absolute top-8 right-8 text-slate-100 dark:text-slate-800 opacity-20 group-hover:opacity-40 transition-opacity">
                <BookOpen size={64} />
              </div>
            </button>
          ))}
          </div>
        </div>
      ) : (
        <div className="space-y-8 max-w-4xl mx-auto">
          {loading && hadiths.length === 0 && !showBookmarks ? (
            <div className="flex flex-col items-center py-20">
              <Loader2 className="w-12 h-12 text-emerald-500 animate-spin" />
            </div>
          ) : (
            <>
              <div className="space-y-6">
                {(showBookmarks ? filteredBookmarks : filteredHadiths).length === 0 ? (
                  <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-[3rem] border border-dashed border-slate-200 dark:border-slate-800">
                    <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6">
                      <Search className="text-slate-300" size={40} />
                    </div>
                    <h3 className="text-xl font-bold text-slate-400">No hadiths found</h3>
                    <p className="text-slate-500 mt-2">Try adjusting your search or check your bookmarks.</p>
                  </div>
                ) : (
                  (showBookmarks ? filteredBookmarks : filteredHadiths).map((h) => {
                    const colId = h.collectionId || selectedCollection?.id;
                    const cacheKey = `hadith_trans_${lang}_${colId}_${h.number}`;
                    const translation = localStorage.getItem(cacheKey) || h.translation;
                    
                    const grade = getGrade(h);
                    const narrator = getNarrator(h.hadith);

                    return (
                      <div key={`${h.collectionId || selectedCollection?.id}-${h.number}`} className={`bg-white dark:bg-slate-900 rounded-[3rem] border shadow-sm p-10 space-y-10 group hover:shadow-md transition-all relative overflow-hidden ${grade.border}`}>
                        {/* Grade Indicator Bar */}
                        <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${grade.bar}`} />
                        
                        <div className="flex items-center justify-between border-b border-slate-50 dark:border-slate-800 pb-4">
                          <div className="flex items-center gap-3">
                            <span className="px-4 py-1.5 bg-slate-50 dark:bg-slate-800 rounded-full text-[10px] font-black uppercase text-slate-400 tracking-widest">
                              {showBookmarks ? h.collectionName : `Hadith #${h.number}`}
                            </span>
                            {showBookmarks && (
                              <span className="px-4 py-1.5 bg-emerald-50 dark:bg-emerald-900/30 rounded-full text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-widest">
                                #{h.number}
                              </span>
                            )}
                            <div className={`flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest ${grade.color}`}>
                              {grade.icon}
                              {grade.label}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {showBookmarks && (
                              <button
                                onClick={() => jumpToHadith(h)}
                                className="p-3 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl hover:bg-emerald-100 transition-all flex items-center gap-2 text-xs font-bold"
                                title="Go to Hadith"
                              >
                                <RefreshCw size={16} />
                                <span className="hidden md:inline">Go to Hadith</span>
                              </button>
                            )}
                            <button 
                              onClick={() => toggleBookmark(h)}
                              className={`p-3 rounded-2xl transition-all ${isHadithBookmarked(h.number, h.collectionId) ? 'bg-rose-50 dark:bg-rose-900/30 text-rose-500' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-rose-500'}`}
                            >
                              <Heart size={20} className={isHadithBookmarked(h.number, h.collectionId) ? 'fill-current' : ''} />
                            </button>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-quran text-4xl leading-[2.2] text-slate-900 dark:text-white" dir="rtl">
                            {h.arab}
                          </p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-8 rounded-3xl italic text-slate-600 dark:text-slate-400 text-lg leading-relaxed relative group/trans">
                          <span className="absolute -top-4 -left-2 text-6xl text-emerald-500/10 font-serif leading-none">“</span>
                          
                          {lang !== 'id' ? (
                            <div className="space-y-4">
                              {translation ? (
                                <>
                                  <div className="flex items-center justify-between gap-2 text-emerald-600 dark:text-emerald-400 not-italic font-bold text-xs uppercase tracking-widest mb-2">
                                    <div className="flex items-center gap-2">
                                      <Sparkles size={14} />
                                      AI Translation ({lang})
                                    </div>
                                    <button
                                      onClick={() => translateSingle(h)}
                                      disabled={translating[h.number]}
                                      className="text-[10px] hover:underline flex items-center gap-1"
                                    >
                                      {translating[h.number] ? <Loader2 size={10} className="animate-spin" /> : <RefreshCw size={10} />}
                                      Refresh
                                    </button>
                                  </div>
                                  <p className="not-italic text-slate-800 dark:text-slate-200">
                                    {translation}
                                  </p>
                                  <details className="mt-4">
                                    <summary className="cursor-pointer text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                                      View original (Indonesian)
                                    </summary>
                                    <p className="mt-2 text-sm opacity-60 italic">
                                      {h.hadith}
                                    </p>
                                  </details>
                                </>
                              ) : (
                                <div className="flex flex-col items-center justify-center py-4 space-y-3">
                                  <p className="text-sm opacity-60">{h.hadith}</p>
                                  <button
                                    onClick={() => translateSingle(h)}
                                    disabled={translating[h.number]}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all disabled:opacity-50 shadow-lg shadow-emerald-500/20"
                                  >
                                    {translating[h.number] ? (
                                      <Loader2 size={14} className="animate-spin" />
                                    ) : (
                                      <Sparkles size={14} />
                                    )}
                                    Translate to {lang}
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <p>{h.hadith}</p>
                          )}

                          <a 
                            href={`https://translate.google.com/?sl=ar&tl=${lang}&text=${encodeURIComponent(h.arab)}&op=translate`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute right-4 top-4 p-2 opacity-0 group-hover/trans:opacity-100 transition-opacity text-emerald-600 hover:text-emerald-700 bg-white/50 dark:bg-slate-800/50 rounded-xl backdrop-blur-sm"
                            title="Translate with Google"
                          >
                            <Languages size={18} />
                          </a>
                        </div>

                        {/* Footnotes Section */}
                        <div className="pt-6 border-t border-slate-50 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">{t('hadith.narratorInfo')}</span>
                            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                              <Users size={14} className="text-emerald-500" />
                              <span className="text-sm font-medium">{narrator}</span>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">{t('hadith.authenticitySource')}</span>
                            <div className="flex flex-wrap gap-2">
                            <div className={`flex items-center gap-1 px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${grade.color}`}>
                              {grade.icon}
                              {grade.label}
                            </div>
                              <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg text-[10px] font-bold uppercase tracking-wider">
                                Sahih {h.collectionName || selectedCollection?.name}
                              </span>
                              <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg text-[10px] font-bold uppercase tracking-wider">
                                #{h.number}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Pagination - Enhanced navigation controls */}
              {!showBookmarks && hadiths.length > 1 && (
                <div className={`flex flex-col sm:flex-row items-center justify-between gap-6 bg-white dark:bg-slate-900 p-8 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-sm ${isRTL ? 'sm:flex-row-reverse' : ''}`}>
                  <div className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                    <button 
                      disabled={page === 1 || loading}
                      onClick={() => { setPage(1); fetchHadiths(selectedCollection!.id, 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      className="p-3 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl font-bold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 transition-colors flex items-center"
                      title="First Page"
                    >
                      <ChevronLeft size={18} className={isRTL ? 'rotate-180' : ''} />
                      <ChevronLeft size={18} className={`${isRTL ? '-mr-3 rotate-180' : '-ml-3'}`} />
                    </button>
                    <button 
                      disabled={page === 1 || loading}
                      onClick={() => changePage(-1)}
                      className={`px-6 py-3 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-2xl font-bold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 transition-colors flex items-center ${isRTL ? 'flex-row-reverse' : ''}`}
                    >
                      <ChevronLeft size={18} className={isRTL ? 'rotate-180 ml-2' : 'mr-2'} />
                      {isRTL ? 'السابق' : 'Previous'}
                    </button>
                  </div>

                  <div className="flex flex-col items-center gap-2">
                    <div className="flex items-center gap-4">
                      <span className="text-xl font-black text-slate-800 dark:text-white">{page}</span>
                      <span className="text-slate-300 dark:text-slate-700 font-bold">/</span>
                      <span className="text-xl font-bold text-slate-400 dark:text-slate-600">{totalPages}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input 
                        type="number"
                        min="1"
                        max={totalPages}
                        placeholder={isRTL ? "صفحة" : "Page"}
                        className={`w-16 px-2 py-1 bg-slate-50 dark:bg-slate-800 border-none rounded-lg text-xs text-center font-bold focus:ring-2 focus:ring-emerald-500/20`}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const p = parseInt((e.target as HTMLInputElement).value);
                            if (!isNaN(p) && p >= 1 && p <= totalPages) {
                              setPage(p);
                              fetchHadiths(selectedCollection!.id, p);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }
                          }
                        }}
                      />
                    </div>
                  </div>

                  <div className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                    <button 
                      disabled={page >= totalPages || loading}
                      onClick={() => changePage(1)}
                      className={`px-6 py-3 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center shadow-lg shadow-emerald-500/20 ${isRTL ? 'flex-row-reverse' : ''}`}
                    >
                      {isRTL ? 'التالي' : 'Next'}
                      <ChevronLeft size={18} className={isRTL ? 'ml-2' : 'rotate-180 ml-2'} />
                    </button>
                    <button 
                      disabled={page >= totalPages || loading}
                      onClick={() => { setPage(totalPages); fetchHadiths(selectedCollection!.id, totalPages); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      className="p-3 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl font-bold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-slate-100 transition-colors flex items-center"
                      title="Last Page"
                    >
                      <ChevronLeft size={18} className={isRTL ? '' : 'rotate-180'} />
                      <ChevronLeft size={18} className={`${isRTL ? '-ml-3' : '-mr-3 rotate-180'}`} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default HadithBrowser;
