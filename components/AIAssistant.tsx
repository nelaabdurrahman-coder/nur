
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Sparkles, User, Bot, RefreshCw, AlertCircle, WifiOff, MapPin, Mic, MicOff, Volume2, VolumeX, Copy, Check, Loader2, ExternalLink, Link as LinkIcon, Save, Book, Compass, MessageSquare, Share2, Users, X, Library, Search } from 'lucide-react';
import { GoogleGenAI, Modality, Type, FunctionDeclaration } from '@google/genai';
import { Language, UserStats } from '../types';
import { auth, db, collection, query, where, onSnapshot, onAuthStateChanged, addDoc, deleteDoc, serverTimestamp, getDocs, getDoc, doc, orderBy, limit, handleFirestoreError, OperationType } from '../src/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { getUserStats } from '../src/services/statsService';

interface ChatMessage {
  role: 'user' | 'bot';
  content: string;
  links?: { uri: string; title: string }[];
  isSpeaking?: boolean;
}

interface AIAssistantProps {
  location?: { lat: number; lon: number } | null;
  lang: Language;
  t: (path: string, options?: any) => any;
  autoStartVoice?: boolean;
  onVoiceStarted?: () => void;
  onListeningChange?: (isListening: boolean) => void;
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  onNavigate?: (section: string) => void;
}

const AIAssistant: React.FC<AIAssistantProps> = ({ 
  location, lang, t, autoStartVoice, onVoiceStarted, onListeningChange, initialPrompt, onClearInitialPrompt, onNavigate 
}) => {
  const getGreeting = useCallback(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return t('ai.greeting_morning');
    if (hour >= 12 && hour < 17) return t('ai.greeting_afternoon');
    if (hour >= 17 && hour < 21) return t('ai.greeting_evening');
    return t('ai.greeting_night');
  }, [t]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  
  const [savedResponses, setSavedResponses] = useState<ChatMessage[]>(() => {
    const saved = localStorage.getItem('nur_ai_saved_responses');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [input, setInput] = useState('');
  const [interimInput, setInterimInput] = useState('');
  const [activePromptCategory, setActivePromptCategory] = useState<string>('reflection');
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isAutoSpeak, setIsAutoSpeak] = useState(() => {
    return localStorage.getItem('nur_ai_autospeak') === 'true';
  });
  const [isHandsFree, setIsHandsFree] = useState(() => {
    return localStorage.getItem('nur_ai_handsfree') === 'true';
  });
  
  const [userGroups, setUserGroups] = useState<{id: string, name: string}[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isSharingToGroup, setIsSharingToGroup] = useState(false);
  const [sharingMessage, setSharingMessage] = useState<string | null>(null);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const recognitionRef = useRef<any>(null);

  const isRTL = ['ar', 'fa', 'ur', 'he', 'ps', 'sd'].includes(lang);

  useEffect(() => {
    localStorage.setItem('nur_ai_autospeak', String(isAutoSpeak));
  }, [isAutoSpeak]);

  useEffect(() => {
    localStorage.setItem('nur_ai_handsfree', String(isHandsFree));
  }, [isHandsFree]);

  useEffect(() => {
    if (onListeningChange) onListeningChange(isListening);
  }, [isListening, onListeningChange]);

  // Persistence: Save history whenever messages change
  useEffect(() => {
    if (messages.length > 0) {
      // Strip transient state like isSpeaking before saving to localStorage
      const historyToSave = messages.map(({ isSpeaking, ...rest }) => rest);
      localStorage.setItem('nur_ai_history', JSON.stringify(historyToSave));
    }
  }, [messages]);

  useEffect(() => {
    localStorage.setItem('nur_ai_saved_responses', JSON.stringify(savedResponses));
  }, [savedResponses]);

  // Load chat history from Firestore or LocalStorage
  useEffect(() => {
    const loadFromLocalStorage = () => {
      const savedHistory = localStorage.getItem('nur_ai_history');
      if (savedHistory) {
        try {
          setHistory(JSON.parse(savedHistory));
        } catch (e) {
          console.error("Failed to parse saved AI history:", e);
        }
      }
      setMessages([{ role: 'bot', content: getGreeting() }]);
    };

    const loadFromFirestore = async (uid: string) => {
      setIsHistoryLoading(true);
      try {
        const q = query(
          collection(db, `users/${uid}/chatHistory`),
          orderBy('timestamp', 'asc')
        );
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const historyData = snapshot.docs.map(doc => {
            const data = doc.data();
            return {
              role: data.role,
              content: data.content,
              links: data.links
            } as ChatMessage;
          });
          setHistory(historyData);
          setMessages([{ role: 'bot', content: getGreeting() }]);
        } else {
          loadFromLocalStorage();
        }
      } catch (err) {
        console.error("Error loading chat history from Firestore:", err);
        loadFromLocalStorage();
      } finally {
        setIsHistoryLoading(false);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        loadFromFirestore(user.uid);
      } else {
        loadFromLocalStorage();
      }
    });

    return () => unsubscribe();
  }, [getGreeting]);

  const saveMessageToFirestore = async (msg: ChatMessage) => {
    const user = auth.currentUser;
    if (!user) return;

    try {
      await addDoc(collection(db, `users/${user.uid}/chatHistory`), {
        role: msg.role,
        content: msg.content,
        links: msg.links || null,
        timestamp: serverTimestamp()
      });
    } catch (err) {
      console.error("Error saving message to Firestore:", err);
      // We don't want to break the UI if saving fails, but we log it
    }
  };

  const toggleSaveResponse = (msg: ChatMessage) => {
    const isSaved = savedResponses.some(r => r.content === msg.content && r.role === msg.role);
    if (isSaved) {
      setSavedResponses(prev => prev.filter(r => !(r.content === msg.content && r.role === msg.role)));
    } else {
      setSavedResponses(prev => [...prev, msg]);
    }
  };

  const isResponseSaved = (msg: ChatMessage) => {
    return savedResponses.some(r => r.content === msg.content && r.role === msg.role);
  };

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setUserGroups([]);
      return;
    }

    const q = query(collection(db, 'groups'), where('members', 'array-contains', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const g = snapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name }));
      setUserGroups(g);
    });

    return () => unsubscribe();
  }, []);

  const shareToGroup = async (groupId: string) => {
    if (!sharingMessage || !auth.currentUser) return;
    
    try {
      await addDoc(collection(db, `groups/${groupId}/activities`), {
        groupId: groupId,
        userId: auth.currentUser.uid,
        userName: auth.currentUser.displayName || 'User',
        activityType: 'AI Insight Shared',
        points: 5,
        content: sharingMessage,
        timestamp: serverTimestamp()
      });
      
      setShareSuccess("Shared to group!");
      setTimeout(() => {
        setShareSuccess(null);
        setIsSharingToGroup(false);
        setSharingMessage(null);
      }, 2000);
    } catch (err) {
      console.error('Error sharing to group:', err);
      setError("Failed to share to group.");
    }
  };

  const handleShareResponse = async (msg: ChatMessage) => {
    const shareText = `Nur AI Assistant:\n\n${msg.content}\n\nShared from Nur - Your Islamic Companion`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Nur AI Response',
          text: shareText,
        });
      } catch (err) {
        console.error('Error sharing:', err);
      }
    } else {
      copyToClipboard(msg.content, -1); // Use -1 to avoid showing checkmark on a specific message if not needed, or handle it
    }
  };

  // Handle language updates for the greeting if history is empty
  useEffect(() => {
    const currentGreeting = getGreeting();
    if (messages.length === 1 && messages[0].role === 'bot' && messages[0].content !== currentGreeting) {
      setMessages([{ role: 'bot', content: currentGreeting }]);
    }
  }, [lang, t, getGreeting]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isTyping]);

  // Speech Recognition Logic
  const startListening = useCallback(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Speech recognition is not supported in this browser.");
      return;
    }

    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang === 'ar' ? 'ar-SA' : lang === 'sq' ? 'sq-AL' : 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
      setInterimInput('');
    };

    recognition.onresult = (event: any) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (finalTranscript) {
        setInput(prev => (prev + ' ' + finalTranscript).trim());
        setInterimInput('');
      } else {
        setInterimInput(interimTranscript);
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error', event.error);
      setIsListening(false);
      if (event.error === 'not-allowed') {
        setError("Microphone access denied. Please check your browser permissions.");
      } else if (event.error === 'network') {
        setError("Network error during speech recognition.");
      } else {
        setError(`Speech recognition error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimInput('');
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (e) {
      console.error("Failed to start recognition:", e);
      setError("Could not start microphone. It might be in use by another app.");
    }
  }, [lang]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  }, []);

  // Hand-off from global wake word
  useEffect(() => {
    if (autoStartVoice) {
      startListening();
      if (onVoiceStarted) onVoiceStarted();
    }
  }, [autoStartVoice, startListening, onVoiceStarted]);

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const sendMessage = useCallback(async (text: string, isRetry = false) => {
    if (!text.trim() || isTyping || !isOnline) return;
    
    if (isListening) stopListening();

    const userMsg = text.trim();
    if (!isRetry) {
      const newMessage: ChatMessage = { role: 'user', content: userMsg };
      setMessages(prev => [...prev, newMessage]);
      saveMessageToFirestore(newMessage);
      setInput('');
    }
    
    setIsTyping(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const navigateFunction: FunctionDeclaration = {
        name: "navigateToSection",
        parameters: {
          type: Type.OBJECT,
          description: "Navigate to a specific section of the app based on user request.",
          properties: {
            section: {
              type: Type.STRING,
              description: "The section to navigate to. Valid options: dashboard, quran, hadith, account, prayer, names, ai, zakat, tasbih, ramadan (calendar), settings, hijri_converter, theme_customizer.",
              enum: ["dashboard", "quran", "hadith", "account", "prayer", "names", "ai", "zakat", "tasbih", "ramadan", "settings", "hijri_converter", "theme_customizer"]
            },
          },
          required: ["section"],
        },
      };

      const getUserGroupsFunction: FunctionDeclaration = {
        name: "getUserGroups",
        parameters: {
          type: Type.OBJECT,
          description: "Retrieve a list of groups the current user is a member of.",
          properties: {},
        },
      };

      const getGroupDetailsFunction: FunctionDeclaration = {
        name: "getGroupDetails",
        parameters: {
          type: Type.OBJECT,
          description: "Retrieve detailed information about a specific group, including member count and recent activities.",
          properties: {
            groupId: {
              type: Type.STRING,
              description: "The unique ID of the group to retrieve details for.",
            },
          },
          required: ["groupId"],
        },
      };

      const getPrayerTimesFunction: FunctionDeclaration = {
        name: "getPrayerTimes",
        parameters: {
          type: Type.OBJECT,
          description: "Retrieve today's prayer times for the user's current location.",
          properties: {},
        },
      };

      const getVerseOfDayFunction: FunctionDeclaration = {
        name: "getVerseOfDay",
        parameters: {
          type: Type.OBJECT,
          description: "Retrieve a random beautiful Quranic verse with translation.",
          properties: {},
        },
      };

      const searchQuranFunction: FunctionDeclaration = {
        name: "searchQuran",
        parameters: {
          type: Type.OBJECT,
          description: "Search the Quran for a specific keyword or topic.",
          properties: {
            keyword: {
              type: Type.STRING,
              description: "The keyword or topic to search for in translated text.",
            },
          },
          required: ["keyword"],
        },
      };

      const getMySpiritualProgressFunction: FunctionDeclaration = {
        name: "getMySpiritualProgress",
        parameters: {
          type: Type.OBJECT,
          description: "Retrieve the user's current spiritual stats, levels, and streak.",
          properties: {},
        },
      };

      const tools = [{ functionDeclarations: [
        navigateFunction, 
        getUserGroupsFunction, 
        getGroupDetailsFunction,
        getPrayerTimesFunction,
        getVerseOfDayFunction,
        searchQuranFunction,
        getMySpiritualProgressFunction
      ] }];

      const systemInstruction = `You are 'Nur AI', a wise and compassionate Islamic spiritual assistant. 
          Your goal is to answer questions about Islam, provide daily reflections, and offer spiritual guidance based on the Quran and Sunnah.
          Always respond in the language the user speaks (ISO code: ${lang}). 
          Tone: wise, respectful, empathetic, and encouraging. 
          Location: ${location ? `${location.lat}, ${location.lon}` : 'Global'}. 
          Current Time: ${new Date().toISOString()}.
          When providing guidance, be gentle and use relevant verses or hadiths to support your points.
          Use markdown for better formatting (bolding, lists, etc.).
          
          You have tools to help the user:
          1. 'navigateToSection': Use this if the user asks to open a specific feature (like the Quran, Prayer Times, Calendar, Settings, etc.).
          2. 'getUserGroups': Use this to find out which groups the user belongs to.
          3. 'getGroupDetails': Use this to get more information about a specific group (members, activities) when the user asks about a particular group.
          
          The 'ramadan' section is also the 'Calendar' section.
          The 'theme_customizer' section is for changing the app's appearance, colors, and layout.
          If the user says "open everything" or similar, explain that you can open any section and list them.`;

      let contents = messages.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }]
      }));
      contents.push({ role: 'user', parts: [{ text: userMsg }] });

      let response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents,
        tools,
        toolConfig: {
          includeServerSideToolInvocations: true,
          functionCallingConfig: {
            mode: 'AUTO'
          }
        },
        config: {
          systemInstruction
        }
      } as any);

      // Handle function calls in a loop to support multi-turn tool use if needed
      while (response.functionCalls && response.functionCalls.length > 0) {
        const functionResponses = [];
        
        for (const call of response.functionCalls) {
          if (call.name === "navigateToSection" && onNavigate) {
            const section = (call.args as any).section;
            onNavigate(section);
            functionResponses.push({
              name: call.name,
              response: { success: true, message: `Navigated to ${section}` }
            });
          } else if (call.name === "getUserGroups") {
            if (!auth.currentUser) {
              functionResponses.push({ name: call.name, response: { error: "User not authenticated" } });
              continue;
            }
            let snapshot;
            try {
              const q = query(collection(db, 'groups'), where('members', 'array-contains', auth.currentUser.uid));
              snapshot = await getDocs(q);
            } catch (error) {
              handleFirestoreError(error, OperationType.GET, 'groups');
              continue; // Should not reach here as handleFirestoreError throws
            }
            const groups = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            functionResponses.push({ name: call.name, response: { groups } });
          } else if (call.name === "getGroupDetails") {
            const { groupId } = call.args as any;
            let groupDoc;
            try {
              groupDoc = await getDoc(doc(db, 'groups', groupId));
            } catch (error) {
              handleFirestoreError(error, OperationType.GET, `groups/${groupId}`);
              continue;
            }
            
            if (!groupDoc.exists()) {
              functionResponses.push({ name: call.name, response: { error: "Group not found" } });
              continue;
            }

            const groupData = groupDoc.data();
            let activitiesSnapshot;
            try {
              const activitiesQ = query(
                collection(db, `groups/${groupId}/activities`),
                orderBy('timestamp', 'desc'),
                limit(5)
              );
              activitiesSnapshot = await getDocs(activitiesQ);
            } catch (error) {
              handleFirestoreError(error, OperationType.GET, `groups/${groupId}/activities`);
              continue;
            }
            const activities = activitiesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            functionResponses.push({
              name: call.name,
              response: {
                name: groupData.name,
                memberCount: groupData.members?.length || 0,
                recentActivities: activities
              }
            });
          } else if (call.name === "getPrayerTimes") {
            if (!location) {
              functionResponses.push({ name: call.name, response: { error: "User location not available. Please enable location permissions." } });
              continue;
            }
            try {
              const res = await fetch(`https://api.aladhan.com/v1/timings?latitude=${location.lat}&longitude=${location.lon}&method=2`);
              const data = await res.json();
              functionResponses.push({ name: call.name, response: { timings: data.data.timings, date: data.data.date } });
            } catch (err) {
              functionResponses.push({ name: call.name, response: { error: "Failed to fetch prayer times." } });
            }
          } else if (call.name === "getVerseOfDay") {
            try {
              const randomAyahNum = Math.floor(Math.random() * 6236) + 1;
              const [arRes, enRes] = await Promise.all([
                fetch(`https://api.alquran.cloud/v1/ayah/${randomAyahNum}`),
                fetch(`https://api.alquran.cloud/v1/ayah/${randomAyahNum}/en.asad`)
              ]);
              const arData = await arRes.json();
              const enData = await enRes.json();
              functionResponses.push({ 
                name: call.name, 
                response: { 
                  arabic: arData.data.text,
                  translation: enData.data.text,
                  reference: `${enData.data.surah.englishName} ${enData.data.numberInSurah}`
                } 
              });
            } catch (err) {
              functionResponses.push({ name: call.name, response: { error: "Failed to fetch verse of the day." } });
            }
          } else if (call.name === "searchQuran") {
            const { keyword } = call.args as any;
            try {
              const res = await fetch(`https://api.alquran.cloud/v1/search/${encodeURIComponent(keyword)}/all/en.asad`);
              const data = await res.json();
              const matches = (data.data.matches || []).slice(0, 3).map((m: any) => ({
                text: m.text,
                reference: `${m.surah.englishName} ${m.numberInSurah}`
              }));
              functionResponses.push({ name: call.name, response: { matches } });
            } catch (err) {
              functionResponses.push({ name: call.name, response: { error: "Failed to search Quran." } });
            }
          } else if (call.name === "getMySpiritualProgress") {
            if (!auth.currentUser) {
              functionResponses.push({ name: call.name, response: { error: "User not authenticated" } });
              continue;
            }
            const stats = await getUserStats(auth.currentUser.uid);
            functionResponses.push({ name: call.name, response: { stats } });
          }
        }

        if (functionResponses.length > 0) {
          // Add the model's call and our response to the conversation
          contents.push({ role: 'model', parts: response.candidates[0].content.parts });
          contents.push({
            role: 'user',
            parts: functionResponses.map(res => ({
              functionResponse: {
                name: res.name,
                response: res.response
              }
            }))
          });

          // Get the next response from the model
          response = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents,
            tools,
            toolConfig: {
              includeServerSideToolInvocations: true,
              functionCallingConfig: {
                mode: 'AUTO'
              }
            },
            config: { 
              systemInstruction
            }
          } as any);
        } else {
          break;
        }
      }

      const botText = response.text || "---";
      const links = (response.candidates?.[0]?.groundingMetadata?.groundingChunks || [])
        .map(c => c.web ? { uri: c.web.uri, title: c.web.title } : null)
        .filter((l): l is {uri: string, title: string} => l !== null);
      
      const botMessage: ChatMessage = { role: 'bot', content: botText, links };
      setMessages(prev => [...prev, botMessage]);
      saveMessageToFirestore(botMessage);

      if (isAutoSpeak) {
        // Delay slightly to ensure state is updated
        setTimeout(() => {
          setMessages(current => {
            const lastIdx = current.length - 1;
            if (current[lastIdx] && current[lastIdx].role === 'bot') {
              speakText(botText, lastIdx);
            }
            return current;
          });
        }, 100);
      }
    } catch (err) {
      console.error(err);
      setError(t('ai.error'));
    } finally {
      setIsTyping(false);
    }
  }, [isTyping, isOnline, isListening, stopListening, lang, location, t]);

  // Handle initial prompt from Dashboard
  useEffect(() => {
    if (initialPrompt) {
      sendMessage(initialPrompt);
      if (onClearInitialPrompt) onClearInitialPrompt();
    }
  }, [initialPrompt, onClearInitialPrompt, sendMessage]);

  const handleSend = () => {
    if (!input.trim()) return;
    sendMessage(input);
  };

  const handleRetry = () => {
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user');
    if (lastUserMsg) {
      sendMessage(lastUserMsg.content, true);
    }
  };

  const copyToClipboard = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedId(index);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleReset = async () => {
    if (window.confirm(t('ai.reset') + "?")) {
      const resetMsg: ChatMessage[] = [{ role: 'bot', content: getGreeting() }];
      setMessages(resetMsg);
      localStorage.removeItem('nur_ai_history');

      const user = auth.currentUser;
      if (user) {
        try {
          const q = query(collection(db, `users/${user.uid}/chatHistory`));
          const snapshot = await getDocs(q);
          const deletePromises = snapshot.docs.map(d => deleteDoc(d.ref));
          await Promise.all(deletePromises);
        } catch (err) {
          console.error("Error clearing Firestore chat history:", err);
        }
      }
    }
  };

  const handleSuggestion = (suggestion: string) => {
    setInput(suggestion);
  };

  const PREDEFINED_PROMPTS = [
    {
      id: 'reflection',
      label: t('ai.category_reflection') || 'Reflection',
      icon: <Sparkles size={14} />,
      prompts: [
        t('ai.prompt_reflection_1') || "Give me a daily reflection based on a Quranic verse.",
        t('ai.prompt_reflection_2') || "How can I improve my mindfulness in prayer today?",
        t('ai.prompt_reflection_3') || "What is a good morning dhikr for gratitude?"
      ]
    },
    {
      id: 'guidance',
      label: t('ai.category_guidance') || 'Guidance',
      icon: <Compass size={14} />,
      prompts: [
        t('ai.prompt_guidance_1') || "How do I deal with stress from an Islamic perspective?",
        t('ai.prompt_guidance_2') || "What does Islam say about patience during trials?",
        t('ai.prompt_guidance_3') || "How can I build a stronger connection with Allah?"
      ]
    },
    {
      id: 'inquiry',
      label: t('ai.category_inquiry') || 'Inquiry',
      icon: <Book size={14} />,
      prompts: [
        t('ai.prompt_inquiry_1') || "Explain the meaning of Surah Al-Fatiha.",
        t('ai.prompt_inquiry_2') || "What are the main themes of Juz Amma?",
        t('ai.prompt_inquiry_3') || "Find verses about the mercy of Allah."
      ]
    }
  ];

  const handleQuickAction = (type: 'reflection' | 'guidance') => {
    const prompt = type === 'reflection' ? t('ai.reflectionPrompt') : t('ai.guidancePrompt');
    setInput(prompt);
  };

  const speakText = async (text: string, index: number) => {
    if (messages[index].isSpeaking) {
      if (currentAudioSourceRef.current) {
        currentAudioSourceRef.current.stop();
        currentAudioSourceRef.current = null;
      }
      setMessages(prev => {
        const up = [...prev];
        if (up[index]) up[index].isSpeaking = false;
        return up;
      });
      return;
    }

    // Stop any current speaking
    if (currentAudioSourceRef.current) {
      currentAudioSourceRef.current.stop();
      currentAudioSourceRef.current = null;
    }
    setMessages(prev => prev.map(m => ({ ...m, isSpeaking: false })));

    try {
      setMessages(prev => {
        const up = [...prev];
        if (up[index]) up[index].isSpeaking = true;
        return up;
      });

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const res = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: { 
          responseModalities: [Modality.AUDIO], 
          speechConfig: { 
            voiceConfig: { 
              prebuiltVoiceConfig: { voiceName: 'Kore' } 
            } 
          } 
        }
      });

      const data = res.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (data) {
        if (!audioContextRef.current) {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        
        const ctx = audioContextRef.current;
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        const bin = atob(data);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        
        const source = ctx.createBufferSource();
        const i16 = new Int16Array(bytes.buffer);
        const buf = ctx.createBuffer(1, i16.length, 24000);
        const chan = buf.getChannelData(0);
        for (let i = 0; i < i16.length; i++) chan[i] = i16[i] / 32768.0;
        
        source.buffer = buf; 
        source.connect(ctx.destination);
        
        source.onended = () => {
          setMessages(prev => { 
            const up = [...prev]; 
            if (up[index]) up[index].isSpeaking = false; 
            return up; 
          });
          currentAudioSourceRef.current = null;
          
          // If hands-free is on, start listening again after speaking
          if (isHandsFree) {
            setTimeout(() => startListening(), 500);
          }
        };
        
        currentAudioSourceRef.current = source;
        source.start();
      }
    } catch (e) { 
      console.error(e);
      setMessages(prev => { 
        const up = [...prev]; 
        if (up[index]) up[index].isSpeaking = false; 
        return up; 
      });
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-14rem)] md:h-[calc(100vh-10rem)] max-w-5xl mx-auto animate-in fade-in duration-500">
      <div className="mb-4 flex items-center justify-between px-2">
        <div className={`flex items-center space-x-3 ${isRTL ? 'space-x-reverse' : ''}`}>
          <div className="p-2.5 bg-emerald-600 rounded-2xl shadow-lg relative overflow-hidden group">
            <Sparkles className="text-white relative z-10" size={24} />
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-500"></div>
          </div>
          <div>
            <h2 className="text-2xl font-black text-slate-800 dark:text-white">Nur AI</h2>
            <div className="flex items-center gap-2">
              <p className="text-slate-500 text-[10px] font-bold uppercase">{isOnline ? t('ai.active') : t('ai.offlineAssistant')}</p>
              <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
              <p className="text-slate-400 text-[10px] font-bold uppercase flex items-center gap-1">
                <Save size={10} /> {t('ai.historySaved') || 'History Persisted'}
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setShowHistory(!showHistory)}
            className={`p-2.5 rounded-xl transition-all hover:shadow-md active:scale-95 border ${showHistory ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 border-emerald-200' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-transparent'}`}
            title={showHistory ? "Hide History" : "Show History"}
          >
            <Library size={18} />
          </button>
          <button 
            onClick={() => setShowSavedOnly(!showSavedOnly)}
            className={`p-2.5 rounded-xl transition-all hover:shadow-md active:scale-95 border ${showSavedOnly ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 border-emerald-200' : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-transparent'}`}
            title={showSavedOnly ? t('ai.show_all') : t('ai.show_saved')}
          >
            <Save size={18} className={showSavedOnly ? 'fill-current' : ''} />
          </button>
          <button 
            onClick={() => setIsAutoSpeak(!isAutoSpeak)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest ${isAutoSpeak ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}
            title={isAutoSpeak ? t('ai.auto_speak_off') : t('ai.auto_speak_on')}
          >
            {isAutoSpeak ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span className="hidden sm:inline">{isAutoSpeak ? t('ai.auto_speak_on') : t('ai.auto_speak_off')}</span>
          </button>
          <button 
            onClick={() => setIsHandsFree(!isHandsFree)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all text-[10px] font-black uppercase tracking-widest ${isHandsFree ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}
            title={isHandsFree ? "Hands-free Off" : "Hands-free On"}
          >
            <Mic size={14} className={isHandsFree ? 'animate-pulse' : ''} />
            <span className="hidden sm:inline">{isHandsFree ? "Hands-free" : "Push to Talk"}</span>
          </button>
          <button 
            onClick={handleReset} 
            className="p-2.5 bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-rose-500 rounded-xl transition-all hover:shadow-md active:scale-95 border border-transparent hover:border-rose-100" 
            title={t('ai.reset')}
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </div>

      <div className="flex-1 bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-xl overflow-hidden flex flex-col relative">
        <div ref={scrollRef} className="flex-1 p-4 md:p-8 space-y-8 overflow-y-auto scrollbar-hide">
          {isHistoryLoading && (
            <div className="flex flex-col items-center justify-center h-full space-y-4">
              <Loader2 className="animate-spin text-emerald-600" size={32} />
              <p className="text-slate-500 font-bold uppercase tracking-widest text-[10px]">{t('ai.loadingHistory') || 'Loading Conversation...'}</p>
            </div>
          )}
          
          {!isHistoryLoading && showHistory && (
            <div className="space-y-8 opacity-60">
              <div className="flex items-center gap-3 px-4">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800"></div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Previous Conversation</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800"></div>
              </div>
              {history.map((msg, idx) => (
                <div key={`hist-${idx}`} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] p-4 rounded-2xl text-sm ${msg.role === 'user' ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300' : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300'}`}>
                    {msg.content}
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-3 px-4">
                <div className="h-px flex-1 bg-emerald-200 dark:bg-emerald-800/50"></div>
                <span className="text-[10px] font-black text-emerald-500 uppercase tracking-[0.2em]">New Conversation Started</span>
                <div className="h-px flex-1 bg-emerald-200 dark:bg-emerald-800/50"></div>
              </div>
            </div>
          )}

          {!isHistoryLoading && (showSavedOnly ? savedResponses : messages).length === 0 && showSavedOnly && (
            <div className="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-50">
              <Save size={48} className="text-slate-300" />
              <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">{t('ai.no_saved')}</p>
            </div>
          )}
          
          {!isHistoryLoading && (showSavedOnly ? savedResponses : messages).length === 1 && !showSavedOnly && (
            <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
              <div className="space-y-6">
                <div className="flex items-center gap-2 px-2 overflow-x-auto scrollbar-hide pb-2">
                  {PREDEFINED_PROMPTS.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => setActivePromptCategory(cat.id)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest transition-all shrink-0 border ${
                        activePromptCategory === cat.id 
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg shadow-emerald-500/20' 
                          : 'bg-white dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700 hover:border-emerald-200'
                      }`}
                    >
                      {cat.icon}
                      <span>{cat.label}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-2 px-2">
                  {PREDEFINED_PROMPTS.find(c => c.id === activePromptCategory)?.prompts.map((p, i) => (
                    <button
                      key={i}
                      onClick={() => handleSuggestion(p)}
                      className="flex items-center gap-3 p-4 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl text-left hover:border-emerald-500 hover:bg-emerald-50/30 dark:hover:bg-emerald-900/10 transition-all group"
                    >
                      <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded-xl text-slate-400 group-hover:text-emerald-600 transition-colors">
                        <MessageSquare size={14} />
                      </div>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white">
                        {p}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">{t('ai.introSubtitle')}</p>
                <div className="flex flex-wrap gap-2">
                  {(() => {
                    const suggestions = t('ai.suggestions', { returnObjects: true });
                    const suggestionsArray = Array.isArray(suggestions) ? suggestions : [];
                    return suggestionsArray.map((s, i) => (
                      <button 
                        key={i} 
                        onClick={() => handleSuggestion(s)}
                        className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-full text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-emerald-500 hover:text-emerald-600 transition-all shadow-sm"
                      >
                        {s}
                      </button>
                    ));
                  })()}
                </div>
              </div>
            </div>
          )}

          {(showSavedOnly ? savedResponses : messages).map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-in slide-in-from-bottom-2 duration-300`}>
              <div className={`flex items-start max-w-[90%] gap-3 ${msg.role === 'user' ? (isRTL ? 'flex-row' : 'flex-row-reverse') : (isRTL ? 'flex-row-reverse' : 'flex-row')}`}>
                <div className={`shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center shadow-md ${msg.role === 'user' ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-800'}`}>
                  {msg.role === 'user' ? <User size={20} /> : <Bot size={20} />}
                </div>
                <div className={`flex flex-col gap-3 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`p-5 rounded-[2rem] text-[15px] leading-relaxed shadow-xl border transition-all ${msg.role === 'user' ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-100 dark:border-slate-800 hover:border-emerald-100'}`}>
                    {msg.content}
                    {msg.role === 'bot' && (
                      <div className="flex gap-2 mt-4 pt-4 border-t border-slate-50 dark:border-slate-800">
                        <button onClick={() => speakText(msg.content, idx)} className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-emerald-600 transition-all" title="Speak">
                          {msg.isSpeaking ? <Loader2 size={16} className="animate-spin text-emerald-500" /> : <Volume2 size={16} />}
                        </button>
                        <button onClick={() => copyToClipboard(msg.content, idx)} className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-emerald-600 transition-all" title="Copy">
                          {copiedId === idx ? <Check size={16} className="text-emerald-500" /> : <Copy size={16} />}
                        </button>
                        <button onClick={() => toggleSaveResponse(msg)} className={`p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-all ${isResponseSaved(msg) ? 'text-emerald-500' : 'text-slate-400 hover:text-emerald-600'}`} title={isResponseSaved(msg) ? "Unsave" : "Save"}>
                          <Save size={16} className={isResponseSaved(msg) ? 'fill-current' : ''} />
                        </button>
                        <button onClick={() => handleShareResponse(msg)} className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-emerald-600 transition-all" title="Share External">
                          <Share2 size={16} />
                        </button>
                        <button 
                          onClick={() => {
                            setSharingMessage(msg.content);
                            setIsSharingToGroup(true);
                          }} 
                          className="p-2 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-emerald-600 transition-all" 
                          title="Share to Group"
                        >
                          <Users size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                  
                  {msg.links && msg.links.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-1">
                      {msg.links.map((link, lIdx) => (
                        <a 
                          key={lIdx} 
                          href={link.uri} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 px-4 py-2 bg-slate-50 dark:bg-slate-800/50 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 border border-slate-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-800 rounded-full transition-all group"
                        >
                          <div className="p-1 bg-white dark:bg-slate-900 rounded-full border border-slate-100 dark:border-slate-800 group-hover:text-emerald-600">
                            <LinkIcon size={10} />
                          </div>
                          <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 truncate max-w-[140px]">
                            {link.title || 'Source'}
                          </span>
                          <ExternalLink size={10} className="text-slate-300 group-hover:text-emerald-400" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex items-center space-x-2 text-xs text-slate-400 font-black uppercase tracking-widest animate-pulse p-2">
              <Loader2 size={14} className="animate-spin" />
              <span>{t('ai.thinking')}</span>
            </div>
          )}
          {error && (
            <div className="flex flex-col gap-3 p-6 bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-900/30 rounded-[2rem] text-rose-600 dark:text-rose-400 text-sm animate-in shake duration-500">
              <div className="flex items-center gap-3">
                <AlertCircle size={20} />
                <span className="font-bold">{error}</span>
              </div>
              <button 
                onClick={handleRetry}
                className="flex items-center justify-center gap-2 px-6 py-2 bg-rose-600 text-white rounded-xl font-black uppercase tracking-widest hover:bg-rose-700 transition-all active:scale-95 self-start"
              >
                <RefreshCw size={14} /> {t('ai.retry')}
              </button>
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800">
          <div className="flex gap-2 max-w-4xl mx-auto relative items-center">
            
            {/* Voice Input Button */}
            <button 
              onClick={toggleListening}
              className={`p-4 rounded-full transition-all relative z-10 ${isListening ? 'bg-rose-500 text-white shadow-[0_0_20px_rgba(244,63,94,0.4)] animate-pulse' : 'bg-white dark:bg-slate-900 text-slate-400 hover:text-emerald-600 border border-slate-200 dark:border-slate-700 shadow-sm'}`}
              title="Speak to Nur"
            >
              {isListening ? <Mic size={20} className="animate-bounce" /> : <Mic size={20} />}
              {isListening && (
                <div className="absolute -top-1 -right-1 w-3 h-3 bg-white border-2 border-rose-500 rounded-full"></div>
              )}
            </button>

            <div className="relative flex-1 group">
              <input 
                type="text" 
                placeholder={isListening ? "Listening..." : t('ai.placeholder')} 
                className={`w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-full px-6 py-4 outline-none focus:ring-4 focus:ring-emerald-500/10 text-slate-900 dark:text-white transition-all shadow-sm ${isListening ? 'placeholder:text-rose-400 italic' : ''}`} 
                value={input} 
                onChange={(e) => setInput(e.target.value)} 
                onKeyDown={(e) => e.key === 'Enter' && handleSend()} 
                disabled={!isOnline}
              />
              {isListening && interimInput && (
                <div className="absolute left-6 top-1/2 -translate-y-1/2 pointer-events-none opacity-40 italic text-slate-500 dark:text-slate-400 truncate pr-20">
                  <span className="invisible">{input}</span>
                  <span>{input ? ' ' + interimInput : interimInput}</span>
                </div>
              )}
              {isListening && (
                <div className="absolute right-6 top-1/2 -translate-y-1/2 flex items-center space-x-1">
                  <div className="w-1 h-3 bg-rose-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                  <div className="w-1 h-4 bg-rose-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                  <div className="w-1 h-3 bg-rose-400 rounded-full animate-bounce"></div>
                </div>
              )}
            </div>

            <button 
              id="ai-send-btn"
              onClick={handleSend} 
              disabled={!input.trim() || isTyping || !isOnline}
              className="p-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:scale-100 flex items-center justify-center shrink-0"
            >
              <Send size={20} />
            </button>
          </div>
        </div>
      </div>

      {/* Group Selection Modal */}
      <AnimatePresence>
        {isSharingToGroup && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="p-6 bg-emerald-900 text-white flex items-center justify-between">
                <h3 className="text-xl font-black uppercase tracking-tight">Share to Group</h3>
                <button 
                  onClick={() => setIsSharingToGroup(false)}
                  className="p-2 bg-emerald-800 rounded-xl hover:bg-emerald-700 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              
              <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
                {shareSuccess ? (
                  <div className="flex flex-col items-center justify-center py-8 text-emerald-600 space-y-3">
                    <Check size={48} className="animate-bounce" />
                    <p className="font-black uppercase tracking-widest text-sm">{shareSuccess}</p>
                  </div>
                ) : userGroups.length === 0 ? (
                  <div className="text-center py-8 space-y-4">
                    <Users size={48} className="mx-auto text-slate-300" />
                    <p className="text-slate-500 font-bold text-sm">You haven't joined any groups yet.</p>
                    <button 
                      onClick={() => {
                        setIsSharingToGroup(false);
                        if (onNavigate) onNavigate('groups');
                      }}
                      className="px-6 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs uppercase tracking-widest"
                    >
                      Go to Groups
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Select a group to share with</p>
                    {userGroups.map(group => (
                      <button
                        key={group.id}
                        onClick={() => shareToGroup(group.id)}
                        className="w-full flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/50 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 border border-slate-100 dark:border-slate-800 rounded-2xl transition-all group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-white dark:bg-slate-900 rounded-xl text-slate-400 group-hover:text-emerald-600 transition-colors">
                            <Users size={18} />
                          </div>
                          <span className="font-bold text-slate-700 dark:text-slate-200">{group.name}</span>
                        </div>
                        <Share2 size={16} className="text-slate-300 group-hover:text-emerald-500" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AIAssistant;
