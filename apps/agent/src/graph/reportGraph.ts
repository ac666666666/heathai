import { StateGraph, Annotation, END, START } from '@langchain/langgraph';
import { extractIndicatorsNode } from '../nodes/extractIndicators.js';
import { classifyRiskNode } from '../nodes/classifyRisk.js';
import { retrieveKBNode } from '../nodes/retrieveKB.js';
import { generateNode } from '../nodes/generate.js';
import type { Indicator } from '../types/index.js';

/**
 * 报告解读工作流：
 *
 *   START
 *     ↓
 *   extractIndicators   (提取指标)
 *     ↓
 *   classifyRisk        (风险分级)
 *     ↓
 *   retrieveKB          (RAG 召回)
 *     ↓
 *   generate            (DeepSeek 生成解读)
 *     ↓
 *   END
 */

const ReportState = Annotation.Root({
  rawText: Annotation<string>(),
  indicators: Annotation<Indicator[]>({
    reducer: (_, next) => next,
    default: () => [],
  }),
  abnormalIndicators: Annotation<Indicator[]>({
    reducer: (_, next) => next,
    default: () => [],
  }),
  riskLevel: Annotation<'low' | 'medium' | 'high'>({
    reducer: (_, next) => next,
    default: () => 'low',
  }),
  retrievedDocs: Annotation<string[]>({
    reducer: (_, next) => next,
    default: () => [],
  }),
  finalAnswer: Annotation<string>({
    reducer: (_, next) => next,
    default: () => '',
  }),
  error: Annotation<string | undefined>({
    reducer: (_, next) => next,
    default: () => undefined,
  }),
});

export function buildReportGraph() {
  const graph = new StateGraph(ReportState)
    .addNode('extractIndicators', extractIndicatorsNode)
    .addNode('classifyRisk', classifyRiskNode)
    .addNode('retrieveKB', retrieveKBNode)
    .addNode('generate', generateNode)
    .addEdge(START, 'extractIndicators')
    .addEdge('extractIndicators', 'classifyRisk')
    .addEdge('classifyRisk', 'retrieveKB')
    .addEdge('retrieveKB', 'generate')
    .addEdge('generate', END);

  return graph.compile();
}
