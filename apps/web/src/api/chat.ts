import { parseSSE } from '../utils/sse';

export interface ChatMsg {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export async function chatStream(
  messages: ChatMsg[],
  onEvent: (event: string, data: any) => void
) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, useRAG: true }),
  });

  for await (const evt of parseSSE(response)) {
    onEvent(evt.event, evt.data);
  }
}
