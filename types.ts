export interface PrayerTimes {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

export interface Surah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface Ayah {
  number: number;
  text: string;
  numberInSurah: number;
  juz: number;
}

export interface IslamicDate {
  date: string;
  format: string;
  day: string;
  weekday: {
    en: string;
    ar?: string;
  };
  month: {
    number: number;
    en: string;
    ar?: string;
  };
  year: string;
  designation: {
    abbreviated: string;
    expanded: string;
  };
}

export interface NameOfAllah {
  number: number;
  name: string;
  transliteration: string;
  en: {
    meaning: string;
  };
}

export enum AppSection {
  DASHBOARD = 'dashboard',
  QURAN = 'quran',
  HADITH = 'hadith',
  PRAYER = 'prayer',
  NAMES = 'names',
  AI = 'ai',
  ZAKAT = 'zakat',
  TASBIH = 'tasbih',
  RAMADAN = 'ramadan',
  SETTINGS = 'settings',
  THEME_CUSTOMIZER = 'theme_customizer',
  HIJRI_CONVERTER = 'hijri_converter',
  GROUPS = 'groups',
  ACCOUNT = 'account'
}

export interface DashboardLayout {
  widgets: string[];
}

export interface NavigationLayout {
  items: string[];
}

export interface PrayerNotification {
  enabled: boolean;
  sound: string;
  iqamahOffset: number;
  iqamahFixedTime?: string;
  iqamahMode: 'offset' | 'fixed';
}

export interface NotificationSettings {
  Fajr: PrayerNotification;
  Dhuhr: PrayerNotification;
  Asr: PrayerNotification;
  Maghrib: PrayerNotification;
  Isha: PrayerNotification;
  soundEnabled: boolean;
  hapticEnabled: boolean;
  defaultSound: string;
  defaultOffsetMinutes: number;
  mosqueName?: string;
  myMasjidId?: string;
  viewMode?: 'both' | 'prayer' | 'iqamah';
  iqamahEnabled: boolean;
}

export interface ThemeConfig {
  id?: string;
  name?: string;
  primary: string;
  secondary?: string;
  accent?: string;
  borderRadius?: string;
  glassmorphism?: boolean;
  fontFamily?: string;
}

// Support any ISO language code
export type Language = string;

export const RTL_LANGUAGES = ['ar', 'fa', 'ur', 'he', 'ps', 'sd', 'ug', 'ckb'];

export interface Group {
  id: string;
  name: string;
  description?: string;
  createdBy: string;
  members: string[];
  moderators?: string[];
  totalPoints?: number;
  level?: number;
  isPublic: boolean;
  password?: string;
  createdAt: any; // Timestamp
}

export interface UserStats {
  uid: string;
  displayName: string;
  photoURL?: string;
  tasbihCount: number;
  quranPagesRead: number;
  timeSpentMinutes: number;
  streakDays?: number;
  lastActivityDate?: string;
  achievements?: string[];
  lastActive: any; // Timestamp
}

export interface GroupMemberStats extends UserStats {
  joinedAt: any; // Timestamp
  streakDays?: number;
  lastActivityDate?: string; // YYYY-MM-DD
}

export interface GroupGoal {
  id: string;
  groupId: string;
  title: string;
  target: number;
  currentValue: number;
  type: 'tasbih' | 'quran' | 'points';
  deadline: any; // Timestamp
  status: 'active' | 'completed' | 'expired';
}

export interface GroupActivity {
  id: string;
  groupId: string;
  userId: string;
  userName: string;
  activityType: string;
  points: number;
  content?: string;
  timestamp: any; // Timestamp
}

export interface SharedDhikrSession {
  id: string;
  groupId: string;
  title: string;
  target: number;
  currentCount: number;
  status: 'active' | 'completed';
  createdBy: string;
  createdAt: any; // Timestamp
}

export interface GroupChatMessage {
  id: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  content: string;
  timestamp: any; // Timestamp
}
