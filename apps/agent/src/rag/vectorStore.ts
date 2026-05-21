import * as lancedb from '@lancedb/lancedb';
import path from 'node:path';
import { embed, embedOne } from '../llm/embedding.js';
import type { RetrievedDoc } from '../types/index.js';

const TABLE_NAME = 'medical_kb';

let dbInstance: lancedb.Connection | null = null;

async function getDB() {
  if (!dbInstance) {
    const dbPath = process.env.VECTOR_DB_PATH || './.lancedb';
    dbInstance = await lancedb.connect(path.resolve(dbPath));
  }
  return dbInstance;
}

export interface KBChunk {
  id: string;
  content: string;
  source: string;
  category?: string;
  vector?: number[];
}

export async function ensureTable() {
  const db = await getDB();
  const tables = await db.tableNames();
  if (!tables.includes(TABLE_NAME)) {
    // 用一个占位向量（384维 bge-small）创建表
    const dim = 512;
    const placeholder = {
      id: '__placeholder__',
      content: 'placeholder',
      source: 'init',
      category: 'init',
      vector: new Array(dim).fill(0),
    };
    await db.createTable(TABLE_NAME, [placeholder]);
    console.log(`[VectorStore] 已创建表 ${TABLE_NAME}`);
  }
}

export async function addChunks(chunks: Omit<KBChunk, 'vector'>[]) {
  if (chunks.length === 0) return;
  const db = await getDB();
  await ensureTable();
  const table = await db.openTable(TABLE_NAME);

  const vectors = await embed(chunks.map((c) => c.content));
  const records = chunks.map((c, i) => ({ ...c, vector: vectors[i] }));
  await table.add(records);
  console.log(`[VectorStore] 写入 ${records.length} 条`);
}

export async function search(query: string, topK = 5): Promise<RetrievedDoc[]> {
  const db = await getDB();
  const tables = await db.tableNames();
  if (!tables.includes(TABLE_NAME)) {
    console.warn('[VectorStore] 知识库为空，请先运行 pnpm ingest');
    return [];
  }

  const table = await db.openTable(TABLE_NAME);
  const queryVec = await embedOne(query);
  const results = await table.search(queryVec).limit(topK).toArray();

  return results
    .filter((r: any) => r.id !== '__placeholder__')
    .map((r: any) => ({
      content: r.content,
      source: r.source,
      score: r._distance ?? 0,
      metadata: { category: r.category },
    }));
}
