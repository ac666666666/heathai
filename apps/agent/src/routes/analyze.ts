import { Router } from 'express';
import multer from 'multer';
import { buildReportGraph } from '../graph/reportGraph.js';
import { ocrImage } from '../llm/vision.js';

export const analyzeRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const VALID_TYPES = ['blood_routine', 'biochemistry', 'urinalysis', 'imaging'];

/**
 * POST /api/analyze
 * 支持入参：
 *   1. multipart/form-data 上传 PDF 或图片 (字段名 file)
 *   2. application/json { text: "...", reportType?: "..." }
 *
 * 流式 SSE 返回各阶段进度
 */
analyzeRouter.post('/', upload.single('file'), async (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const send = (event: string, data: Record<string, any>) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    let rawText = '';

    if (req.file) {
      const mime = req.file.mimetype;

      if (mime === 'application/pdf') {
        send('progress', { step: 'parse', message: '正在解析 PDF...' });
        const pdfParse = (await import('pdf-parse')).default;
        const result = await pdfParse(req.file.buffer);
        rawText = result.text;
      } else if (mime.startsWith('image/')) {
        send('progress', { step: 'parse', message: '正在识别图片中的文字...' });
        rawText = await ocrImage(req.file.buffer, mime);
      } else {
        send('error', { message: '不支持的文件格式，请上传 PDF 或图片 (JPG/PNG/WebP)' });
        return res.end();
      }

      if (!rawText.trim()) {
        send('error', { message: '未能从文件中提取到文字内容，请确保文件清晰可读' });
        return res.end();
      }
    } else if (req.body?.text) {
      rawText = req.body.text;
    } else {
      send('error', { message: '请上传 PDF/图片文件或提供文字内容' });
      return res.end();
    }

    // Accept reportType override from frontend
    const overrideType = req.body?.reportType;
    const initialState: Record<string, any> = { rawText };
    if (overrideType && VALID_TYPES.includes(overrideType)) {
      initialState.reportType = overrideType;
    }

    // Accept user profile (gender / ageGroup) from frontend
    const validGender = ['male', 'female', 'unknown'];
    const validAge = ['child', 'adult', 'elderly', 'unknown'];
    const gender = validGender.includes(req.body?.gender) ? req.body.gender : 'unknown';
    const ageGroup = validAge.includes(req.body?.ageGroup) ? req.body.ageGroup : 'unknown';
    initialState.profile = { gender, ageGroup };

    const graph = buildReportGraph();
    const stream = await graph.stream(initialState);

    for await (const chunk of stream) {
      const nodeName = Object.keys(chunk)[0];
      const nodeOutput = chunk[nodeName];

      if (nodeName === 'detectReportType') {
        send('reportType', { reportType: nodeOutput.reportType });
        send('progress', { step: 'detect', message: '已识别报告类型' });
      } else if (nodeName === 'extractIndicators') {
        send('indicators', {
          indicators: nodeOutput.indicators || [],
          abnormalIndicators: nodeOutput.abnormalIndicators || [],
        });
        send('progress', { step: 'extract', message: '提取指标完成' });
      } else if (nodeName === 'classifyRisk') {
        send('risk', { level: nodeOutput.riskLevel });
        send('progress', { step: 'risk', message: '风险分级完成' });
      } else if (nodeName === 'retrieveKB') {
        send('retrieval', { count: (nodeOutput.retrievedDocs || []).length });
        send('progress', { step: 'retrieve', message: '检索知识库完成' });
      } else if (nodeName === 'generate') {
        send('answer', { content: nodeOutput.finalAnswer || '' });
        send('progress', { step: 'generate', message: 'AI 解读完成' });
      }
    }

    send('done', { ok: true });
  } catch (err: any) {
    console.error('[analyze] error', err);
    send('error', { message: err.message || '分析失败' });
  } finally {
    res.end();
  }
});
