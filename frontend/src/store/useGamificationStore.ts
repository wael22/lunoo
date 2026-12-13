import { create } from 'zustand';
import { sessionsService } from '@/services/sessions.service';

export interface MascotSkin {
  id: string;
  nameFr: string;
  nameAr: string;
  cost: number;
  emoji: string;
}

export const MASCOT_SKINS: MascotSkin[] = [
  { id: 'none', nameFr: 'Classique', nameAr: 'كلاسيكي', cost: 0, emoji: '🦉' },
  { id: 'glasses', nameFr: 'Lunettes Savantes', nameAr: 'نظارات ذكية', cost: 15, emoji: '🤓' },
  { id: 'bow_tie', nameFr: 'Nœud Papillon', nameAr: 'ربطة عنق', cost: 25, emoji: '🎀' },
  { id: 'crown', nameFr: 'Couronne Royale', nameAr: 'تاج ملكي', cost: 40, emoji: '👑' },
  { id: 'scarf', nameFr: 'Écharpe Douillette', nameAr: 'وشاح دافئ', cost: 50, emoji: '🧣' },
  { id: 'wizard', nameFr: 'Chapeau Magique', nameAr: 'قبعة سحرية', cost: 60, emoji: '🧙' },
  { id: 'cape', nameFr: 'Cape de Héros', nameAr: 'عباءة البطل', cost: 80, emoji: '🦸' },
  { id: 'pirate', nameFr: 'Chapeau Pirate', nameAr: 'قبعة القرصان', cost: 100, emoji: '🏴‍☠️' },
  { id: 'star', nameFr: 'Étoile Brillante', nameAr: 'نجمة لامعة', cost: 120, emoji: '⭐' },
  { id: 'astronaut', nameFr: 'Casque Astronaute', nameAr: 'خوذة رائد فضاء', cost: 150, emoji: '🚀' },
];

interface GamificationStore {
  studentName: string;
  xp: number;
  coins: number;
  hearts: number;
  combo: number;
  unlockedSkins: string[];
  activeSkin: string;
  loadFromServer: (nom: string) => Promise<void>;
  addCoins: (amount: number) => void;
  addXp: (amount: number) => void;
  setCombo: (combo: number) => void;
  unlockOrEquipSkin: (skinId: string, cost: number) => boolean;
  syncToServer: () => Promise<void>;
}

export const useGamificationStore = create<GamificationStore>((set, get) => ({
  studentName: 'Enfant',
  xp: parseInt(localStorage.getItem('lunoo_xp') || '0', 10),
  coins: parseInt(localStorage.getItem('lunoo_coins') || '0', 10),
  hearts: 3,
  combo: 0,
  unlockedSkins: JSON.parse(localStorage.getItem('lunoo_skins') || '["none"]'),
  activeSkin: localStorage.getItem('lunoo_active_skin') || 'none',

  loadFromServer: async (nom: string) => {
    if (!nom) return;
    try {
      const data = await sessionsService.getGamification(nom);
      // Merge with local progress so existing progress is never lost
      const mergedXp = Math.max(data.xp || 0, get().xp);
      const mergedCoins = Math.max(data.coins || 0, get().coins);
      const mergedSkins = Array.from(new Set([...(data.unlocked_skins || ['none']), ...get().unlockedSkins]));
      set({
        studentName: nom,
        xp: mergedXp,
        coins: mergedCoins,
        hearts: data.hearts || 3,
        unlockedSkins: mergedSkins,
        activeSkin: data.active_skin || get().activeSkin,
      });
      localStorage.setItem('lunoo_xp', String(mergedXp));
      localStorage.setItem('lunoo_coins', String(mergedCoins));
      localStorage.setItem('lunoo_skins', JSON.stringify(mergedSkins));
    } catch {
      set({ studentName: nom });
    }
  },

  addCoins: (amount) => {
    const next = Math.max(0, get().coins + amount);
    set({ coins: next });
    localStorage.setItem('lunoo_coins', String(next));
  },

  addXp: (amount) => {
    const next = Math.max(0, get().xp + amount);
    set({ xp: next });
    localStorage.setItem('lunoo_xp', String(next));
  },

  setCombo: (combo) => set({ combo }),

  unlockOrEquipSkin: (skinId, cost) => {
    const { unlockedSkins, coins } = get();
    if (unlockedSkins.includes(skinId)) {
      set({ activeSkin: skinId });
      localStorage.setItem('lunoo_active_skin', skinId);
      get().syncToServer();
      return true;
    }
    if (coins < cost) return false;
    const nextCoins = coins - cost;
    const nextSkins = [...unlockedSkins, skinId];
    set({ coins: nextCoins, unlockedSkins: nextSkins, activeSkin: skinId });
    localStorage.setItem('lunoo_coins', String(nextCoins));
    localStorage.setItem('lunoo_skins', JSON.stringify(nextSkins));
    localStorage.setItem('lunoo_active_skin', skinId);
    get().syncToServer();
    return true;
  },

  syncToServer: async () => {
    const s = get();
    try {
      await sessionsService.saveGamification({
        nom_eleve: s.studentName,
        xp: s.xp,
        coins: s.coins,
        hearts: s.hearts,
        unlocked_skins: s.unlockedSkins,
        active_skin: s.activeSkin,
      });
    } catch {
      // Ignore network errors if offline/unauthenticated
    }
  },
}));
