import { createDeepSeekClient } from '../llm/deepseek.js';
import type { Indicator, ReportAnalysisState, ReportType, UserProfile } from '../types/index.js';

/**
 * 参考范围支持按性别 / 年龄分组
 * key 形如 'male:adult'、'female:adult'，'*' 通配
 */
type RefMap = Record<string, string>;

interface IndicatorPattern {
  pattern: RegExp;
  name: string;
  unit: string;
  /**
   * 按 gender:ageGroup 查找；找不到时回退到 '*:*'
   */
  ref: RefMap;
}

/** 选取参考范围 */
function pickRef(refMap: RefMap, profile: UserProfile): string {
  const g = profile.gender ?? 'unknown';
  const a = profile.ageGroup ?? 'unknown';
  return (
    refMap[`${g}:${a}`] ??
    refMap[`${g}:*`] ??
    refMap[`*:${a}`] ??
    refMap['*:*'] ??
    ''
  );
}

const PATTERNS_BY_TYPE: Record<ReportType, IndicatorPattern[]> = {
  blood_routine: [
    {
      pattern: /(?:血红蛋白|HGB|Hb)[\s:：]*(\d+\.?\d*)/i,
      name: '血红蛋白',
      unit: 'g/L',
      ref: {
        'male:adult': '120-160',
        'female:adult': '110-150',
        'male:elderly': '110-150',
        'female:elderly': '105-145',
        '*:child': '110-160',
        '*:*': '110-160',
      },
    },
    {
      pattern: /(?:白细胞|WBC)[\s:：]*(\d+\.?\d*)/i,
      name: '白细胞',
      unit: '10^9/L',
      ref: { '*:adult': '4-10', '*:child': '5-12', '*:elderly': '3.5-9.5', '*:*': '4-10' },
    },
    {
      pattern: /(?:红细胞|RBC)[\s:：]*(\d+\.?\d*)/i,
      name: '红细胞',
      unit: '10^12/L',
      ref: { 'male:adult': '4.3-5.8', 'female:adult': '3.8-5.1', '*:*': '3.8-5.8' },
    },
    {
      pattern: /(?:血小板|PLT)[\s:：]*(\d+\.?\d*)/i,
      name: '血小板',
      unit: '10^9/L',
      ref: { '*:*': '100-300' },
    },
    {
      pattern: /中性粒细胞百分?比?[\s:：]*(\d+\.?\d*)/i,
      name: '中性粒细胞%',
      unit: '%',
      ref: { '*:*': '40-75' },
    },
    {
      pattern: /淋巴细胞百分?比?[\s:：]*(\d+\.?\d*)/i,
      name: '淋巴细胞%',
      unit: '%',
      ref: { '*:*': '20-50' },
    },
    {
      pattern: /(?:平均红细胞体积|MCV)[\s:：]*(\d+\.?\d*)/i,
      name: 'MCV',
      unit: 'fL',
      ref: { '*:*': '82-100' },
    },
  ],

  biochemistry: [
    {
      pattern: /(?:谷丙转氨酶|ALT)[\s:：]*(\d+\.?\d*)/i,
      name: 'ALT',
      unit: 'U/L',
      ref: { 'male:*': '0-50', 'female:*': '0-40', '*:*': '0-40' },
    },
    {
      pattern: /(?:谷草转氨酶|AST)[\s:：]*(\d+\.?\d*)/i,
      name: 'AST',
      unit: 'U/L',
      ref: { 'male:*': '0-40', 'female:*': '0-35', '*:*': '0-40' },
    },
    {
      pattern: /总胆固醇[\s:：]*(\d+\.?\d*)/i,
      name: '总胆固醇',
      unit: 'mmol/L',
      ref: { '*:*': '<5.2' },
    },
    {
      pattern: /(?:低密度脂蛋白|LDL)(?:-?C)?[\s:：]*(\d+\.?\d*)/i,
      name: 'LDL-C',
      unit: 'mmol/L',
      ref: { '*:*': '<3.4' },
    },
    {
      pattern: /(?:高密度脂蛋白|HDL)(?:-?C)?[\s:：]*(\d+\.?\d*)/i,
      name: 'HDL-C',
      unit: 'mmol/L',
      ref: { '*:*': '>1.04' },
    },
    {
      pattern: /甘油三酯[\s:：]*(\d+\.?\d*)/i,
      name: '甘油三酯',
      unit: 'mmol/L',
      ref: { '*:*': '<1.7' },
    },
    {
      pattern: /(?:空腹血糖|血糖|GLU)[\s:：]*(\d+\.?\d*)/i,
      name: '空腹血糖',
      unit: 'mmol/L',
      ref: { '*:*': '3.9-6.1' },
    },
    {
      pattern: /(?:糖化血红蛋白|HbA1c)[\s:：]*(\d+\.?\d*)/i,
      name: '糖化血红蛋白',
      unit: '%',
      ref: { '*:*': '4-6' },
    },
    {
      pattern: /尿酸[\s:：]*(\d+\.?\d*)/i,
      name: '尿酸',
      unit: 'umol/L',
      ref: {
        'male:*': '208-428',
        'female:*': '155-357',
        '*:*': '155-428',
      },
    },
    {
      pattern: /(?:肌酐|Cr)[\s:：]*(\d+\.?\d*)/i,
      name: '肌酐',
      unit: 'umol/L',
      ref: { 'male:*': '53-106', 'female:*': '44-97', '*:*': '44-106' },
    },
    {
      pattern: /(?:尿素氮|BUN|尿素)[\s:：]*(\d+\.?\d*)/i,
      name: '尿素',
      unit: 'mmol/L',
      ref: { '*:*': '2.5-7.5' },
    },
    {
      pattern: /(?:总胆红素|TBIL)[\s:：]*(\d+\.?\d*)/i,
      name: '总胆红素',
      unit: 'umol/L',
      ref: { '*:*': '3.4-20.5' },
    },
  ],

  urinalysis: [
    { pattern: /尿蛋白(?:\(?PRO\)?)?[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '尿蛋白', unit: '', ref: { '*:*': 'negative' } },
    { pattern: /尿糖(?:\(?GLU\)?)?[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '尿糖', unit: '', ref: { '*:*': 'negative' } },
    { pattern: /尿酮体(?:\(?KET\)?)?[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '尿酮体', unit: '', ref: { '*:*': 'negative' } },
    { pattern: /尿胆红素(?:\(?BIL\)?)?[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '尿胆红素', unit: '', ref: { '*:*': 'negative' } },
    { pattern: /亚硝酸盐(?:\(?NIT\)?)?[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '亚硝酸盐', unit: '', ref: { '*:*': 'negative' } },
    { pattern: /尿白细胞(?:\(?LEU\)?)?[\s:：]*(阴性|阳性|\d+\+?|\d+\.?\d*)/i, name: '尿白细胞', unit: '', ref: { '*:*': 'negative' } },
    { pattern: /(?:尿比重|SG)[\s:：]*(\d+\.?\d*)/i, name: '尿比重', unit: '', ref: { '*:*': '1.005-1.030' } },
    { pattern: /尿?pH值?[\s:：]*(\d+\.?\d*)/i, name: '尿pH', unit: '', ref: { '*:*': '4.5-8.0' } },
  ],

  imaging: [],
};

function classify(value: number | string, ref: string): Indicator['status'] {
  if (!ref) return 'unknown';

  if (ref === 'negative') {
    const s = String(value).trim().toLowerCase();
    if (s === '阴性' || s === 'negative' || s === '-' || s === 'neg') return 'normal';
    return 'high';
  }

  const num = typeof value === 'number' ? value : parseFloat(String(value));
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

/**
 * LLM 兜底抽取：在正则未覆盖时，让模型从文本中再抽取一次结构化数据
 * 仅当原始文本足够丰富时启用，避免浪费 token
 */
async function llmExtract(rawText: string): Promise<Indicator[]> {
  if (!rawText || rawText.length < 20) return [];

  const llm = createDeepSeekClient(false);
  const prompt = `你是一个体检报告解析助手。请从下面的报告文本中提取**所有**可识别的"指标-数值-单位-参考范围"四元组，严格输出 JSON，**不要任何额外文字**。

输出格式：
{
  "indicators": [
    {"name": "指标名(中文)", "value": 数字或"阴性/阳性", "unit": "单位", "refRange": "原文中的参考范围或空字符串"}
  ]
}

要求：
1. 只输出报告文本里**真实出现**的指标，禁止编造
2. value 数字时输出数字，定性时输出字符串
3. 单位、参考范围在原文找不到就留空字符串
4. 最多输出 30 条

报告文本：
${rawText.slice(0, 4000)}`;

  try {
    const response = await llm.invoke([{ role: 'user', content: prompt }]);
    const text = typeof response.content === 'string' ? response.content : '';
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return [];
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed.indicators)) return [];
    return parsed.indicators
      .filter((x: any) => x && x.name)
      .map((x: any) => ({
        name: String(x.name),
        value: x.value,
        unit: x.unit || '',
        refRange: x.refRange || '',
        status: 'unknown' as const,
      }));
  } catch {
    return [];
  }
}

export async function extractIndicatorsNode(
  state: ReportAnalysisState
): Promise<Partial<ReportAnalysisState>> {
  // 影像类报告不抽指标
  if (state.reportType === 'imaging') {
    return { indicators: [], abnormalIndicators: [] };
  }

  const profile = state.profile || {};
  const patterns = PATTERNS_BY_TYPE[state.reportType] || PATTERNS_BY_TYPE.biochemistry;
  const indicators: Indicator[] = [];
  const seen = new Set<string>();

  // 第一步：基于正则 + 差异化参考范围抽取
  for (const { pattern, name, unit, ref } of patterns) {
    const match = state.rawText.match(pattern);
    if (match && match[1]) {
      const raw = match[1];
      const numericVal = parseFloat(raw);
      const value: number | string = isNaN(numericVal) ? raw : numericVal;
      const refRange = pickRef(ref, profile);
      indicators.push({
        name,
        value,
        unit,
        refRange,
        status: classify(value, refRange),
      });
      seen.add(name);
    }
  }

  // 第二步：LLM 兜底抽取（仅补充 seen 之外的指标，避免覆盖正则的强 ref）
  try {
    const llmList = await llmExtract(state.rawText);
    for (const item of llmList) {
      if (seen.has(item.name)) continue;
      // 没有 ref 时，仅提示存在该指标，状态保持 unknown
      indicators.push({
        ...item,
        status: item.refRange ? classify(item.value, normalizeRef(item.refRange)) : 'unknown',
      });
      seen.add(item.name);
    }
  } catch {
    // 静默失败，保留正则结果
  }

  const abnormal = indicators.filter((i) => i.status !== 'normal' && i.status !== 'unknown');
  return { indicators, abnormalIndicators: abnormal };
}

/** 把原文形如 "0~40" / "0 - 40" / "≤5.2" 归一化成 classify 可识别的格式 */
function normalizeRef(raw: string): string {
  if (!raw) return '';
  let s = raw.trim().replace(/\s+/g, '');
  s = s.replace(/[~～]/g, '-');
  s = s.replace(/^≤|^<=/, '<');
  s = s.replace(/^≥|^>=/, '>');
  return s;
}
