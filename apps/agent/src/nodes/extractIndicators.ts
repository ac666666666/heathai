import type { Indicator, ReportAnalysisState, ReportType } from '../types/index.js';

interface IndicatorPattern {
  pattern: RegExp;
  name: string;
  ref: string;
  unit: string;
}

const PATTERNS_BY_TYPE: Record<ReportType, IndicatorPattern[]> = {
  blood_routine: [
    { pattern: /血红蛋白[\s:：]*(\d+\.?\d*)/i, name: '血红蛋白', ref: '115-150', unit: 'g/L' },
    { pattern: /白细胞[\s:：]*(\d+\.?\d*)/i, name: '白细胞', ref: '4-10', unit: '10^9/L' },
    { pattern: /红细胞[\s:：]*(\d+\.?\d*)/i, name: '红细胞', ref: '3.8-5.1', unit: '10^12/L' },
    { pattern: /血小板[\s:：]*(\d+\.?\d*)/i, name: '血小板', ref: '100-300', unit: '10^9/L' },
    { pattern: /中性粒细胞百分比?[\s:：]*(\d+\.?\d*)/i, name: '中性粒细胞%', ref: '40-75', unit: '%' },
    { pattern: /淋巴细胞百分比?[\s:：]*(\d+\.?\d*)/i, name: '淋巴细胞%', ref: '20-50', unit: '%' },
  ],

  biochemistry: [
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
  ],

  urinalysis: [
    { pattern: /尿蛋白|PRO[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '尿蛋白', ref: 'negative', unit: '' },
    { pattern: /尿糖|GLU[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '尿糖', ref: 'negative', unit: '' },
    { pattern: /尿酮体|KET[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '尿酮体', ref: 'negative', unit: '' },
    { pattern: /尿胆红素|BIL[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '尿胆红素', ref: 'negative', unit: '' },
    { pattern: /亚硝酸盐|NIT[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '亚硝酸盐', ref: 'negative', unit: '' },
    { pattern: /尿白细胞|LEU[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '尿白细胞', ref: 'negative', unit: '' },
    { pattern: /尿比重|SG[\s:：]*(\d+\.?\d*)/i, name: '尿比重', ref: '1.005-1.030', unit: '' },
    { pattern: /尿?pH值?[\s:：]*(\d+\.?\d*)/i, name: '尿pH', ref: '4.5-8.0', unit: '' },
  ],

  imaging: [],
};

function classify(value: number | string, ref: string): Indicator['status'] {
  // Handle qualitative values (urinalysis: 阴性/阳性)
  if (ref === 'negative') {
    const s = String(value).trim().toLowerCase();
    if (s === '阴性' || s === 'negative' || s === '-' || s === 'neg') return 'normal';
    return 'high';
  }

  // Numeric classification
  const num = typeof value === 'number' ? value : parseFloat(value);
  if (isNaN(num)) return 'unknown';

  if (ref.startsWith('<')) {
    return num < parseFloat(ref.slice(1)) ? 'normal' : 'high';
  }
  if (ref.startsWith('>')) {
    return num > parseFloat(ref.slice(1)) ? 'normal' : 'low';
  }
  const [low, high] = ref.split('-').map(Number);
  if (num < low) return 'low';
  if (num > high) return 'high';
  return 'normal';
}

export async function extractIndicatorsNode(
  state: ReportAnalysisState
): Promise<Partial<ReportAnalysisState>> {
  const patterns = PATTERNS_BY_TYPE[state.reportType] || PATTERNS_BY_TYPE.biochemistry;

  // Imaging: no structured indicators
  if (state.reportType === 'imaging') {
    return { indicators: [], abnormalIndicators: [] };
  }

  const indicators: Indicator[] = [];

  for (const { pattern, name, ref, unit } of patterns) {
    const match = state.rawText.match(pattern);
    if (match && match[1]) {
      const raw = match[1];
      const numericVal = parseFloat(raw);
      const value: number | string = isNaN(numericVal) ? raw : numericVal;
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
  return { indicators, abnormalIndicators: abnormal };
}
