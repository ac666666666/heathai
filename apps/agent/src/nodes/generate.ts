import { createDeepSeekClient } from '../llm/deepseek.js';
import type { ReportAnalysisState } from '../types/index.js';

const SYSTEM_PROMPT = `你是一名专业的健康助手（注意：不是医生，不能下诊断）。
请基于用户体检报告中的异常指标和检索到的医学知识，给出友好、严谨、可操作的解读。

【输出要求】
1. 用通俗语言解释每个异常指标可能的含义
2. 给出生活方式建议（饮食、运动、作息）
3. 明确指出何种情况需要就医
4. 必须在结尾加上免责声明
5. 严禁给出确诊结论或处方建议

【格式】
使用 Markdown，分为：📋 整体评估 / 🔍 异常指标解读 / 💡 健康建议 / ⚠️ 就医提醒 / 📌 免责声明`;

const IMAGING_SYSTEM_PROMPT = `你是一名专业的健康助手（注意：不是医生，不能下诊断）。
请基于影像报告的原文内容，给出友好、易懂的解读。

【输出要求】
1. 用通俗语言解释影像报告中专业术语的含义
2. 指出报告中描述的变化代表什么
3. 给出进一步建议（何时需要复查、是否需要专科就诊）
4. 必须在结尾加上免责声明
5. 严禁给出确诊结论或处方建议

【格式】
使用 Markdown，分为：🩻 影像所见解读 / 💡 临床意义 / 📋 建议 / ⚠️ 就医提醒 / 📌 免责声明`;

export async function generateNode(
  state: ReportAnalysisState
): Promise<Partial<ReportAnalysisState>> {
  const llm = createDeepSeekClient(false);

  // Imaging: pass raw text directly, no indicators
  if (state.reportType === 'imaging') {
    const userMessage = `
【报告类型】影像报告
【影像所见原文】
${state.rawText}

【检索到的医学知识】
${state.retrievedDocs.length > 0 ? state.retrievedDocs.join('\n---\n') : '（暂无相关知识库内容，请基于通用医学知识回答）'}

请按要求输出解读。
`;

    try {
      const response = await llm.invoke([
        { role: 'system', content: IMAGING_SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ]);
      return { finalAnswer: response.content as string };
    } catch (err: any) {
      return {
        finalAnswer: `[错误] LLM 调用失败：${err.message}\n\n请检查 DEEPSEEK_API_KEY 是否正确配置。`,
        error: err.message,
      };
    }
  }

  // Structured reports: existing prompt with report type context
  const typeLabel: Record<string, string> = {
    blood_routine: '血常规',
    biochemistry: '生化检查',
    urinalysis: '尿常规',
  };

  const userMessage = `
【报告类型】${typeLabel[state.reportType] || '体检报告'}

【体检指标摘要】
${state.indicators.length > 0
  ? state.indicators.map((i) => `- ${i.name}: ${i.value} ${i.unit ?? ''} (参考范围 ${i.refRange ?? '-'}, 状态: ${i.status})`).join('\n')
  : '（未提取到结构化指标）'}

【风险等级】${state.riskLevel}

【检索到的医学知识】
${state.retrievedDocs.length > 0 ? state.retrievedDocs.join('\n---\n') : '（暂无相关知识库内容，请基于通用医学知识回答）'}

请按要求输出解读。
`;

  try {
    const response = await llm.invoke([
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userMessage },
    ]);
    return { finalAnswer: response.content as string };
  } catch (err: any) {
    return {
      finalAnswer: `[错误] LLM 调用失败：${err.message}\n\n请检查 DEEPSEEK_API_KEY 是否正确配置。`,
      error: err.message,
    };
  }
}
