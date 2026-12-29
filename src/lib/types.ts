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
/** Parts of the body map a person can point at. */
export type Place = 'chest'|'front_delt'|'rear_delt'|'traps'|'mid_back'|'lats'|'lower_back'|'biceps'|'triceps'|'forearms'|'abs'|'glutes'|'quads'|'hamstrings'|'adductors'|'calves'|'shins'|'neck';
/** Where an exercise was felt. place null: asked, but not answered. */
export interface Felt { at: number; place: Place|'none'|null; ok: boolean; fix?: string }
export interface Entry { id: string; exId: string; plan: PlanItem; group: number; sets: LoggedSet[]; note?: string; felt?: Felt; /** Chosen in Felt It: use this exercise next time. */ next?: string }
export interface Cardio { type: string; min: number; km?: number|null; bpm?: number|null }
export interface PR { exId: string; type: 'weight'|'e1rm'; value: number; prev: number }
export interface Session {
  id: string; programId?: string; dayId?: string; name: string; startedAt: number; endedAt: number|null;
  capMin: number; cardioTarget: number; cardioStartedAt?: number|null; entries: Entry[]; cardio: Cardio|null; prs?: PR[]; note?: string; sample?: boolean;
  /** Not the full planned day: a short version, a Keep Mode workout, or one with sore spots left out. */ part?: 'short'|'keep'|'trim';
  /** First week back: how much lighter it was, 0 to 1. Later weights ignore these workouts. */ ease?: number;
}
export type Spot = 'neck'|'shoulder'|'elbow'|'wrist'|'lower_back'|'hip'|'knee'|'ankle'|'chest'|'upper_back'|'upper_arm'|'forearm'|'stomach'|'glute'|'front_thigh'|'back_thigh'|'inner_thigh'|'calf'|'foot';
export type Side = 'left'|'right'|'both';
export interface Pain { at: number; spot: Spot; side?: Side; /** 1 mild, 2 moderate, 3 sharp */ level: 1|2|3; signs: string[]; exId?: string }
/** A pain note. Stored as a body log with no weight, so it syncs and backs up with no change to the database. */
export interface PainLog { id: string; date: string; kg: null; pain: Pain; sample?: boolean }
export interface BodyLog { id: string; date: string; kg: number|null; waist?: number|null; chest?: number|null; arm?: number|null; thigh?: number|null; sample?: boolean }
export type Why = 'tired'|'time'|'sore'|'ill'|'missed';
/** A workout moved to another weekday (0 is Monday), or skipped when to is null. week is the date of that Monday. */
export interface Move { week: string; day: string; to: number|null; why: Why; at: number }
/** A spell of Keep Mode. Dates include both ends; to null means until further notice. Finished ones stay, so streaks stay fair. */
export interface Keep { id: string; why: 'exams'|'travel'|'ill'|'busy'; from: string; to: string|null; perWeek: 1|2; gear: 'gym'|'dumbbells'|'none' }
export interface Settings {
  id: 'me'; onboarded: boolean; name: string; unit: 'kg'|'lb'; theme: 'auto'|'light'|'dark'; figure: 'male'|'female';
  activeProgramId: string|null; goal: 'muscle'|'strength'|'general'; level: 'new'|'some'|'advanced'; equipment: 'gym'|'dumbbells';
  sound: boolean; barKg: number; step: number; /** Ask where an exercise was felt, during the rest after its last set. */ askFelt: boolean;
  moves: Move[]; keeps: Keep[]; /** When the lighter first week back was turned off. */ easeOff: number;
  /** Look: thermal gradient on or off, 0 (ice) to 100 (furnace), whether training warms it, and whether things move. */
  gradient: boolean; temperature: number; /** 0 solid to 100 clear. null: not chosen, so follow the device's transparency setting. */ glass: number | null; /** 0 smooth to 100 coarse and frosted */ grain: number; reactive: boolean; motion: boolean;
}
export type Kind = 'program'|'session'|'exercise'|'body'|'settings';
export interface Rec<T = unknown> { key: string; kind: Kind; id: string; data: T|null; updatedAt: number; deleted: boolean; dirty: boolean }
