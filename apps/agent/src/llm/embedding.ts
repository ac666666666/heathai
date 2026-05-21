/**
 * Embedding 服务：默认使用本地 Xenova/transformers 跑 bge-small-zh，零成本
 * 切换到 OpenAI 时只需改 .env 中 EMBEDDING_PROVIDER=openai
 */
import { pipeline, type FeatureExtractionPipeline } from '@xenova/transformers';

let localPipeline: FeatureExtractionPipeline | null = null;

async function getLocalPipeline() {
  if (!localPipeline) {
    const model = process.env.EMBEDDING_MODEL || 'Xenova/bge-small-zh-v1.5';
    console.log(`[Embedding] 加载本地模型: ${model}`);
    localPipeline = await pipeline('feature-extraction', model);
  }
  return localPipeline;
}

export async function embed(texts: string[]): Promise<number[][]> {
  const provider = process.env.EMBEDDING_PROVIDER || 'local';

  if (provider === 'openai') {
    return embedOpenAI(texts);
  }

  const extractor = await getLocalPipeline();
  const results: number[][] = [];
  for (const text of texts) {
    const output = await extractor(text, { pooling: 'mean', normalize: true });
    results.push(Array.from(output.data as Float32Array));
  }
  return results;
}

async function embedOpenAI(texts: string[]): Promise<number[][]> {
  const { OpenAIEmbeddings } = await import('@langchain/openai');
  const embedder = new OpenAIEmbeddings({
    apiKey: process.env.OPENAI_API_KEY,
    model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
    configuration: {
      baseURL: process.env.OPENAI_BASE_URL,
    },
  });
  return embedder.embedDocuments(texts);
}

export async function embedOne(text: string): Promise<number[]> {
  const [vec] = await embed([text]);
  return vec;
}
