
import React, { useState, useEffect, useMemo } from 'react';
import { Coins, Info, Wallet, Sprout, Beef, LayoutDashboard, ArrowRight, CheckCircle2, ChevronRight, ChevronDown, PieChart as PieIcon, Building2 } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { Language } from '../types';

interface ZakatCalculatorProps { lang: Language; t: (path: string, options?: any) => any; }

interface LivestockState {
  sheep: number;
  cattle: number;
  camels: number;
}

interface AgricultureState {
  weight: number; // in kg
  isIrrigated: boolean; // true = 5%, false = 10%
}

interface MarketValues {
  goldPerGram: number;
  silverPerGram: number;
  sheepValue: number;
  cattleValue: number;
  camelValue: number;
  cropValuePerKg: number;
}

const ZakatCalculator: React.FC<ZakatCalculatorProps> = ({ lang, t }) => {
  const [activeTab, setActiveTab] = useState<'wealth' | 'livestock' | 'agriculture' | 'liabilities'>('wealth');
  
  const [assets, setAssets] = useState({ 
    cash: 0, 
    goldWeight: 0, 
    silverWeight: 0, 
    investments: 0, 
    business: 0,
    realEstate: 0
  });
  
  const [livestock, setLivestock] = useState<LivestockState>({
    sheep: 0,
    cattle: 0,
    camels: 0
  });

  const [agriculture, setAgriculture] = useState<AgricultureState>({
    weight: 0,
    isIrrigated: false
  });

  const [liabilities, setLiabilities] = useState({ 
    debts: 0, 
    expenses: 0 
  });

  const [marketValues, setMarketValues] = useState<MarketValues>({
    goldPerGram: 65,
    silverPerGram: 0.8,
    sheepValue: 200,
    cattleValue: 800,
    camelValue: 1500,
    cropValuePerKg: 0.5
  });

  const nisabGold = 85; // grams
  const nisabSilver = 595; // grams
  const nisabCash = nisabGold * marketValues.goldPerGram;
  const nisabAgri = 653; // kg (5 Wasqs)

  const breakdown = useMemo(() => {
    const items: { label: string; amount: number; description: string; color: string }[] = [];
    
    // 1. Wealth Calculation
    const goldValue = assets.goldWeight >= nisabGold ? assets.goldWeight * marketValues.goldPerGram : 0;
    const silverValue = assets.silverWeight >= nisabSilver ? assets.silverWeight * marketValues.silverPerGram : 0;
    const otherWealth = assets.cash + assets.investments + assets.business + assets.realEstate;
    const totalWealth = goldValue + silverValue + otherWealth;
    const netWealth = Math.max(0, totalWealth - (liabilities.debts + liabilities.expenses));
    
    const wealthZakat = netWealth >= nisabCash ? netWealth * 0.025 : 0;
    if (wealthZakat > 0) {
      items.push({ 
        label: t('zakat.wealth_breakdown') || 'Wealth & Assets', 
        amount: wealthZakat, 
        description: '2.5% of net savings above Nisab',
        color: '#10b981'
      });
    }

    // 2. Livestock Calculation
    let livestockZakatValue = 0;
    
    // Sheep/Goats
    if (livestock.sheep >= 40) {
      let due = 0;
      if (livestock.sheep <= 120) due = 1;
      else if (livestock.sheep <= 200) due = 2;
      else if (livestock.sheep <= 399) due = 3;
      else due = Math.floor(livestock.sheep / 100);
      
      const val = due * marketValues.sheepValue;
      livestockZakatValue += val;
      items.push({ 
        label: `Livestock: Sheep/Goats`, 
        amount: val, 
        description: `Due for ${livestock.sheep} sheep`,
        color: '#f59e0b'
      });
    }

    // Cattle
    if (livestock.cattle >= 30) {
      let dueTabi = 0;
      let dueMusinnah = 0;
      
      if (livestock.cattle <= 39) dueTabi = 1;
      else if (livestock.cattle <= 59) dueMusinnah = 1;
      else if (livestock.cattle <= 69) dueTabi = 2;
      else {
        dueMusinnah = Math.floor(livestock.cattle / 40);
        dueTabi = Math.floor((livestock.cattle % 40) / 30);
      }
      
      const val = (dueTabi * marketValues.cattleValue * 0.75) + (dueMusinnah * marketValues.cattleValue);
      livestockZakatValue += val;
      items.push({ 
        label: `Livestock: Cattle`, 
        amount: val, 
        description: `Due for ${livestock.cattle} cattle`,
        color: '#ef4444'
      });
    }

    // Camels
    if (livestock.camels >= 5) {
      let val = 0;
      let desc = '';
      if (livestock.camels <= 9) { val = 1 * marketValues.sheepValue; desc = '1 sheep'; }
      else if (livestock.camels <= 14) { val = 2 * marketValues.sheepValue; desc = '2 sheep'; }
      else if (livestock.camels <= 19) { val = 3 * marketValues.sheepValue; desc = '3 sheep'; }
      else if (livestock.camels <= 24) { val = 4 * marketValues.sheepValue; desc = '4 sheep'; }
      else { val = 1 * marketValues.camelValue; desc = '1 she-camel'; }
      
      livestockZakatValue += val;
      items.push({ 
        label: `Livestock: Camels`, 
        amount: val, 
        description: `Due for ${livestock.camels} camels`,
        color: '#8b5cf6'
      });
    }

    // 3. Agriculture Calculation
    if (agriculture.weight >= nisabAgri) {
      const rate = agriculture.isIrrigated ? 0.05 : 0.10;
      const zakatWeight = agriculture.weight * rate;
      const val = zakatWeight * marketValues.cropValuePerKg;
      items.push({ 
        label: `Agriculture`, 
        amount: val, 
        description: `${zakatWeight.toFixed(1)}kg of produce (${(rate * 100).toFixed(0)}% rate)`,
        color: '#3b82f6'
      });
    }

    const total = items.reduce((sum, item) => sum + item.amount, 0);
    return { items, total };
  }, [assets, livestock, agriculture, liabilities, marketValues, t, nisabCash]);

  const totalZakat = breakdown.total;

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-24">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
        <div>
          <h2 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            {t('zakat.title') || 'Zakat Calculator'}
          </h2>
          <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium">
            {t('zakat.subtitle') || 'Calculate your annual Zakat with precision'}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 px-6 py-3 rounded-2xl text-sm font-bold flex items-center border border-emerald-100 dark:border-emerald-800">
            <Info size={18} className="mr-2" />
            Nisab (Gold): {nisabGold}g ≈ ${nisabCash.toLocaleString()}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Input Section */}
        <div className="lg:col-span-8 space-y-6">
          {/* Tabs */}
          <div className="flex p-1.5 bg-slate-100 dark:bg-slate-800 rounded-3xl gap-1">
            {[
              { id: 'wealth', icon: Wallet, label: 'Wealth' },
              { id: 'livestock', icon: Beef, label: 'Livestock' },
              { id: 'agriculture', icon: Sprout, label: 'Agri' },
              { id: 'liabilities', icon: Coins, label: 'Debts' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-xs font-black uppercase tracking-widest transition-all ${
                  activeTab === tab.id 
                    ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-sm' 
                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
                }`}
              >
                <tab.icon size={16} />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-900 p-8 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-sm min-h-[400px]">
            {activeTab === 'wealth' && (
              <div className="space-y-8 animate-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center gap-3 border-b border-slate-50 dark:border-slate-800 pb-4">
                  <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-2xl">
                    <Wallet size={24} />
                  </div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white">Cash & Assets</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Cash on Hand</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                      <input 
                        type="number" 
                        min="0"
                        className="w-full pl-8 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                        value={assets.cash || ''} 
                        onChange={(e) => setAssets(prev => ({ ...prev, cash: Math.max(0, parseFloat(e.target.value) || 0) }))} 
                        placeholder="0.00" 
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Gold Weight (grams)</label>
                    <input 
                      type="number" 
                      min="0"
                      className="w-full px-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                      value={assets.goldWeight || ''} 
                      onChange={(e) => setAssets(prev => ({ ...prev, goldWeight: Math.max(0, parseFloat(e.target.value) || 0) }))} 
                      placeholder="0.00" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Silver Weight (grams)</label>
                    <input 
                      type="number" 
                      min="0"
                      className="w-full px-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                      value={assets.silverWeight || ''} 
                      onChange={(e) => setAssets(prev => ({ ...prev, silverWeight: Math.max(0, parseFloat(e.target.value) || 0) }))} 
                      placeholder="0.00" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Investments / Stocks</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                      <input 
                        type="number" 
                        min="0"
                        className="w-full pl-8 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                        value={assets.investments || ''} 
                        onChange={(e) => setAssets(prev => ({ ...prev, investments: Math.max(0, parseFloat(e.target.value) || 0) }))} 
                        placeholder="0.00" 
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Real Estate (for sale)</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                      <input 
                        type="number" 
                        min="0"
                        className="w-full pl-8 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                        value={assets.realEstate || ''} 
                        onChange={(e) => setAssets(prev => ({ ...prev, realEstate: Math.max(0, parseFloat(e.target.value) || 0) }))} 
                        placeholder="0.00" 
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Business Assets</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                      <input 
                        type="number" 
                        min="0"
                        className="w-full pl-8 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                        value={assets.business || ''} 
                        onChange={(e) => setAssets(prev => ({ ...prev, business: Math.max(0, parseFloat(e.target.value) || 0) }))} 
                        placeholder="0.00" 
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'livestock' && (
              <div className="space-y-8 animate-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center gap-3 border-b border-slate-50 dark:border-slate-800 pb-4">
                  <div className="p-3 bg-orange-100 dark:bg-orange-900/30 text-orange-600 rounded-2xl">
                    <Beef size={24} />
                  </div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white">Livestock</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Sheep / Goats</label>
                    <input 
                      type="number" 
                      min="0"
                      className="w-full px-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                      value={livestock.sheep || ''} 
                      onChange={(e) => setLivestock(prev => ({ ...prev, sheep: Math.max(0, parseInt(e.target.value) || 0) }))} 
                      placeholder="0" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Cattle / Cows</label>
                    <input 
                      type="number" 
                      min="0"
                      className="w-full px-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                      value={livestock.cattle || ''} 
                      onChange={(e) => setLivestock(prev => ({ ...prev, cattle: Math.max(0, parseInt(e.target.value) || 0) }))} 
                      placeholder="0" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Camels</label>
                    <input 
                      type="number" 
                      min="0"
                      className="w-full px-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                      value={livestock.camels || ''} 
                      onChange={(e) => setLivestock(prev => ({ ...prev, camels: Math.max(0, parseInt(e.target.value) || 0) }))} 
                      placeholder="0" 
                    />
                  </div>
                </div>
                <div className="p-6 bg-slate-50 dark:bg-slate-800/50 rounded-[2rem] border border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest mb-4 flex items-center">
                    <LayoutDashboard size={14} className="mr-2" />
                    Market Value for Conversion
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Per Sheep</label>
                      <input type="number" min="0" className="w-full px-3 py-2 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold" value={marketValues.sheepValue} onChange={e => setMarketValues(p => ({...p, sheepValue: Math.max(0, parseFloat(e.target.value) || 0)}))} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Per Cow</label>
                      <input type="number" min="0" className="w-full px-3 py-2 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold" value={marketValues.cattleValue} onChange={e => setMarketValues(p => ({...p, cattleValue: Math.max(0, parseFloat(e.target.value) || 0)}))} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Per Camel</label>
                      <input type="number" min="0" className="w-full px-3 py-2 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold" value={marketValues.camelValue} onChange={e => setMarketValues(p => ({...p, camelValue: Math.max(0, parseFloat(e.target.value) || 0)}))} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Gold / Gram</label>
                      <input type="number" min="0" className="w-full px-3 py-2 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold" value={marketValues.goldPerGram} onChange={e => setMarketValues(p => ({...p, goldPerGram: Math.max(0, parseFloat(e.target.value) || 0)}))} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Silver / Gram</label>
                      <input type="number" min="0" className="w-full px-3 py-2 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold" value={marketValues.silverPerGram} onChange={e => setMarketValues(p => ({...p, silverPerGram: Math.max(0, parseFloat(e.target.value) || 0)}))} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-slate-400 uppercase">Crop / Kg</label>
                      <input type="number" min="0" className="w-full px-3 py-2 bg-white dark:bg-slate-900 rounded-xl text-xs font-bold" value={marketValues.cropValuePerKg} onChange={e => setMarketValues(p => ({...p, cropValuePerKg: Math.max(0, parseFloat(e.target.value) || 0)}))} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'agriculture' && (
              <div className="space-y-8 animate-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center gap-3 border-b border-slate-50 dark:border-slate-800 pb-4">
                  <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 rounded-2xl">
                    <Sprout size={24} />
                  </div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white">Agriculture</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Total Harvest Weight (kg)</label>
                    <input 
                      type="number" 
                      min="0"
                      className="w-full px-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                      value={agriculture.weight || ''} 
                      onChange={(e) => setAgriculture(prev => ({ ...prev, weight: Math.max(0, parseFloat(e.target.value) || 0) }))} 
                      placeholder="0" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Irrigation Method</label>
                    <div className="flex p-1 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                      <button 
                        onClick={() => setAgriculture(p => ({...p, isIrrigated: false}))}
                        className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${!agriculture.isIrrigated ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-sm' : 'text-slate-400'}`}
                      >
                        Natural (10%)
                      </button>
                      <button 
                        onClick={() => setAgriculture(p => ({...p, isIrrigated: true}))}
                        className={`flex-1 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${agriculture.isIrrigated ? 'bg-white dark:bg-slate-700 text-emerald-600 shadow-sm' : 'text-slate-400'}`}
                      >
                        Artificial (5%)
                      </button>
                    </div>
                  </div>
                </div>
                <div className="p-6 bg-emerald-50 dark:bg-emerald-900/10 rounded-[2rem] border border-emerald-100 dark:border-emerald-900/30">
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium leading-relaxed">
                    Nisab for agriculture is 5 Wasqs (approx. 653kg). If the land is irrigated by rain or natural springs, the rate is 10%. If irrigated artificially (pumps, wells), the rate is 5%.
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'liabilities' && (
              <div className="space-y-8 animate-in slide-in-from-bottom-2 duration-300">
                <div className="flex items-center gap-3 border-b border-slate-50 dark:border-slate-800 pb-4">
                  <div className="p-3 bg-rose-100 dark:bg-rose-900/30 text-rose-600 rounded-2xl">
                    <Coins size={24} />
                  </div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white">Debts & Liabilities</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Immediate Debts</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                      <input 
                        type="number" 
                        min="0"
                        className="w-full pl-8 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                        value={liabilities.debts || ''} 
                        onChange={(e) => setLiabilities(prev => ({ ...prev, debts: Math.max(0, parseFloat(e.target.value) || 0) }))} 
                        placeholder="0.00" 
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Immediate Expenses</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">$</span>
                      <input 
                        type="number" 
                        min="0"
                        className="w-full pl-8 pr-4 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl text-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-emerald-500/20" 
                        value={liabilities.expenses || ''} 
                        onChange={(e) => setLiabilities(prev => ({ ...prev, expenses: Math.max(0, parseFloat(e.target.value) || 0) }))} 
                        placeholder="0.00" 
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Result & Breakdown Section */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-emerald-900 text-white p-10 rounded-[3.5rem] shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-40 h-40 bg-emerald-800 rounded-full -mr-20 -mt-20 opacity-20 group-hover:scale-110 transition-transform duration-700"></div>
            <div className="relative z-10 space-y-8">
              <div className="w-16 h-16 bg-emerald-500/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-emerald-400/30">
                <Coins size={32} className="text-emerald-300" />
              </div>
              <div>
                <p className="text-emerald-400 text-[10px] font-black uppercase tracking-[0.3em] mb-3">Total Zakat Due</p>
                <h3 className="text-6xl font-black tracking-tighter">
                  ${totalZakat.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                </h3>
              </div>
              <div className="pt-8 border-t border-emerald-800 space-y-6">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Calculation Breakdown</h4>
                  {breakdown.items.length > 0 && (
                    <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-500">
                      <PieIcon size={12} />
                      Visual View
                    </div>
                  )}
                </div>

                {breakdown.items.length > 0 && (
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={breakdown.items}
                          cx="50%"
                          cy="50%"
                          innerRadius={40}
                          outerRadius={60}
                          paddingAngle={5}
                          dataKey="amount"
                        >
                          {breakdown.items.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#064e3b', border: 'none', borderRadius: '12px', fontSize: '10px' }}
                          itemStyle={{ color: '#fff' }}
                          formatter={(value: number) => [`$${value.toLocaleString()}`, 'Amount']}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="space-y-3">
                  {breakdown.items.length > 0 ? breakdown.items.map((item, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-4 animate-in fade-in slide-in-from-right-2 duration-300" style={{ animationDelay: `${idx * 100}ms` }}>
                      <div className="flex items-start gap-2">
                        <div className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: item.color }}></div>
                        <div className="space-y-0.5">
                          <p className="text-xs font-bold text-white">{item.label}</p>
                          <p className="text-[9px] text-emerald-400 font-medium">{item.description}</p>
                        </div>
                      </div>
                      <p className="text-sm font-black text-emerald-300">${item.amount.toLocaleString()}</p>
                    </div>
                  )) : (
                    <p className="text-xs text-emerald-500 font-bold italic">No Zakat due yet. Add your assets to see the breakdown.</p>
                  )}
                </div>
              </div>
              {totalZakat > 0 && (
                <div className="pt-6">
                  <div className="flex items-center gap-2 p-3 bg-emerald-800/50 rounded-2xl border border-emerald-700/50">
                    <CheckCircle2 size={16} className="text-emerald-400" />
                    <p className="text-[10px] font-bold text-emerald-200">Calculated based on current Nisab values</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm">
            <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest mb-6 flex items-center">
              <Info size={14} className="mr-2 text-emerald-600" />
              Quick Reference
            </h4>
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                <span className="text-[10px] font-bold text-slate-500 uppercase">General Rate</span>
                <span className="text-xs font-black text-emerald-600">2.5%</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Agri (Rain)</span>
                <span className="text-xs font-black text-emerald-600">10%</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Agri (Irrigated)</span>
                <span className="text-xs font-black text-emerald-600">5%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ZakatCalculator;
