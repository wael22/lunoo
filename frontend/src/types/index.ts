export type UserRole = 'child' | 'parent' | 'teacher' | 'admin' | 'aesh';

export type CandidatureStatus = 'nouvelle' | 'en_cours' | 'validee';

export interface AeshMission {
  id: number;
  eleve: string;
  ecole: string;
  type_trouble: string;
  jour: string;
  heure_debut: string;
  heure_fin: string;
  statut: string;
}

export interface AeshCandidature {
  id: number;
  statut: CandidatureStatus;
  date_soumission: string;
  date_mise_a_jour: string;
  etapes: { label: string; date: string; done: boolean }[];
}

export interface AeshProfile {
  telephone: string;
  region: string;
  specialites: string;
  disponibilites: string;
}

export interface User {
  id: number;
  role: UserRole;
  nom_parent: string;
  nom_enfant: string;
  email: string;
  is_active?: number;
  date_creation?: string;
}

export interface ClassGroup {
  id: number;
  teacher_id: number;
  name: string;
  invite_code: string;
  created_at: string;
  members: { id: number; nom_enfant: string; email: string }[];
}

export interface FollowRequest {
  id: number;
  from_user_id?: number;
  to_user_id?: number;
  relation_type: string;
  status: string;
  created_at: string;
  from_name?: string;
  from_role?: string;
  to_name?: string;
}

export interface Notification {
  id: number;
  type: string;
  title: string;
  message: string;
  is_read: number;
  data_json: string;
  created_at: string;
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
