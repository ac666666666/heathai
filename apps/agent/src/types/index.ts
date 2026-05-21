export type ReportType = 'blood_routine' | 'biochemistry' | 'urinalysis' | 'imaging';

/**
 * 用户画像（用于差异化参考范围）
 */
export interface UserProfile {
  gender?: 'male' | 'female' | 'unknown';
  ageGroup?: 'child' | 'adult' | 'elderly' | 'unknown'; // 儿童<14, 成人14-65, 老年>65
}

/**
 * 体检指标
 */
export interface Indicator {
  name: string;          // 指标名称，如"血红蛋白"
  value: number | string;
  unit?: string;
  refRange?: string;     // 参考范围，如"115-150"
  status: 'normal' | 'high' | 'low' | 'unknown';
}

/**
 * 报告解读 Graph 状态
 */
export interface ReportAnalysisState {
  rawText: string;
  reportType: ReportType;
  profile: UserProfile;
  indicators: Indicator[];
  abnormalIndicators: Indicator[];
  riskLevel: 'low' | 'medium' | 'high' | 'unknown';
  retrievedDocs: string[];
  finalAnswer: string;
  error?: string;
}

/**
 * RAG 检索结果
 */
export interface RetrievedDoc {
  content: string;
  source: string;
  score: number;
  metadata?: Record<string, any>;
}

/**
 * 聊天消息
 */
export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}
