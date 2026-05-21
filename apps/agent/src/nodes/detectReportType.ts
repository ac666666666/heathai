import { createDeepSeekClient } from '../llm/deepseek.js';
import type { ReportAnalysisState, ReportType } from '../types/index.js';

const VALID_TYPES: ReportType[] = ['blood_routine', 'biochemistry', 'urinalysis', 'imaging'];

export async function detectReportTypeNode(
  state: ReportAnalysisState
): Promise<Partial<ReportAnalysisState>> {
  // Skip detection if already set (manual override from frontend)
  if (state.reportType && VALID_TYPES.includes(state.reportType as ReportType)) {
    return {};
  }

  const prompt = `请分析以下体检报告文本，判断它属于哪一种报告类型。

可选类型：
- blood_routine（血常规）：关注白细胞、红细胞、血红蛋白、血小板等血液细胞指标
- biochemistry（生化检查）：关注ALT、AST、血糖、血脂、尿酸、肌酐等生化指标
- urinalysis（尿常规）：关注尿蛋白、尿糖、尿酮体、尿pH值、尿比重等尿液指标
- imaging（影像报告）：CT、MRI、B超、X光等影像学检查，描述性文字为主

只返回类型名称，不要其他内容。

报告文本：
${state.rawText.slice(0, 2000)}`;

  try {
    const llm = createDeepSeekClient(false);
    const response = await llm.invoke([{ role: 'user', content: prompt }]);
    const answer = (typeof response.content === 'string' ? response.content : '').trim().toLowerCase();

    for (const t of VALID_TYPES) {
      if (answer.includes(t)) {
        return { reportType: t };
      }
    }

    // Default to biochemistry if classification uncertain
    return { reportType: 'biochemistry' };
  } catch {
    // On error, default to biochemistry
    return { reportType: 'biochemistry' };
  }
}
