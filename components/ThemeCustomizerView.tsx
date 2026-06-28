
import React, { useState } from 'react';
import { 
  Palette, Download, Upload, GripVertical, Check, RefreshCw, 
  Layout, Save, Trash2, Plus, ArrowLeft, Copy
} from 'lucide-react';
import { ThemeConfig, DashboardLayout, NavigationLayout, Language, RTL_LANGUAGES } from '../types';

interface ThemeCustomizerViewProps {
  themeConfig: ThemeConfig;
  setThemeConfig: (config: ThemeConfig) => void;
  predefinedThemes: ThemeConfig[];
  dashboardLayout: DashboardLayout;
  setDashboardLayout: (layout: DashboardLayout) => void;
  navigationLayout: NavigationLayout;
  setNavigationLayout: (layout: NavigationLayout) => void;
  lang: Language;
  t: (path: string, options?: any) => any;
  onBack: () => void;
}

const WIDGET_NAMES: Record<string, string> = {
  'next_prayer': 'Next Prayer Card',
  'ai_assistant': 'AI Assistant Card',
  'ramadan': 'Ramadan Countdown',
  'daily_ayah': 'Daily Ayah',
  'hadith': 'Hadith of the Day',
  'tasbih_quick': 'Quick Tasbih',
  'names_of_allah': 'Names of Allah',
  'zakat_reminder': 'Zakat Reminder'
};

const ThemeCustomizerView: React.FC<ThemeCustomizerViewProps> = ({ 
  themeConfig, setThemeConfig, predefinedThemes, dashboardLayout, setDashboardLayout, 
  navigationLayout, setNavigationLayout, lang, t, onBack 
}) => {
  const [importText, setImportText] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const isRTL = RTL_LANGUAGES.includes(lang);

  const handleColorChange = (key: keyof ThemeConfig, value: string) => {
    setThemeConfig({ ...themeConfig, [key]: value, id: 'custom' });
  };

  const handleExport = () => {
    const data = JSON.stringify({ 
      theme: themeConfig, 
      layout: dashboardLayout,
      navigation: navigationLayout 
    });
    navigator.clipboard.writeText(data);
    setShowSuccess(true);
    setTimeout(() => setShowSuccess(false), 2000);
  };

  const handleImport = () => {
    try {
      const data = JSON.parse(importText);
      if (data.theme) setThemeConfig(data.theme);
      if (data.layout) setDashboardLayout(data.layout);
      if (data.navigation) setNavigationLayout(data.navigation);
      setImportText('');
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 2000);
    } catch (e) {
      alert('Invalid theme data');
    }
  };

  const moveWidget = (index: number, direction: 'up' | 'down') => {
    const newWidgets = [...dashboardLayout.widgets];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newWidgets.length) return;
    
    [newWidgets[index], newWidgets[targetIndex]] = [newWidgets[targetIndex], newWidgets[index]];
    setDashboardLayout({ widgets: newWidgets });
  };

  const moveNavItem = (index: number, direction: 'up' | 'down') => {
    const newItems = [...navigationLayout.items];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newItems.length) return;
    
    [newItems[index], newItems[targetIndex]] = [newItems[targetIndex], newItems[index]];
    setNavigationLayout({ items: newItems });
  };

  const resetLayout = () => {
    setDashboardLayout({ 
      widgets: ['next_prayer', 'ai_assistant', 'ramadan', 'daily_ayah', 'hadith'] 
    });
    setNavigationLayout({ 
      items: [
        'dashboard', 'account', 'prayer', 'ramadan', 'quran', 'hadith', 
        'zakat', 'tasbih', 'names', 'ai', 'settings'
      ] 
    });
    setShowSuccess(true);
    setTimeout(() => setShowSuccess(false), 2000);
  };

  return (
    <div className={`space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20 ${isRTL ? 'text-right' : 'text-left'}`}>
      <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
        <div className={`flex items-center gap-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
          <button onClick={onBack} className="p-3 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-emerald-600 transition-colors">
            <ArrowLeft size={24} className={isRTL ? 'rotate-180' : ''} />
          </button>
          <div>
            <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">{t('theme.customizerTitle', 'Theme Customizer')}</h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium">{t('theme.customizerSubtitle', 'Personalize your Nur experience')}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {showSuccess && (
            <div className="flex items-center gap-2 text-emerald-600 font-bold animate-in fade-in slide-in-from-right-4">
              <Check size={20} /> {t('common.success', 'Success!')}
            </div>
          )}
          <button 
            onClick={resetLayout}
            className="p-3 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-rose-600 transition-colors flex items-center gap-2 text-xs font-black uppercase tracking-widest"
          >
            <RefreshCw size={18} /> {t('theme.reset', 'Reset')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Color Customization */}
        <div className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-8">
          <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
            <Palette className="text-emerald-600" size={28} />
            <h3 className="text-xl font-black text-slate-800 dark:text-white">{t('theme.colors', 'Colors')}</h3>
          </div>

          {/* Predefined Themes */}
          <div className="space-y-4">
            <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest block">{t('theme.predefined', 'Predefined Themes')}</h4>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {predefinedThemes.map((theme) => (
                <button
                  key={theme.id}
                  onClick={() => setThemeConfig(theme)}
                  className={`group relative w-full aspect-square rounded-2xl overflow-hidden border-4 transition-all ${themeConfig.id === theme.id ? 'border-emerald-500 scale-105 shadow-lg' : 'border-transparent hover:border-slate-200 dark:hover:border-slate-700'}`}
                  title={theme.name}
                >
                  <div className="absolute inset-0 flex flex-col">
                    <div className="flex-1" style={{ backgroundColor: theme.primary }}></div>
                    <div className="flex-1" style={{ backgroundColor: theme.secondary }}></div>
                  </div>
                  {themeConfig.id === theme.id && (
                    <div className="absolute inset-0 flex items-center justify-center bg-emerald-500/20 backdrop-blur-[2px]">
                      <Check className="text-white drop-shadow-md" size={20} />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(['primary', 'secondary', 'accent'] as const).map((key) => (
              <div key={key} className="space-y-3">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest block">{t(`theme.${key}`, key)}</label>
                <div className="relative group">
                  <input 
                    type="color" 
                    value={themeConfig[key]} 
                    onChange={(e) => handleColorChange(key, e.target.value)}
                    className="w-full h-16 rounded-2xl cursor-pointer border-4 border-slate-50 dark:border-slate-800 shadow-inner"
                  />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="bg-white/90 dark:bg-slate-900/90 px-2 py-1 rounded-lg text-[10px] font-mono font-bold shadow-sm border border-slate-100 dark:border-slate-800">
                      {themeConfig[key].toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-50 dark:border-slate-800">
            <h4 className="text-sm font-black text-slate-800 dark:text-white mb-4">{t('theme.importExport', 'Import & Export')}</h4>
            <div className="space-y-4">
              <div className="flex gap-2">
                <button 
                  onClick={handleExport}
                  className="flex-1 py-3 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-emerald-50 dark:hover:bg-emerald-900/20 hover:text-emerald-600 transition-all flex items-center justify-center gap-2"
                >
                  <Copy size={16} /> {t('theme.copyConfig', 'Copy Config')}
                </button>
              </div>
              <div className="space-y-2">
                <textarea 
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={t('theme.pastePlaceholder', 'Paste theme config here...')}
                  className="w-full h-24 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500/20 resize-none font-mono"
                />
                <button 
                  onClick={handleImport}
                  disabled={!importText}
                  className="w-full py-3 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Upload size={16} /> {t('theme.applyConfig', 'Apply Config')}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Layout Customization */}
        <div className="space-y-8">
          <div className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-8">
            <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <Layout className="text-emerald-600" size={28} />
              <h3 className="text-xl font-black text-slate-800 dark:text-white">{t('theme.layout', 'Dashboard Layout')}</h3>
            </div>

            <div className="space-y-3">
              {dashboardLayout.widgets.map((widgetId, index) => (
                <div 
                  key={widgetId} 
                  className={`flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 group hover:border-emerald-200 dark:hover:border-emerald-900 transition-all ${isRTL ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`flex items-center gap-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
                    <div className="p-2 text-slate-300 dark:text-slate-600">
                      <GripVertical size={20} />
                    </div>
                    <span className="font-bold text-slate-700 dark:text-slate-200">{WIDGET_NAMES[widgetId] || widgetId}</span>
                  </div>
                  <div className={`flex items-center gap-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                    <button 
                      onClick={() => moveWidget(index, 'up')}
                      disabled={index === 0}
                      className="p-2 text-slate-400 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                    >
                      <ArrowLeft size={16} className="rotate-90" />
                    </button>
                    <button 
                      onClick={() => moveWidget(index, 'down')}
                      disabled={index === dashboardLayout.widgets.length - 1}
                      className="p-2 text-slate-400 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                    >
                      <ArrowLeft size={16} className="-rotate-90" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-8">
            <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <Layout className="text-emerald-600" size={28} />
              <h3 className="text-xl font-black text-slate-800 dark:text-white">{t('theme.navigation', 'Navigation Buttons')}</h3>
            </div>

            <div className="space-y-3">
              {navigationLayout.items.map((itemId, index) => (
                <div 
                  key={itemId} 
                  className={`flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 group hover:border-emerald-200 dark:hover:border-emerald-900 transition-all ${isRTL ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`flex items-center gap-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
                    <div className="p-2 text-slate-300 dark:text-slate-600">
                      <GripVertical size={20} />
                    </div>
                    <span className="font-bold text-slate-700 dark:text-slate-200">{t(`nav.${itemId}`)}</span>
                  </div>
                  <div className={`flex items-center gap-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                    <button 
                      onClick={() => moveNavItem(index, 'up')}
                      disabled={index === 0}
                      className="p-2 text-slate-400 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                    >
                      <ArrowLeft size={16} className="rotate-90" />
                    </button>
                    <button 
                      onClick={() => moveNavItem(index, 'down')}
                      disabled={index === navigationLayout.items.length - 1}
                      className="p-2 text-slate-400 hover:text-emerald-600 disabled:opacity-20 transition-colors"
                    >
                      <ArrowLeft size={16} className="-rotate-90" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl border border-emerald-100 dark:border-emerald-800">
            <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium leading-relaxed">
              {t('theme.layoutTip', 'Drag and drop is coming soon! Use the arrows to reorder your dashboard widgets and navigation buttons for a personalized view.')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThemeCustomizerView;
