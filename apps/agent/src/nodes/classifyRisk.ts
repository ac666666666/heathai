import type { ReportAnalysisState } from '../types/index.js';

export async function classifyRiskNode(
  state: ReportAnalysisState
): Promise<Partial<ReportAnalysisState>> {
  const abnormalCount = state.abnormalIndicators.length;
  let riskLevel: ReportAnalysisState['riskLevel'] = 'low';

  // 简化规则：演示用，生产场景需更精细
  const hasCritical = state.abnormalIndicators.some((i) => {
    if (i.name === '空腹血糖' && typeof i.value === 'number' && i.value > 11.1) return true;
    if (i.name === '血红蛋白' && typeof i.value === 'number' && i.value < 90) return true;
    return false;
  });

  if (hasCritical) riskLevel = 'high';
  else if (abnormalCount >= 3) riskLevel = 'medium';
  else if (abnormalCount >= 1) riskLevel = 'low';

  return { riskLevel };
}
