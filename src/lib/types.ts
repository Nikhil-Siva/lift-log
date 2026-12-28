export type Muscle = 'chest'|'lats'|'upper_back'|'traps'|'lower_back'|'front_delts'|'side_delts'|'rear_delts'|'biceps'|'triceps'|'forearms'|'abs'|'quads'|'hamstrings'|'glutes'|'calves'|'adductors'|'neck';
export type Equipment = 'barbell'|'dumbbell'|'cable'|'machine'|'bodyweight'|'kettlebell'|'bands'|'other';
export type Grade = 'direct'|'indirect'|'coach';
export type Technique = 'none'|'drop'|'restpause';

export interface Source { label: string; url: string }
export interface Exercise {
  id: string; name: string; primary: Muscle[]; secondary: Muscle[]; equipment: Equipment;
  compound: boolean; cardio?: boolean; cues?: string[]; grade?: Grade; why?: string; sources?: Source[];
  /** Home / dumbbell-friendly replacement. */
  alt?: string; custom?: boolean;
}
export interface PlanItem {
  id: string; exId: string; warmups: number; sets: number; repMin: number; repMax: number; rir: number;
  rest: number; technique: Technique;
  /** true = supersetted with the item directly below. */
  link: boolean; note?: string;
}
export interface Day { id: string; name: string; rest: boolean; cardioMin: number; items: PlanItem[] }
/** days is always 7 long, Monday first. */
export interface Program { id: string; name: string; about?: string; capMin: number; days: Day[]; createdAt: number }

export type SetKind = 'warmup'|'work'|'drop'|'restpause';
export interface LoggedSet { id: string; kind: SetKind; kg: number|null; reps: number|null; rir: number|null; done: boolean; skipped?: boolean; at?: number }
export interface Entry { id: string; exId: string; plan: PlanItem; group: number; sets: LoggedSet[]; note?: string }
export interface Cardio { type: string; min: number; km?: number|null; bpm?: number|null }
export interface PR { exId: string; type: 'weight'|'e1rm'; value: number; prev: number }
export interface Session {
  id: string; programId?: string; dayId?: string; name: string; startedAt: number; endedAt: number|null;
  capMin: number; cardioTarget: number; cardioStartedAt?: number|null; entries: Entry[]; cardio: Cardio|null; prs?: PR[]; note?: string; sample?: boolean;
}
export interface BodyLog { id: string; date: string; kg: number|null; waist?: number|null; chest?: number|null; arm?: number|null; thigh?: number|null; sample?: boolean }
export interface Settings {
  id: 'me'; onboarded: boolean; name: string; unit: 'kg'|'lb'; theme: 'auto'|'light'|'dark'; figure: 'male'|'female';
  activeProgramId: string|null; goal: 'muscle'|'strength'|'general'; level: 'new'|'some'|'advanced'; equipment: 'gym'|'dumbbells';
  sound: boolean; barKg: number; step: number;
  /** Look: thermal gradient on or off, 0 (ice) to 100 (furnace), whether training warms it, and whether things move. */
  gradient: boolean; temperature: number; /** 0 solid to 100 clear. null: not chosen, so follow the device's transparency setting. */ glass: number | null; /** 0 smooth to 100 coarse and frosted */ grain: number; reactive: boolean; motion: boolean;
}
export type Kind = 'program'|'session'|'exercise'|'body'|'settings';
export interface Rec<T = unknown> { key: string; kind: Kind; id: string; data: T|null; updatedAt: number; deleted: boolean; dirty: boolean }
