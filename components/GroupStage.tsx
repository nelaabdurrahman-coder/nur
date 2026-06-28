import React, { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Users, UserPlus, Mail, Copy, PlusCircle, LogIn, Trash2, Share2, CheckCircle2, AlertCircle, RefreshCw, Trophy, BookOpen, Fingerprint, Clock, ChevronRight, X as CloseIcon, Send, MessageSquare } from 'lucide-react';
import { auth, db, signInWithPopup, googleProvider, collection, doc, setDoc, getDoc, getDocs, query, where, updateDoc, deleteDoc, onSnapshot, serverTimestamp, Timestamp, User, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, addDoc, orderBy, limit, increment } from '../src/firebase';
import { motion, AnimatePresence } from 'motion/react';
import { GroupMemberStats, GroupActivity, SharedDhikrSession, RTL_LANGUAGES, GroupChatMessage, Group, GroupGoal } from '../types';

const GroupStage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const langCode = i18n.language.split('-')[0];
  const isRTL = RTL_LANGUAGES.includes(langCode);
  const [groups, setGroups] = useState<Group[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [joinGroupId, setJoinGroupId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [previewGroup, setPreviewGroup] = useState<Group | null>(null);
  const [memberStats, setMemberStats] = useState<GroupMemberStats[]>([]);
  const [statsLoading, setStatsLoading] = useState(false);
  
  // New features state
  const [activities, setActivities] = useState<GroupActivity[]>([]);
  const [dhikrSessions, setDhikrSessions] = useState<SharedDhikrSession[]>([]);
  const [showDhikrModal, setShowDhikrModal] = useState(false);
  const [newDhikrTitle, setNewDhikrTitle] = useState('');
  const [newDhikrTarget, setNewDhikrTarget] = useState(1000);
  const [activeTab, setActiveTab] = useState<'leaderboard' | 'dhikr' | 'activities' | 'global' | 'chat' | 'goals'>('leaderboard');
  const [discoveryTab, setDiscoveryTab] = useState<'my_groups' | 'discover'>('my_groups');
  const [globalGroups, setGlobalGroups] = useState<Group[]>([]);
  const [publicGroups, setPublicGroups] = useState<Group[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [globalLoading, setGlobalLoading] = useState(false);
  const [discoverLoading, setDiscoverLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<GroupChatMessage[]>([]);
  const [groupGoals, setGroupGoals] = useState<GroupGoal[]>([]);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState(100);
  const [newGoalType, setNewGoalType] = useState<'tasbih' | 'quran' | 'points'>('points');
  const [quranPagesInput, setQuranPagesInput] = useState<number>(1);
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = React.useRef<HTMLDivElement>(null);

  const [user, setUser] = useState(auth.currentUser);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setGroups([]);
      return;
    }

    const q = query(collection(db, 'groups'), where('members', 'array-contains', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const g = snapshot.docs.map(doc => ({ ...doc.data() } as Group));
      setGroups(g);
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!selectedGroup) {
      setMemberStats([]);
      setActivities([]);
      setDhikrSessions([]);
      return;
    }

    setStatsLoading(true);
    
    // Real-time member stats
    const statsQuery = query(
      collection(db, 'userStats'), 
      where('uid', 'in', selectedGroup.members.slice(0, 30)) // Firestore 'in' limit is 30
    );
    
    const unsubscribeStats = onSnapshot(statsQuery, (snapshot) => {
      const stats = snapshot.docs.map(doc => doc.data() as GroupMemberStats);
      
      // Fill in missing members with defaults
      const fullStats = selectedGroup.members.map(memberId => {
        const found = stats.find(s => s.uid === memberId);
        if (found) return found;
        return {
          uid: memberId,
          displayName: 'User',
          tasbihCount: 0,
          quranPagesRead: 0,
          timeSpentMinutes: 0,
          lastActive: null,
          joinedAt: null
        } as GroupMemberStats;
      });
      
      setMemberStats(fullStats);
      setStatsLoading(false);
    }, (err) => {
      console.error('Error fetching member stats:', err);
      setStatsLoading(false);
    });

    // Real-time activities
    const activitiesQuery = query(
      collection(db, `groups/${selectedGroup.id}/activities`),
      orderBy('timestamp', 'desc'),
      limit(50)
    );
    const unsubscribeActivities = onSnapshot(activitiesQuery, (snapshot) => {
      const a = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as GroupActivity));
      setActivities(a);
    });

    // Real-time dhikr sessions
    const dhikrQuery = query(collection(db, `groups/${selectedGroup.id}/dhikrSessions`), where('status', '==', 'active'));
    const unsubscribeDhikr = onSnapshot(dhikrQuery, (snapshot) => {
      const s = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SharedDhikrSession));
      setDhikrSessions(s);
    });

    // Real-time chat messages
    const chatQuery = query(
      collection(db, `groups/${selectedGroup.id}/chat`),
      orderBy('timestamp', 'asc'),
      limit(100)
    );
    const unsubscribeChat = onSnapshot(chatQuery, (snapshot) => {
      const m = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as GroupChatMessage));
      setChatMessages(m);
    });

    // Real-time group goals
    const goalsQuery = query(collection(db, `groups/${selectedGroup.id}/goals`), where('status', '==', 'active'));
    const unsubscribeGoals = onSnapshot(goalsQuery, (snapshot) => {
      const g = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as GroupGoal));
      setGroupGoals(g);
    });

    return () => {
      unsubscribeStats();
      unsubscribeActivities();
      unsubscribeDhikr();
      unsubscribeChat();
      unsubscribeGoals();
    };
  }, [selectedGroup]);

  useEffect(() => {
    if (activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeTab]);

  const formatChatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return t('ai.common.today') || 'Today';
    if (diffDays === 1) return t('ai.common.yesterday') || 'Yesterday';
    return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
  };

  useEffect(() => {
    if (activeTab === 'global' && user) {
      setGlobalLoading(true);
      const q = query(collection(db, 'groups'), orderBy('totalPoints', 'desc'), limit(20));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const g = snapshot.docs.map(doc => ({ ...doc.data() } as Group));
        setGlobalGroups(g);
        setGlobalLoading(false);
      }, (err) => {
        console.error("Global leaderboard error:", err);
        setGlobalLoading(false);
      });
      return () => unsubscribe();
    }
  }, [activeTab, user]);

  const sortedStats = useMemo(() => {
    // Activity points leaderboard
    const activityPoints: Record<string, { name: string, points: number }> = {};
    selectedGroup?.members.forEach(m => {
      const member = memberStats.find(s => s.uid === m);
      activityPoints[m] = { name: member?.displayName || 'User', points: 0 };
    });
    activities.forEach(a => {
      if (a.userId && activityPoints[a.userId]) {
        activityPoints[a.userId].points += (a.points || 0);
      }
    });

    return {
      tasbih: [...memberStats].sort((a, b) => b.tasbihCount - a.tasbihCount),
      quran: [...memberStats].sort((a, b) => b.quranPagesRead - a.quranPagesRead),
      time: [...memberStats].sort((a, b) => b.timeSpentMinutes - a.timeSpentMinutes),
      activity: Object.entries(activityPoints)
        .map(([uid, data]) => ({ uid, ...data }))
        .sort((a, b) => b.points - a.points)
    };
  }, [memberStats, activities, selectedGroup]);

  useEffect(() => {
    if (discoveryTab === 'discover' && user) {
      setDiscoverLoading(true);
      const q = query(
        collection(db, 'groups'), 
        where('isPublic', '==', true),
        orderBy('totalPoints', 'desc'), 
        limit(20)
      );
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const g = snapshot.docs.map(doc => ({ ...doc.data() } as Group));
        setPublicGroups(g);
        setDiscoverLoading(false);
      }, (err) => {
        console.error("Discover groups error:", err);
        setDiscoverLoading(false);
      });
      return () => unsubscribe();
    }
  }, [discoveryTab, user]);

  const filteredPublicGroups = useMemo(() => {
    if (!searchQuery.trim()) return publicGroups;
    const query = searchQuery.toLowerCase();
    return publicGroups.filter(g => 
      g.name.toLowerCase().includes(query) || 
      g.id.includes(query) ||
      g.description?.toLowerCase().includes(query)
    );
  }, [publicGroups, searchQuery]);

  const logActivity = async (label: string, points: number, type: 'points' | 'quran' | 'tasbih' = 'points', amount: number = 1) => {
    if (!user || !selectedGroup) return;
    try {
      await addDoc(collection(db, `groups/${selectedGroup.id}/activities`), {
        groupId: selectedGroup.id,
        userId: user.uid,
        userName: user.displayName || 'User',
        activityType: label,
        points: points,
        timestamp: serverTimestamp()
      });

      // Update group total points for global leaderboard
      const groupRef = doc(db, 'groups', selectedGroup.id);
      await updateDoc(groupRef, {
        totalPoints: increment(points)
      });

      // Update streaks and goals
      const today = new Date().toISOString().split('T')[0];
      const statsRef = doc(db, 'userStats', user.uid);
      const statsDoc = await getDoc(statsRef);
      
      if (statsDoc.exists()) {
        const data = statsDoc.data();
        const lastDate = data.lastActivityDate;
        let newStreak = data.streakDays || 0;
        
        if (lastDate !== today) {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const yesterdayStr = yesterday.toISOString().split('T')[0];
          
          if (lastDate === yesterdayStr) {
            newStreak += 1;
          } else {
            newStreak = 1;
          }
          
          await updateDoc(statsRef, {
            streakDays: newStreak,
            lastActivityDate: today,
            lastActive: serverTimestamp()
          });
        }
      }

      // Update active goals
      groupGoals.forEach(async (goal) => {
        if (goal.status === 'active') {
          let contribution = 0;
          if (goal.type === 'points') contribution = points;
          else if (goal.type === type) contribution = amount;

          if (contribution > 0) {
            const goalRef = doc(db, `groups/${selectedGroup.id}/goals`, goal.id);
            const newVal = (goal.currentValue || 0) + contribution;
            await updateDoc(goalRef, {
              currentValue: newVal,
              status: newVal >= goal.target ? 'completed' : 'active'
            });
          }
        }
      });

      setSuccess("Activity logged!");
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  const nudgeMember = async (targetUserId: string, targetUserName: string) => {
    if (!user || !selectedGroup) return;
    try {
      await addDoc(collection(db, `groups/${selectedGroup.id}/chat`), {
        userId: 'system',
        userName: 'System',
        content: `${user.displayName || 'A member'} nudged ${targetUserName} to stay active! 🌙`,
        timestamp: serverTimestamp()
      });
      setSuccess(`Nudged ${targetUserName}!`);
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  const createGoal = async () => {
    if (!user || !selectedGroup || !newGoalTitle.trim()) return;
    try {
      await addDoc(collection(db, `groups/${selectedGroup.id}/goals`), {
        groupId: selectedGroup.id,
        title: newGoalTitle.trim(),
        target: newGoalTarget,
        currentValue: 0,
        type: newGoalType,
        status: 'active',
        deadline: Timestamp.fromDate(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)), // 7 days from now
        createdAt: serverTimestamp()
      });
      setNewGoalTitle('');
      setShowGoalModal(false);
    } catch (err) {
      console.error(err);
    }
  };

  const startDhikrSession = async () => {
    if (!user || !selectedGroup || !newDhikrTitle.trim()) return;
    try {
      await addDoc(collection(db, `groups/${selectedGroup.id}/dhikrSessions`), {
        groupId: selectedGroup.id,
        title: newDhikrTitle.trim(),
        target: newDhikrTarget,
        currentCount: 0,
        status: 'active',
        createdBy: user.uid,
        createdAt: serverTimestamp()
      });
      setNewDhikrTitle('');
      setShowDhikrModal(false);
    } catch (err) {
      console.error(err);
    }
  };

  const contributeToDhikr = async (sessionId: string, currentCount: number, target: number) => {
    if (!selectedGroup) return;
    try {
      const nextCount = currentCount + 1;
      const updates: any = { currentCount: nextCount };
      if (nextCount >= target) {
        updates.status = 'completed';
      }
      await updateDoc(doc(db, `groups/${selectedGroup.id}/dhikrSessions`, sessionId), updates);
      
      // Update active goals of type 'tasbih'
      groupGoals.forEach(async (goal) => {
        if (goal.type === 'tasbih' && goal.status === 'active') {
          const goalRef = doc(db, `groups/${selectedGroup.id}/goals`, goal.id);
          const newVal = (goal.currentValue || 0) + 1;
          await updateDoc(goalRef, {
            currentValue: newVal,
            status: newVal >= goal.target ? 'completed' : 'active'
          });
        }
      });

      // Also update personal stats
      const statsRef = doc(db, 'userStats', user!.uid);
      const statsDoc = await getDoc(statsRef);
      if (statsDoc.exists()) {
        await updateDoc(statsRef, { tasbihCount: (statsDoc.data().tasbihCount || 0) + 1 });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const sendChatMessage = async () => {
    if (!user || !selectedGroup || !chatInput.trim()) return;
    const content = chatInput.trim();
    setChatInput('');
    try {
      await addDoc(collection(db, `groups/${selectedGroup.id}/chat`), {
        userId: user.uid,
        userName: user.displayName || 'User',
        userPhoto: user.photoURL || '',
        content,
        timestamp: serverTimestamp()
      });
    } catch (err) {
      console.error("Error sending chat message:", err);
      setChatInput(content); // Restore input on error
    }
  };

  const generateGroupId = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  const createGroup = async () => {
    if (!user || !newGroupName.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const groupId = generateGroupId();
      const groupData: Group = {
        id: groupId,
        name: newGroupName.trim(),
        description: newGroupDesc.trim(),
        createdBy: user.uid,
        members: [user.uid],
        totalPoints: 0,
        isPublic: isPublic,
        createdAt: serverTimestamp() as any,
      };

      await setDoc(doc(db, 'groups', groupId), groupData);
      setNewGroupName('');
      setNewGroupDesc('');
      setSuccess(t('ai.groups.create_success'));
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      console.error(err);
      setError("Failed to create group.");
    } finally {
      setLoading(false);
    }
  };

  const fetchGroupForPreview = async (id: string) => {
    if (!id || id.length !== 6) return;
    setLoading(true);
    setError(null);
    try {
      const groupDoc = await getDoc(doc(db, 'groups', id));
      if (groupDoc.exists()) {
        setPreviewGroup(groupDoc.data() as Group);
      } else {
        setError(t('ai.groups.group_not_found'));
      }
    } catch (err) {
      console.error(err);
      setError("Error fetching group details.");
    } finally {
      setLoading(false);
    }
  };

  const joinGroup = async (groupIdToJoin?: string) => {
    const targetId = groupIdToJoin || joinGroupId;
    if (!user || !targetId.trim() || targetId.length !== 6) {
      setError(t('ai.groups.invalid_id'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const groupDoc = await getDoc(doc(db, 'groups', targetId));
      if (!groupDoc.exists()) {
        setError(t('ai.groups.group_not_found'));
        return;
      }

      const groupData = groupDoc.data() as Group;
      if (groupData.members.includes(user.uid)) {
        setError(t('ai.groups.already_member'));
        return;
      }

      await updateDoc(doc(db, 'groups', targetId), {
        members: [...groupData.members, user.uid]
      });

      setJoinGroupId('');
      setPreviewGroup(null);
      setDiscoveryTab('my_groups');
      setSuccess(t('ai.groups.join_success'));
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      console.error(err);
      setError("Failed to join group.");
    } finally {
      setLoading(false);
    }
  };

  const deleteGroup = async (groupId: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'groups', groupId));
    } catch (err) {
      console.error(err);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setSuccess(t('ai.groups.id_copied'));
    setTimeout(() => setSuccess(null), 2000);
  };

  const shareViaEmail = (groupId: string) => {
    const subject = encodeURIComponent(t('ai.groups.email_subject'));
    const body = encodeURIComponent(t('ai.groups.email_body').replace('{id}', groupId));
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  const shareGeneral = async (groupId: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('ai.groups.title'),
          text: t('ai.groups.email_body').replace('{id}', groupId),
          url: window.location.href,
        });
      } catch (err) {
        console.error(err);
      }
    } else {
      copyToClipboard(groupId);
    }
  };

  if (!user) return null;

  if (selectedGroup) {
    return (
      <motion.div
        initial={{ opacity: 0, x: isRTL ? -50 : 50 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: isRTL ? 50 : -50 }}
        className="fixed inset-0 z-[100] bg-slate-50 dark:bg-slate-950 flex flex-col"
      >
        {/* Full Page Header */}
        <div className="p-6 md:p-10 bg-emerald-900 text-white relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-800/20 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
          <div className="relative z-10 max-w-5xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-4">
              <button 
                onClick={() => setSelectedGroup(null)}
                className="flex items-center gap-2 text-emerald-400 hover:text-white transition-colors font-bold uppercase tracking-widest text-xs"
              >
                <ChevronRight className={isRTL ? '' : 'rotate-180'} size={18} />
                {t('common.back') || 'Back to My Groups'}
              </button>
              <div className="space-y-1">
                <h3 className="text-4xl md:text-5xl font-black tracking-tight">{selectedGroup.name}</h3>
                <p className="text-emerald-400 font-mono text-sm tracking-[0.2em] uppercase">Group ID: {selectedGroup.id}</p>
              </div>
              <div className="flex flex-wrap gap-4 pt-2">
                {(['leaderboard', 'dhikr', 'activities', 'goals', 'chat', 'global'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeTab === tab ? 'bg-white text-emerald-900 shadow-lg' : 'bg-emerald-800/50 text-emerald-400 hover:bg-emerald-800'}`}
                  >
                    {tab === 'global' ? (t('ai.groups.tabs.global') || 'Global Race') : 
                     tab === 'chat' ? (t('ai.groups.tabs.chat') || 'Group Chat') :
                     tab === 'goals' ? 'Group Goals' :
                     (t(`ai.groups.tabs.${tab}`) || tab)}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Total Group Points</p>
                <p className="text-3xl font-black text-white">{(selectedGroup.totalPoints || 0).toLocaleString()}</p>
              </div>
              <button 
                onClick={() => setSelectedGroup(null)}
                className="p-4 bg-emerald-800 rounded-2xl hover:bg-emerald-700 transition-colors shadow-lg"
              >
                <CloseIcon size={24} />
              </button>
            </div>
          </div>
        </div>

        {/* Full Page Content */}
        <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950">
          <div className="max-w-5xl mx-auto p-6 md:p-10">
            {statsLoading ? (
              <div className="flex flex-col items-center justify-center py-24 space-y-4">
                <RefreshCw className="animate-spin text-emerald-500" size={64} />
                <p className="text-slate-400 font-bold animate-pulse uppercase tracking-widest text-sm">{t('ai.loading')}</p>
              </div>
            ) : activeTab === 'leaderboard' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Activity Points Leaderboard */}
                <div className="space-y-6">
                  <div className="flex items-center gap-3 text-amber-500">
                    <div className="p-3 bg-amber-100 dark:bg-amber-900/30 rounded-2xl">
                      <Trophy size={24} />
                    </div>
                    <h4 className="text-xl font-black uppercase tracking-tight text-slate-800 dark:text-white">{t('ai.groups.activity_points') || 'Activity Points'}</h4>
                  </div>
                  <div className="space-y-3">
                    {sortedStats.activity.map((stat, idx) => (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        key={stat.uid} 
                        className="flex items-center justify-between p-5 bg-white dark:bg-slate-900 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-4">
                          <span className={`w-10 h-10 flex items-center justify-center rounded-2xl font-black text-sm shadow-sm ${idx === 0 ? 'bg-yellow-400 text-white' : idx === 1 ? 'bg-slate-300 text-white' : idx === 2 ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                            {idx + 1}
                          </span>
                          <div className="flex flex-col">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-700 dark:text-slate-200">{stat.name}</span>
                              {selectedGroup.createdBy === stat.uid && (
                                <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-[8px] font-black uppercase rounded-md border border-emerald-200/50">Admin</span>
                              )}
                              {selectedGroup.moderators?.includes(stat.uid) && (
                                <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 text-[8px] font-black uppercase rounded-md border border-blue-200/50">Mod</span>
                              )}
                            </div>
                            {selectedGroup.createdBy === user.uid && stat.uid !== user.uid && !selectedGroup.moderators?.includes(stat.uid) && (
                               <button 
                                 onClick={async () => {
                                   const groupRef = doc(db, 'groups', selectedGroup.id);
                                   await updateDoc(groupRef, {
                                     moderators: [...(selectedGroup.moderators || []), stat.uid]
                                   });
                                   setSelectedGroup(prev => prev ? { ...prev, moderators: [...(prev.moderators || []), stat.uid] } : null);
                                 }}
                                 className="text-[8px] font-black text-blue-500 hover:underline uppercase tracking-tighter w-fit"
                               >
                                 Make Moderator
                               </button>
                            )}
                          </div>
                        </div>
                        <span className="font-mono font-black text-amber-600 text-lg">{stat.points} pts</span>
                      </motion.div>
                    ))}
                  </div>
                </div>

                <div className="space-y-8">
                  {/* Tasbih Leaderboard */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 text-emerald-600">
                      <Fingerprint size={20} />
                      <h4 className="text-sm font-black uppercase tracking-widest">{t('nav.tasbih')}</h4>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {sortedStats.tasbih.slice(0, 5).map((stat, idx) => (
                        <div key={stat.uid} className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-50 dark:border-slate-800 group">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-xs font-black text-slate-400">
                              {stat.displayName[0]}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-bold text-xs text-slate-800 dark:text-white">{stat.displayName}</span>
                              {stat.streakDays && stat.streakDays > 0 && (
                                <span className="text-[8px] font-black text-orange-500 flex items-center gap-1">
                                  🔥 {stat.streakDays}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-emerald-600 text-xs">{stat.tasbihCount.toLocaleString()}</span>
                            {stat.uid !== user.uid && (
                              <button
                                onClick={() => nudgeMember(stat.uid, stat.displayName)}
                                className="p-1.5 text-slate-300 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                title="Nudge member"
                              >
                                <Send size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quran Leaderboard */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 text-blue-600">
                      <BookOpen size={20} />
                      <h4 className="text-sm font-black uppercase tracking-widest">{t('nav.quran')}</h4>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {sortedStats.quran.slice(0, 5).map((stat, idx) => (
                        <div key={stat.uid} className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-50 dark:border-slate-800 group">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-xs font-black text-slate-400">
                              {stat.displayName[0]}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-bold text-xs text-slate-800 dark:text-white">{stat.displayName}</span>
                              {stat.streakDays && stat.streakDays > 0 && (
                                <span className="text-[8px] font-black text-orange-500 flex items-center gap-1">
                                  🔥 {stat.streakDays}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-blue-600 text-xs">{stat.quranPagesRead.toLocaleString()} pgs</span>
                            {stat.uid !== user.uid && (
                              <button
                                onClick={() => nudgeMember(stat.uid, stat.displayName)}
                                className="p-1.5 text-slate-300 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                title="Nudge member"
                              >
                                <Send size={12} />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : activeTab === 'dhikr' ? (
              <div className="space-y-8">
                <div className="flex justify-between items-center">
                  <div className="space-y-1">
                    <h4 className="text-2xl font-black text-slate-800 dark:text-white">Shared Dhikr Sessions</h4>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Collaborate with your group members</p>
                  </div>
                  <button
                    onClick={() => setShowDhikrModal(true)}
                    className="px-6 py-3 bg-emerald-600 text-white rounded-2xl font-black hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2"
                  >
                    <PlusCircle size={20} />
                    Start New Session
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {dhikrSessions.length === 0 ? (
                    <div className="col-span-full p-20 text-center bg-white dark:bg-slate-900 rounded-[3rem] border-2 border-dashed border-slate-200 dark:border-slate-800">
                      <Fingerprint size={64} className="mx-auto text-slate-200 mb-4" />
                      <p className="text-slate-400 font-bold text-sm uppercase tracking-widest">No active sessions in this group</p>
                    </div>
                  ) : (
                    dhikrSessions.map(session => (
                      <div key={session.id} className="p-8 bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-slate-800 space-y-6">
                        <div className="flex justify-between items-start">
                          <h5 className="text-xl font-black text-slate-800 dark:text-white">{session.title}</h5>
                          <span className="text-[10px] font-black bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 px-3 py-1.5 rounded-full uppercase tracking-widest">Active</span>
                        </div>
                        <div className="space-y-3">
                          <div className="flex justify-between text-sm font-black text-slate-500">
                            <span className="font-mono">{session.currentCount.toLocaleString()} / {session.target.toLocaleString()}</span>
                            <span className="text-emerald-600">{Math.round((session.currentCount / session.target) * 100)}%</span>
                          </div>
                          <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden p-1">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${(session.currentCount / session.target) * 100}%` }}
                              className="h-full bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                            />
                          </div>
                        </div>
                        <button
                          onClick={() => contributeToDhikr(session.id, session.currentCount, session.target)}
                          className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black transition-all active:scale-95 flex items-center justify-center gap-3 shadow-lg shadow-emerald-500/10"
                        >
                          <PlusCircle size={24} />
                          Contribute +1
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : activeTab === 'goals' ? (
              <div className="space-y-8">
                <div className="flex justify-between items-center">
                  <div className="space-y-1">
                    <h4 className="text-2xl font-black text-slate-800 dark:text-white">Group Goals</h4>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Collective targets for the week</p>
                  </div>
                  {selectedGroup.createdBy === user.uid && (
                    <button
                      onClick={() => setShowGoalModal(true)}
                      className="px-6 py-3 bg-emerald-600 text-white rounded-2xl font-black hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2"
                    >
                      <PlusCircle size={20} />
                      Set New Goal
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {groupGoals.length === 0 ? (
                    <div className="col-span-full p-20 text-center bg-white dark:bg-slate-900 rounded-[3rem] border-2 border-dashed border-slate-200 dark:border-slate-800">
                      <Trophy size={64} className="mx-auto text-slate-200 mb-4" />
                      <p className="text-slate-400 font-bold text-sm uppercase tracking-widest">No active goals. Time to set one!</p>
                    </div>
                  ) : (
                    groupGoals.map(goal => (
                      <div key={goal.id} className="p-8 bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-sm border border-slate-100 dark:border-slate-800 space-y-6">
                        <div className="flex justify-between items-start">
                          <div className="space-y-1">
                            <h5 className="text-xl font-black text-slate-800 dark:text-white">{goal.title}</h5>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Type: {goal.type}</p>
                          </div>
                          <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl text-emerald-600">
                            {goal.type === 'tasbih' ? <Fingerprint size={24} /> : goal.type === 'quran' ? <BookOpen size={24} /> : <Trophy size={24} />}
                          </div>
                        </div>
                        <div className="space-y-3">
                          <div className="flex justify-between text-sm font-black text-slate-500">
                            <span className="font-mono">{goal.currentValue.toLocaleString()} / {goal.target.toLocaleString()}</span>
                            <span className="text-emerald-600">{Math.round((goal.currentValue / goal.target) * 100)}%</span>
                          </div>
                          <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden p-1">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(100, (goal.currentValue / goal.target) * 100)}%` }}
                              className="h-full bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.5)]"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                          <Clock size={14} />
                          <span>Ends in 7 days</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : activeTab === 'chat' ? (
              <div className="flex flex-col h-[calc(100vh-350px)] bg-white dark:bg-slate-900 rounded-[3rem] shadow-xl border border-slate-100 dark:border-slate-800 overflow-hidden">
                {/* Chat Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                  {chatMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4">
                      <div className="p-6 bg-slate-50 dark:bg-slate-800 rounded-full">
                        <MessageSquare size={48} className="opacity-20" />
                      </div>
                      <div className="text-center space-y-1">
                        <p className="font-black uppercase tracking-widest text-xs">No messages yet</p>
                        <p className="text-[10px] opacity-60">Start the conversation with your group!</p>
                      </div>
                    </div>
                  ) : (
                    chatMessages.map((msg, idx) => {
                      const isMe = msg.userId === user.uid;
                      const prevMsg = idx > 0 ? chatMessages[idx - 1] : null;
                      const showDate = !prevMsg || 
                        (msg.timestamp?.toDate && prevMsg.timestamp?.toDate && 
                         msg.timestamp.toDate().toDateString() !== prevMsg.timestamp.toDate().toDateString());

                      return (
                        <React.Fragment key={msg.id || idx}>
                          {showDate && (
                            <div className="flex justify-center my-6">
                              <span className="px-4 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-400 text-[10px] font-black uppercase tracking-widest rounded-full">
                                {formatChatDate(msg.timestamp)}
                              </span>
                            </div>
                          )}
                          <motion.div
                            initial={{ opacity: 0, x: isMe ? 20 : -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className={`flex items-end gap-3 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                          >
                            {!isMe && (
                              <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-black text-slate-400 shrink-0 overflow-hidden border border-slate-200 dark:border-slate-700">
                                {msg.userPhoto ? (
                                  <img src={msg.userPhoto} alt={msg.userName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                  msg.userName[0]
                                )}
                              </div>
                            )}
                            <div className={`max-w-[75%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                              {!isMe && (
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">
                                  {msg.userName}
                                </span>
                              )}
                              <div className={`p-4 rounded-[1.5rem] text-sm leading-relaxed shadow-sm ${
                                isMe 
                                  ? 'bg-emerald-600 text-white rounded-br-none' 
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-none'
                              }`}>
                                {msg.content}
                              </div>
                              <span className="text-[8px] font-mono text-slate-400 mt-1 px-2">
                                {msg.timestamp?.toDate ? msg.timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                              </span>
                            </div>
                          </motion.div>
                        </React.Fragment>
                      );
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Chat Input */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800">
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendChatMessage();
                    }}
                    className="flex items-center gap-3"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Type your message..."
                      className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={!chatInput.trim()}
                      className="p-3 bg-emerald-600 text-white rounded-2xl hover:bg-emerald-700 disabled:opacity-50 disabled:hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-500/20"
                    >
                      <Send size={20} />
                    </button>
                  </form>
                </div>
              </div>
            ) : activeTab === 'activities' ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                <div className="lg:col-span-1 space-y-6">
                  <h4 className="text-xl font-black uppercase tracking-tight text-slate-800 dark:text-white">Log Activity</h4>
                  <div className="grid grid-cols-1 gap-3">
                    {[
                      { id: 'congregation_prayer', label: 'Congregation Prayer', points: 27, icon: <Users size={20} />, color: 'text-blue-600', type: 'points' as const },
                      { id: 'quran_juz', label: 'Read 1 Juz', points: 100, icon: <BookOpen size={20} />, color: 'text-emerald-600', type: 'quran' as const, amount: 20 },
                      { id: 'dhikr_100', label: '100 Dhikr', points: 10, icon: <Fingerprint size={20} />, color: 'text-amber-600', type: 'tasbih' as const, amount: 100 },
                      { id: 'charity', label: 'Given Charity', points: 50, icon: <Mail size={20} />, color: 'text-rose-600', type: 'points' as const },
                    ].map(act => (
                      <button
                        key={act.id}
                        onClick={() => logActivity(act.label, act.points, act.type, act.amount)}
                        className="p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 hover:border-emerald-500 transition-all text-left flex items-center gap-4 group"
                      >
                        <div className={`p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl ${act.color} group-hover:scale-110 transition-transform`}>{act.icon}</div>
                        <div>
                          <p className="font-bold text-slate-800 dark:text-white text-sm">{act.label}</p>
                          <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">+{act.points} Points</p>
                        </div>
                      </button>
                    ))}
                    
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 space-y-4">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-2xl text-blue-600"><BookOpen size={20} /></div>
                        <div>
                          <p className="font-bold text-slate-800 dark:text-white text-sm">Log Quran Pages</p>
                          <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest">5 Points per page</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          value={quranPagesInput}
                          onChange={(e) => setQuranPagesInput(parseInt(e.target.value) || 0)}
                          className="w-20 px-3 py-2 bg-slate-50 dark:bg-slate-800 rounded-xl text-center font-bold"
                          min="1"
                        />
                        <button
                          onClick={() => {
                            if (quranPagesInput > 0) {
                              logActivity(`Read ${quranPagesInput} Quran Pages`, quranPagesInput * 5, 'quran', quranPagesInput);
                              setQuranPagesInput(1);
                            }
                          }}
                          className="flex-1 py-2 bg-blue-600 text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-blue-700 transition-all"
                        >
                          Log Pages
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-2 space-y-6">
                  <h5 className="text-xl font-black uppercase tracking-tight text-slate-800 dark:text-white">Recent Activity Feed</h5>
                  <div className="space-y-3">
                    {activities.length === 0 ? (
                      <div className="p-12 text-center bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800">
                        <p className="text-slate-400 font-bold text-xs uppercase tracking-widest">No recent activities</p>
                      </div>
                    ) : (
                      activities.map(a => (
                        <div key={a.id} className="flex items-start justify-between p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
                          <div className="flex items-start gap-4">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-lg font-black text-emerald-600 shrink-0">
                              {a.userName[0]}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-800 dark:text-white">{a.userName}</p>
                              <p className="text-[10px] text-emerald-600 uppercase tracking-widest font-black mt-0.5">{a.activityType}</p>
                              {a.content && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 italic bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl border border-slate-100 dark:border-slate-800 leading-relaxed">
                                  "{a.content}"
                                </p>
                              )}
                            </div>
                          </div>
                          <span className="text-sm font-black text-emerald-600 ml-4 shrink-0">+{a.points} pts</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-10">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-2">
                    <h4 className="text-3xl font-black text-slate-800 dark:text-white">Global Group Race</h4>
                    <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Competing with groups worldwide</p>
                  </div>
                  <div className="p-6 bg-amber-500 text-white rounded-[2rem] shadow-xl shadow-amber-500/20 flex items-center gap-6">
                    <Trophy size={40} />
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest opacity-80">World Ranking</p>
                      <p className="text-3xl font-black">#--</p>
                    </div>
                  </div>
                </div>

                {globalLoading ? (
                  <div className="flex flex-col items-center justify-center py-24 space-y-4">
                    <RefreshCw className="animate-spin text-amber-500" size={64} />
                    <p className="text-slate-400 font-bold animate-pulse uppercase tracking-widest text-sm">Fetching World Rankings...</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {globalGroups.map((g, idx) => (
                      <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        key={g.id}
                        className={`p-6 rounded-[2.5rem] flex items-center justify-between border-2 transition-all ${g.id === selectedGroup.id ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-500 shadow-lg' : 'bg-white dark:bg-slate-900 border-transparent shadow-sm hover:border-slate-200 dark:hover:border-slate-800'}`}
                      >
                        <div className="flex items-center gap-6">
                          <div className={`w-14 h-14 flex items-center justify-center rounded-2xl font-black text-xl shadow-md ${idx === 0 ? 'bg-yellow-400 text-white' : idx === 1 ? 'bg-slate-300 text-white' : idx === 2 ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                            {idx + 1}
                          </div>
                          <div>
                            <h5 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
                              {g.name}
                              {g.id === selectedGroup.id && <span className="text-[8px] bg-emerald-600 text-white px-2 py-0.5 rounded-full uppercase tracking-tighter">Your Group</span>}
                            </h5>
                            <div className="flex items-center gap-3 mt-1">
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1">
                                <Users size={10} /> {g.members.length} Members
                              </span>
                              <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ID: {g.id}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Total Points</p>
                          <p className="text-2xl font-black text-slate-800 dark:text-white">{(g.totalPoints || 0).toLocaleString()}</p>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-8 max-w-4xl mx-auto p-4">
      {/* Discovery Tabs */}
      <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
        <button
          onClick={() => setDiscoveryTab('my_groups')}
          className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${discoveryTab === 'my_groups' ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {t('ai.groups.tabs.my_groups') || 'My Groups'}
        </button>
        <button
          onClick={() => setDiscoveryTab('discover')}
          className={`flex-1 py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${discoveryTab === 'discover' ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {t('ai.groups.tabs.discover') || 'Discover'}
        </button>
      </div>

      {discoveryTab === 'my_groups' ? (
        <div className="flex flex-col md:flex-row gap-6">
          {/* Create Group */}
          <div className="flex-1 p-6 bg-white dark:bg-slate-900 rounded-3xl shadow-lg border border-slate-100 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-3 text-emerald-600">
              <PlusCircle size={24} />
              <h3 className="text-lg font-bold">{t('ai.groups.create')}</h3>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder={t('ai.groups.group_name')}
                className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border-none focus:ring-2 focus:ring-emerald-500 transition-all"
              />
              <textarea
                value={newGroupDesc}
                onChange={(e) => setNewGroupDesc(e.target.value)}
                placeholder={t('ai.groups.group_description') || 'Group Description (Optional)'}
                className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border-none focus:ring-2 focus:ring-emerald-500 transition-all resize-none h-20 text-sm"
              />
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Public Group</span>
                <button
                  onClick={() => setIsPublic(!isPublic)}
                  className={`w-12 h-6 rounded-full transition-all relative ${isPublic ? 'bg-emerald-500' : 'bg-slate-300'}`}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${isPublic ? 'right-1' : 'left-1'}`} />
                </button>
              </div>
            </div>
            <button
              onClick={createGroup}
              disabled={loading || !newGroupName.trim()}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-bold transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              {loading ? <RefreshCw className="animate-spin" size={20} /> : <PlusCircle size={20} />}
              {t('ai.groups.create')}
            </button>
          </div>

          {/* Join Group */}
          <div className="flex-1 p-6 bg-white dark:bg-slate-900 rounded-3xl shadow-lg border border-slate-100 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-3 text-blue-600">
              <UserPlus size={24} />
              <h3 className="text-lg font-bold">{t('ai.groups.join')}</h3>
            </div>
            <div className="space-y-4">
              <input
                type="text"
                value={joinGroupId}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setJoinGroupId(val);
                  if (val.length === 6) fetchGroupForPreview(val);
                }}
                placeholder={t('ai.groups.enter_id')}
                className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border-none focus:ring-2 focus:ring-blue-500 transition-all text-center text-2xl font-mono tracking-widest"
              />
              <p className="text-[10px] text-center text-slate-400 font-bold uppercase tracking-widest">Enter 6-digit Group ID to join private groups</p>
            </div>
            <button
              onClick={() => joinGroup()}
              disabled={loading || joinGroupId.length !== 6}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl font-bold transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              {loading ? <RefreshCw className="animate-spin" size={20} /> : <LogIn size={20} />}
              {t('ai.groups.join')}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Discover Search */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('ai.groups.search_placeholder') || 'Search public groups by name or ID...'}
              className="w-full px-6 py-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm focus:ring-2 focus:ring-emerald-500 transition-all dark:text-white"
            />
            <Users className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-300" size={20} />
          </div>

          {/* Public Groups List */}
          {discoverLoading ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-4">
              <RefreshCw className="animate-spin text-emerald-500" size={48} />
              <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">Finding active groups...</p>
            </div>
          ) : filteredPublicGroups.length === 0 ? (
            <div className="p-20 text-center bg-white dark:bg-slate-900 rounded-[3rem] border-2 border-dashed border-slate-100 dark:border-slate-800">
              <Users size={48} className="mx-auto text-slate-200 mb-4" />
              <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">No public groups found matching your search</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPublicGroups.map((group) => (
                <motion.div
                  key={group.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-6 bg-white dark:bg-slate-900 rounded-3xl shadow-md border border-slate-100 dark:border-slate-800 space-y-4 group hover:border-emerald-500 transition-all"
                >
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <h4 className="text-xl font-black text-slate-800 dark:text-white">{group.name}</h4>
                      <p className="text-slate-400 text-xs font-mono tracking-widest uppercase">ID: {group.id}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[8px] font-black uppercase tracking-widest text-amber-600">Points</p>
                      <p className="text-lg font-black text-slate-800 dark:text-white">{(group.totalPoints || 0).toLocaleString()}</p>
                    </div>
                  </div>
                  
                  {group.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 italic">"{group.description}"</p>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <div className="flex items-center gap-2 text-slate-400 text-xs font-bold">
                      <Users size={14} />
                      <span>{group.members.length} Members</span>
                    </div>
                    <button
                      onClick={() => setPreviewGroup(group)}
                      disabled={group.members.includes(user.uid)}
                      className={`px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
                        group.members.includes(user.uid)
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-default'
                          : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-lg shadow-emerald-500/10'
                      }`}
                    >
                      {group.members.includes(user.uid) ? 'Member' : 'Join Group'}
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Notifications */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="p-4 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center gap-3 border border-rose-100 dark:border-rose-800"
          >
            <AlertCircle size={20} />
            <span className="font-medium">{error}</span>
          </motion.div>
        )}
        {success && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="p-4 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center gap-3 border border-emerald-100 dark:border-emerald-800"
          >
            <CheckCircle2 size={20} />
            <span className="font-medium">{success}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Groups List */}
      <div className="space-y-4">
        <h3 className="text-xl font-black text-slate-800 dark:text-white flex items-center gap-2">
          <Users size={24} className="text-emerald-600" />
          {t('ai.groups.title')}
        </h3>
        {groups.length === 0 ? (
          <div className="p-12 text-center bg-slate-50 dark:bg-slate-800/50 rounded-[3rem] border-2 border-dashed border-slate-200 dark:border-slate-700">
            <Users size={48} className="mx-auto text-slate-300 mb-4" />
            <p className="text-slate-400 font-bold uppercase tracking-widest text-xs">{t('ai.groups.no_groups')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groups.map((group) => (
              <motion.div
                key={group.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-6 bg-white dark:bg-slate-900 rounded-3xl shadow-md border border-slate-100 dark:border-slate-800 space-y-4 relative overflow-hidden group"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="text-xl font-black text-slate-800 dark:text-white">{group.name}</h4>
                    <p className="text-slate-400 text-xs font-mono tracking-widest uppercase mt-1">ID: {group.id}</p>
                  </div>
                  {group.createdBy === user.uid && (
                    <button
                      onClick={() => deleteGroup(group.id)}
                      className="p-2 text-slate-300 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-500 text-sm">
                    <Users size={16} />
                    <span>{group.members.length} {t('ai.groups.members')}</span>
                  </div>
                  <div className="text-right">
                    <p className="text-[8px] font-black uppercase tracking-widest text-emerald-600">Total Points</p>
                    <p className="text-sm font-black text-slate-800 dark:text-white">{(group.totalPoints || 0).toLocaleString()}</p>
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => setSelectedGroup(group)}
                    className="flex-1 py-3 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/10"
                  >
                    <Trophy size={14} />
                    {t('ai.groups.view_stats') || 'Open Group Hub'}
                  </button>
                  <button
                    onClick={() => shareGeneral(group.id)}
                    className="p-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl hover:bg-slate-200 transition-all"
                  >
                    <Share2 size={14} />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Group Preview Modal */}
      <AnimatePresence>
        {previewGroup && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewGroup(null)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden"
            >
              <div className="p-8 md:p-10 space-y-8">
                <div className="flex justify-between items-start">
                  <div className="space-y-2">
                    <div className="inline-flex items-center px-3 py-1 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full text-[10px] font-black uppercase tracking-widest">
                      Group Preview
                    </div>
                    <h3 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">{previewGroup.name}</h3>
                    <p className="text-slate-400 font-mono text-sm tracking-widest uppercase">ID: {previewGroup.id}</p>
                  </div>
                  <button 
                    onClick={() => setPreviewGroup(null)}
                    className="p-3 text-slate-300 hover:text-slate-500 transition-colors"
                  >
                    <CloseIcon size={24} />
                  </button>
                </div>

                <div className="space-y-6">
                  {previewGroup.description && (
                    <div className="p-6 bg-slate-50 dark:bg-slate-800/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                      <p className="text-sm text-slate-600 dark:text-slate-300 italic leading-relaxed">"{previewGroup.description}"</p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 text-center space-y-1">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Members</p>
                      <p className="text-2xl font-black text-slate-800 dark:text-white">{previewGroup.members.length}</p>
                    </div>
                    <div className="p-5 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 text-center space-y-1">
                      <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Total Points</p>
                      <p className="text-2xl font-black text-slate-800 dark:text-white">{(previewGroup.totalPoints || 0).toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <button
                    onClick={() => joinGroup(previewGroup.id)}
                    disabled={loading}
                    className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black transition-all shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-3"
                  >
                    {loading ? <RefreshCw className="animate-spin" size={20} /> : <UserPlus size={20} />}
                    Confirm Join Group
                  </button>
                  <button
                    onClick={() => setPreviewGroup(null)}
                    className="w-full py-4 text-slate-400 font-black text-xs uppercase tracking-widest hover:text-slate-600 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* New Goal Modal */}
      <AnimatePresence>
        {showGoalModal && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowGoalModal(false)}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden"
            >
              <div className="p-8 space-y-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-2xl font-black text-slate-800 dark:text-white">Set Group Goal</h3>
                  <button onClick={() => setShowGoalModal(false)} className="text-slate-300 hover:text-slate-500">
                    <CloseIcon size={24} />
                  </button>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Goal Title</label>
                    <input
                      type="text"
                      value={newGoalTitle}
                      onChange={(e) => setNewGoalTitle(e.target.value)}
                      placeholder="e.g. Weekly Quran Marathon"
                      className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border-none focus:ring-2 focus:ring-emerald-500 transition-all dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Target Value</label>
                      <input
                        type="number"
                        value={newGoalTarget}
                        onChange={(e) => setNewGoalTarget(parseInt(e.target.value))}
                        className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border-none focus:ring-2 focus:ring-emerald-500 transition-all dark:text-white font-mono"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Goal Type</label>
                      <select
                        value={newGoalType}
                        onChange={(e) => setNewGoalType(e.target.value as any)}
                        className="w-full px-5 py-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border-none focus:ring-2 focus:ring-emerald-500 transition-all dark:text-white appearance-none"
                      >
                        <option value="points">Points</option>
                        <option value="tasbih">Tasbih</option>
                        <option value="quran">Quran Pages</option>
                      </select>
                    </div>
                  </div>
                </div>
                <button
                  onClick={createGoal}
                  disabled={!newGoalTitle.trim()}
                  className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black transition-all shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-3"
                >
                  <Trophy size={20} />
                  Activate Goal
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* New Dhikr Session Modal */}
      <AnimatePresence>
        {showDhikrModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 space-y-6"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight">New Shared Dhikr</h3>
                <button onClick={() => setShowDhikrModal(false)} className="text-slate-400 hover:text-slate-600"><CloseIcon size={24} /></button>
              </div>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">Session Title</label>
                  <input
                    type="text"
                    value={newDhikrTitle}
                    onChange={(e) => setNewDhikrTitle(e.target.value)}
                    placeholder="e.g. Group Salawat"
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border-none focus:ring-2 focus:ring-emerald-500 transition-all font-bold"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 px-1">Target Count</label>
                  <input
                    type="number"
                    value={newDhikrTarget}
                    onChange={(e) => setNewDhikrTarget(parseInt(e.target.value))}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800 border-none focus:ring-2 focus:ring-emerald-500 transition-all font-mono font-bold"
                  />
                </div>
              </div>

              <button
                onClick={startDhikrSession}
                disabled={!newDhikrTitle.trim()}
                className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-2xl font-black transition-all active:scale-95 shadow-lg shadow-emerald-500/20"
              >
                Start Session
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default GroupStage;
