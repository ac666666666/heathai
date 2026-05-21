import { createDeepSeekClient } from './deepseek.js';

export async function ocrImage(buffer: Buffer, mimeType: string): Promise<string> {
  const base64 = buffer.toString('base64');
  const dataUrl = `data:${mimeType};base64,${base64}`;

  const llm = createDeepSeekClient(false);

  const response = await llm.invoke([
    {
      role: 'user',
      content: [
        {
          type: 'text',
          text: '请提取这张医学报告图片中的所有文字内容，包括指标名称、数值、单位和参考范围。保持原有格式，不要遗漏任何信息。',
        },
        {
          type: 'image_url',
          image_url: { url: dataUrl },
        },
      ],
    },
  ]);

  return typeof response.content === 'string'
    ? response.content
    : JSON.stringify(response.content);
}
