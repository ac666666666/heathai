# Health AI · 智能体检报告解读

> 人工智能应用大赛 · 智能医疗与健康赛道作品脚手架
> 技术栈：React 18 + Vite + TypeScript + Node.js + LangGraph + DeepSeek + LanceDB

## 📦 项目结构

```
health-ai/
├── apps/
│   ├── web/                    # 前端 (React + Vite + Tailwind)
│   │   └── src/
│   │       ├── api/            # 与后端交互
│   │       ├── components/     # 通用组件
│   │       ├── pages/          # 页面 (报告解读 / 健康问答)
│   │       └── utils/          # SSE 解析等
│   └── agent/                  # 后端 Agent (Express + LangGraph)
│       └── src/
│           ├── graph/          # LangGraph 工作流定义
│           ├── nodes/          # 各个图节点（提取/分级/检索/生成）
│           ├── rag/            # 向量库 + ingest 脚本
│           ├── llm/            # DeepSeek + Embedding 客户端
│           └── routes/         # Express 路由
├── packages/shared/            # 前后端共享类型
└── knowledge-base/
    ├── raw/                    # 原始医学资料 (PDF/MD)
    └── processed/              # 切片产物
```

## 🚀 快速开始

### 1. 安装依赖

```bash
cd health-ai
pnpm install
```

> 国内推荐使用 `pnpm config set registry https://registry.npmmirror.com`

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env，把 DEEPSEEK_API_KEY 替换成你的 key
```

也可以在 `apps/agent/` 下单独建 `.env`。

### 3. （可选）灌入知识库

```bash
# 把医学资料放到 knowledge-base/raw/ 后运行
pnpm ingest
```

> 默认使用本地 `Xenova/bge-small-zh-v1.5` 做 embedding，首次运行会自动下载模型（~100MB）。
> 已自带几份示例资料（高血压/血脂/尿酸），可以直接 ingest 看效果。

### 4. 启动开发服务

```bash
pnpm dev
# 前端  http://localhost:5173
# Agent http://localhost:3001
```

或分别启动：

```bash
pnpm dev:agent   # 后端
pnpm dev:web     # 前端
```

## 🧩 核心数据流

```
[前端上传 PDF]
      ↓
[POST /api/analyze]   ──→  multer 接收文件
      ↓
[pdf-parse 提取文本]
      ↓
[LangGraph 工作流]
   ├─ extractIndicators   提取指标
   ├─ classifyRisk        风险分级
   ├─ retrieveKB          向量检索
   └─ generate            DeepSeek 生成解读
      ↓
[SSE 流式返回] ──→ 前端实时渲染各阶段
```

## 🔌 API 接口

| 路径 | 方法 | 说明 |
|---|---|---|
| `/api/health` | GET | 健康检查 |
| `/api/analyze` | POST | 体检报告解读，支持 PDF 上传或 JSON `{text}`，SSE 返回 |
| `/api/chat` | POST | 健康问答，Body: `{messages, useRAG}`，SSE 返回 |

## 🛠️ 待你完善

- [ ] 替换/扩充知识库素材（推荐：人卫社教材、临床指南）
- [ ] 完善 `nodes/extractIndicators.ts` 中的指标提取规则（建议改为 LLM Function Calling）
- [ ] 增加更多页面（用药提醒、健康趋势）
- [ ] 加入用户登录与历史报告保存
- [ ] 录制演示视频（3-5 分钟）

## ⚠️ 免责

本项目仅作为大赛作品的健康助手 Demo，不提供任何医疗诊断、处方或治疗建议。
