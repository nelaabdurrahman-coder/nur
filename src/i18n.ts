
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { locales } from '../locales';
import { GoogleGenAI } from '@google/genai';

// Initialize i18next
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: Object.keys(locales).reduce((acc: any, lang) => {
      acc[lang] = { translation: locales[lang] };
      return acc;
    }, {}),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // react already safes from xss
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'nur_lang',
    }
  });

/**
 * AI-Powered Translation Service
 * Dynamically translates the entire 'en' locale for missing languages
 */
export const translateLocaleWithAI = async (targetLang: string, targetLangName: string) => {
  try {
    // Check if already in i18next resources
    if (i18n.hasResourceBundle(targetLang, 'translation')) {
      return;
    }

    // Check localStorage cache
    const cached = localStorage.getItem(`nur_ai_locale_${targetLang}`);
    if (cached) {
      const translated = JSON.parse(cached);
      i18n.addResourceBundle(targetLang, 'translation', translated, true, true);
      return;
    }

    // If offline, we can't translate
    if (!navigator.onLine) return;

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Translate the following application localization JSON object into ${targetLangName}. Maintain keys exactly. Output ONLY the JSON. Input: ${JSON.stringify(locales['en'])}`,
      config: { responseMimeType: 'application/json', temperature: 0.1 }
    });

    const translated = JSON.parse(response.text || '{}');
    
    // Cache and add to i18next
    localStorage.setItem(`nur_ai_locale_${targetLang}`, JSON.stringify(translated));
    i18n.addResourceBundle(targetLang, 'translation', translated, true, true);
    
    // Change language to the newly translated one
    await i18n.changeLanguage(targetLang);
  } catch (err) {
    console.error('AI Translation failed:', err);
  }
};

export default i18n;
