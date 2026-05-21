import { ChatOpenAI } from '@langchain/openai';

/**
 * DeepSeek 兼容 OpenAI API 协议，所以直接复用 ChatOpenAI
 */
export function createDeepSeekClient(streaming = false) {
  const apiKey = process.env.DEEPSEEK_API_KEY;
  if (!apiKey || apiKey.startsWith('sk-your')) {
    console.warn('[WARN] DEEPSEEK_API_KEY 未配置，将使用 mock 模式');
  }

  return new ChatOpenAI({
    apiKey: apiKey || 'mock',
    model: process.env.DEEPSEEK_MODEL || 'deepseek-chat',
    configuration: {
      baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    },
    temperature: 0.3,
    streaming,
  });
}
