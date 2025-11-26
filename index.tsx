import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";
import { 
  Search, Filter, Save, Download, Upload, Share2, 
  RotateCcw, RotateCw, X, ChevronRight, ChevronLeft, 
  BarChart3, Brain, Scroll, Eye, Plus, Minus, 
  Shield, Sword, Zap, Heart, Anchor, Ghost, 
  Sun, Moon, Flame, Snowflake, Skull, Crown, Gem,
  GripVertical, Check, AlertTriangle, MessageCircle, Link, Mail, Loader2,
  Scale, ArrowRightLeft, Trash2, Globe, Settings, Feather, Trees, Copy, FileJson,
  Sparkles, ExternalLink, PieChart
} from 'lucide-react';

// --- Types & Interfaces ---

interface Card {
  id: string;
  name: string;
  region: string;
  type: 'Champion' | 'Spell' | 'Follower' | 'Equipment' | 'Landmark';
  rarity: 'Common' | 'Rare' | 'Epic' | 'Champion';
  cost: number;
  power: number;
  health: number;
  keywords: string[];
  description: string;
  synergies?: string[];
}

interface Deck {
  [cardId: string]: number;
}

interface Rune {
  id: string;
  name: string;
  style: 'Precision' | 'Domination' | 'Sorcery' | 'Resolve' | 'Inspiration';
  description: string;
  icon: React.ReactNode;
}

interface DeckMetadata {
  name: string;
  description: string;
  selectedRuneId: string | null;
}

interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

// --- Constants & Data ---

const REGIONS = ['Demacia', 'Noxus', 'Ionia', 'Freljord', 'Piltover & Zaun', 'Shadow Isles', 'Bilgewater', 'Targon', 'Shurima', 'Bandle City', 'Runeterra'];
const TYPES = ['Champion', 'Follower', 'Spell', 'Equipment', 'Landmark'];
const RARITIES = ['Common', 'Rare', 'Epic', 'Champion'];

// Extended Database with Official LoR Cards
const RAW_CARDS: Card[] = [
  // --- CHAMPIONS ---
  { id: '01DE001', name: 'Garen', region: 'Demacia', type: 'Champion', rarity: 'Champion', cost: 5, power: 5, health: 5, keywords: ['Regeneration', 'Elite'], description: 'Round Start: Heal me 2.', synergies: ['01DE012', '01DE042'] },
  { id: '01DE042', name: 'Lux', region: 'Demacia', type: 'Champion', rarity: 'Champion', cost: 5, power: 3, health: 4, keywords: ['Barrier'], description: 'I\'ve seen you cast 6+ mana of spells.', synergies: ['01DE001'] },
  { id: '01DE002', name: 'Fiora', region: 'Demacia', type: 'Champion', rarity: 'Champion', cost: 3, power: 3, health: 3, keywords: ['Challenger'], description: 'I\'ve killed 4 enemies and survived.', synergies: ['01DE012'] },
  { id: '01NX001', name: 'Draven', region: 'Noxus', type: 'Champion', rarity: 'Champion', cost: 3, power: 3, health: 3, keywords: ['Quick Attack'], description: 'Play or Strike: Create a Spinning Axe in hand.', synergies: ['01NX020'] },
  { id: '01NX035', name: 'Swain', region: 'Noxus', type: 'Champion', rarity: 'Champion', cost: 5, power: 3, health: 6, keywords: ['Fearsome'], description: 'Nexus Strike: Deal 3 to the enemy Nexus.', synergies: ['02NX004'] },
  { id: '01NX011', name: 'Katarina', region: 'Noxus', type: 'Champion', rarity: 'Champion', cost: 3, power: 3, health: 2, keywords: ['Quick Attack'], description: 'Play: Create a Blade\'s Edge in hand.', synergies: [] },
  { id: '01IO001', name: 'Yasuo', region: 'Ionia', type: 'Champion', rarity: 'Champion', cost: 4, power: 4, health: 4, keywords: ['Quick Attack'], description: 'Level Up: You stun or recall 5+ units.', synergies: ['01IO032', '01IO012'] },
  { id: '01IO002', name: 'Zed', region: 'Ionia', type: 'Champion', rarity: 'Champion', cost: 3, power: 3, health: 2, keywords: ['Quick Attack'], description: 'Attack: Create a Living Shadow with my stats.', synergies: ['01IO049'] },
  { id: '01FR001', name: 'Ashe', region: 'Freljord', type: 'Champion', rarity: 'Champion', cost: 4, power: 5, health: 3, keywords: ['Frostbite'], description: 'Attack: Frostbite the Strongest enemy.', synergies: ['01FR004'] },
  { id: '01FR009', name: 'Tryndamere', region: 'Freljord', type: 'Champion', rarity: 'Champion', cost: 8, power: 8, health: 4, keywords: ['Overwhelm', 'Fearsome'], description: 'If I would die, I Level Up instead.', synergies: [] },
  { id: '01PZ001', name: 'Jinx', region: 'Piltover & Zaun', type: 'Champion', rarity: 'Champion', cost: 4, power: 4, health: 3, keywords: ['Quick Attack'], description: 'Level Up: I see your hand is empty.', synergies: ['01PZ039'] },
  { id: '01SI001', name: 'Thresh', region: 'Shadow Isles', type: 'Champion', rarity: 'Champion', cost: 5, power: 3, health: 6, keywords: ['Challenger'], description: 'I\'ve seen 6+ units die.', synergies: ['01SI053'] },
  { id: '01SI015', name: 'Kalista', region: 'Shadow Isles', type: 'Champion', rarity: 'Champion', cost: 3, power: 4, health: 3, keywords: ['Fearsome'], description: 'I\'ve seen 3+ allies die.', synergies: [] },
  { id: '02BW003', name: 'Miss Fortune', region: 'Bilgewater', type: 'Champion', rarity: 'Champion', cost: 3, power: 3, health: 3, keywords: [], description: 'Attack: Deal 1 three times to battling enemies and the enemy Nexus.', synergies: ['02BW006'] },
  { id: '03MT009', name: 'Leona', region: 'Targon', type: 'Champion', rarity: 'Champion', cost: 4, power: 3, health: 5, keywords: ['Daybreak'], description: 'Daybreak: Stun the strongest enemy.', synergies: ['03MT018'] },
  { id: '04SH047', name: 'Nasus', region: 'Shurima', type: 'Champion', rarity: 'Champion', cost: 6, power: 2, health: 2, keywords: ['Fearsome'], description: 'I have +1|+1 for each unit you have slain this game.', synergies: ['04SH116'] },
  { id: '04SH003', name: 'Azir', region: 'Shurima', type: 'Champion', rarity: 'Champion', cost: 3, power: 1, health: 5, keywords: [], description: 'When allies attack, summon a Sand Soldier.', synergies: ['04SH038'] },
  { id: '05BC025', name: 'Teemo', region: 'Bandle City', type: 'Champion', rarity: 'Champion', cost: 1, power: 1, health: 1, keywords: ['Elusive'], description: 'Nexus Strike: Plant 5 Poison Puffcaps on random cards in the enemy deck.', synergies: ['05BC001'] },
  { id: '06RU002', name: 'Jhin', region: 'Runeterra', type: 'Champion', rarity: 'Champion', cost: 4, power: 4, health: 4, keywords: [], description: 'Origin: The Virtuoso. Attack: Deal 2 to all stunned enemies.', synergies: [] },
  { id: '06RU025', name: 'Aatrox', region: 'Runeterra', type: 'Champion', rarity: 'Champion', cost: 6, power: 6, health: 6, keywords: ['Regeneration', 'Overwhelm'], description: 'Origin: The World Ender.', synergies: ['06RU008'] },
  
  // --- SPELLS ---
  { id: '01DE012', name: 'Single Combat', region: 'Demacia', type: 'Spell', rarity: 'Common', cost: 2, power: 0, health: 0, keywords: ['Fast'], description: 'An ally and an enemy strike each other.', synergies: ['01DE001', '01DE002'] },
  { id: '01IO049', name: 'Deny', region: 'Ionia', type: 'Spell', rarity: 'Rare', cost: 4, power: 0, health: 0, keywords: ['Fast'], description: 'Stop a Fast spell, Slow spell, or Skill.', synergies: [] },
  { id: '01NX020', name: 'Whirling Death', region: 'Noxus', type: 'Spell', rarity: 'Common', cost: 3, power: 0, health: 0, keywords: ['Fast'], description: 'A battling ally strikes a battling enemy.', synergies: ['01NX001'] },
  { id: '01SI053', name: 'The Ruination', region: 'Shadow Isles', type: 'Spell', rarity: 'Epic', cost: 9, power: 0, health: 0, keywords: ['Slow'], description: 'Kill ALL units.', synergies: ['01SI001'] },
  { id: '01PZ039', name: 'Get Excited!', region: 'Piltover & Zaun', type: 'Spell', rarity: 'Common', cost: 3, power: 0, health: 0, keywords: ['Fast'], description: 'To play, discard 1. Deal 3 to anything.', synergies: ['01PZ001'] },
  { id: '01FR004', name: 'Flash Freeze', region: 'Freljord', type: 'Spell', rarity: 'Rare', cost: 3, power: 0, health: 0, keywords: ['Burst'], description: 'Frostbite an enemy.', synergies: ['01FR001'] },
  { id: '01IO032', name: 'Steel Tempest', region: 'Ionia', type: 'Spell', rarity: 'Rare', cost: 2, power: 0, health: 0, keywords: ['Fast'], description: 'Stun an attacking enemy.', synergies: ['01IO001'] },
  { id: '02BW006', name: 'Make it Rain', region: 'Bilgewater', type: 'Spell', rarity: 'Common', cost: 2, power: 0, health: 0, keywords: ['Fast'], description: 'Deal 1 to three different random enemies.', synergies: ['02BW003'] },
  
  // --- FOLLOWERS ---
  { id: '01DE022', name: 'Cithria the Bold', region: 'Demacia', type: 'Follower', rarity: 'Rare', cost: 6, power: 6, health: 6, keywords: ['Challenger', 'Elite'], description: 'Attack: Give other battling allies +1|+1 and Fearsome.', synergies: ['01DE001'] },
  { id: '02NX004', name: 'Legion Grenadier', region: 'Noxus', type: 'Follower', rarity: 'Common', cost: 2, power: 3, health: 2, keywords: ['Last Breath'], description: 'Last Breath: Deal 1 to the enemy Nexus.', synergies: ['01NX035'] },
  { id: '01SI040', name: 'Commander Ledros', region: 'Shadow Isles', type: 'Follower', rarity: 'Epic', cost: 9, power: 9, health: 6, keywords: ['Fearsome', 'Last Breath'], description: 'Play: Deal damage to the enemy Nexus equal to half its Health.', synergies: [] },
  { id: '01FR052', name: 'Avarosan Hearthguard', region: 'Freljord', type: 'Follower', rarity: 'Epic', cost: 5, power: 5, health: 5, keywords: [], description: 'Summon: Grant all allies in your deck +1|+1.', synergies: [] },
  
  // --- EQUIPMENT ---
  { id: '06RU008', name: 'The Darkin Blade', region: 'Runeterra', type: 'Equipment', rarity: 'Epic', cost: 2, power: 1, health: 1, keywords: [], description: 'Equip: Give me +1|+1. If I\'m Aatrox, I gain Regeneration.', synergies: ['06RU025'] },
  { id: '06DE004', name: 'The Darkin Aegis', region: 'Demacia', type: 'Equipment', rarity: 'Epic', cost: 2, power: 1, health: 1, keywords: [], description: 'Equip: Give me +1|+1 and Tough.', synergies: ['01DE001'] },
  { id: '06SH004', name: 'The Darkin Spear', region: 'Shurima', type: 'Equipment', rarity: 'Epic', cost: 2, power: 1, health: 1, keywords: [], description: 'I can be played as Anaakca.', synergies: [] },

  // --- LANDMARKS ---
  { id: '04SH038', name: 'Buried Sun Disc', region: 'Shurima', type: 'Landmark', rarity: 'Epic', cost: 1, power: 0, health: 0, keywords: ['Countdown', 'Landmark'], description: 'Start the game with me if all your cards are Shuriman.', synergies: ['04SH003', '04SH047'] },
  { id: '03MT022', name: 'Star Spring', region: 'Targon', type: 'Landmark', rarity: 'Epic', cost: 2, power: 0, health: 0, keywords: ['Landmark'], description: 'Round End: Heal damaged allies 1. Win if I\'ve seen you heal 22+.', synergies: [] },
  { id: '03FR004', name: 'The Howling Abyss', region: 'Freljord', type: 'Landmark', rarity: 'Epic', cost: 6, power: 0, health: 0, keywords: ['Landmark'], description: 'Round Start: Create a random Level 2 champion in hand.', synergies: [] }
];

const RUNES: Rune[] = [
  { id: 'r1', name: 'Press the Attack', style: 'Precision', description: 'Hitting an enemy champion 3 times makes them vulnerable.', icon: <Sword size={20} /> },
  { id: 'r2', name: 'Electrocute', style: 'Domination', description: 'Hitting a champion with 3 separate attacks/abilities deals bonus damage.', icon: <Zap size={20} /> },
  { id: 'r3', name: 'Arcane Comet', style: 'Sorcery', description: 'Damaging a champion with an ability hurls a comet at them.', icon: <Brain size={20} /> },
  { id: 'r4', name: 'Grasp of the Undying', style: 'Resolve', description: 'Every 4s in combat, your next attack heals you.', icon: <Heart size={20} /> },
  { id: 'r5', name: 'Glacial Augment', style: 'Inspiration', description: 'Immobilizing a champion creates glacial rays that slow enemies.', icon: <Snowflake size={20} /> },
];

const getCardImageUrl = (card: Card) => {
  if (card.type === 'Champion') {
    const cleanName = card.name.replace(/[^a-zA-Z]/g, '');
    return `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${cleanName}_0.jpg`;
  }
  return `https://placehold.co/400x600/1e293b/c8aa6e?text=${encodeURIComponent(card.name)}`;
};

const getRegionIcon = (region: string, size = 16) => {
  switch (region) {
    case 'Demacia': return <Shield size={size} className="text-yellow-100" />;
    case 'Noxus': return <Sword size={size} className="text-red-500" />;
    case 'Ionia': return <Feather size={size} className="text-pink-300" />;
    case 'Freljord': return <Snowflake size={size} className="text-cyan-300" />;
    case 'Piltover & Zaun': return <Settings size={size} className="text-orange-400" />;
    case 'Shadow Isles': return <Ghost size={size} className="text-teal-400" />;
    case 'Bilgewater': return <Anchor size={size} className="text-red-800" />;
    case 'Targon': return <Moon size={size} className="text-purple-300" />;
    case 'Shurima': return <Sun size={size} className="text-yellow-500" />;
    case 'Bandle City': return <Trees size={size} className="text-green-400" />;
    case 'Runeterra': return <Globe size={size} className="text-slate-400" />;
    default: return <Globe size={size} className="text-slate-500" />;
  }
};

// --- Helper Functions ---

const calculateManaCurve = (deck: Deck) => {
  const curve = Array(8).fill(0);
  Object.entries(deck).forEach(([id, count]) => {
    const card = RAW_CARDS.find(c => c.id === id);
    if (card) {
      const costIndex = Math.min(card.cost, 7);
      curve[costIndex] += count;
    }
  });
  return curve;
};

const getArchitectAdvice = (deck: Deck, meta: DeckMetadata, totalChampions: number): string => {
  const totalCards = Object.values(deck).reduce((a, b) => a + b, 0);
  const spells = Object.entries(deck).filter(([id]) => RAW_CARDS.find(c => c.id === id)?.type === 'Spell').reduce((a, [,c]) => a + c, 0);
  
  if (totalChampions > 6) return "You have too many Champions! A deck can only hold 6. Remove some to proceed.";
  if (totalCards < 10) return "Your journey has just begun. Recruit more cards to form a valid warband.";
  if (spells > totalCards * 0.6) return "Your deck is heavy with magic. Ensure you have enough followers to defend the Nexus.";
  if (!meta.selectedRuneId) return "A warrior without a path is lost. Select a Rune to guide your strategy.";
  if (Object.keys(deck).length < 5) return "Diversity is strength. Consider adding more varied tools to your arsenal.";
  return "Your deck is taking shape. The spirits favor your composition.";
};

// --- Components ---

const CardView: React.FC<{ 
  card: Card; 
  onAdd: (c: Card) => void; 
  onView: (c: Card) => void; 
  count?: number;
  onToggleCompare?: (c: Card) => void;
  isCompareSelected?: boolean;
}> = ({ card, onAdd, onView, count = 0, onToggleCompare, isCompareSelected }) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  
  return (
    <div className={`group relative bg-slate-900/60 backdrop-blur-md border rounded-xl overflow-hidden transition-all duration-300 hover:shadow-[0_0_20px_rgba(200,170,110,0.2)] flex flex-col h-[320px] ${isCompareSelected ? 'border-[#c8aa6e] ring-1 ring-[#c8aa6e]' : 'border-slate-700 hover:border-[#c8aa6e]'}`}>
      <div 
        className="relative h-48 cursor-pointer overflow-hidden bg-slate-800"
        onClick={() => onView(card)}
      >
        {/* Robust Skeleton Loader */}
        <div className={`absolute inset-0 bg-slate-800 z-10 transition-opacity duration-500 flex items-center justify-center ${imageLoaded ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
           <div className="w-full h-full animate-pulse bg-slate-800 relative overflow-hidden">
             <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-700/20 to-transparent -skew-x-12 translate-x-[-100%] animate-[shimmer_1.5s_infinite]"></div>
             <div className="absolute inset-0 flex items-center justify-center">
               <Shield className="text-slate-700 w-12 h-12 opacity-30" />
             </div>
           </div>
        </div>

        <img 
          src={getCardImageUrl(card)} 
          alt={card.name}
          className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => setImageLoaded(true)}
          loading="lazy"
        />
        {/* Cost Gem */}
        <div className="absolute top-2 left-2 w-8 h-8 rounded-full bg-blue-600 border-2 border-[#c8aa6e] flex items-center justify-center text-white font-bold shadow-lg z-10 font-header">
          {card.cost}
        </div>
        
        {/* Compare Toggle */}
        <button 
          onClick={(e) => { e.stopPropagation(); onToggleCompare && onToggleCompare(card); }}
          className={`absolute top-2 right-2 p-1.5 rounded-full z-10 shadow-lg border-2 transition-colors ${
            isCompareSelected 
              ? 'bg-[#c8aa6e] text-slate-900 border-white' 
              : 'bg-slate-900/80 text-slate-400 border-transparent hover:text-[#c8aa6e]'
          }`}
          title="Compare Card"
        >
           <Scale size={16} />
        </button>

        {/* Count Badge */}
        {count > 0 && (
          <div className="absolute bottom-2 right-2 px-3 py-1 bg-[#c8aa6e] text-slate-900 font-bold rounded-full shadow-lg border border-white/20 animate-in zoom-in duration-200 z-20">
            x{count}
          </div>
        )}
      </div>

      <div className="p-3 flex flex-col flex-1 justify-between">
        <div>
          <div className="flex justify-between items-start mb-1">
            <h3 className="text-gray-100 font-bold font-header truncate pr-2 flex items-center gap-1.5">
              {getRegionIcon(card.region, 14)}
              <span className="truncate">{card.name}</span>
            </h3>
            {card.rarity === 'Champion' && <Crown size={14} className="text-yellow-400 shrink-0" />}
          </div>
          <div className="flex gap-2 text-xs text-gray-400 mb-2">
            <span>{card.type}</span>
            <span>•</span>
            <span>{card.rarity}</span>
          </div>
        </div>

        {/* Stats */}
        {(card.type === 'Follower' || card.type === 'Champion' || card.type === 'Equipment') && (
           <div className="flex justify-between items-center bg-black/40 rounded px-2 py-1 mb-2">
             <div className="flex items-center text-yellow-500 font-bold"><Sword size={14} className="mr-1"/> {card.power}</div>
             <div className="flex items-center text-red-500 font-bold"><Heart size={14} className="mr-1"/> {card.health}</div>
           </div>
        )}
        {card.type === 'Landmark' && (
           <div className="flex justify-center items-center bg-black/40 rounded px-2 py-1 mb-2 text-xs text-slate-400">
             Landmark
           </div>
        )}

        <button 
          onClick={(e) => { e.stopPropagation(); onAdd(card); }}
          className="w-full py-1.5 bg-[#1e2328] hover:bg-[#c8aa6e] text-[#c8aa6e] hover:text-[#1e2328] border border-[#c8aa6e] rounded text-sm font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
        >
          <Plus size={14} /> Add to Deck
        </button>
      </div>
    </div>
  );
};

const CompareModal: React.FC<{
  cards: Card[];
  onClose: () => void;
  onClear: () => void;
}> = ({ cards, onClose, onClear }) => {
  const [c1, c2] = cards;

  // Helper to compare stats
  // Lower cost is green, Higher Power/Health is green
  const getStatColor = (val1: number, val2: number, type: 'cost' | 'power' | 'health') => {
    if (val1 === val2) return 'text-slate-300';
    if (type === 'cost') return val1 < val2 ? 'text-green-400' : 'text-red-400';
    return val1 > val2 ? 'text-green-400' : 'text-red-400';
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-4" onClick={onClose}>
      <div className="bg-[#091428] border border-[#c8aa6e] rounded-xl w-full max-w-5xl flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="h-14 bg-[#1e2328] flex items-center justify-between px-6 border-b border-slate-700">
          <h2 className="text-[#c8aa6e] font-header font-bold text-lg flex items-center gap-2">
            <Scale size={20} /> Card Comparison
          </h2>
          <div className="flex gap-2">
            <button onClick={onClear} className="px-3 py-1 text-sm text-red-400 hover:text-red-300 border border-transparent hover:border-red-900 rounded">Clear Selection</button>
            <button onClick={onClose} className="text-slate-400 hover:text-white"><X size={24} /></button>
          </div>
        </div>

        {/* Comparison Area */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
          {!c1 ? (
             <div className="text-center text-slate-500 py-20">Select cards to compare.</div>
          ) : (
            <div className="grid grid-cols-2 gap-8 relative">
              {/* VS Badge */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 bg-[#c8aa6e] text-[#091428] w-12 h-12 rounded-full flex items-center justify-center font-bold border-4 border-[#091428] shadow-lg">
                VS
              </div>

              {[c1, c2].map((card, idx) => {
                 if (!card) return (
                   <div key="empty" className="flex items-center justify-center border-2 border-dashed border-slate-700 rounded-xl min-h-[400px]">
                     <span className="text-slate-600 font-bold uppercase tracking-wider">Empty Slot</span>
                   </div>
                 );
                 const other = idx === 0 ? c2 : c1;
                 const hasStats = card.type === 'Champion' || card.type === 'Follower';

                 return (
                   <div key={card.id} className="flex flex-col gap-4">
                     {/* Image */}
                     <div className="relative h-64 rounded-xl overflow-hidden border border-slate-700 shadow-lg">
                        <img src={getCardImageUrl(card)} className="w-full h-full object-cover" alt={card.name} />
                        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 to-transparent p-4">
                           <div className="flex items-center gap-2 mb-1">
                             {getRegionIcon(card.region, 20)}
                             <h3 className="text-2xl font-header font-bold text-white">{card.name}</h3>
                           </div>
                        </div>
                     </div>

                     {/* Stats Table */}
                     <div className="bg-slate-900/50 rounded-xl p-4 border border-slate-800 space-y-3">
                        <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                          <span className="text-slate-500 text-sm uppercase font-bold">Cost</span>
                          <span className={`text-xl font-bold ${other ? getStatColor(card.cost, other.cost, 'cost') : 'text-blue-400'}`}>
                            {card.cost}
                          </span>
                        </div>
                        {hasStats && (
                          <>
                             <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                               <span className="text-slate-500 text-sm uppercase font-bold">Power</span>
                               <span className={`text-xl font-bold ${other ? getStatColor(card.power, other.power || 0, 'power') : 'text-yellow-500'}`}>
                                 {card.power}
                               </span>
                             </div>
                             <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                               <span className="text-slate-500 text-sm uppercase font-bold">Health</span>
                               <span className={`text-xl font-bold ${other ? getStatColor(card.health, other.health || 0, 'health') : 'text-red-500'}`}>
                                 {card.health}
                               </span>
                             </div>
                          </>
                        )}
                        <div className="flex justify-between items-center pt-2">
                           <span className="text-slate-500 text-sm uppercase font-bold">Type</span>
                           <span className="text-slate-300">{card.type}</span>
                        </div>
                     </div>

                     {/* Text & Keywords */}
                     <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                          {card.keywords.map(k => (
                            <span key={k} className="px-2 py-1 bg-blue-900/40 border border-blue-800 text-blue-300 text-xs rounded uppercase font-bold">
                              {k}
                            </span>
                          ))}
                        </div>
                        <p className="text-slate-300 italic leading-relaxed bg-[#1e2328] p-4 rounded border-l-2 border-[#c8aa6e]">
                          "{card.description}"
                        </p>
                     </div>
                   </div>
                 );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ShareModal: React.FC<{
  deck: Deck;
  meta: DeckMetadata;
  onClose: () => void;
}> = ({ deck, meta, onClose }) => {
  const [copySuccess, setCopySuccess] = useState('');

  const encodedData = useMemo(() => {
    try {
      const data = JSON.stringify({ deck, meta });
      return btoa(data);
    } catch { return ''; }
  }, [deck, meta]);

  const shareUrl = `${window.location.origin}${window.location.pathname}?deck=${encodedData}`;

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopySuccess(type);
      setTimeout(() => setCopySuccess(''), 2000);
    } catch (err) { console.error("Copy failed", err); }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-md p-4" onClick={onClose}>
      <div className="bg-[#091428] border border-[#c8aa6e] rounded-xl w-full max-w-lg shadow-2xl animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
        <div className="h-14 bg-[#1e2328] flex items-center justify-between px-6 border-b border-slate-700">
          <h2 className="text-[#c8aa6e] font-header font-bold text-lg flex items-center gap-2">
            <Share2 size={20} /> Share Deck
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X size={24} /></button>
        </div>
        <div className="p-6 space-y-6">
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Shareable Link</label>
            <div className="flex gap-2">
              <input readOnly value={shareUrl} className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-300 focus:border-[#c8aa6e] outline-none" />
              <button 
                onClick={() => copyToClipboard(shareUrl, 'link')}
                className="bg-[#c8aa6e] text-slate-900 px-3 rounded font-bold hover:bg-[#b09257] transition-colors relative"
              >
                {copySuccess === 'link' ? <Check size={18} /> : <Copy size={18} />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Deck Code (Base64)</label>
            <div className="flex gap-2">
              <input readOnly value={encodedData} className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-300 focus:border-[#c8aa6e] outline-none truncate" />
              <button 
                onClick={() => copyToClipboard(encodedData, 'code')}
                className="bg-slate-700 text-slate-200 px-3 rounded font-bold hover:bg-slate-600 transition-colors"
              >
                {copySuccess === 'code' ? <Check size={18} /> : <Copy size={18} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const DeckPanel: React.FC<{
  deck: Deck;
  meta: DeckMetadata;
  setMeta: (m: DeckMetadata) => void;
  onUpdateCount: (id: string, delta: number) => void;
  onClear: () => void;
  onImport: (f: File) => void;
  isOpen: boolean;
  onClose: () => void;
}> = ({ deck, meta, setMeta, onUpdateCount, onClear, onImport, isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'cards' | 'runes' | 'architect' | 'stats' | 'oracle'>('cards');
  const [position, setPosition] = useState({ x: window.innerWidth - 380, y: 100 });
  const [showShare, setShowShare] = useState(false);
  const isDragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Oracle State
  const [oracleInput, setOracleInput] = useState('');
  const [oracleResult, setOracleResult] = useState('');
  const [oracleSources, setOracleSources] = useState<{title: string, uri: string}[]>([]);
  const [isOracleLoading, setIsOracleLoading] = useState(false);

  const handleMouseDown = (e: React.MouseEvent) => {
    isDragging.current = true;
    dragOffset.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y
    };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging.current) {
        setPosition({
          x: e.clientX - dragOffset.current.x,
          y: e.clientY - dragOffset.current.y
        });
      }
    };
    const handleMouseUp = () => { isDragging.current = false; };
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const totalCards = Object.values(deck).reduce((a, b) => a + b, 0);
  
  // Calculate total champions based on slots (copies), not just unique cards
  const totalChampions = useMemo(() => {
    return Object.entries(deck).reduce((acc, [id, count]) => {
      const card = RAW_CARDS.find(c => c.id === id);
      return card?.type === 'Champion' ? acc + count : acc;
    }, 0);
  }, [deck]);

  const typeBreakdown = useMemo(() => {
    const counts = { Champion: 0, Follower: 0, Spell: 0, Equipment: 0, Landmark: 0 };
    Object.entries(deck).forEach(([id, count]) => {
      const card = RAW_CARDS.find(c => c.id === id);
      if (card && card.type in counts) {
        counts[card.type as keyof typeof counts] += count;
      }
    });
    return counts;
  }, [deck]);

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ deck, meta }));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${meta.name.replace(/\s+/g, '_') || 'riftbound_deck'}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onImport(e.target.files[0]);
    }
    e.target.value = ''; // Reset
  };

  const askOracle = async () => {
    if (!oracleInput.trim()) return;
    setIsOracleLoading(true);
    setOracleResult('');
    setOracleSources([]);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `You are an oracle for the game Legends of Runeterra. Provide specific card details, strategies, or deck lists for the following query: ${oracleInput}`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });
      setOracleResult(response.text || "The stars are silent. Try again.");
      
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources = chunks
        .map((c: any) => c.web ? { title: c.web.title, uri: c.web.uri } : null)
        .filter(Boolean) as {title: string, uri: string}[];
        
      setOracleSources(sources);

    } catch (error) {
       console.error(error);
       setOracleResult("The mists intervene. I cannot see that right now. Please check your connection.");
    } finally {
       setIsOracleLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed z-50 w-80 lg:w-96 bg-[#091428]/95 backdrop-blur-xl border border-[#c8aa6e]/50 rounded-xl shadow-[0_0_50px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden transition-opacity duration-200"
        style={{ top: position.y, left: position.x, maxHeight: '80vh' }}
      >
        {/* Draggable Header */}
        <div 
          className="h-12 bg-gradient-to-r from-[#1e2328] to-[#091428] border-b border-[#c8aa6e]/30 flex items-center justify-between px-4 cursor-move select-none"
          onMouseDown={handleMouseDown}
        >
          <div className="flex items-center gap-2">
            <Scroll className="text-[#c8aa6e]" size={18} />
            <h2 className="text-[#c8aa6e] font-header font-bold tracking-wider">Grimoire</h2>
          </div>
          <div className="flex gap-2">
             <span className={`text-xs px-2 py-1 rounded font-bold ${totalCards > 40 ? 'bg-red-900/50 text-red-400' : 'bg-black/40 text-slate-400'}`}>
               {totalCards}/40
             </span>
             <button onClick={onClose} className="text-slate-400 hover:text-white"><X size={18}/></button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-700/50 bg-[#0a0e14]">
          {[
            { id: 'cards', label: 'Cards', icon: Scroll },
            { id: 'runes', label: 'Runes', icon: Zap },
            { id: 'architect', label: 'Advice', icon: Brain },
            { id: 'oracle', label: 'Oracle', icon: Sparkles },
            { id: 'stats', label: 'Stats', icon: BarChart3 },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider flex flex-col items-center gap-1 transition-colors ${
                activeTab === tab.id ? 'text-[#c8aa6e] bg-[#1e2328]' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <tab.icon size={16} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 bg-[#05080a]/80">
          
          {/* CARDS TAB */}
          {activeTab === 'cards' && (
            <div className="space-y-2">
              {Object.keys(deck).length === 0 ? (
                <div className="text-center py-10 text-slate-500 italic">
                  The pages are empty.<br/>Add cards to begin your legend.
                </div>
              ) : (
                Object.entries(deck).map(([id, count]) => {
                  const card = RAW_CARDS.find(c => c.id === id);
                  if (!card) return null;

                  // Validation check for this card
                  const isChampion = card.type === 'Champion';
                  const isChampLimitExceeded = isChampion && totalChampions > 6;
                  const isInvalid = isChampLimitExceeded; // Can add more rules here (e.g., regions)

                  return (
                    <div 
                      key={id} 
                      className={`flex items-center gap-2 p-2 rounded border group relative transition-colors ${
                        isInvalid 
                          ? 'bg-red-900/10 border-red-500 hover:border-red-400' 
                          : 'bg-slate-800/50 border-slate-700 hover:border-[#c8aa6e]/50'
                      }`}
                      title={isInvalid ? "Champion limit exceeded (Max 6)" : undefined}
                    >
                      <div className="w-6 h-6 rounded-full bg-blue-900 flex items-center justify-center text-xs font-bold text-white border border-[#c8aa6e]">{card.cost}</div>
                      <div className="flex-1 min-w-0 flex items-center gap-2">
                        <div className={`text-sm font-medium truncate ${isInvalid ? 'text-red-400' : 'text-slate-200'}`}>{card.name}</div>
                        {isInvalid && <AlertTriangle size={14} className="text-red-500 animate-pulse" />}
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => onUpdateCount(id, -1)} className="p-1 hover:bg-red-900/50 rounded text-slate-400 hover:text-red-400"><Minus size={14}/></button>
                        <span className={`w-6 text-center font-bold ${isInvalid ? 'text-red-500' : 'text-[#c8aa6e]'}`}>{count}</span>
                        <button onClick={() => onUpdateCount(id, 1)} className="p-1 hover:bg-green-900/50 rounded text-slate-400 hover:text-green-400"><Plus size={14}/></button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* RUNES TAB */}
          {activeTab === 'runes' && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-400 uppercase mb-2">Select Keystone</h3>
              {RUNES.map(rune => (
                <div 
                  key={rune.id}
                  onClick={() => setMeta({ ...meta, selectedRuneId: rune.id })}
                  className={`p-3 rounded border cursor-pointer transition-all ${
                    meta.selectedRuneId === rune.id 
                      ? 'bg-[#c8aa6e]/10 border-[#c8aa6e]' 
                      : 'bg-slate-800/30 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-full ${meta.selectedRuneId === rune.id ? 'text-[#c8aa6e]' : 'text-slate-400'}`}>
                      {rune.icon}
                    </div>
                    <div>
                      <div className={`font-bold ${meta.selectedRuneId === rune.id ? 'text-[#c8aa6e]' : 'text-slate-300'}`}>
                        {rune.name}
                      </div>
                      <div className="text-xs text-slate-500">{rune.style}</div>
                    </div>
                    {meta.selectedRuneId === rune.id && <Check size={16} className="text-[#c8aa6e] ml-auto" />}
                  </div>
                  {meta.selectedRuneId === rune.id && (
                    <div className="mt-2 text-xs text-slate-400 border-t border-white/5 pt-2">
                      {rune.description}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* ARCHITECT TAB */}
          {activeTab === 'architect' && (
            <div className="space-y-4">
               <div className="p-4 bg-slate-800/50 rounded border border-slate-700">
                 <div className="flex items-center gap-2 mb-2 text-[#c8aa6e]">
                   <Brain size={18} />
                   <h3 className="font-header font-bold">Architect's Wisdom</h3>
                 </div>
                 <p className="text-sm text-slate-300 italic leading-relaxed">
                   "{getArchitectAdvice(deck, meta, totalChampions)}"
                 </p>
               </div>
               
               <div className="space-y-2">
                 <h4 className="text-xs font-bold text-slate-500 uppercase">Composition Checks</h4>
                 <div className="flex justify-between text-sm py-1 border-b border-slate-800">
                   <span className="text-slate-400">Champions</span>
                   <span className={`${totalChampions > 6 ? 'text-red-400 font-bold' : 'text-green-400'}`}>{totalChampions}/6</span>
                 </div>
                 <div className="flex justify-between text-sm py-1 border-b border-slate-800">
                   <span className="text-slate-400">Total Cards</span>
                   <span className={`${totalCards !== 40 ? 'text-yellow-400' : 'text-green-400'}`}>{totalCards}/40</span>
                 </div>
               </div>
            </div>
          )}
          
          {/* ORACLE TAB */}
          {activeTab === 'oracle' && (
            <div className="space-y-4 flex flex-col h-full">
               <div className="flex flex-col gap-2">
                 <label className="text-xs font-bold text-slate-500 uppercase">Search the Void</label>
                 <div className="flex gap-2">
                   <input 
                     value={oracleInput}
                     onChange={(e) => setOracleInput(e.target.value)}
                     onKeyDown={(e) => e.key === 'Enter' && askOracle()}
                     placeholder="Card details, strategies..."
                     className="flex-1 bg-slate-900 border border-slate-700 rounded px-3 py-2 text-sm text-slate-200 focus:border-[#c8aa6e] outline-none"
                   />
                   <button 
                     onClick={askOracle}
                     disabled={isOracleLoading}
                     className="bg-[#c8aa6e] hover:bg-[#b09257] text-slate-900 px-3 rounded font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                   >
                     {isOracleLoading ? <Loader2 size={18} className="animate-spin"/> : <Search size={18}/>}
                   </button>
                 </div>
               </div>

               <div className="flex-1 bg-slate-800/30 rounded border border-slate-700 p-3 overflow-y-auto custom-scrollbar min-h-[200px]">
                 {oracleResult ? (
                   <div className="space-y-3">
                     <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                       {oracleResult}
                     </p>
                     {oracleSources.length > 0 && (
                       <div className="border-t border-slate-700 pt-2 mt-4">
                         <h4 className="text-xs font-bold text-slate-500 uppercase mb-2">Sources</h4>
                         <ul className="space-y-1">
                           {oracleSources.map((src, i) => (
                             <li key={i}>
                               <a href={src.uri} target="_blank" rel="noopener noreferrer" className="text-xs text-[#c8aa6e] hover:underline flex items-center gap-1 truncate">
                                 <ExternalLink size={10} /> {src.title}
                               </a>
                             </li>
                           ))}
                         </ul>
                       </div>
                     )}
                   </div>
                 ) : (
                   <div className="h-full flex flex-col items-center justify-center text-slate-600 italic text-center p-4">
                     <Sparkles size={32} className="mb-2 opacity-50"/>
                     <p className="text-sm">"Ask me of legends, artifacts, or the shifting tides of battle..."</p>
                   </div>
                 )}
               </div>
            </div>
          )}

          {/* STATS TAB */}
          {activeTab === 'stats' && (
             <div className="pt-2">
               {/* Visual Overview Stacked Bar */}
               <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">Deck Overview</h4>
               <div className="flex h-4 w-full rounded-full overflow-hidden bg-slate-800 mb-6 border border-slate-700">
                 {Object.entries(typeBreakdown).map(([type, count]) => {
                   if (count === 0 || totalCards === 0) return null;
                   const pct = (count / totalCards) * 100;
                   const colorMap: Record<string, string> = {
                     Champion: 'bg-yellow-500',
                     Spell: 'bg-blue-500',
                     Follower: 'bg-red-500',
                     Equipment: 'bg-orange-500',
                     Landmark: 'bg-purple-500'
                   };
                   return (
                     <div 
                       key={type}
                       className={`h-full ${colorMap[type] || 'bg-slate-500'}`}
                       style={{ width: `${pct}%` }}
                       title={`${type}: ${count} (${Math.round(pct)}%)`}
                     />
                   );
                 })}
               </div>

               <h4 className="text-xs font-bold text-slate-500 uppercase mb-4">Mana Curve</h4>
               <div className="flex items-end justify-between h-32 gap-1 mb-6">
                 {calculateManaCurve(deck).map((count, cost) => {
                   const max = Math.max(...calculateManaCurve(deck), 1);
                   const heightPercent = (count / max) * 100;
                   return (
                     <div key={cost} className="flex-1 flex flex-col items-center gap-1 group">
                        <div className="w-full bg-[#1e2328] rounded-t relative overflow-hidden h-full flex items-end">
                          <div 
                            className="w-full bg-[#c8aa6e] transition-all duration-500"
                            style={{ height: `${heightPercent}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-slate-500">{cost === 7 ? '7+' : cost}</span>
                     </div>
                   );
                 })}
               </div>

               <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">Composition</h4>
               <div className="space-y-4">
                 {Object.entries(typeBreakdown).map(([type, count]) => {
                   if (count === 0 && totalCards > 0) return null;
                   const pct = totalCards > 0 ? Math.round((count / totalCards) * 100) : 0;
                   
                   const colorMap: Record<string, string> = {
                     Champion: 'text-yellow-500',
                     Spell: 'text-blue-400',
                     Follower: 'text-red-400',
                     Equipment: 'text-orange-400',
                     Landmark: 'text-purple-400'
                   };
                   
                   const bgMap: Record<string, string> = {
                     Champion: 'bg-yellow-500',
                     Spell: 'bg-blue-500',
                     Follower: 'bg-red-500',
                     Equipment: 'bg-orange-500',
                     Landmark: 'bg-purple-500'
                   };

                   return (
                     <div key={type} className="group">
                        <div className="flex justify-between items-center text-sm mb-1">
                           <div className="flex items-center gap-2">
                              {type === 'Champion' && <Crown size={14} className={colorMap[type]}/>}
                              {type === 'Spell' && <Zap size={14} className={colorMap[type]}/>}
                              {type === 'Follower' && <Sword size={14} className={colorMap[type]}/>}
                              {type === 'Equipment' && <Shield size={14} className={colorMap[type]}/>}
                              {type === 'Landmark' && <Sun size={14} className={colorMap[type]}/>}
                              <span className="text-slate-300 font-medium">{type}s</span>
                           </div>
                           <span className="text-slate-200 font-bold">{count} <span className="text-xs text-slate-500 font-normal ml-1">({pct}%)</span></span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                           <div 
                             className={`h-full transition-all duration-500 ${bgMap[type] || 'bg-slate-400'}`} 
                             style={{ width: `${pct}%` }} 
                           />
                        </div>
                     </div>
                   );
                 })}
                  {totalCards === 0 && <p className="text-xs text-slate-500 italic text-center py-4">No cards in deck.</p>}
               </div>
             </div>
          )}
        </div>

        {/* Action Toolbar */}
        <div className="h-14 border-t border-slate-700 bg-[#0a0e14] flex items-center justify-between px-2 gap-2">
           <input 
             type="file" 
             ref={fileInputRef} 
             className="hidden" 
             accept=".json" 
             onChange={handleFileChange}
           />
           <button 
             onClick={handleImportClick}
             className="flex-1 flex flex-col items-center justify-center text-[10px] text-slate-400 hover:text-[#c8aa6e] hover:bg-slate-800 rounded py-1 transition-colors uppercase font-bold"
             title="Import Deck"
           >
             <Upload size={16} /> Import
           </button>
           <button 
             onClick={handleExport}
             className="flex-1 flex flex-col items-center justify-center text-[10px] text-slate-400 hover:text-[#c8aa6e] hover:bg-slate-800 rounded py-1 transition-colors uppercase font-bold"
             title="Export Deck"
           >
             <FileJson size={16} /> Export
           </button>
           <button 
             onClick={() => setShowShare(true)}
             className="flex-1 flex flex-col items-center justify-center text-[10px] text-slate-400 hover:text-[#c8aa6e] hover:bg-slate-800 rounded py-1 transition-colors uppercase font-bold"
             title="Share Deck"
           >
             <Share2 size={16} /> Share
           </button>
           <button 
             onClick={onClear}
             className="flex-1 flex flex-col items-center justify-center text-[10px] text-red-500 hover:text-red-400 hover:bg-red-900/20 rounded py-1 transition-colors uppercase font-bold"
             title="Clear Deck"
           >
             <Trash2 size={16} /> Clear
           </button>
        </div>
      </div>

      {showShare && (
        <ShareModal 
          deck={deck} 
          meta={meta} 
          onClose={() => setShowShare(false)} 
        />
      )}
    </>
  );
};

const CardDetailModal: React.FC<{ 
  card: Card; 
  onClose: () => void; 
  onAdd: () => void;
  onView?: (c: Card) => void;
}> = ({ card, onClose, onAdd, onView }) => {
  const [imageLoaded, setImageLoaded] = useState(false);

  // Derive synergy cards from the raw database
  const synergyCards = useMemo(() => {
    if (!card.synergies || card.synergies.length === 0) return [];
    return card.synergies.map(id => RAW_CARDS.find(c => c.id === id)).filter(Boolean) as Card[];
  }, [card]);

  if (!card) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-[#091428] border border-[#c8aa6e] rounded-xl max-w-4xl w-full flex flex-col md:flex-row overflow-hidden shadow-[0_0_50px_rgba(200,170,110,0.15)] animate-in zoom-in-95 duration-200" onClick={e => e.stopPropagation()}>
        {/* Image Side */}
        <div className="w-full md:w-1/2 h-64 md:h-[500px] bg-slate-900 relative">
          {/* Robust Skeleton Loader */}
          <div className={`absolute inset-0 bg-slate-800 z-10 transition-opacity duration-500 flex items-center justify-center ${imageLoaded ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
             <div className="w-full h-full animate-pulse bg-slate-800 relative overflow-hidden">
               <div className="absolute inset-0 bg-gradient-to-r from-transparent via-slate-700/20 to-transparent -skew-x-12 translate-x-[-100%] animate-[shimmer_1.5s_infinite]"></div>
               <div className="absolute inset-0 flex items-center justify-center">
                 <Shield className="text-slate-700 w-16 h-16 opacity-30" />
               </div>
             </div>
          </div>

          <img 
            src={getCardImageUrl(card)} 
            className={`w-full h-full object-cover transition-opacity duration-700 ${imageLoaded ? 'opacity-100' : 'opacity-0'}`} 
            alt={card.name} 
            onLoad={() => setImageLoaded(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#091428] via-transparent to-transparent md:bg-gradient-to-r" />
        </div>
        
        {/* Content Side */}
        <div className="w-full md:w-1/2 p-6 md:p-8 flex flex-col max-h-[90vh] overflow-y-auto custom-scrollbar">
          <div className="flex justify-between items-start mb-4">
             <div>
                <h2 className="text-3xl text-[#c8aa6e] font-header font-bold mb-1">{card.name}</h2>
                <div className="flex gap-2 text-sm text-slate-400 items-center">
                  <div className="flex items-center gap-1">
                    {getRegionIcon(card.region, 14)}
                    <span>{card.region}</span> 
                  </div>
                  <span>•</span> 
                  <span>{card.type}</span> 
                  <span>•</span> 
                  <span className="text-yellow-500">{card.rarity}</span>
                </div>
             </div>
             <div className="w-10 h-10 rounded-full bg-blue-600 border-2 border-[#c8aa6e] flex items-center justify-center text-xl font-bold text-white shadow-lg shrink-0">
               {card.cost}
             </div>
          </div>

          <div className="flex gap-4 mb-6">
             {(card.power !== undefined && card.power > 0) && (
               <div className="flex items-center gap-2 bg-slate-800 px-3 py-1 rounded border border-slate-700">
                 <Sword className="text-yellow-500" size={18} />
                 <span className="font-bold text-xl">{card.power}</span>
               </div>
             )}
             {(card.health !== undefined && card.health > 0) && (
               <div className="flex items-center gap-2 bg-slate-800 px-3 py-1 rounded border border-slate-700">
                 <Heart className="text-red-500" size={18} />
                 <span className="font-bold text-xl">{card.health}</span>
               </div>
             )}
          </div>

          <div className="mb-6">
            <h3 className="text-xs font-bold text-slate-500 uppercase mb-2">Card Text</h3>
            <p className="text-slate-200 leading-relaxed italic border-l-2 border-[#c8aa6e] pl-4">
              "{card.description}"
            </p>
          </div>

          {card.keywords.length > 0 && (
            <div className="mb-6">
               <h3 className="text-xs font-bold text-slate-500 uppercase mb-2">Keywords</h3>
               <div className="flex flex-wrap gap-2">
                 {card.keywords.map(k => (
                   <span key={k} className="px-2 py-1 bg-blue-900/30 text-blue-300 text-xs rounded border border-blue-800">{k}</span>
                 ))}
               </div>
            </div>
          )}

          {/* Synergies Section */}
          <div className="mb-6 flex-1">
            <h3 className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-2">
              <Link size={14} /> Synergies
            </h3>
            {synergyCards.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {synergyCards.map(syn => (
                  <div 
                    key={syn.id} 
                    className="group relative aspect-[2/3] bg-slate-900 rounded border border-slate-700 hover:border-[#c8aa6e] cursor-pointer overflow-hidden transition-all"
                    onClick={() => onView && onView(syn)}
                  >
                    <img 
                      src={getCardImageUrl(syn)} 
                      alt={syn.name}
                      className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity duration-300" 
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-black/90 p-2 backdrop-blur-sm border-t border-slate-800">
                      <div className="text-[11px] font-bold text-center text-slate-200 truncate mb-1.5">{syn.name}</div>
                      <div className="flex justify-between items-center">
                         {/* Mana Cost */}
                         <div className="w-5 h-5 rounded-full bg-blue-600 border border-[#c8aa6e] flex items-center justify-center text-[10px] font-bold text-white shadow-sm" title="Mana Cost">
                           {syn.cost}
                         </div>
                         {/* Rarity */}
                         <span className={`text-[10px] font-bold uppercase tracking-wider ${
                           syn.rarity === 'Champion' ? 'text-yellow-500' :
                           syn.rarity === 'Epic' ? 'text-purple-400' :
                           syn.rarity === 'Rare' ? 'text-blue-400' :
                           'text-green-400'
                         }`}>
                           {syn.rarity}
                         </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 bg-slate-800/30 rounded border border-slate-800 text-sm text-slate-500 italic text-center">
                No known synergies recorded in the archives.
              </div>
            )}
          </div>

          <div className="flex gap-3 mt-4 pt-4 border-t border-slate-800">
             <button onClick={onAdd} className="flex-1 py-3 bg-[#c8aa6e] hover:bg-[#b09257] text-slate-900 font-bold uppercase tracking-wider rounded transition-colors flex items-center justify-center gap-2">
               <Plus size={18} /> Add to Deck
             </button>
             <button onClick={onClose} className="px-4 py-3 border border-slate-600 hover:bg-slate-800 text-slate-300 rounded transition-colors">
               Close
             </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Main App ---

const App: React.FC = () => {
  // State initialization with lazy initializer to prevent flash of empty deck
  const [deck, setDeck] = useState<Deck>(() => {
    try {
      const saved = localStorage.getItem('riftbound_deck');
      return saved ? JSON.parse(saved).cards || {} : {};
    } catch { return {}; }
  });
  
  const [deckMeta, setDeckMeta] = useState<DeckMetadata>(() => {
    try {
      const saved = localStorage.getItem('riftbound_deck');
      return saved ? JSON.parse(saved).meta || { name: 'New Deck', description: '', selectedRuneId: null } : { name: 'New Deck', description: '', selectedRuneId: null };
    } catch { return { name: 'New Deck', description: '', selectedRuneId: null }; }
  });

  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ region: '', type: '', rarity: '', cost: '' });
  const [sortBy, setSortBy] = useState('type');
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [isDeckOpen, setIsDeckOpen] = useState(true);
  
  // Compare Feature State
  const [compareList, setCompareList] = useState<Card[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  // URL Shared Deck Loading
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedDeck = params.get('deck');
    if (sharedDeck) {
      try {
        const decoded = JSON.parse(atob(sharedDeck));
        if (decoded.deck) setDeck(decoded.deck);
        if (decoded.meta) setDeckMeta(decoded.meta);
        // Clear the URL to prevent reloading the shared deck on refresh if desired, or keep it.
        // Clearing it keeps the experience clean.
        window.history.replaceState({}, '', window.location.pathname);
      } catch (e) {
        console.error("Failed to load shared deck", e);
      }
    }
  }, []);

  // Auto-save logic (debounced)
  useEffect(() => {
    const timeout = setTimeout(() => {
      localStorage.setItem('riftbound_deck', JSON.stringify({ cards: deck, meta: deckMeta }));
    }, 1000);
    return () => clearTimeout(timeout);
  }, [deck, deckMeta]);

  // Derived filtered list
  const filteredCards = useMemo(() => {
    return RAW_CARDS.filter(card => {
      if (search && !card.name.toLowerCase().includes(search.toLowerCase()) && !card.keywords.some(k => k.toLowerCase().includes(search.toLowerCase()))) return false;
      if (filters.region && card.region !== filters.region) return false;
      if (filters.type && card.type !== filters.type) return false;
      if (filters.rarity && card.rarity !== filters.rarity) return false;
      if (filters.cost) {
        if (filters.cost === '7+' && card.cost < 7) return false;
        if (filters.cost !== '7+' && card.cost !== parseInt(filters.cost)) return false;
      }
      return true;
    }).sort((a, b) => {
       if (sortBy === 'type') {
         const priority = { 'Champion': 0, 'Follower': 1, 'Spell': 2, 'Equipment': 3, 'Landmark': 4 };
         if (priority[a.type] !== priority[b.type]) return priority[a.type] - priority[b.type];
         return a.cost - b.cost;
       }
       if (sortBy === 'cost') return a.cost - b.cost;
       return a.name.localeCompare(b.name);
    });
  }, [search, filters, sortBy]);

  // Handlers
  const addToDeck = (card: Card) => {
    setDeck(prev => {
      const current = prev[card.id] || 0;
      if (current >= 3) return prev; // Limit 3 copies
      return { ...prev, [card.id]: current + 1 };
    });
  };

  const updateDeckCount = (id: string, delta: number) => {
    setDeck(prev => {
      const newCount = (prev[id] || 0) + delta;
      if (newCount <= 0) {
        const { [id]: removed, ...rest } = prev;
        return rest;
      }
      if (newCount > 3) return prev;
      return { ...prev, [id]: newCount };
    });
  };

  const importDeck = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const json = JSON.parse(e.target?.result as string);
        if (json.deck) setDeck(json.deck);
        if (json.meta) setDeckMeta(json.meta);
      } catch (err) {
        console.error("Invalid deck file");
      }
    };
    reader.readAsText(file);
  };

  const toggleCompare = (card: Card) => {
    setCompareList(prev => {
      const exists = prev.find(c => c.id === card.id);
      if (exists) return prev.filter(c => c.id !== card.id);
      
      // Keep max 2 cards, FIFO if full (remove first, add new)
      if (prev.length >= 2) return [prev[1], card];
      return [...prev, card];
    });
  };

  return (
    <div className="min-h-screen bg-[#05080a] text-slate-200 font-sans selection:bg-[#c8aa6e] selection:text-[#05080a] pb-20">
      
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-[#091428]/80 backdrop-blur-md border-b border-[#c8aa6e]/30 shadow-lg">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#c8aa6e] rounded text-[#091428]">
              <Scroll size={24} />
            </div>
            <h1 className="text-2xl font-header font-bold bg-clip-text text-transparent bg-gradient-to-r from-[#c8aa6e] to-[#f0e6d2]">
              RIFTBOUND
            </h1>
          </div>
          
          <div className="flex items-center gap-4">
             <button 
               className={`p-2 rounded border border-[#c8aa6e]/50 hover:bg-[#c8aa6e] hover:text-[#091428] transition-colors ${isDeckOpen ? 'bg-[#c8aa6e] text-[#091428]' : 'text-[#c8aa6e]'}`}
               onClick={() => setIsDeckOpen(!isDeckOpen)}
             >
               <GripVertical size={20} />
             </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <main className="container mx-auto px-4 py-8">
        
        {/* Filters Toolbar */}
        <div className="mb-8 space-y-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
              <input 
                type="text" 
                placeholder="Search champions, spells, keywords..." 
                className="w-full pl-10 pr-4 py-3 bg-[#1e2328] border border-slate-700 rounded-lg focus:outline-none focus:border-[#c8aa6e] text-slate-200 placeholder-slate-500 transition-colors"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            
            {/* Filter Dropdowns */}
            <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide">
              <select 
                className="bg-[#1e2328] border border-slate-700 rounded-lg px-4 py-3 text-sm focus:border-[#c8aa6e] outline-none"
                value={filters.region}
                onChange={e => setFilters({...filters, region: e.target.value})}
              >
                <option value="">All Regions</option>
                {REGIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>

              <select 
                className="bg-[#1e2328] border border-slate-700 rounded-lg px-4 py-3 text-sm focus:border-[#c8aa6e] outline-none"
                value={filters.type}
                onChange={e => setFilters({...filters, type: e.target.value})}
              >
                <option value="">All Types</option>
                {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>

              <select 
                className="bg-[#1e2328] border border-slate-700 rounded-lg px-4 py-3 text-sm focus:border-[#c8aa6e] outline-none"
                value={sortBy}
                onChange={e => setSortBy(e.target.value)}
              >
                <option value="type">Sort by Type</option>
                <option value="cost">Sort by Cost</option>
                <option value="name">Sort by Name</option>
              </select>
            </div>
          </div>
        </div>

        {/* Card Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {filteredCards.map(card => (
            <CardView 
              key={card.id} 
              card={card} 
              onAdd={addToDeck}
              onView={setSelectedCard}
              count={deck[card.id] || 0}
              onToggleCompare={toggleCompare}
              isCompareSelected={!!compareList.find(c => c.id === card.id)}
            />
          ))}
        </div>
        
        {filteredCards.length === 0 && (
          <div className="text-center py-20">
            <Ghost size={48} className="mx-auto text-slate-600 mb-4" />
            <p className="text-slate-500 text-lg">No cards found in the archives.</p>
          </div>
        )}
      </main>

      {/* Floating Widgets */}
      <DeckPanel 
        deck={deck} 
        meta={deckMeta}
        setMeta={setDeckMeta}
        onUpdateCount={updateDeckCount} 
        onClear={() => setDeck({})}
        onImport={importDeck}
        isOpen={isDeckOpen}
        onClose={() => setIsDeckOpen(false)}
      />

      {/* Compare Floating Bar */}
      {compareList.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#091428]/95 backdrop-blur-md border border-[#c8aa6e] px-4 py-3 rounded-xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-bottom-5">
           <div className="flex items-center gap-2">
             <Scale className="text-[#c8aa6e]" size={20} />
             <span className="font-header font-bold text-[#c8aa6e]">Compare Cards ({compareList.length}/2)</span>
           </div>
           <div className="flex gap-1">
             {compareList.map(c => (
               <div key={c.id} className="w-8 h-8 rounded-full bg-slate-800 border border-slate-600 overflow-hidden" title={c.name}>
                 <img src={getCardImageUrl(c)} className="w-full h-full object-cover" />
               </div>
             ))}
             {compareList.length < 2 && <div className="w-8 h-8 rounded-full border-2 border-dashed border-slate-600" />}
           </div>
           <div className="h-6 w-px bg-slate-700" />
           <button 
             onClick={() => setCompareList([])}
             className="text-xs text-red-400 hover:text-red-300 font-bold uppercase tracking-wider"
           >
             Clear
           </button>
           <button 
             onClick={() => setShowCompareModal(true)}
             className={`px-4 py-1.5 rounded font-bold uppercase tracking-wider text-xs transition-colors ${
                compareList.length > 0 ? 'bg-[#c8aa6e] text-slate-900 hover:bg-[#b09257]' : 'bg-slate-700 text-slate-500 cursor-not-allowed'
             }`}
             disabled={compareList.length === 0}
           >
             Compare
           </button>
        </div>
      )}

      {/* Modals */}
      {selectedCard && (
        <CardDetailModal 
          card={selectedCard} 
          onClose={() => setSelectedCard(null)} 
          onAdd={() => { addToDeck(selectedCard); setSelectedCard(null); }}
          onView={setSelectedCard}
        />
      )}

      {showCompareModal && (
        <CompareModal 
          cards={compareList} 
          onClose={() => setShowCompareModal(false)}
          onClear={() => setCompareList([])}
        />
      )}
    </div>
  );
};

// --- Mount ---
const root = createRoot(document.getElementById('root')!);
root.render(<App />);