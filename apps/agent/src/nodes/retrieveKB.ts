import { search } from '../rag/vectorStore.js';
import type { ReportAnalysisState } from '../types/index.js';

export async function retrieveKBNode(
  state: ReportAnalysisState
): Promise<Partial<ReportAnalysisState>> {
  const queries = state.abnormalIndicators.map(
    (i) => `${i.name} ${i.status === 'high' ? '偏高' : '偏低'}`
  );
  if (queries.length === 0) {
    queries.push('体检报告 整体评估 健康建议');
  }

  const allDocs: string[] = [];
  for (const q of queries) {
    const docs = await search(q, 3);
    allDocs.push(...docs.map((d) => `【${d.source}】${d.content}`));
  }

  const unique = Array.from(new Set(allDocs)).slice(0, 8);
  return { retrievedDocs: unique };
}
