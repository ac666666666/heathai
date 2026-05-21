import { Router } from 'express';
import { createDeepSeekClient } from '../llm/deepseek.js';
import { search } from '../rag/vectorStore.js';
import type { ChatMessage } from '../types/index.js';

export const chatRouter = Router();

const SYSTEM_PROMPT = `你是一个专业的健康助手（注意：不是医生，不能下诊断）。
回答用户健康相关问题时：
1. 基于提供的"参考资料"作答，如无相关资料则基于通用医学常识
2. 用通俗易懂的语言
3. 涉及具体诊疗时，必须提示用户咨询专业医生
4. 不得给出处方建议`;

/**
 * POST /api/chat
 * Body: { messages: ChatMessage[], useRAG?: boolean }
 * 返回 SSE 流
 */
chatRouter.post('/', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (event: string, data: any) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const { messages, useRAG = true } = req.body as {
      messages: ChatMessage[];
      useRAG?: boolean;
    };

    if (!messages || messages.length === 0) {
      send('error', { message: 'messages 不能为空' });
      return res.end();
    }

    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    let context = '';

    if (useRAG && lastUser) {
      const docs = await search(lastUser.content, 4);
      if (docs.length > 0) {
        context = `\n\n【参考资料】\n${docs.map((d) => `[${d.source}] ${d.content}`).join('\n---\n')}`;
        send('sources', { sources: docs.map((d) => ({ source: d.source, snippet: d.content.slice(0, 100) })) });
      }
    }

    const llm = createDeepSeekClient(true);

    const stream = await llm.stream([
      { role: 'system', content: SYSTEM_PROMPT + context },
      ...messages as Array<{ role: string; content: string }>,
    ] as any);

    for await (const chunk of stream) {
      const text = typeof chunk.content === 'string' ? chunk.content : '';
      if (text) send('token', { content: text });
    }

    send('done', { ok: true });
    res.end();
  } catch (err: any) {
    console.error('[chat] error', err);
    send('error', { message: err.message });
    res.end();
  }
});
