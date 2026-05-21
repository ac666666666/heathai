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

export async function analyzeReport(
  fileOrText: File | string,
  onEvent: (event: string, data: any) => void
) {
  let response: Response;

  if (fileOrText instanceof File) {
    const formData = new FormData();
    formData.append('file', fileOrText);
    response = await fetch('/api/analyze', { method: 'POST', body: formData });
  } else {
    response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: fileOrText }),
    });
  }

  for await (const evt of parseSSE(response)) {
    onEvent(evt.event, evt.data);
  }
}

export function getSampleText() {
  return SAMPLE_TEXT.trim();
}
