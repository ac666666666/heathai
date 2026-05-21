import type { Indicator, ReportAnalysisState } from '../types/index.js';

/**
 * 简易指标提取：用正则从文本中匹配常见体检指标
 * 生产场景建议用 LLM Function Calling 提取，更鲁棒
 */
const COMMON_INDICATORS: Array<{ pattern: RegExp; name: string; ref: string; unit: string }> = [
  { pattern: /血红蛋白[\s:：]*(\d+\.?\d*)/i, name: '血红蛋白', ref: '115-150', unit: 'g/L' },
  { pattern: /白细胞[\s:：]*(\d+\.?\d*)/i, name: '白细胞', ref: '4-10', unit: '10^9/L' },
  { pattern: /血小板[\s:：]*(\d+\.?\d*)/i, name: '血小板', ref: '100-300', unit: '10^9/L' },
  { pattern: /谷丙转氨酶|ALT[\s:：]*(\d+\.?\d*)/i, name: 'ALT', ref: '0-40', unit: 'U/L' },
  { pattern: /谷草转氨酶|AST[\s:：]*(\d+\.?\d*)/i, name: 'AST', ref: '0-40', unit: 'U/L' },
  { pattern: /总胆固醇[\s:：]*(\d+\.?\d*)/i, name: '总胆固醇', ref: '<5.2', unit: 'mmol/L' },
  { pattern: /低密度脂蛋白|LDL[\s:：]*(\d+\.?\d*)/i, name: 'LDL-C', ref: '<3.4', unit: 'mmol/L' },
  { pattern: /高密度脂蛋白|HDL[\s:：]*(\d+\.?\d*)/i, name: 'HDL-C', ref: '>1.04', unit: 'mmol/L' },
  { pattern: /甘油三酯[\s:：]*(\d+\.?\d*)/i, name: '甘油三酯', ref: '<1.7', unit: 'mmol/L' },
  { pattern: /空腹血糖|血糖[\s:：]*(\d+\.?\d*)/i, name: '空腹血糖', ref: '3.9-6.1', unit: 'mmol/L' },
  { pattern: /尿酸[\s:：]*(\d+\.?\d*)/i, name: '尿酸', ref: '149-416', unit: 'umol/L' },
];

function classify(value: number, ref: string): Indicator['status'] {
  if (ref.startsWith('<')) {
    return value < parseFloat(ref.slice(1)) ? 'normal' : 'high';
  }
  if (ref.startsWith('>')) {
    return value > parseFloat(ref.slice(1)) ? 'normal' : 'low';
  }
  const [low, high] = ref.split('-').map(Number);
  if (value < low) return 'low';
  if (value > high) return 'high';
  return 'normal';
}

export async function extractIndicatorsNode(
  state: ReportAnalysisState
): Promise<Partial<ReportAnalysisState>> {
  const indicators: Indicator[] = [];

  for (const { pattern, name, ref, unit } of COMMON_INDICATORS) {
    const match = state.rawText.match(pattern);
    if (match && match[1]) {
      const value = parseFloat(match[1]);
      indicators.push({
        name,
        value,
        unit,
        refRange: ref,
        status: classify(value, ref),
      });
    }
  }

  const abnormal = indicators.filter((i) => i.status !== 'normal');
  return {
    indicators,
    abnormalIndicators: abnormal,
  };
}
