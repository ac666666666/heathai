/**
 * 前后端共享类型定义（按需扩展）
 */
export interface Indicator {
  name: string;
  value: number | string;
  unit?: string;
  refRange?: string;
  status: 'normal' | 'high' | 'low' | 'unknown';
}
