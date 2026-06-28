import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { 
  User as UserIcon, Mail, Shield, Calendar, LogOut, ChevronLeft, 
  Fingerprint, Edit2, Check, X, Camera, Users, Zap, Award, 
  Settings, Trash2, AlertCircle, Loader2, Lock, LogIn, UserPlus,
  BookOpen, Clock
} from 'lucide-react';
import { auth, db, signOut, doc, getDoc, Timestamp, updateDoc, updateProfile, query, collection, where, getDocs, signInWithPopup, googleProvider, signInWithEmailAndPassword, createUserWithEmailAndPassword, setDoc, deleteDoc } from '../src/firebase';
import { motion, AnimatePresence } from 'motion/react';

interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  createdAt: Timestamp;
  lastActive?: Timestamp;
}

interface AccountViewProps {
  onBack: () => void;
}

const AccountView: React.FC<AccountViewProps> = ({ onBack }) => {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === 'ar';
  
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhotoURL, setNewPhotoURL] = useState('');
  const [updating, setUpdating] = useState(false);
  const [stats, setStats] = useState({ groupsCount: 0, tasbihCount: 0, quranPagesRead: 0, timeSpentMinutes: 0, streakDays: 0, lastActivityDate: '', achievements: [] as string[] });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [spiritualGoal, setSpiritualGoal] = useState(() => localStorage.getItem('nur_spiritual_goal') || 'memorize_quran');

  const fetchProfile = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) {
      setLoading(false);
      setProfile(null);
      return;
    }

    try {
      const docRef = doc(db, 'users', user.uid);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data() as UserProfile;
        setProfile(data);
        setNewName(data.displayName || '');
        setNewPhotoURL(data.photoURL || '');
      } else {
        const fallback = {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || 'User',
          photoURL: user.photoURL || '',
          createdAt: Timestamp.now()
        };
        setProfile(fallback);
        setNewName(fallback.displayName);
        setNewPhotoURL(fallback.photoURL);
        
        // Create user doc if it doesn't exist
        await setDoc(docRef, fallback);
      }

      // Fetch Stats
      const groupsQuery = query(collection(db, 'groups'), where('members', 'array-contains', user.uid));
      const groupsSnap = await getDocs(groupsQuery);
      
      const statsRef = doc(db, 'userStats', user.uid);
      const statsSnap = await getDoc(statsRef);
      const statsData = statsSnap.exists() ? statsSnap.data() : { tasbihCount: 0, quranPagesRead: 0, timeSpentMinutes: 0 };

      setStats({ 
        groupsCount: groupsSnap.size,
        tasbihCount: statsData.tasbihCount || 0,
        quranPagesRead: statsData.quranPagesRead || 0,
        timeSpentMinutes: statsData.timeSpentMinutes || 0,
        streakDays: statsData.streakDays || 0,
        lastActivityDate: statsData.lastActivityDate || '',
        achievements: statsData.achievements || []
      });

    } catch (err) {
      console.error("Error fetching profile:", err);
      setError("Failed to load profile data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        fetchProfile();
      } else {
        setProfile(null);
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, [fetchProfile]);

  const defaultAvatars = [
    'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=Jude',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=Caleb',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=Sasha',
  ];

  const handleUpdateProfile = async () => {
    if (!auth.currentUser || !profile) return;
    setUpdating(true);
    setError(null);

    try {
      // Update Auth Profile
      await updateProfile(auth.currentUser, {
        displayName: newName,
        photoURL: newPhotoURL
      });

      // Update Firestore
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, {
        displayName: newName,
        photoURL: newPhotoURL,
        lastActive: Timestamp.now()
      });

      setProfile(prev => prev ? { ...prev, displayName: newName, photoURL: newPhotoURL } : null);
      setIsEditing(false);
    } catch (err) {
      console.error("Update failed:", err);
      setError("Failed to update profile. Please try again.");
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      onBack();
    } catch (err) {
      console.error("Logout failed:", err);
    }
  };

  const handleDeleteAccount = async () => {
    if (!auth.currentUser) return;
    setDeleting(true);
    try {
      const uid = auth.currentUser.uid;
      // 1. Delete Firestore Data
      await deleteDoc(doc(db, 'users', uid));
      await deleteDoc(doc(db, 'userStats', uid));
      
      // 2. Delete Auth User
      await auth.currentUser.delete();
      
      onBack();
    } catch (err: any) {
      console.error("Delete failed:", err);
      if (err.code === 'auth/requires-recent-login') {
        setError("This operation is sensitive and requires recent authentication. Please log out and log back in before deleting your account.");
      } else {
        setError("Failed to delete account. Please try again.");
      }
      setShowDeleteConfirm(false);
    } finally {
      setDeleting(false);
    }
  };

  const level = Math.floor((stats.tasbihCount / 100) + (stats.quranPagesRead / 10) + (stats.timeSpentMinutes / 60)) + 1;

  const badges = [
    { id: 'tasbih_100', name: 'Tasbih Novice', icon: Fingerprint, color: 'text-blue-500', earned: stats.tasbihCount >= 100 },
    { id: 'tasbih_1000', name: 'Tasbih Master', icon: Award, color: 'text-amber-500', earned: stats.tasbihCount >= 1000 },
    { id: 'quran_10', name: 'Quran Reader', icon: BookOpen, color: 'text-emerald-500', earned: stats.quranPagesRead >= 10 },
    { id: 'quran_50', name: 'Quran Devotee', icon: BookOpen, color: 'text-blue-500', earned: stats.quranPagesRead >= 50 },
    { id: 'streak_7', name: 'Consistent Soul', icon: Zap, color: 'text-orange-500', earned: stats.streakDays >= 7 },
    { id: 'streak_30', name: 'Spiritual Warrior', icon: Zap, color: 'text-rose-500', earned: stats.streakDays >= 30 },
    { id: 'time_60', name: 'Spiritual Seeker', icon: Clock, color: 'text-purple-500', earned: stats.timeSpentMinutes >= 60 },
    { id: 'group_member', name: 'Community Member', icon: Users, color: 'text-indigo-500', earned: stats.groupsCount > 0 },
  ];

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
        <div className="w-16 h-16 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium animate-pulse">{t('ai.loading') || 'Loading your profile...'}</p>
      </div>
    );
  }

  if (!profile) return null;

  const profileCompletion = [
    profile.displayName,
    profile.photoURL,
    profile.email
  ].filter(Boolean).length / 3 * 100;

  return (
    <div className="max-w-4xl mx-auto space-y-8 p-4 md:p-0">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-6">
          <button
            onClick={onBack}
            className="p-4 bg-white dark:bg-slate-900 rounded-3xl shadow-lg border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all active:scale-90"
          >
            <ChevronLeft size={24} className={isRTL ? 'rotate-180' : ''} />
          </button>
          <div>
            <h2 className="text-4xl font-black text-slate-800 dark:text-white tracking-tight">{t('ai.account.title') || 'My Account'}</h2>
            <p className="text-slate-500 font-medium">{t('ai.account.subtitle') || 'Manage your spiritual profile'}</p>
          </div>
        </div>
        
        <button
          onClick={() => setIsEditing(!isEditing)}
          className={`p-4 rounded-3xl shadow-lg transition-all active:scale-90 flex items-center gap-2 font-bold ${isEditing ? 'bg-rose-500 text-white' : 'bg-emerald-600 text-white'}`}
        >
          {isEditing ? <X size={20} /> : <Edit2 size={20} />}
          <span className="hidden md:inline">{isEditing ? (t('ai.cancel') || 'Cancel') : (t('ai.edit') || 'Edit Profile')}</span>
        </button>
      </div>

      {error && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-800 rounded-2xl flex items-center gap-3 text-rose-600 dark:text-rose-400"
        >
          <AlertCircle size={20} />
          <p className="font-bold text-sm">{error}</p>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Profile Card */}
        <div className="lg:col-span-1 space-y-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 rounded-[3rem] shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden"
          >
            <div className="relative h-32 bg-gradient-to-br from-emerald-500 to-emerald-800">
              <div className="absolute -bottom-16 left-1/2 -translate-x-1/2">
                <div className="relative group">
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      className="w-32 h-32 rounded-[2.5rem] border-8 border-white dark:border-slate-900 shadow-2xl object-cover transition-transform group-hover:scale-105"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-[2.5rem] bg-emerald-100 dark:bg-emerald-900/30 border-8 border-white dark:border-slate-900 shadow-2xl flex items-center justify-center">
                      <UserIcon size={48} className="text-emerald-600 dark:text-emerald-400" />
                    </div>
                  )}
                  {isEditing && (
                    <div className="absolute inset-0 bg-black/40 rounded-[2.5rem] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                      <Camera size={32} className="text-white" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-20 pb-8 px-8 text-center space-y-4">
              <div>
                <h3 className="text-2xl font-black tracking-tight text-slate-800 dark:text-white">{profile.displayName}</h3>
                <p className="text-slate-500 font-medium text-sm">{profile.email}</p>
              </div>

              {stats.streakDays > 0 && (
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 rounded-2xl border border-orange-100 dark:border-orange-900 shadow-sm">
                  <Zap size={16} className="fill-current" />
                  <span className="font-black text-sm">{stats.streakDays} Day Streak</span>
                </div>
              )}
              
              <div className="mt-6 pt-6 border-t border-slate-50 dark:border-slate-800 flex justify-center gap-4">
                <div className="text-center">
                  <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">{stats.groupsCount}</p>
                  <p className="text-[10px] uppercase tracking-widest font-black text-slate-400">{t('ai.account.groups') || 'Groups'}</p>
                </div>
                <div className="w-px h-10 bg-slate-100 dark:bg-slate-800"></div>
                <div className="text-center">
                  <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">{level}</p>
                  <p className="text-[10px] uppercase tracking-widest font-black text-slate-400">{t('ai.account.level') || 'Level'}</p>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Profile Completion Card */}
          <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 shadow-xl border border-slate-100 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-sm uppercase tracking-widest text-slate-400">{t('ai.account.completion') || 'Profile Completion'}</h4>
              <span className="text-emerald-600 font-black text-sm">{Math.round(profileCompletion)}%</span>
            </div>
            <div className="h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${profileCompletion}%` }}
                className="h-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]"
              />
            </div>
            <p className="text-xs text-slate-500 font-medium leading-relaxed">
              {profileCompletion < 100 
                ? (t('ai.account.complete_desc') || 'Complete your profile to unlock special badges and features.')
                : (t('ai.account.complete_done') || 'Your profile is fully optimized! You are a Nur Star.')}
            </p>
          </div>
        </div>

        {/* Right Column: Details & Editing */}
        <div className="lg:col-span-2 space-y-8">
          <AnimatePresence mode="wait">
            {isEditing ? (
              <motion.div
                key="editing"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="bg-white dark:bg-slate-900 rounded-[3rem] p-8 shadow-2xl border-2 border-emerald-500/20 space-y-8"
              >
                <div className="space-y-6">
                  <div className="space-y-2 text-center md:text-left">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-4">Current Spiritual Goal</label>
                    <div className="flex flex-wrap gap-2 justify-center md:justify-start ml-4">
                      {[
                        { id: 'memorize_quran', label: 'Memorize Quran', icon: <BookOpen size={14} /> },
                        { id: 'perfect_prayer', label: 'Perfect Prayer', icon: <Clock size={14} /> },
                        { id: 'regular_charity', label: 'Regular Charity', icon: <Award size={14} /> },
                        { id: 'daily_dhikr', label: 'Daily Dhikr', icon: <Fingerprint size={14} /> },
                      ].map(goal => (
                        <button
                          key={goal.id}
                          onClick={() => {
                            setSpiritualGoal(goal.id);
                            localStorage.setItem('nur_spiritual_goal', goal.id);
                          }}
                          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all border-2 ${spiritualGoal === goal.id ? 'bg-emerald-600 text-white border-emerald-500 shadow-lg shadow-emerald-500/20' : 'bg-slate-50 dark:bg-slate-800 text-slate-500 border-transparent hover:border-emerald-200'}`}
                        >
                          {goal.icon}
                          {goal.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-4">{t('ai.account.display_name') || 'Display Name'}</label>
                    <div className="relative">
                      <UserIcon className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                      <input 
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="w-full pl-14 pr-6 py-5 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-emerald-500 rounded-[2rem] outline-none transition-all font-bold text-slate-800 dark:text-white"
                        placeholder="Enter your name"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-4">{t('ai.account.photo_url') || 'Profile Photo URL'}</label>
                    <div className="relative">
                      <Camera className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                      <input 
                        type="url"
                        value={newPhotoURL}
                        onChange={(e) => setNewPhotoURL(e.target.value)}
                        className="w-full pl-14 pr-6 py-5 bg-slate-50 dark:bg-slate-800 border-2 border-transparent focus:border-emerald-500 rounded-[2rem] outline-none transition-all font-bold text-slate-800 dark:text-white"
                        placeholder="https://example.com/photo.jpg"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 ml-4">{t('ai.account.photo_desc') || 'Provide a link to your profile picture (e.g. from Google or a public URL)'}</p>
                  </div>

                  <div className="space-y-3">
                    <label className="text-xs font-black uppercase tracking-widest text-slate-400 ml-4">{t('ai.account.choose_avatar') || 'Or Choose an Avatar'}</label>
                    <div className="flex flex-wrap gap-4 ml-4">
                      {defaultAvatars.map((url, idx) => (
                        <button
                          key={idx}
                          onClick={() => setNewPhotoURL(url)}
                          className={`w-14 h-14 rounded-2xl border-4 transition-all overflow-hidden ${newPhotoURL === url ? 'border-emerald-500 scale-110 shadow-lg' : 'border-transparent opacity-70 hover:opacity-100 hover:scale-105'}`}
                        >
                          <img src={url} alt={`Avatar ${idx}`} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex gap-4">
                  <button
                    onClick={handleUpdateProfile}
                    disabled={updating}
                    className="flex-1 py-5 bg-emerald-600 text-white rounded-[2rem] font-black shadow-xl shadow-emerald-500/20 hover:shadow-emerald-500/40 active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                  >
                    {updating ? <Loader2 className="animate-spin" size={24} /> : <Check size={24} />}
                    {t('ai.save') || 'Save Changes'}
                  </button>
                  <button
                    onClick={() => setIsEditing(false)}
                    className="px-8 py-5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-[2rem] font-black hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 transition-all"
                  >
                    {t('ai.cancel') || 'Cancel'}
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="viewing"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-8"
              >
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-6 bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-lg border border-slate-100 dark:border-slate-800 flex flex-col items-center text-center space-y-2">
                    <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl">
                      <Fingerprint size={24} />
                    </div>
                    <p className="text-2xl font-black text-slate-800 dark:text-white">{stats.tasbihCount}</p>
                    <p className="text-[10px] uppercase tracking-widest font-black text-slate-400">{t('tasbih.title') || 'Tasbih Count'}</p>
                  </div>

                  <div className="p-6 bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-lg border border-slate-100 dark:border-slate-800 flex flex-col items-center text-center space-y-2">
                    <div className="p-3 bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-2xl">
                      <BookOpen size={24} />
                    </div>
                    <p className="text-2xl font-black text-slate-800 dark:text-white">{stats.quranPagesRead}</p>
                    <p className="text-[10px] uppercase tracking-widest font-black text-slate-400">{t('quran.page') || 'Pages Read'}</p>
                  </div>

                  <div className="p-6 bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-lg border border-slate-100 dark:border-slate-800 flex flex-col items-center text-center space-y-2">
                    <div className="p-3 bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-2xl">
                      <Clock size={24} />
                    </div>
                    <p className="text-2xl font-black text-slate-800 dark:text-white">{stats.timeSpentMinutes}</p>
                    <p className="text-[10px] uppercase tracking-widest font-black text-slate-400">{t('ai.groups.minutes') || 'Minutes Spent'}</p>
                  </div>
                </div>

                {/* Badges Section */}
                <div className="bg-white dark:bg-slate-900 rounded-[3rem] p-8 shadow-xl border border-slate-100 dark:border-slate-800">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white mb-6 flex items-center gap-3">
                    <Award size={20} className="text-amber-500" />
                    {t('ai.account.badges') || 'Spiritual Badges'}
                  </h4>
                  <div className="flex flex-wrap gap-4">
                    {badges.map(badge => (
                      <div 
                        key={badge.id}
                        className={`flex items-center gap-3 px-4 py-3 rounded-2xl border-2 transition-all ${badge.earned ? 'bg-slate-50 dark:bg-slate-800 border-emerald-500/20' : 'bg-slate-50/50 dark:bg-slate-800/30 border-transparent opacity-40 grayscale'}`}
                      >
                        <badge.icon className={badge.earned ? badge.color : 'text-slate-400'} size={20} />
                        <span className="text-xs font-black uppercase tracking-tight">{badge.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Detailed Info */}
                <div className="bg-white dark:bg-slate-900 rounded-[3rem] p-8 shadow-xl border border-slate-100 dark:border-slate-800 space-y-6">
                  <h4 className="text-lg font-black text-slate-800 dark:text-white mb-4 flex items-center gap-3">
                    <Shield size={20} className="text-emerald-600" />
                    {t('ai.account.security_info') || 'Account Security & Info'}
                  </h4>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-800/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl text-slate-400 shadow-sm">
                          <Mail size={18} />
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest font-black text-slate-400">{t('ai.account.email') || 'Email Address'}</p>
                          <p className="font-bold text-slate-700 dark:text-slate-200">{profile.email}</p>
                        </div>
                      </div>
                      <div className="px-3 py-1 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full text-[10px] font-black uppercase tracking-tighter">
                        {t('ai.account.verified') || 'Verified'}
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-800/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl text-slate-400 shadow-sm">
                          <Calendar size={18} />
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest font-black text-slate-400">{t('ai.account.joined') || 'Member Since'}</p>
                          <p className="font-bold text-slate-700 dark:text-slate-200">
                            {profile.createdAt.toDate().toLocaleDateString(i18n.language, {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-800/50 rounded-3xl border border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-white dark:bg-slate-900 rounded-2xl text-slate-400 shadow-sm">
                          <Fingerprint size={18} />
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-widest font-black text-slate-400">{t('ai.account.uid') || 'Unique Identifier'}</p>
                          <p className="font-mono text-xs text-slate-500 break-all">{profile.uid}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-8 flex flex-col md:flex-row gap-4">
                    <button
                      onClick={handleLogout}
                      className="flex-1 py-5 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-[2rem] font-black transition-all hover:bg-rose-100 dark:hover:bg-rose-900/40 active:scale-95 flex items-center justify-center gap-3"
                    >
                      <LogOut size={20} />
                      {t('ai.account.logout') || 'Sign Out'}
                    </button>
                    
                    <button
                      onClick={() => setShowDeleteConfirm(true)}
                      className="flex-1 py-5 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 rounded-[2rem] font-black transition-all hover:bg-rose-100 dark:hover:bg-rose-900/40 active:scale-95 flex items-center justify-center gap-3"
                    >
                      <Trash2 size={20} />
                      {t('ai.account.delete') || 'Delete Account'}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-[600] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowDeleteConfirm(false)}
              className="absolute inset-0 bg-slate-900/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white dark:bg-slate-900 rounded-[3rem] p-8 md:p-12 shadow-2xl border border-slate-100 dark:border-slate-800 max-w-md w-full text-center space-y-6"
            >
              <div className="w-20 h-20 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-[2rem] flex items-center justify-center mx-auto">
                <AlertCircle size={40} />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-black text-slate-800 dark:text-white">{t('ai.account.delete_confirm_title') || 'Are you absolutely sure?'}</h3>
                <p className="text-slate-500 font-medium leading-relaxed">
                  {t('ai.account.delete_confirm_desc') || 'This action cannot be undone. All your spiritual progress, groups, and settings will be permanently deleted.'}
                </p>
              </div>
              <div className="flex flex-col gap-3 pt-4">
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleting}
                  className="w-full py-5 bg-rose-600 text-white rounded-[2rem] font-black shadow-xl shadow-rose-500/20 hover:bg-rose-700 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  {deleting ? <Loader2 className="animate-spin" size={24} /> : <Trash2 size={24} />}
                  {t('ai.account.delete_confirm_btn') || 'Yes, Delete Everything'}
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(false)}
                  className="w-full py-5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-[2rem] font-black hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                >
                  {t('ai.cancel') || 'Cancel'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer Info */}
      <div className="text-center space-y-2 pb-12">
        <div className="flex items-center justify-center gap-2 text-slate-400">
          <Shield size={14} />
          <p className="text-[10px] font-black uppercase tracking-[0.2em]">{t('ai.account.secure_desc') || 'Your data is encrypted and stored securely in the cloud.'}</p>
        </div>
      </div>
    </div>
  );
};

export default AccountView;
