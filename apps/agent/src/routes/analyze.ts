import { Router } from 'express';
import multer from 'multer';
import { buildReportGraph } from '../graph/reportGraph.js';

export const analyzeRouter = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

/**
 * POST /api/analyze
 * 支持两种入参：
 *   1. multipart/form-data 上传 PDF 文件 (字段名 file)
 *   2. application/json { text: "..." }
 *
 * 流式 SSE 返回各阶段进度
 */
analyzeRouter.post('/', upload.single('file'), async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (event: string, data: any) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    let rawText = '';

    if (req.file) {
      send('progress', { step: 'parse', message: '📄 正在解析 PDF...' });
      const pdfParse = (await import('pdf-parse')).default;
      const result = await pdfParse(req.file.buffer);
      rawText = result.text;
    } else if (req.body?.text) {
      rawText = req.body.text;
    } else {
      send('error', { message: '请上传 PDF 文件或提供 text 字段' });
      return res.end();
    }

    send('progress', { step: 'extract', message: '🔍 提取体检指标...' });
    const graph = buildReportGraph();

    // 用 stream 模式逐步推送各节点输出
    const stream = await graph.stream({ rawText });

    for await (const chunk of stream) {
      const [nodeName] = Object.keys(chunk);
      const nodeOutput = chunk[nodeName];

      if (nodeName === 'extractIndicators') {
        send('indicators', { indicators: nodeOutput.indicators, abnormal: nodeOutput.abnormalIndicators });
        send('progress', { step: 'risk', message: '⚖️ 风险分级中...' });
      } else if (nodeName === 'classifyRisk') {
        send('risk', { level: nodeOutput.riskLevel });
        send('progress', { step: 'retrieve', message: '📚 检索医学知识库...' });
      } else if (nodeName === 'retrieveKB') {
        send('retrieval', { count: nodeOutput.retrievedDocs?.length || 0 });
        send('progress', { step: 'generate', message: '🤖 AI 解读中...' });
      } else if (nodeName === 'generate') {
        send('answer', { content: nodeOutput.finalAnswer });
      }
    }

    send('done', { ok: true });
    res.end();
  } catch (err: any) {
    console.error('[analyze] error', err);
    send('error', { message: err.message });
    res.end();
  }
});
