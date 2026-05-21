import { ChatOpenAI } from '@langchain/openai';

export async function ocrImage(buffer: Buffer, mimeType: string): Promise<string> {
  const base64 = buffer.toString('base64');
  const dataUrl = `data:${mimeType};base64,${base64}`;

  // 使用阿里云通义千问视觉模型（DeepSeek 暂不支持视觉）
  const llm = new ChatOpenAI({
    apiKey: process.env.ALIYUN_API_KEY || 'mock',
    model: process.env.ALIYUN_VISION_MODEL || 'qwen-vl-max',
    configuration: {
      baseURL: process.env.ALIYUN_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    },
    temperature: 0.1,
  });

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
