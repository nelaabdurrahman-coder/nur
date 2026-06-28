import { db, auth, doc, setDoc, getDoc, updateDoc, increment, serverTimestamp, handleFirestoreError, OperationType } from '../firebase';
import { UserStats } from '../../types';

export const updateTasbihStats = async (count: number) => {
  const user = auth.currentUser;
  if (!user) return;

  const path = `userStats/${user.uid}`;
  const statsRef = doc(db, 'userStats', user.uid);
  try {
    const statsDoc = await getDoc(statsRef);
    const today = new Date().toISOString().split('T')[0];
    
    if (!statsDoc.exists()) {
      await setDoc(statsRef, {
        uid: user.uid,
        displayName: user.displayName || 'Anonymous',
        photoURL: user.photoURL || '',
        tasbihCount: count,
        quranPagesRead: 0,
        timeSpentMinutes: 0,
        streakDays: 1,
        lastActivityDate: today,
        achievements: [],
        lastActive: serverTimestamp(),
      });
    } else {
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
      }

      await updateDoc(statsRef, {
        tasbihCount: increment(count),
        streakDays: newStreak,
        lastActivityDate: today,
        lastActive: serverTimestamp(),
      });
      
      checkAchievements(user.uid, { ...data, tasbihCount: data.tasbihCount + count, streakDays: newStreak });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
};

export const updateQuranStats = async (pages: number) => {
  const user = auth.currentUser;
  if (!user) return;

  const path = `userStats/${user.uid}`;
  const statsRef = doc(db, 'userStats', user.uid);
  try {
    const statsDoc = await getDoc(statsRef);
    const today = new Date().toISOString().split('T')[0];

    if (!statsDoc.exists()) {
      await setDoc(statsRef, {
        uid: user.uid,
        displayName: user.displayName || 'Anonymous',
        photoURL: user.photoURL || '',
        tasbihCount: 0,
        quranPagesRead: pages,
        timeSpentMinutes: 0,
        streakDays: 1,
        lastActivityDate: today,
        achievements: [],
        lastActive: serverTimestamp(),
      });
    } else {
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
      }

      await updateDoc(statsRef, {
        quranPagesRead: increment(pages),
        streakDays: newStreak,
        lastActivityDate: today,
        lastActive: serverTimestamp(),
      });

      checkAchievements(user.uid, { ...data, quranPagesRead: data.quranPagesRead + pages, streakDays: newStreak });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
};

const checkAchievements = async (uid: string, stats: any) => {
  const newAchievements: string[] = [];
  const current = stats.achievements || [];

  if (stats.tasbihCount >= 1000 && !current.includes('tasbih_1000')) newAchievements.push('tasbih_1000');
  if (stats.quranPagesRead >= 50 && !current.includes('quran_50')) newAchievements.push('quran_50');
  if (stats.streakDays >= 7 && !current.includes('streak_7')) newAchievements.push('streak_7');
  if (stats.streakDays >= 30 && !current.includes('streak_30')) newAchievements.push('streak_30');

  if (newAchievements.length > 0) {
    const statsRef = doc(db, 'userStats', uid);
    await updateDoc(statsRef, {
      achievements: [...current, ...newAchievements]
    });
  }
};

export const updateTimeSpent = async (minutes: number) => {
  const user = auth.currentUser;
  if (!user) return;

  const path = `userStats/${user.uid}`;
  const statsRef = doc(db, 'userStats', user.uid);
  try {
    const statsDoc = await getDoc(statsRef);
    if (!statsDoc.exists()) {
      await setDoc(statsRef, {
        uid: user.uid,
        displayName: user.displayName || 'Anonymous',
        photoURL: user.photoURL || '',
        tasbihCount: 0,
        quranPagesRead: 0,
        timeSpentMinutes: minutes,
        lastActive: serverTimestamp(),
      });
    } else {
      await updateDoc(statsRef, {
        timeSpentMinutes: increment(minutes),
        lastActive: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
};

export const getUserStats = async (uid: string): Promise<UserStats | null> => {
  const statsRef = doc(db, 'userStats', uid);
  const statsDoc = await getDoc(statsRef);
  if (statsDoc.exists()) {
    return statsDoc.data() as UserStats;
  }
  return null;
};
