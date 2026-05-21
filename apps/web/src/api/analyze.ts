import { parseSSE } from '../utils/sse';

const SAMPLE_TEXT = `
体检报告示例：
血红蛋白: 165 g/L
白细胞: 6.5
血小板: 180
ALT: 55
AST: 35
总胆固醇: 5.8
LDL-C: 3.8
HDL-C: 1.2
甘油三酯: 2.1
空腹血糖: 5.6
尿酸: 480
`;

export interface AnalyzeOptions {
  reportType?: string;
  gender?: 'male' | 'female' | 'unknown';
  ageGroup?: 'child' | 'adult' | 'elderly' | 'unknown';
}

export async function analyzeReport(
  fileOrText: File | string,
  onEvent: (event: string, data: any) => void,
  options: AnalyzeOptions = {}
) {
  const { reportType, gender, ageGroup } = options;
  let response: Response;

  if (fileOrText instanceof File) {
    const formData = new FormData();
    formData.append('file', fileOrText);
    if (reportType && reportType !== 'auto') formData.append('reportType', reportType);
    if (gender) formData.append('gender', gender);
    if (ageGroup) formData.append('ageGroup', ageGroup);
    response = await fetch('/api/analyze', { method: 'POST', body: formData });
  } else {
    const body: Record<string, string> = { text: fileOrText };
    if (reportType && reportType !== 'auto') body.reportType = reportType;
    if (gender) body.gender = gender;
    if (ageGroup) body.ageGroup = ageGroup;
    response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  for await (const evt of parseSSE(response)) {
    onEvent(evt.event, evt.data);
  }
}

export function getSampleText() {
  return SAMPLE_TEXT.trim();
}
