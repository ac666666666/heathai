import { search } from '../rag/vectorStore.js';
import type { ReportAnalysisState } from '../types/index.js';

const FALLBACK_QUERIES: Record<string, string> = {
  blood_routine: '血常规 全血细胞计数 数值解读',
  biochemistry: '生化检查 肝功能 肾功能 血脂 正常值',
  urinalysis: '尿常规 尿液分析 检验指标',
  imaging: '影像报告 CT MRI 超声 医学影像诊断',
};

export async function retrieveKBNode(
  state: ReportAnalysisState
): Promise<Partial<ReportAnalysisState>> {
  const queries = state.abnormalIndicators.map(
    (i) => `${i.name} ${i.status === 'high' ? '偏高' : '偏低'}`
  );

  if (queries.length === 0) {
    const fallback = FALLBACK_QUERIES[state.reportType] || '体检报告 整体评估 健康建议';
    queries.push(fallback);
  }

  const allDocs: string[] = [];
  for (const q of queries) {
    const docs = await search(q, 3);
    allDocs.push(...docs.map((d) => `【${d.source}】${d.content}`));
  }

  const unique = Array.from(new Set(allDocs)).slice(0, 8);
  return { retrievedDocs: unique };
}
