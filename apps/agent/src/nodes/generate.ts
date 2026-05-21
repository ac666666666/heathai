import { createDeepSeekClient } from '../llm/deepseek.js';
import type { ReportAnalysisState } from '../types/index.js';

const COMMON_RULES = `
【强制规则 - 反幻觉】
1. 严禁编造未在【体检指标摘要】或【影像所见原文】中出现的数值
2. 严禁臆造检验项目（如未提供肌酐就不要谈"肌酐偏高"）
3. 引用医学知识时**只能**基于【检索到的医学知识】内容，无相关知识时直接说"暂无对应循证资料"
4. 严禁给出确诊结论、不得开具处方或推荐具体药物剂量
5. 涉及用药、剂量、复诊时间等具体诊疗，统一引导用户咨询专科医生
6. 如果指标偏离参考范围非常轻微，应当客观提示"轻度偏离，临床意义有限，建议结合医生判断"
`;

const SYSTEM_PROMPT = `你是一名循证健康助手（注意：不是医生，不能下诊断）。
请基于用户体检报告中的异常指标和检索到的医学知识，给出友好、严谨、可操作的解读。

${COMMON_RULES}

【输出要求】
1. 结合用户画像（性别/年龄）解释异常指标可能的含义
2. 给出生活方式建议（饮食、运动、作息）— 必须可执行、不空泛
3. 明确指出何种情况需要就医、需要哪类专科
4. 在结尾加上免责声明
5. 标注引用：在涉及医学知识的句子末尾用 \`[来源]\` 形式标注

【输出格式 - Markdown】
## 📋 整体评估
（一段话总结整体情况、风险等级、是否需要立即关注）

## 🔍 异常指标解读
（每个异常指标用三级标题，解释含义和潜在原因）

## 💡 健康建议
- 饮食：…
- 运动：…
- 作息：…
- 监测：…

## ⚠️ 就医提醒
（明确触发就医的情况和专科方向）

## 📌 免责声明
本解读仅供参考，不能替代医生面诊。具体诊疗请咨询专业医师。`;

const IMAGING_SYSTEM_PROMPT = `你是一名循证健康助手（注意：不是医生，不能下诊断）。
请基于影像报告的原文内容，给出友好、易懂的解读。

${COMMON_RULES}

【输出要求】
1. 用通俗语言解释影像报告中专业术语的含义
2. 客观说明报告中描述的变化常见的临床意义（不下确诊结论）
3. 给出进一步建议（何时需要复查、是否需要专科就诊）
4. 在结尾加上免责声明

【输出格式 - Markdown】
## 🩻 影像所见解读
## 💡 临床意义（参考性）
## 📋 建议
## ⚠️ 就医提醒
## 📌 免责声明`;

function profileLabel(profile: ReportAnalysisState['profile']): string {
  if (!profile) return '未提供';
  const genderMap: Record<string, string> = { male: '男性', female: '女性', unknown: '未知' };
  const ageMap: Record<string, string> = { child: '儿童', adult: '成人', elderly: '老年', unknown: '未知' };
  const g = genderMap[profile.gender ?? 'unknown'] ?? '未知';
  const a = ageMap[profile.ageGroup ?? 'unknown'] ?? '未知';
  return `${g} / ${a}`;
}

export async function generateNode(
  state: ReportAnalysisState
): Promise<Partial<ReportAnalysisState>> {
  const llm = createDeepSeekClient(false);
  const profileStr = profileLabel(state.profile);

  // 影像报告：不依赖结构化指标
  if (state.reportType === 'imaging') {
    const userMessage = `
【报告类型】影像报告
【用户画像】${profileStr}

【影像所见原文】
${state.rawText}

【检索到的医学知识】
${state.retrievedDocs.length > 0 ? state.retrievedDocs.join('\n---\n') : '（暂无相关知识库内容，请直接说明"暂无对应循证资料"）'}

请按要求输出解读，严禁编造原文未提及的内容。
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

  // 结构化报告
  const typeLabel: Record<string, string> = {
    blood_routine: '血常规',
    biochemistry: '生化检查',
    urinalysis: '尿常规',
  };

  const userMessage = `
【报告类型】${typeLabel[state.reportType] || '体检报告'}
【用户画像】${profileStr}（参考范围已按此画像选择）

【全部指标】
${state.indicators.length > 0
      ? state.indicators
        .map(
          (i) =>
            `- ${i.name}: ${i.value} ${i.unit ?? ''} (参考 ${i.refRange ?? '-'}, 状态: ${i.status})`
        )
        .join('\n')
      : '（未提取到结构化指标）'}

【需要重点解读的异常指标】
${state.abnormalIndicators.length > 0
      ? state.abnormalIndicators
        .map((i) => `- ${i.name}: ${i.value} ${i.unit ?? ''} (参考 ${i.refRange ?? '-'}, 状态: ${i.status})`)
        .join('\n')
      : '（未发现明显异常指标）'}

【风险等级】${state.riskLevel}

【检索到的医学知识】
${state.retrievedDocs.length > 0 ? state.retrievedDocs.join('\n---\n') : '（暂无相关知识库内容，请直接说明"暂无对应循证资料"）'}

请按要求输出解读，严禁编造未列出的指标或知识。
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
