import type { ReportAnalysisState } from '../types/index.js';

export async function classifyRiskNode(
  state: ReportAnalysisState
): Promise<Partial<ReportAnalysisState>> {
  // Imaging: risk level not applicable
  if (state.reportType === 'imaging') {
    return { riskLevel: 'unknown' };
  }

  const abnormalCount = state.abnormalIndicators.length;
  let riskLevel: ReportAnalysisState['riskLevel'] = 'low';

  const hasCritical = state.abnormalIndicators.some((i) => {
    const v = typeof i.value === 'number' ? i.value : parseFloat(String(i.value));

    // Common critical thresholds
    if (i.name === '空腹血糖' && v > 11.1) return true;
    if (i.name === '血红蛋白' && v < 90) return true;

    if (state.reportType === 'blood_routine') {
      if (i.name === '白细胞' && v > 18) return true;
      if (i.name === '血小板' && v < 50) return true;
    }

    if (state.reportType === 'biochemistry') {
      if ((i.name === 'ALT' || i.name === 'AST') && v > 200) return true;
    }

    if (state.reportType === 'urinalysis') {
      // Protein + glucose both positive is a critical signal
      const hasProtein = i.name === '尿蛋白' && i.status === 'high';
      const hasGlucose = i.name === '尿糖' && i.status === 'high';
      if (hasProtein || hasGlucose) {
        const proteinAbnormal = state.abnormalIndicators.find((a) => a.name === '尿蛋白');
        const glucoseAbnormal = state.abnormalIndicators.find((a) => a.name === '尿糖');
        if (proteinAbnormal && glucoseAbnormal) return true;
      }
    }

    return false;
  });

  if (hasCritical) riskLevel = 'high';
  else if (abnormalCount >= 3) riskLevel = 'medium';
  else if (abnormalCount >= 1) riskLevel = 'low';

  return { riskLevel };
}
