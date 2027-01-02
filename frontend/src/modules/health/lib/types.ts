/** Rows of /api/v1/health/data/{type} (HealthReadRepository::kDatasets). */
export interface DailyActivity {
  date: string;
  steps: number;
  distance_m: number | null;
  active_kcal: number | null;
}

export interface SleepSession {
  sleep_id: string;
  start_at: string;
  end_at: string;
  duration_minutes: number;
  time_asleep_minutes: number;
  sleep_score: number | null;
  is_nap: boolean;
  stages: { stage: string; minutes: number }[];
}

export interface HeartRateSample {
  timestamp: string;
  bpm: number;
  sample_type: 'passive' | 'active' | 'resting';
}

export interface StressSample {
  timestamp: string;
  stress_score: number;
}

export interface Spo2Sample {
  timestamp: string;
  spo2_pct: number;
}

export interface BodyMeasurement {
  timestamp: string;
  weight_kg: number;
  body_fat_pct: number | null;
  muscle_mass_kg: number | null;
}

export interface Workout {
  workout_id: string;
  activity_type: string;
  start_at: string;
  duration_minutes: number | null;
  distance_m: number | null;
  calories_kcal: number | null;
}

export interface Rows {
  daily_activity: DailyActivity;
  sleep: SleepSession;
  heart_rate: HeartRateSample;
  stress: StressSample;
  spo2: Spo2Sample;
  body_measurements: BodyMeasurement;
  workouts: Workout;
}

/** Data types the sync accepts (Sync::kAllDataTypes). */
export const SYNC_DATA_TYPES = [
  'daily_activity',
  'heart_rate',
  'body_measurements',
  'sleep',
  'workouts',
  'spo2',
  'stress',
  'abnormal_heart_beat',
] as const;
