export type ReportType = 'blood_routine' | 'biochemistry' | 'urinalysis' | 'imaging';

export interface Indicator {
  name: string;
  value: number | string;
  unit?: string;
  refRange?: string;
  status: 'normal' | 'high' | 'low' | 'unknown';
}

export interface AnalyzeProgress {
  step: string;
  message: string;
}

export interface ChatSource {
  source: string;
  snippet: string;
}
