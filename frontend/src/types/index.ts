export type UserRole = 'child' | 'parent' | 'teacher' | 'admin';

export interface User {
  id: number;
  role: UserRole;
  nom_parent: string;
  nom_enfant: string;
  email: string;
  date_creation?: string;
}

export interface Lesson {
  id: number;
  niveau: string;
  titre: string;
  texte: string;
  image_url: string;
  q_question: string;
  q_choix1: string;
  q_choix2: string;
  q_reponse: string;
}

export interface SessionRecord {
  id?: number;
  date: string;
  titre: string;
  temps_secondes: number;
  blinks: number;
  distractions: number;
  heatmap: string;
}

export interface DifficultWord {
  mot: string;
  titre_lecon: string;
  count: number;
  last_seen: string;
}

export interface EyeSettings {
  yeux: number;
  dist: number;
}

export interface GamificationState {
  nom_eleve: string;
  xp: number;
  coins: number;
  hearts: number;
  unlocked_skins: string[];
  active_skin: string;
}

export type ReadingTheme = 'light' | 'sepia' | 'dark' | 'custom';

export interface GeminiStoryResponse {
  titre?: string;
  texte?: string;
  erreur?: string;
}

export interface GeminiEvaluateResponse {
  correct: boolean;
  message: string;
}

export interface GeminiBilanResponse {
  message: string;
}

export interface OcrResponse {
  text: string;
  language: 'ar' | 'fr';
}
