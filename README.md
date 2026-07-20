# 智能语音助手 Agent 系统

> 一个基于 **Faster-Whisper + LLM Function Calling + Chroma RAG + Edge-TTS** 的本地化语音 Agent，具备**多轮记忆**与**动态工具路由**能力。前端使用 Gradio 一键启动，纯 CPU 即可跑通全链路。

---

## 目录

- [一、项目简介](#一项目简介)
- [二、运行环境](#二运行环境)
- [三、快速开始](#三快速开始)
- [四、目录结构](#四目录结构)
- [五、核心模块（9 大能力）](#五核心模块9-大能力)
- [六、系统架构图解](#六系统架构图解)
- [七、实验步骤（代码对标拆解）](#七实验步骤代码对标拆解)
- [八、测试用例](#八测试用例)
- [九、常见问题 FAQ](#九常见问题-faq)
- [十、License 与致谢](#十license-与致谢)

---

## 一、项目简介

本项目旨在打造一个**具备多轮对话记忆与动态工具路由能力的全能语音 AI Agent**，突破单一文本交互的限制。整个链路支持 Windows / Linux / macOS 三端运行，无需 GPU、无需复杂 CUDA 环境。

### 全链路处理流程

```text
用户点击麦克风输入语音
    ↓
[ASR 识别] Faster-Whisper 精准转录文本（并触发底层幻觉词拦截机制）
    ↓
[Agent 调度] 大模型充当"大脑"，结合多轮 Memory 进行意图研判
    ↓
    ├── 意图 A：查询天气 → [Function Calling] 调用天行数据 API
    ├── 意图 B：数学计算 → [Function Calling] 调用本地安全 eval 隔离沙箱
    ├── 意图 C：内部信息 → [RAG 检索] 查询本地 Chroma 知识库
    └── 意图 D：日常闲聊 → 直接生成回答
    ↓
[LLM 生成] 整合工具返回的数据，输出高度精炼、适合播报的口语化文本
    ↓
[TTS 合成] Edge-TTS 异步并发转化为自然人声
    ↓
Gradio 前端界面实时流式展示对话记录并自动播报语音
```

### 亮点

- **纯 CPU 运行**：Faster-Whisper 使用 `device="cpu", compute_type="int8"`，免除 CUDA 依赖。
- **双底座热切换**：前端下拉框即可在 **DeepSeek-Chat** 与 **智谱 GLM-4** 间无缝切换。
- **幻觉词拦截**：短句 + 特征词二次校验，避免 "字幕by索兰娅"、"Amara" 等空录音幻觉触发 LLM。
- **安全沙箱**：计算器使用 [asteval](https://github.com/lmfit/asteval) 隔离执行数学表达式，屏蔽 `__import__` / `os` / `open` 等危险调用。
- **本地知识库**：Chroma + BGE-Small-zh-v1.5 持久化在 `./chroma_db`，可离线检索公司规定、WIFI 密码等私有数据。
- **口语化输出**：System Prompt 强制禁用 Markdown，避免 TTS 把 `*` / `#` 读成"星号井号"。

---

## 二、运行环境

| 项目         | 要求                                                                              |
| ------------ | --------------------------------------------------------------------------------- |
| 操作系统     | Windows 11 / Linux / macOS                                                        |
| Python       | 3.10 及以上                                                                       |
| 内存         | 建议 16 GB 及以上（ASR 模型加载后约占用 2–4 GB）                                  |
| 硬盘         | 至少 3 GB 空闲（模型 + 向量库）                                                   |
| 网络         | 需能访问 Edge-TTS、DeepSeek / 智谱开放平台、天行数据 API 与 HuggingFace 镜像       |
| GPU（可选）  | 无需 GPU；如需加速可自行修改 `device="cuda", compute_type="float16"`              |

---

## 三、快速开始

### 1. 克隆并创建虚拟环境

```bash
git clone <your-repo-url> voice-agent
cd voice-agent

python -m venv .venv
source .venv/bin/activate         # macOS / Linux
# .venv\Scripts\activate          # Windows PowerShell
```

### 2. 安装依赖

```bash
pip install -r requirements.txt
```

`requirements.txt` 内容：

```text
gradio>=4.44.0
openai>=1.40.0
requests>=2.31.0
faster-whisper>=1.0.3
edge-tts>=6.1.12
langchain>=0.3.0
langchain-community>=0.3.0
langchain-huggingface>=0.1.0
langchain-text-splitters>=0.3.0
chromadb>=0.5.0
sentence-transformers>=3.0.0
python-dotenv>=1.0.1
asteval>=1.0.5
```

### 3. 配置密钥（`.env`）

复制模板并填入真实密钥（`.env` 已被 `.gitignore` 忽略，不会泄露）：

```bash
cp .env.example .env
```

```dotenv
# 大模型密钥（二选一或都填）
DEEPSEEK_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
ZHIPU_API_KEY=xxxxxxxx.xxxxxxxxxxxxxxxx

# 天行数据（天气 API 必填）
TIANAPI_KEY=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# 可选：请求超时（秒）
LLM_TIMEOUT=30
```

> 密钥申请入口：
> - DeepSeek：<https://platform.deepseek.com/>
> - 智谱 GLM：<https://open.bigmodel.cn/>
> - 天行数据（天气）：<https://www.tianapi.com/>

### 4. 一键启动

```bash
python app.py
```

看到终端提示 `✅ 初始化完毕！` 后，浏览器打开 `http://127.0.0.1:7860` 即可开始使用。

---

## 四、目录结构

```text
voice-agent/
├── app.py                 # 主入口：ASR + Agent + TTS + Gradio UI 全链路
├── requirements.txt       # 依赖清单
├── .env                   # 本地密钥（不入库）
├── .env.example           # 密钥模板
├── .gitignore             # 忽略 .env / chroma_db / tts_out / *.log 等
├── knowledge.txt          # RAG 初始知识库（首次启动自动生成）
├── chroma_db/             # Chroma 向量库持久化目录（自动生成）
├── tts_out/               # Edge-TTS 输出的 mp3 缓存
├── output.mp3             # 最近一次合成的语音文件
└── app.log                # 运行日志
```

---

## 五、核心模块（9 大能力）

| 模块名称             | 核心技术实现                     | 模块作用说明                                                          |
| -------------------- | -------------------------------- | --------------------------------------------------------------------- |
| **ASR**              | `faster-whisper`                 | 极速本地语音识别，集成防幻觉过滤逻辑                                  |
| **TTS**              | `edge-tts`                       | 微软原生高质量语音合成，支持异步并发（asyncio）                       |
| **Agent**            | 纯提示词驱动 + 工具描述树        | 通过强 System Prompt 规范调度逻辑，引导大模型按规则行动               |
| **RAG**              | `Chroma` + `BGE-Small-zh-v1.5`   | 轻量化本地持久化向量库，支持专有知识（如 WIFI 密码 / 公司规定）检索   |
| **LLM**              | OpenAI 官方 SDK 规范             | 系统中枢大脑，负责意图理解与最终话术生成                              |
| **Function Calling** | JSON 结构化工具描述              | 预置 `get_weather` / `calculator` / `search_knowledge` 三大核心工具   |
| **Memory**           | `gr.State()` 上下文队列          | 维护用户与助手的对话历史，支持多轮指代关系                            |
| **Gradio**           | `Blocks` + `Chatbot` 组件        | 可视化、分栏式的现代 Web UI，规避新版 Gradio 的字典格式报错坑位       |
| **API 切换**         | 下拉框参数映射                   | 前端界面无缝热切换 **DeepSeek-Chat** 与 **智谱 GLM-4** 双引擎底座     |

---

## 六、系统架构图解

系统架构分为 **3 张图** 拆解：静态分层结构、动态数据链路、Agent 决策逻辑。

### 图一：系统模块总览（分层架构）

```mermaid
graph TB
    subgraph WEB["🖥️ 交互展示层 (Gradio)"]
        UI_AUDIO_IN["🎤 语音输入 (Audio)"]
        UI_MODEL_SW["🔄 模型切换下拉框"]
        UI_CHAT["💬 历史对话 (Chatbot)"]
        UI_AUDIO_OUT["🔊 语音播报 (Audio Autoplay)"]
    end

    subgraph CORE["⚙️ 核心调度层 (app.py)"]
        AGENT["🧠 chat_with_agent()<br/>大模型中枢调度器"]
        PROCESSOR["🔄 process_voice()<br/>全链路拼装与异常处理"]
        MEMORY["🧠 gr.State()<br/>上下文记忆列表"]
    end

    subgraph TOOLS["🛠️ 功能模块层"]
        ASR["ASR 引擎<br/>faster_whisper (CPU int8)"]
        TTS["TTS 引擎<br/>edge_tts (异步并发)"]
        FUNC_W["天气查询<br/>get_weather()"]
        FUNC_C["安全计算器<br/>calculator()"]
        RAG["知识库检索<br/>search_knowledge()"]
    end

    subgraph DATA["💾 数据持久层"]
        CHROMA[("ChromaDB<br/>本地向量数据库")]
        BGE[("BGE-Small-zh<br/>嵌入模型")]
    end

    subgraph EXT["🌐 外部 API 层"]
        LLM_API["DeepSeek / 智谱 GLM-4<br/>(OpenAI SDK 标准接口)"]
        WEATHER_API["天行数据 API<br/>(实时天气接口)"]
    end

    WEB --> CORE
    PROCESSOR --> ASR
    PROCESSOR --> TTS
    PROCESSOR --> AGENT
    AGENT <--> MEMORY

    AGENT --> FUNC_W
    AGENT --> FUNC_C
    AGENT --> RAG

    RAG --> CHROMA
    RAG --> BGE

    AGENT <--> LLM_API
    FUNC_W <--> WEATHER_API

    style WEB fill:#dbeafe,stroke:#2563eb,stroke-width:2px
    style CORE fill:#fff7ed,stroke:#ea580c,stroke-width:2px
    style TOOLS fill:#dcfce7,stroke:#16a34a,stroke-width:2px
    style DATA fill:#ffe4e6,stroke:#e11d48,stroke-width:2px
    style EXT fill:#f3e8ff,stroke:#9333ea,stroke-width:2px
```

> **设计亮点**
> - **解耦设计**：前端交互与核心业务完全分离，`process_voice()` 负责串联上下游。
> - **双底座热切换**：前端 `UI_MODEL_SW` 传入字典 Key，动态切换 `LLM_API` 的地址与密钥。

### 图二：语音处理主链路（数据流）

```mermaid
flowchart LR
    A([🎤 用户录音]) -->|WAV/MP3 文件| B["ASR 识别<br/>(去除短句幻觉)"]
    B -->|用户文本| C["注入上下文<br/>(Memory + System Prompt)"]
    C --> D{"大模型请求<br/>(带 Tools 描述)"}

    D -->|判断需调用工具| E["执行对应函数<br/>获取环境/知识数据"]
    E -->|将结果追加至对话| D

    D -->|无需工具/工具已执行| F["生成最终文本回复"]
    F -->|纯文本| G["TTS 异步生成<br/>(保存为 mp3)"]

    F --> H["更新 Gradio 界面<br/>(Chatbot 气泡)"]
    G --> I([🔊 自动播放回复])

    style B fill:#10b981,color:#fff
    style D fill:#6366f1,color:#fff
    style G fill:#f59e0b,color:#fff
    style H fill:#3b82f6,color:#fff
    style I fill:#3b82f6,color:#fff
```

> **设计亮点**
> - 遇到 ASR 幻觉（如仅录到噪音生成"字幕by索兰娅"）时，直接丢弃、不触发 LLM，节省 Token。
> - 大模型被强制要求"绝对不要输出 Markdown"，确保 TTS 读出的语音自然、无杂音符号。

### 图三：Agent Tool Calling 决策流

```mermaid
flowchart TB
    START["收到用户提问<br/>(已拼装历史消息)"] --> LLM_THINK["🤖 LLM 进行意图分析<br/>结合 tools_schema"]

    LLM_THINK --> HAS_TOOL{返回报文包含<br/>tool_calls?}

    HAS_TOOL -->|No: 闲聊/常识| DIRECT_REPLY["直接生成文本回复"]

    HAS_TOOL -->|Yes: 触发工具机制| PARSE_TOOL["解析工具名与参数<br/>(JSON Loads)"]

    PARSE_TOOL --> T_W{"name == 'get_weather'?"}
    PARSE_TOOL --> T_C{"name == 'calculator'?"}
    PARSE_TOOL --> T_R{"name == 'search_knowledge'?"}

    T_W -->|Yes| RUN_W["发起 requests 请求<br/>调用天行数据"]
    T_C -->|Yes| RUN_C["asteval 沙箱<br/>执行数学计算"]
    T_R -->|Yes| RUN_R["调用 Chroma 检索器<br/>返回 Top-2 本地知识"]

    RUN_W --> GATHER["拼接：<br/>role='tool', name=xxx, content=结果"]
    RUN_C --> GATHER
    RUN_R --> GATHER

    GATHER --> LLM_SUMMARY["🤖 LLM 二次思考<br/>(根据工具返回结果总结回答)"]
    LLM_SUMMARY --> DIRECT_REPLY

    DIRECT_REPLY --> END["返回最终文本并存入 Memory"]

    style LLM_THINK fill:#8b5cf6,color:#fff
    style LLM_SUMMARY fill:#8b5cf6,color:#fff
    style GATHER fill:#fb923c,color:#fff
    style PARSE_TOOL fill:#fb923c,color:#fff
```

> **设计亮点**
> - **规范工具字典**：`available_functions` 字典将字符串方法名动态映射到 Python 函数。
> - **完整闭环**：Tool Call 触发后，函数返回值会以 `role: "tool"` 消息再次送回大模型，由 LLM 用自然语音口吻做二次总结。

---

## 七、实验步骤（代码对标拆解）

### 第一步：环境配置与依赖安装

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

### 第二步：大模型基座双引擎配置

系统采用双模型热切换设计，便于对比不同 LLM 的性能与工具调用准确率。在 `app.py` 顶部：

```python
MODEL_CONFIGS = {
    "DeepSeek-Chat": {
        "base_url": "https://api.deepseek.com/v1",
        "api_key": os.getenv("DEEPSEEK_API_KEY"),
        "model_name": "deepseek-chat",
    },
    "智谱-GLM-4": {
        "base_url": "https://open.bigmodel.cn/api/paas/v4/",
        "api_key": os.getenv("ZHIPU_API_KEY"),
        "model_name": "glm-4",
    },
}
```

### 第三步：本地 ASR 语音识别模块

- **纯 CPU 运行**：`WhisperModel("base", device="cpu", compute_type="int8")`。
- **幻觉词过滤**：识别结果极短且命中 `["字幕", "索兰娅", "Amara", "谢谢观看", ...]` 特征词时直接丢弃，不进入 LLM。

### 第四步：极简 RAG 知识库搭建（Chroma 本地持久化）

1. **初始化路径**：`persist_directory = "./chroma_db"`，嵌入模型 `BAAI/bge-small-zh-v1.5`。
2. **建库与持久化**：首次启动若不存在则从 `knowledge.txt` 载入，使用 `CharacterTextSplitter(chunk_size=200, chunk_overlap=30)` 切块，显式 `vectorstore.persist()`。
3. **检索器**：`retriever = vectorstore.as_retriever(search_kwargs={"k": 2})`。

`knowledge.txt` 默认内容：

```text
内部规定：公司下午茶时间为每周五下午4点。WIFI密码是: AI_is_future_2026。
```

### 第五步：Function Calling 工具箱

| 函数                        | 作用                                                                          |
| --------------------------- | ----------------------------------------------------------------------------- |
| `get_weather(location)`     | 清洗输入的"市 / 区"后缀，POST 请求天行数据 API，返回口语化天气播报文本        |
| `calculator(expression)`    | 使用 `asteval` 沙箱执行数学表达式，禁用内置函数，仅放行 `math` 库             |
| `search_knowledge(query)`   | 调用 Chroma 检索器，返回 Top-2 本地知识片段                                   |

工具通过 `tools_schema` 声明 JSON Schema，通过 `available_functions` 字典映射到实际 Python 函数。

### 第六步：原生大模型 Agent 调度器（核心大脑）

`chat_with_agent()` 承担意图研判、多轮上下文维护、工具链路闭环：

1. **注入系统提示词**：在 `memory_messages` 头部插入强指令 —— 遇数学必调计算器、遇天气必调 API、回答口语化、**禁止输出 Markdown**。
2. **首次请求**：携带 `tools_schema` 发起对话（`tool_choice="auto"`）。
3. **工具闭环**：若返回 `tool_calls`，解析函数名与参数 → 调用本地函数 → 结果封装为 `role="tool"` 消息 → 二次请求让大模型总结。

### 第七步：TTS 异步语音合成

```python
async def async_tts(text, out_path="output.mp3"):
    communicate = edge_tts.Communicate(text, "zh-CN-XiaoxiaoNeural")
    await communicate.save(out_path)
    return out_path
```

### 第八步：前端总线拼装（`gr.Blocks`）

- 左侧栏：模型切换 `Dropdown`、录音组件 `Audio(sources=["microphone"])`、清空记忆按钮。
- 右侧栏：对话历史展示区 `Chatbot(type="messages")`。
- 事件绑定：`audio_in.stop_recording` → `process_voice`，录音结束自动触发推理。
- **Gradio 4.x 适配**：消息必须使用字典格式 `{"role": "user", "content": text}`。

### 第九步：启动与全链路测试

```bash
python app.py
```

终端出现 `✅ 初始化完毕！` 后打开浏览器地址即可。

---

## 八、测试用例

| 用例                | 用户语音              | 预期路由                             | 校验点                                   |
| ------------------- | --------------------- | ------------------------------------ | ---------------------------------------- |
| 外部 API 路由       | "北京今天天气"         | `get_weather("北京")`                | 命中天行数据 API，非模型盲答             |
| 沙箱计算工具        | "125 乘以 3.14"        | `calculator("125*3.14")`             | 返回精确数值 `392.5`                     |
| 本地 RAG 检索       | "公司下午茶几点开始"   | `search_knowledge(...)`              | 命中 Chroma 知识库，播报"每周五下午 4 点" |
| 多轮指代            | 紧接测试一说"那上海呢" | `get_weather("上海")`                | Memory 关联生效，无需再次说"天气"        |
| 幻觉词拦截          | 静音 3 秒后停止录音    | 直接丢弃，不进 LLM                   | 日志不产生 tool_calls                    |

---

## 九、常见问题 FAQ

**Q1：启动时提示 `ModuleNotFoundError: No module named 'xxx'`？**
A：确认已激活虚拟环境并执行 `pip install -r requirements.txt`。若在企业内网，可指定镜像：
```bash
pip install -r requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple
```

**Q2：首次启动很慢？**
A：首次运行会下载 Faster-Whisper 模型（约 140 MB）与 BGE 嵌入模型（约 100 MB），请耐心等待。可通过设置 `HF_ENDPOINT=https://hf-mirror.com` 使用镜像加速。

**Q3：Edge-TTS 报 `NoAudioReceived`？**
A：多为网络问题，尝试重试或切换 VPN。也可以将 `Communicate(text, "zh-CN-XiaoxiaoNeural")` 中的语音替换为 `zh-CN-YunxiNeural` 等其他音色。

**Q4：天气工具返回"查询失败"？**
A：检查 `.env` 中 `TIANAPI_KEY` 是否有效，天行数据免费版每日限额 100 次。

**Q5：智谱 API 返回 401？**
A：智谱密钥格式为 `xxxxxxx.xxxxxxxx`，注意中间的 `.` 是必须的，且要开通 `glm-4` 模型权限。

**Q6：想切换到 GPU 加速？**
A：修改 `WhisperModel(...)` 初始化参数为 `device="cuda", compute_type="float16"`，并额外安装 CUDA 版 PyTorch。

**Q7：想更新本地知识库？**
A：直接编辑 `knowledge.txt`，删除 `chroma_db/` 目录后重启，即可重新建库；或在代码中调用 `vectorstore.add_texts([...])` 增量入库。

---

## 十、License 与致谢

- License：本项目仅用于课程实验与学习交流，未附带任何商业授权。
- 致谢：
  - [faster-whisper](https://github.com/SYSTRAN/faster-whisper)
  - [edge-tts](https://github.com/rany2/edge-tts)
  - [langchain](https://github.com/langchain-ai/langchain) & [chromadb](https://github.com/chroma-core/chroma)
  - [BAAI/bge-small-zh-v1.5](https://huggingface.co/BAAI/bge-small-zh-v1.5)
  - [Gradio](https://github.com/gradio-app/gradio)
  - [DeepSeek](https://platform.deepseek.com/) · [智谱 AI](https://open.bigmodel.cn/) · [天行数据](https://www.tianapi.com/)

> 如有 Bug 或改进建议，欢迎提 Issue / PR。祝你玩得开心 🎉
