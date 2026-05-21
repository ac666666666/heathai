/**
 * 知识库切片 + 向量化 + 入库脚本
 * 运行：pnpm ingest
 *
 * 把权威医学资料放在 knowledge-base/raw/ 下，运行此脚本即可
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { addChunks, ensureTable } from './vectorStore.js';
import type { KBChunk } from './vectorStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAW_DIR = path.resolve(__dirname, '../../../../knowledge-base/raw');

/**
 * 简单的按段落切片，可后续替换成 LangChain TextSplitter
 */
function splitText(text: string, chunkSize = 500, overlap = 50): string[] {
  const chunks: string[] = [];
  const cleaned = text.replace(/\s+/g, ' ').trim();
  let i = 0;
  while (i < cleaned.length) {
    chunks.push(cleaned.slice(i, i + chunkSize));
    i += chunkSize - overlap;
  }
  return chunks;
}

interface StructuredDoc {
  title: string;
  content: string;
  source?: string;
  category?: string;
}

async function readFile(filePath: string): Promise<string | StructuredDoc[]> {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.txt' || ext === '.md') {
    return fs.readFileSync(filePath, 'utf-8');
  }
  if (ext === '.pdf') {
    const pdfParse = (await import('pdf-parse')).default;
    const buffer = fs.readFileSync(filePath);
    const result = await pdfParse(buffer);
    return result.text;
  }
  if (ext === '.json') {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(raw);
    // 单条对象 { title, content, source }
    if (data && typeof data === 'object' && data.content) {
      return [data];
    }
    if (Array.isArray(data)) {
      return data.filter((d) => d?.content);
    }
    return [];
  }
  if (ext === '.jsonl') {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return raw
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch {
          return null;
        }
      })
      .filter((d) => d?.content);
  }
  return '';
}

function walkDir(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'README.md') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkDir(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

async function ingest() {
  console.log(`[Ingest] 扫描目录: ${RAW_DIR}`);

  if (!fs.existsSync(RAW_DIR)) {
    fs.mkdirSync(RAW_DIR, { recursive: true });
    console.log('[Ingest] 知识库目录为空，已创建。请放入资料后重新运行。');
    return;
  }

  await ensureTable();

  // 递归获取所有文件
  const files = walkDir(RAW_DIR);
  if (files.length === 0) {
    console.log('[Ingest] 暂无资料文件');
    return;
  }

  console.log(`[Ingest] 找到 ${files.length} 个文件`);
  let totalChunks = 0;
  let totalFiles = 0;

  for (const filePath of files) {
    const relName = path.relative(RAW_DIR, filePath);
    console.log(`[Ingest] (${totalFiles + 1}/${files.length}) ${relName}`);

    try {
      const result = await readFile(filePath);
      if (!result) continue;

      let chunks: Omit<KBChunk, 'vector'>[] = [];

      if (typeof result === 'string') {
        // 纯文本 / PDF → 切片
        if (result.length < 50) continue;
        const pieces = splitText(result);
        chunks = pieces.map((p, idx) => ({
          id: `${relName}-${idx}`,
          content: p,
          source: relName,
          category: 'general',
        }));
      } else if (Array.isArray(result)) {
        // JSON / JSONL → 每条当独立 chunk（已结构化）
        chunks = result.map((doc, idx) => ({
          id: `${relName}-${idx}`,
          content: doc.content.slice(0, 1500), // 限制单条长度
          source: doc.source || relName,
          category: doc.category || 'general',
        }));
      }

      if (chunks.length === 0) continue;

      // 分批写入（每批 50 条，避免 embedding 超时）
      const BATCH_SIZE = 50;
      for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
        const batch = chunks.slice(i, i + BATCH_SIZE);
        await addChunks(batch);
      }

      totalChunks += chunks.length;
      totalFiles++;
    } catch (err) {
      console.error(`[Ingest] ${relName} 处理失败:`, err);
    }
  }

  console.log(`\n[Ingest] ✅ 完成`);
  console.log(`  文件数: ${totalFiles}`);
  console.log(`  Chunk 数: ${totalChunks}`);
}

ingest().catch(console.error);
