import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { analyzeRouter } from './routes/analyze.js';
import { chatRouter } from './routes/chat.js';
import { healthRouter } from './routes/health.js';

const app = express();
const PORT = Number(process.env.AGENT_PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/health', healthRouter);
app.use('/api/analyze', analyzeRouter);
app.use('/api/chat', chatRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[ERROR]', err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`🤖 Agent server running at http://localhost:${PORT}`);
  console.log(`   - POST /api/analyze   解读体检报告`);
  console.log(`   - POST /api/chat      健康问答（流式）`);
  console.log(`   - GET  /api/health    健康检查`);
});
