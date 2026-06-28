
import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { NameOfAllah, Language, RTL_LANGUAGES } from '../types';

const namesData: NameOfAllah[] = [
  { number: 1, name: 'ٱلرحمن', transliteration: 'Ar-Rahman', en: { meaning: 'The Beneficent' } },
  { number: 2, name: 'ٱلرحيم', transliteration: 'Ar-Raheem', en: { meaning: 'The Merciful' } },
  { number: 3, name: 'ٱلملك', transliteration: 'Al-Malik', en: { meaning: 'The King' } },
  { number: 4, name: 'ٱلقدوس', transliteration: 'Al-Quddus', en: { meaning: 'The Most Holy' } },
  { number: 5, name: 'ٱلسلام', transliteration: 'As-Salam', en: { meaning: 'The Source of Peace' } },
  { number: 6, name: 'ٱلمؤمن', transliteration: 'Al-Mu’min', en: { meaning: 'The Guardian of Faith' } },
  { number: 7, name: 'ٱلمهيمن', transliteration: 'Al-Muhaymin', en: { meaning: 'The Protector' } },
  { number: 8, name: 'ٱلعزيز', transliteration: 'Al-Aziz', en: { meaning: 'The Mighty' } },
  { number: 9, name: 'ٱلجبار', transliteration: 'Al-Jabbar', en: { meaning: 'The Compeller' } },
  { number: 10, name: 'ٱلمتكبر', transliteration: 'Al-Mutakabbir', en: { meaning: 'The Majestic' } },
  { number: 11, name: 'ٱلخالق', transliteration: 'Al-Khaliq', en: { meaning: 'The Creator' } },
  { number: 12, name: 'ٱلبارئ', transliteration: 'Al-Bari’', en: { meaning: 'The Evolver' } },
  { number: 13, name: 'ٱلمصور', transliteration: 'Al-Musawwir', en: { meaning: 'The Fashioner' } },
  { number: 14, name: 'ٱلغفار', transliteration: 'Al-Ghaffar', en: { meaning: 'The Forgiver' } },
  { number: 15, name: 'ٱلقهار', transliteration: 'Al-Qahhar', en: { meaning: 'The Subduer' } },
  { number: 16, name: 'ٱلوهاب', transliteration: 'Al-Wahhab', en: { meaning: 'The Bestower' } },
  { number: 17, name: 'ٱلرزاق', transliteration: 'Ar-Razzaq', en: { meaning: 'The Provider' } },
  { number: 18, name: 'ٱلفتاح', transliteration: 'Al-Fattah', en: { meaning: 'The Opener' } },
  { number: 19, name: 'ٱلعليم', transliteration: 'Al-Alim', en: { meaning: 'The All-Knowing' } },
  { number: 20, name: 'ٱلقابض', transliteration: 'Al-Qabid', en: { meaning: 'The Constrictor' } },
  { number: 21, name: 'ٱلباسط', transliteration: 'Al-Basit', en: { meaning: 'The Expander' } },
  { number: 22, name: 'ٱلخافض', transliteration: 'Al-Khafid', en: { meaning: 'The Abaser' } },
  { number: 23, name: 'ٱلرافع', transliteration: 'Ar-Rafi’', en: { meaning: 'The Exalter' } },
  { number: 24, name: 'ٱلمعز', transliteration: 'Al-Mu’izz', en: { meaning: 'The Bestower of Honors' } },
  { number: 25, name: 'ٱلمذل', transliteration: 'Al-Mudhill', en: { meaning: 'The Humiliator' } },
  { number: 26, name: 'ٱلسميع', transliteration: 'As-Sami’', en: { meaning: 'The All-Hearing' } },
  { number: 27, name: 'ٱلبصير', transliteration: 'Al-Basir', en: { meaning: 'The All-Seeing' } },
  { number: 28, name: 'ٱلحكم', transliteration: 'Al-Hakam', en: { meaning: 'The Judge' } },
  { number: 29, name: 'ٱلعدل', transliteration: 'Al-Adl', en: { meaning: 'The Just' } },
  { number: 30, name: 'ٱللطيف', transliteration: 'Al-Latif', en: { meaning: 'The Subtle One' } },
  { number: 31, name: 'ٱلخبير', transliteration: 'Al-Khabir', en: { meaning: 'The All-Aware' } },
  { number: 32, name: 'ٱلحليم', transliteration: 'Al-Halim', en: { meaning: 'The Forbearing One' } },
  { number: 33, name: 'ٱلعظيم', transliteration: 'Al-Azim', en: { meaning: 'The Magnificent' } },
  { number: 34, name: 'ٱلغفور', transliteration: 'Al-Ghafur', en: { meaning: 'The Forgiving' } },
  { number: 35, name: 'ٱلشكور', transliteration: 'Ash-Shakur', en: { meaning: 'The Grateful' } },
  { number: 36, name: 'ٱلعلى', transliteration: 'Al-Aliy', en: { meaning: 'The Most High' } },
  { number: 37, name: 'ٱلكبير', transliteration: 'Al-Kabir', en: { meaning: 'The Most Great' } },
  { number: 38, name: 'ٱلحفيظ', transliteration: 'Al-Hafiz', en: { meaning: 'The Preserver' } },
  { number: 39, name: 'ٱلمقيت', transliteration: 'Al-Muqit', en: { meaning: 'The Sustainer' } },
  { number: 40, name: 'ٱلحسيب', transliteration: 'Al-Hasib', en: { meaning: 'The Reckoner' } },
  { number: 41, name: 'ٱلجليل', transliteration: 'Al-Jalil', en: { meaning: 'The Majestic' } },
  { number: 42, name: 'ٱلكريم', transliteration: 'Al-Karim', en: { meaning: 'The Generous One' } },
  { number: 43, name: 'ٱلرقيب', transliteration: 'Ar-Raqib', en: { meaning: 'The Watchful' } },
  { number: 44, name: 'ٱلمجيب', transliteration: 'Al-Mujib', en: { meaning: 'The Responsive' } },
  { number: 45, name: 'ٱلواسع', transliteration: 'Al-Wasi’', en: { meaning: 'The All-Pervading' } },
  { number: 46, name: 'ٱلحكيم', transliteration: 'Al-Hakim', en: { meaning: 'The Wise' } },
  { number: 47, name: 'ٱلودود', transliteration: 'Al-Wadud', en: { meaning: 'The Loving' } },
  { number: 48, name: 'ٱلمجيد', transliteration: 'Al-Majid', en: { meaning: 'The Most Glorious' } },
  { number: 49, name: 'ٱلباعث', transliteration: 'Al-Ba’ith', en: { meaning: 'The Resurrector' } },
  { number: 50, name: 'ٱلشهيد', transliteration: 'Ash-Shahid', en: { meaning: 'The Witness' } },
  { number: 51, name: 'ٱلحق', transliteration: 'Al-Haqq', en: { meaning: 'The Truth' } },
  { number: 52, name: 'ٱلوكيل', transliteration: 'Al-Wakil', en: { meaning: 'The Trustee' } },
  { number: 53, name: 'ٱلقوى', transliteration: 'Al-Qawiy', en: { meaning: 'The Most Strong' } },
  { number: 54, name: 'ٱلمتين', transliteration: 'Al-Matin', en: { meaning: 'The Firm One' } },
  { number: 55, name: 'ٱلولى', transliteration: 'Al-Waliy', en: { meaning: 'The Protecting Friend' } },
  { number: 56, name: 'ٱلحميد', transliteration: 'Al-Hamid', en: { meaning: 'The Praiseworthy' } },
  { number: 57, name: 'ٱلمحصى', transliteration: 'Al-Muhsi', en: { meaning: 'The Counter' } },
  { number: 58, name: 'ٱلمبدئ', transliteration: 'Al-Mubdi’', en: { meaning: 'The Originator' } },
  { number: 59, name: 'ٱلمعيد', transliteration: 'Al-Mu’id', en: { meaning: 'The Restorer' } },
  { number: 60, name: 'ٱلمحيى', transliteration: 'Al-Muhyi', en: { meaning: 'The Giver of Life' } },
  { number: 61, name: 'ٱلممميت', transliteration: 'Al-Mumit', en: { meaning: 'The Creator of Death' } },
  { number: 62, name: 'ٱلحى', transliteration: 'Al-Hayy', en: { meaning: 'The Alive' } },
  { number: 63, name: 'ٱلقيوم', transliteration: 'Al-Qayyum', en: { meaning: 'The Self-Subsisting' } },
  { number: 64, name: 'ٱلواجد', transliteration: 'Al-Wajid', en: { meaning: 'The Perceiver' } },
  { number: 65, name: 'ٱلماجد', transliteration: 'Al-Majid', en: { meaning: 'The Noble' } },
  { number: 66, name: 'ٱلواحد', transliteration: 'Al-Wahid', en: { meaning: 'The Unique' } },
  { number: 67, name: 'ٱلأحد', transliteration: 'Al-Ahad', en: { meaning: 'The One' } },
  { number: 68, name: 'ٱلصمد', transliteration: 'As-Samad', en: { meaning: 'The Eternal' } },
  { number: 69, name: 'ٱلقادر', transliteration: 'Al-Qadir', en: { meaning: 'The Able' } },
  { number: 70, name: 'ٱلمقتدر', transliteration: 'Al-Muqtadir', en: { meaning: 'The Powerful' } },
  { number: 71, name: 'ٱلمقدم', transliteration: 'Al-Muqaddim', en: { meaning: 'The Expediter' } },
  { number: 72, name: 'ٱلمؤخر', transliteration: 'Al-Mu’akhkhir', en: { meaning: 'The Delayer' } },
  { number: 73, name: 'ٱلأول', transliteration: 'Al-Awwal', en: { meaning: 'The First' } },
  { number: 74, name: 'ٱلآخر', transliteration: 'Al-Akhir', en: { meaning: 'The Last' } },
  { number: 75, name: 'ٱلظاهر', transliteration: 'Az-Zahir', en: { meaning: 'The Manifest' } },
  { number: 76, name: 'ٱلباطن', transliteration: 'Al-Batin', en: { meaning: 'The Hidden' } },
  { number: 77, name: 'ٱلوالى', transliteration: 'Al-Wali', en: { meaning: 'The Governor' } },
  { number: 78, name: 'ٱلمتعالى', transliteration: 'Al-Muta’ali', en: { meaning: 'The Most Exalted' } },
  { number: 79, name: 'ٱلبر', transliteration: 'Al-Barr', en: { meaning: 'The Source of All Goodness' } },
  { number: 80, name: 'ٱلتواب', transliteration: 'At-Tawwab', en: { meaning: 'The Accepter of Repentance' } },
  { number: 81, name: 'ٱلمنتقم', transliteration: 'Al-Muntaqim', en: { meaning: 'The Avenger' } },
  { number: 82, name: 'ٱلعفو', transliteration: 'Al-Afu', en: { meaning: 'The Pardoner' } },
  { number: 83, name: 'ٱلرؤوف', transliteration: 'Ar-Ra’uf', en: { meaning: 'The Compassionate' } },
  { number: 84, name: 'مالك الملك', transliteration: 'Malik-ul-Mulk', en: { meaning: 'The Eternal Owner of Sovereignty' } },
  { number: 85, name: 'ذو الجلال والإكرام', transliteration: 'Dhul-Jalal-wal-Ikram', en: { meaning: 'The Lord of Majesty and Bounty' } },
  { number: 86, name: 'ٱلمقسط', transliteration: 'Al-Muqsit', en: { meaning: 'The Equitable' } },
  { number: 87, name: 'ٱلجامع', transliteration: 'Al-Jami’', en: { meaning: 'The Gatherer' } },
  { number: 88, name: 'ٱلغنى', transliteration: 'Al-Ghani', en: { meaning: 'The Self-Sufficient' } },
  { number: 89, name: 'ٱلمغنى', transliteration: 'Al-Mughni', en: { meaning: 'The Enricher' } },
  { number: 90, name: 'ٱمانع', transliteration: 'Al-Mani’', en: { meaning: 'The Preventer' } },
  { number: 91, name: 'ٱلضار', transliteration: 'Ad-Darr', en: { meaning: 'The Distresser' } },
  { number: 92, name: 'ٱلنافع', transliteration: 'An-Nafi’', en: { meaning: 'The Propitious' } },
  { number: 93, name: 'ٱلنور', transliteration: 'An-Nur', en: { meaning: 'The Light' } },
  { number: 94, name: 'ٱلهادى', transliteration: 'Al-Hadi', en: { meaning: 'The Guide' } },
  { number: 95, name: 'ٱلبديع', transliteration: 'Al-Badi', en: { meaning: 'The Incomparable' } },
  { number: 96, name: 'ٱلباقى', transliteration: 'Al-Baqi', en: { meaning: 'The Everlasting' } },
  { number: 97, name: 'ٱلوارث', transliteration: 'Al-Warith', en: { meaning: 'The Supreme Inheritor' } },
  { number: 98, name: 'ٱلرشيد', transliteration: 'Ar-Rashid', en: { meaning: 'The Guide to the Right Path' } },
  { number: 99, name: 'ٱلصبور', transliteration: 'As-Sabur', en: { meaning: 'The Patient' } },
];

interface NamesOfAllahProps {
  lang: Language;
  t: (path: string, options?: any) => any;
}

const NamesOfAllahView: React.FC<NamesOfAllahProps> = ({ lang, t }) => {
  const [search, setSearch] = useState('');
  const isRTL = RTL_LANGUAGES.includes(lang);
  const filtered = namesData.filter(n => 
    n.transliteration.toLowerCase().includes(search.toLowerCase()) || 
    n.en.meaning.toLowerCase().includes(search.toLowerCase()) || 
    n.number.toString().includes(search) ||
    n.name.includes(search)
  );

  return (
    <div className={`space-y-8 animate-in fade-in duration-500 pb-16 ${isRTL ? 'text-right' : 'text-left'}`}>
      <div className={`flex flex-col md:flex-row md:items-center justify-between gap-4 ${isRTL ? 'md:flex-row-reverse' : ''}`}>
        <div>
          <h2 className="text-3xl font-bold text-slate-800 dark:text-white">{t('names.title')}</h2>
          <p className="text-slate-500 dark:text-slate-400 mt-1">{t('names.subtitle')}</p>
        </div>
        <div className="relative group">
          <Search className={`absolute ${isRTL ? 'right-4' : 'left-4'} top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-emerald-500 transition-colors`} size={18} />
          <input 
            type="text" 
            placeholder={t('names.placeholder')} 
            className={`py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 w-full md:w-80 shadow-sm text-slate-900 dark:text-white transition-all ${isRTL ? 'pr-12 pl-4 text-right' : 'pl-12 pr-4'}`} 
            value={search} 
            onChange={(e) => setSearch(e.target.value)} 
          />
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" role="list">
          {filtered.map((name) => (
            <div 
              key={name.number} 
              role="listitem"
              tabIndex={0}
              aria-label={`${name.name}, ${name.transliteration}, ${t('names.meaning') || 'meaning'}: ${name.en.meaning}`}
              className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col items-center text-center group transition-all hover:shadow-md hover:border-emerald-100 dark:hover:border-emerald-900/30 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            >
              <div className="w-12 h-12 rounded-full bg-slate-50 dark:bg-slate-800 text-slate-400 flex items-center justify-center text-xs font-bold mb-4 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-900/20 group-hover:text-emerald-500 transition-colors" aria-hidden="true">{name.number}</div>
              <div className="font-quran text-4xl text-emerald-900 dark:text-emerald-300 mb-4 h-16 flex items-center group-hover:scale-110 transition-transform" aria-hidden="true">{name.name}</div>
              <h3 className="font-bold text-slate-800 dark:text-white text-xl" aria-hidden="true">{name.transliteration}</h3>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-2 font-medium" aria-hidden="true">{name.en.meaning}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mb-4">
            <Search className="text-slate-400" size={32} />
          </div>
          <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2">{t('hadith.noResults') || 'No names found'}</h3>
          <p className="text-slate-500 dark:text-slate-400 max-w-xs">
            {t('hadith.clearAndBrowse') || 'Try searching for a different name, meaning or number.'}
          </p>
        </div>
      )}
    </div>
  );
};

export default NamesOfAllahView;
