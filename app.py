import os
os.environ["HF_ENDPOINT"] = "https://hf-mirror.com"
os.environ["HF_HUB_DISABLE_XET"] = "1"

import json
import uuid
import logging
import asyncio
from pathlib import Path

import requests
import gradio as gr
from dotenv import load_dotenv
from asteval import Interpreter
from openai import OpenAI
from faster_whisper import WhisperModel
import edge_tts
from langchain_community.document_loaders import TextLoader
from langchain_community.vectorstores import Chroma
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_text_splitters import CharacterTextSplitter

# ==========================================
# 0. 环境变量 & 日志
# ==========================================
load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
)
log = logging.getLogger("voice-agent")

log.info("🚀 系统初始化中，请稍候...")

LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "30"))
MAX_MEMORY_TURNS = 10  # system 之外最多保留 N 轮对话
MAX_TOOL_LOOPS = 5     # 工具调用最多迭代轮次

TTS_DIR = Path("tts_out")
TTS_DIR.mkdir(exist_ok=True)

# ==========================================
# 1. 基础配置与大模型初始化（key 全部来自 .env）
# ==========================================
MODEL_CONFIGS = {
    "DeepSeek-Chat": {
        "base_url": "https://api.deepseek.com/v1",
        "api_key": os.getenv("DEEPSEEK_API_KEY", ""),
        "model_name": "deepseek-chat",
    },
    "智谱-GLM-4": {
        "base_url": "https://open.bigmodel.cn/api/paas/v4/",
        "api_key": os.getenv("ZHIPU_API_KEY", ""),
        "model_name": "glm-4",
    },
}

for name, cfg in MODEL_CONFIGS.items():
    if not cfg["api_key"]:
        log.warning(f"⚠️ 模型 {name} 未配置 API KEY，将在使用时报错")

TIANAPI_KEY = os.getenv("TIANAPI_KEY", "")

# ==========================================
# 2. 本地 ASR
# ==========================================
log.info("正在加载 ASR 模型...")
asr_model = WhisperModel(
    model_size_or_path="Systran/faster-whisper-small",
    device="cpu",
    compute_type="int8",
)

HALLUCINATION_WORDS = ["字幕by索兰娅", "字幕", "Amara", "订阅", "观看"]


def asr_process(audio_path, lang_choice="自动"):
    if not audio_path or not os.path.exists(audio_path):
        return ""
    lang_map = {"自动": None, "中文": "zh", "英文": "en"}
    language = lang_map.get(lang_choice)
    segments, _ = asr_model.transcribe(
        audio_path,
        beam_size=5,
        language=language,
        vad_filter=True,
    )
    text = "".join([s.text for s in segments]).strip()

    for word in HALLUCINATION_WORDS:
        if word in text and len(text) < 15:
            log.info(f"拦截到 Whisper 幻觉: {text}")
            return ""
    return text


# ==========================================
# 3. 极简 RAG
# ==========================================
PERSIST_DIR = "./chroma_db"
_embeddings = HuggingFaceEmbeddings(model_name="BAAI/bge-small-zh-v1.5")


def setup_rag():
    if os.path.exists(PERSIST_DIR) and os.listdir(PERSIST_DIR):
        log.info("📁 发现本地向量数据库，正在加载...")
        vectorstore = Chroma(
            persist_directory=PERSIST_DIR,
            embedding_function=_embeddings,
        )
    else:
        log.info("🛠️ 未找到本地数据库，正在创建并持久化...")
        if not os.path.exists("knowledge.txt"):
            with open("knowledge.txt", "w", encoding="utf-8") as f:
                f.write("内部规定：公司下午茶时间为每周五下午4点。WIFI密码是: AI_is_future_2026。")

        loader = TextLoader("knowledge.txt", encoding="utf-8")
        docs = CharacterTextSplitter(chunk_size=200, chunk_overlap=30).split_documents(loader.load())
        vectorstore = Chroma.from_documents(
            documents=docs,
            embedding=_embeddings,
            persist_directory=PERSIST_DIR,
        )

    return vectorstore


vectorstore = setup_rag()
retriever = vectorstore.as_retriever(search_kwargs={"k": 2})


def ingest_files(files):
    """上传文件 → 切分 → 追加进 Chroma"""
    if not files:
        return "未选择文件"
    added = 0
    for f in files:
        try:
            loader = TextLoader(f.name, encoding="utf-8")
            chunks = CharacterTextSplitter(chunk_size=200, chunk_overlap=30).split_documents(loader.load())
            vectorstore.add_documents(chunks)
            added += len(chunks)
        except Exception as e:
            log.error(f"文件 {f.name} 入库失败: {e}")
    return f"✅ 已入库 {added} 个片段"


# ==========================================
# 4. Tool Calling 工具箱
# ==========================================
_math_evaluator = Interpreter(minimal=True, use_numpy=False)


def get_weather(location):
    if not TIANAPI_KEY:
        return "【天气工具】未配置 TIANAPI_KEY，暂无法查询"
    try:
        city = location.replace("市", "").replace("县", "").replace("区", "")
        payload = {"key": TIANAPI_KEY, "city": city, "type": "1"}
        headers = {"Content-type": "application/x-www-form-urlencoded"}
        response = requests.post(
            "https://apis.tianapi.com/tianqi/index",
            data=payload,
            headers=headers,
            timeout=5,
        )
        if response.status_code != 200:
            return f"【天气工具】网络接口请求异常，状态码: {response.status_code}"
        data = response.json()
        if data.get("code") != 200:
            return f"【天气工具】查询失败，云端返回：{data.get('msg', '未知原因')}"
        res = data.get("result", {})
        return (
            f"【天气实时数据】{res.get('area', location)}当前天气{res.get('weather', '未知')}，"
            f"实时温度{res.get('real', '未知')}度，全天气温{res.get('lowest', '')}到{res.get('highest', '')}，"
            f"{res.get('wind', '')}{res.get('windspeed', '')}。贴士：{res.get('tips', '')}"
        )
    except Exception as e:
        return f"【天气工具】执行报错: {e}"


def calculator(expression):
    """用 asteval 做 AST 白名单沙箱，杜绝 eval 逃逸"""
    try:
        expression = expression.replace("×", "*").replace("÷", "/").replace("^", "**")
        result = _math_evaluator(expression)
        if _math_evaluator.error:
            errs = "; ".join(str(e.get_error()) for e in _math_evaluator.error)
            _math_evaluator.error = []
            return f"【计算器工具】表达式不合法：{errs}"
        return f"【计算器工具】{expression} 的精确结果是: {result}"
    except Exception as e:
        return f"【计算器工具】表达式无法计算: {e}"


def search_knowledge(query):
    try:
        docs = retriever.invoke(query)
        if not docs:
            return "【知识库检索结果】暂无匹配内容"
        return "【知识库检索结果】" + "\n".join([d.page_content for d in docs])
    except Exception as e:
        return f"【知识库工具】检索报错: {e}"


tools_schema = [
    {"type": "function", "function": {"name": "get_weather", "description": "查询任何城市当前的真实天气、温度和风速",
                                      "parameters": {"type": "object", "properties": {
                                          "location": {"type": "string", "description": "城市名，例如：北京、上海、Tokyo"}},
                                                     "required": ["location"]}}},
    {"type": "function", "function": {"name": "calculator", "description": "执行严格的数学公式计算，获取高精度数学结果",
                                      "parameters": {"type": "object", "properties": {
                                          "expression": {"type": "string",
                                                         "description": "纯数学表达式，如 25*4.5, sin(3.14)"}},
                                                     "required": ["expression"]}}},
    {"type": "function", "function": {"name": "search_knowledge", "description": "查询公司内部规定、密码等专有知识",
                                      "parameters": {"type": "object", "properties": {
                                          "query": {"type": "string", "description": "要搜索的关键词"}},
                                                     "required": ["query"]}}},
]

available_functions = {
    "get_weather": get_weather,
    "calculator": calculator,
    "search_knowledge": search_knowledge,
}


# ==========================================
# 5. 记忆裁剪：保留 system + 最近 N 轮
# ==========================================
def trim_memory(messages, max_turns=MAX_MEMORY_TURNS):
    if not messages:
        return messages
    system = [m for m in messages[:1] if isinstance(m, dict) and m.get("role") == "system"]
    rest = messages[len(system):]
    # 一轮 = user + assistant，两条；粗略按 2*turns 保留
    keep = rest[-(max_turns * 2 + 2):]
    return system + keep


# ==========================================
# 6. 大模型调度器（带流式、多轮工具、异常兜底）
# ==========================================
def _make_client(model_choice):
    config = MODEL_CONFIGS[model_choice]
    if not config["api_key"]:
        raise RuntimeError(f"{model_choice} 未配置 API KEY，请在 .env 中填写")
    client = OpenAI(
        api_key=config["api_key"],
        base_url=config["base_url"],
        timeout=LLM_TIMEOUT,
    )
    return client, config


SYSTEM_PROMPT = (
    "你是智能语音助手。你的规则如下：\n"
    "1. 只要涉及数学计算，**必须优先调用 calculator 工具**，绝对不要自己心算。\n"
    "2. 只要涉及天气查询，**必须优先调用 get_weather 工具**获取实时数据。\n"
    "3. 只要涉及内部规定或密码，**必须调用 search_knowledge 工具**。\n"
    "4. 允许在需要时连续调用多个工具（如先查天气再算数）。\n"
    "5. 回答必须极简、口语化，适合语音播报，**绝对不要输出任何 Markdown 或特殊符号 (*、#、等)**。"
)


def chat_stream(user_text, model_choice, memory_messages):
    """
    生成器：yield 逐步累积的文本；结束后把完整回复写入 memory。
    支持多轮 tool calling。
    """
    try:
        client, config = _make_client(model_choice)
    except Exception as e:
        yield f"报错: {e}", memory_messages
        return

    if not memory_messages or memory_messages[0].get("role") != "system":
        memory_messages.insert(0, {"role": "system", "content": SYSTEM_PROMPT})

    memory_messages.append({"role": "user", "content": user_text})

    accumulated_text = ""

    for loop_idx in range(MAX_TOOL_LOOPS):
        try:
            response = client.chat.completions.create(
                model=config["model_name"],
                messages=memory_messages,
                tools=tools_schema,
                tool_choice="auto",
                temperature=0.6,
            )
        except Exception as e:
            log.exception("LLM 调用失败")
            err = f"报错: 大模型调用失败 ({e})"
            memory_messages.append({"role": "assistant", "content": err})
            yield err, trim_memory(memory_messages)
            return

        msg = response.choices[0].message

        if msg.tool_calls:
            memory_messages.append(msg)
            for tc in msg.tool_calls:
                fn = tc.function.name
                try:
                    args = json.loads(tc.function.arguments or "{}")
                    result = available_functions[fn](**args)
                except Exception as e:
                    result = f"【{fn}】执行报错: {e}"
                log.info(f"[tool] {fn}({args}) -> {result[:80]}")
                memory_messages.append({
                    "tool_call_id": tc.id,
                    "role": "tool",
                    "name": fn,
                    "content": result,
                })
            continue  # 进入下一轮，让模型基于工具结果继续

        # 无 tool_call → 走流式最终回复
        break
    else:
        err = "报错: 工具调用超过最大轮次"
        memory_messages.append({"role": "assistant", "content": err})
        yield err, trim_memory(memory_messages)
        return

    # 最终回复用流式
    try:
        stream = client.chat.completions.create(
            model=config["model_name"],
            messages=memory_messages,
            stream=True,
        )
        for chunk in stream:
            delta = chunk.choices[0].delta.content or ""
            if delta:
                accumulated_text += delta
                yield accumulated_text, memory_messages
    except Exception as e:
        log.exception("流式回复失败")
        accumulated_text = accumulated_text or f"报错: {e}"

    memory_messages.append({"role": "assistant", "content": accumulated_text})
    yield accumulated_text, trim_memory(memory_messages)


# ==========================================
# 7. TTS 语音合成（唯一文件名，避免并发覆盖）
# ==========================================
async def async_tts(text):
    out_path = TTS_DIR / f"{uuid.uuid4().hex}.mp3"
    communicate = edge_tts.Communicate(text, "zh-CN-XiaoxiaoNeural")
    await communicate.save(str(out_path))
    return str(out_path)


# ==========================================
# 8. 主处理链路（语音 & 文本共用）
# ==========================================
def _handle_input(user_text, model_choice, history, memory_msgs):
    if not user_text:
        yield history, memory_msgs, None
        return

    history.append({"role": "user", "content": user_text})
    history.append({"role": "assistant", "content": "思考中..."})
    yield history, memory_msgs, None

    ai_text = ""
    try:
        for partial, memory_msgs in chat_stream(user_text, model_choice, memory_msgs):
            ai_text = partial
            history[-1] = {"role": "assistant", "content": ai_text}
            yield history, memory_msgs, None
    except Exception as e:
        log.exception("主链路异常")
        history[-1] = {"role": "assistant", "content": f"报错: {e}"}
        yield history, memory_msgs, None
        return

    # 全部文本就绪后合成语音
    try:
        audio_out = asyncio.run(async_tts(ai_text))
        yield history, memory_msgs, audio_out
    except Exception as e:
        log.exception("TTS 失败")
        yield history, memory_msgs, None


def process_voice(audio_path, model_choice, lang_choice, history, memory_msgs):
    if not audio_path:
        yield history, memory_msgs, None
        return
    user_text = asr_process(audio_path, lang_choice)
    if not user_text:
        yield history, memory_msgs, None
        return
    yield from _handle_input(user_text, model_choice, history, memory_msgs)


def process_text(user_text, model_choice, history, memory_msgs):
    user_text = (user_text or "").strip()
    if not user_text:
        yield history, memory_msgs, None, ""
        return
    for h, m, a in _handle_input(user_text, model_choice, history, memory_msgs):
        yield h, m, a, ""  # 最后一个空串用于清空输入框


# ==========================================
# 9. UI 层
# ==========================================
CUSTOM_CSS = """
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
@import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&display=swap');

:root {
    --brand-primary: #DC2626;
    --brand-primary-soft: #FEE2E2;
    --brand-accent: #2563EB;
    --brand-accent-soft: #DBEAFE;
    --surface: #FFFFFF;
    --surface-muted: #F8FAFC;
    --surface-elevated: #FFFFFF;
    --border: #E2E8F0;
    --border-strong: #CBD5E1;
    --text: #0F172A;
    --text-muted: #64748B;
    --text-subtle: #94A3B8;
    --radius-xl: 20px;
    --radius-lg: 16px;
    --radius-md: 12px;
    --radius-sm: 8px;
    --shadow-card: 0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.06);
    --shadow-hover: 0 12px 32px rgba(15, 23, 42, 0.10);
    --shadow-soft: 0 1px 3px rgba(15, 23, 42, 0.05);
    --space-1: 4px;
    --space-2: 8px;
    --space-3: 12px;
    --space-4: 16px;
    --space-5: 20px;
    --space-6: 24px;
    --space-8: 32px;
}

.dark {
    --surface: #0B1220;
    --surface-muted: #111827;
    --surface-elevated: #131C2E;
    --border: #1F2937;
    --border-strong: #334155;
    --text: #F8FAFC;
    --text-muted: #94A3B8;
    --text-subtle: #64748B;
    --shadow-card: 0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.35);
    --shadow-hover: 0 12px 32px rgba(0, 0, 0, 0.55);
    --shadow-soft: 0 1px 3px rgba(0, 0, 0, 0.3);
}

/* ---------- Global reset ---------- */
.gradio-container, .gradio-container * {
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
}
.gradio-container {
    max-width: 1280px !important;
    margin: 0 auto !important;
    padding: var(--space-6) var(--space-4) var(--space-8) !important;
}

/* ---------- Hero ---------- */
#app-hero {
    position: relative;
    padding: var(--space-6) var(--space-6);
    border-radius: var(--radius-xl);
    background:
        radial-gradient(1200px 300px at 100% -20%, rgba(37, 99, 235, 0.14), transparent 60%),
        radial-gradient(800px 300px at 0% 120%, rgba(220, 38, 38, 0.12), transparent 60%),
        linear-gradient(180deg, var(--surface) 0%, var(--surface-muted) 100%);
    border: 1px solid var(--border);
    margin-bottom: var(--space-5);
    overflow: hidden;
}
#app-hero .hero-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: var(--space-3);
    margin-bottom: var(--space-4);
}
.hero-eyebrow {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    padding: 5px 12px;
    border-radius: 999px;
    background: var(--brand-primary-soft);
    color: var(--brand-primary);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
}
.hero-eyebrow .dot {
    width: 6px; height: 6px; border-radius: 999px;
    background: var(--brand-primary);
    box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.6);
    animation: pulse 1.8s ease-out infinite;
}
.hero-badges { display: inline-flex; gap: 6px; flex-wrap: wrap; }
.hero-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px;
    border-radius: 999px;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--text-muted);
    font-size: 12px;
    font-weight: 500;
    box-shadow: var(--shadow-soft);
}
.hero-badge svg { width: 12px; height: 12px; color: var(--brand-accent); }
#app-hero h1 {
    font-size: 32px !important;
    font-weight: 700 !important;
    color: var(--text) !important;
    margin: 0 0 var(--space-2) !important;
    letter-spacing: -0.025em;
    line-height: 1.15;
}
#app-hero .hero-sub {
    color: var(--text-muted) !important;
    font-size: 15px !important;
    margin: 0 !important;
    line-height: 1.65;
    max-width: 780px;
}

@keyframes pulse {
    0%   { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.55); }
    70%  { box-shadow: 0 0 0 10px rgba(220, 38, 38, 0); }
    100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0); }
}

/* ---------- Panel card ---------- */
.panel-card {
    background: var(--surface) !important;
    border: 1px solid var(--border) !important;
    border-radius: var(--radius-lg) !important;
    box-shadow: var(--shadow-card) !important;
    padding: var(--space-5) !important;
    transition: box-shadow 200ms ease, border-color 200ms ease;
}
.panel-card:hover { box-shadow: var(--shadow-hover) !important; }

.panel-header {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-bottom: var(--space-4);
}
.panel-header .panel-icon {
    width: 28px; height: 28px;
    border-radius: var(--radius-sm);
    background: var(--brand-accent-soft);
    color: var(--brand-accent);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}
.panel-header .panel-icon.red { background: var(--brand-primary-soft); color: var(--brand-primary); }
.panel-header .panel-title-text {
    font-size: 14px;
    font-weight: 600;
    color: var(--text);
    letter-spacing: -0.005em;
}
.panel-header .panel-hint {
    font-size: 12px;
    color: var(--text-subtle);
    margin-left: auto;
}

/* ---------- Sidebar Tabs ---------- */
#sidebar .tab-nav {
    border-bottom: 1px solid var(--border) !important;
    padding: 0 !important;
    background: transparent !important;
    gap: 4px;
}
#sidebar .tab-nav button {
    background: transparent !important;
    color: var(--text-muted) !important;
    border: none !important;
    border-radius: 8px 8px 0 0 !important;
    padding: 10px 14px !important;
    font-size: 13px !important;
    font-weight: 500 !important;
    transition: color 150ms ease, background 150ms ease;
}
#sidebar .tab-nav button:hover { color: var(--text) !important; background: var(--surface-muted) !important; }
#sidebar .tab-nav button.selected {
    color: var(--brand-primary) !important;
    border-bottom: 2px solid var(--brand-primary) !important;
    font-weight: 600 !important;
}

/* ---------- Chatbot ---------- */
#chat-panel .chatbot,
#chat-panel .chatbot > div,
#chat-panel .chatbot .wrap {
    border: none !important;
    background: transparent !important;
}
#chat-panel .chatbot { padding: 4px !important; }

.message-row .message,
#chat-panel .message {
    border-radius: 14px !important;
    padding: 12px 16px !important;
    line-height: 1.65 !important;
    font-size: 14.5px !important;
    max-width: 82% !important;
    word-break: break-word;
    box-shadow: var(--shadow-soft) !important;
}
#chat-panel .user .message,
#chat-panel .message.user {
    background: linear-gradient(135deg, #2563EB 0%, #3B82F6 100%) !important;
    color: #fff !important;
    border: none !important;
}
#chat-panel .bot .message,
#chat-panel .message.bot {
    background: var(--surface-muted) !important;
    color: var(--text) !important;
    border: 1px solid var(--border) !important;
}

/* ---------- Empty state chips ---------- */
#suggestion-chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-3);
    padding: 0 4px;
}
.chip-btn button {
    background: var(--surface) !important;
    color: var(--text-muted) !important;
    border: 1px solid var(--border) !important;
    border-radius: 999px !important;
    padding: 6px 14px !important;
    font-size: 13px !important;
    font-weight: 500 !important;
    box-shadow: none !important;
    transition: all 160ms ease !important;
}
.chip-btn button:hover {
    color: var(--brand-accent) !important;
    border-color: var(--brand-accent) !important;
    background: var(--brand-accent-soft) !important;
    transform: translateY(-1px);
}

/* ---------- Composer bar ---------- */
#composer {
    background: var(--surface) !important;
    border: 1px solid var(--border) !important;
    border-radius: var(--radius-lg) !important;
    padding: var(--space-3) !important;
    margin-top: var(--space-3) !important;
    box-shadow: var(--shadow-soft) !important;
    transition: border-color 200ms ease, box-shadow 200ms ease;
}
#composer:focus-within {
    border-color: var(--brand-accent) !important;
    box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.10), var(--shadow-soft) !important;
}
#composer .textbox, #composer .textbox textarea {
    background: transparent !important;
    border: none !important;
    box-shadow: none !important;
    resize: none !important;
    font-size: 15px !important;
    color: var(--text) !important;
}
#composer .textbox textarea::placeholder { color: var(--text-subtle) !important; }

.icon-btn button {
    background: var(--surface-muted) !important;
    color: var(--text-muted) !important;
    border: 1px solid var(--border) !important;
    border-radius: 10px !important;
    min-width: 40px !important;
    height: 40px !important;
    padding: 0 !important;
    transition: all 160ms ease !important;
}
.icon-btn button:hover {
    color: var(--brand-primary) !important;
    border-color: var(--brand-primary) !important;
    background: var(--brand-primary-soft) !important;
}

.send-btn button {
    background: linear-gradient(135deg, #DC2626 0%, #EF4444 100%) !important;
    color: #fff !important;
    border: none !important;
    border-radius: 10px !important;
    font-weight: 600 !important;
    height: 40px !important;
    padding: 0 20px !important;
    transition: transform 150ms ease, box-shadow 200ms ease !important;
}
.send-btn button:hover {
    transform: translateY(-1px);
    box-shadow: 0 8px 20px rgba(220, 38, 38, 0.28) !important;
}

/* ---------- Audio outputs ---------- */
#voice-panel .wrap { gap: var(--space-3) !important; }

/* ---------- Feature grid ---------- */
#feature-grid { margin-top: var(--space-6); }
.feature-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    padding: var(--space-4) var(--space-4);
    height: 100%;
    transition: transform 180ms ease, box-shadow 200ms ease, border-color 200ms ease;
}
.feature-card:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-hover);
    border-color: var(--brand-accent-soft);
}
.feature-icon {
    width: 38px; height: 38px;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-bottom: var(--space-3);
    background: var(--brand-accent-soft);
    color: var(--brand-accent);
}
.feature-icon.red   { background: var(--brand-primary-soft); color: var(--brand-primary); }
.feature-card h4 {
    margin: 0 0 var(--space-1);
    font-size: 15px;
    font-weight: 600;
    color: var(--text);
    letter-spacing: -0.005em;
}
.feature-card p {
    margin: 0;
    color: var(--text-muted);
    font-size: 13px;
    line-height: 1.6;
}

/* ---------- Footer ---------- */
#app-footer {
    text-align: center;
    color: var(--text-subtle);
    font-size: 12px;
    margin-top: var(--space-8);
    padding-top: var(--space-4);
    border-top: 1px solid var(--border);
    font-family: 'JetBrains Mono', 'SF Mono', monospace !important;
    letter-spacing: 0.02em;
}

/* ---------- Responsive ---------- */
@media (max-width: 960px) {
    #app-hero h1 { font-size: 24px !important; }
    #app-hero .hero-sub { font-size: 14px !important; }
    .gradio-container { padding: var(--space-4) var(--space-3) var(--space-6) !important; }
    .panel-card { padding: var(--space-4) !important; }
}

/* ---------- A11y ---------- */
@media (prefers-reduced-motion: reduce) {
    #app-hero .hero-eyebrow .dot { animation: none; }
    * { transition: none !important; }
}
:focus-visible {
    outline: 2px solid var(--brand-accent) !important;
    outline-offset: 2px !important;
    border-radius: 6px;
}
"""


def render_hero(model_name: str, lang_name: str) -> str:
    return f"""
<div id="app-hero">
  <div class="hero-top">
    <span class="hero-eyebrow"><span class="dot"></span> LIVE · 全链路语音智能体</span>
    <div class="hero-badges">
      <span class="hero-badge">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a10 10 0 1 0 10 10"/><path d="M12 6v6l4 2"/></svg>
        模型 · {model_name}
      </span>
      <span class="hero-badge">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20"/><path d="M12 2a15 15 0 0 0 0 20"/></svg>
        识别 · {lang_name}
      </span>
    </div>
  </div>
  <h1>纯净版 AI 语音助手</h1>
  <p class="hero-sub">说一句话或打一行字，即可完成天气查询、数学计算、知识检索与自然对话。本地 Whisper 语音识别、RAG 知识库、Tool Calling 与 Edge-TTS 语音合成全部内嵌，支持流式回复与多轮工具调用。</p>
</div>
"""


FEATURE_HTML = """
<div id="feature-grid">
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;">
    <div class="feature-card">
      <div class="feature-icon red">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>
      </div>
      <h4>本地 ASR</h4>
      <p>Faster-Whisper CPU 模式，隐私零上传，附带幻觉词过滤与多语言切换。</p>
    </div>
    <div class="feature-card">
      <div class="feature-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
      </div>
      <h4>Tool Calling</h4>
      <p>天气 · 计算器 · 内部知识库三大工具，支持多轮链式调用与自动路由。</p>
    </div>
    <div class="feature-card">
      <div class="feature-icon">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
      </div>
      <h4>RAG 检索</h4>
      <p>Chroma 持久化向量库 + BGE 中文 Embedding，支持自定义文件上传扩展。</p>
    </div>
    <div class="feature-card">
      <div class="feature-icon red">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
      </div>
      <h4>Edge-TTS</h4>
      <p>晓晓中文音色，UUID 命名并发安全，说完即听、零冲突。</p>
    </div>
  </div>
</div>
"""

SUGGESTIONS = [
    "帮我查一下北京今天的天气",
    "25 × 48 等于多少？",
    "公司的 WiFi 密码是什么？",
    "用一句话解释 RAG",
]

GRADIO_THEME = gr.themes.Soft(
    primary_hue="red",
    secondary_hue="blue",
    neutral_hue="slate",
    font=[gr.themes.GoogleFont("Inter"), "sans-serif"],
)


def _panel_header(title: str, icon_svg: str, hint: str = "", red: bool = False) -> str:
    color_cls = "red" if red else ""
    hint_html = f'<span class="panel-hint">{hint}</span>' if hint else ""
    return (
        f'<div class="panel-header">'
        f'<span class="panel-icon {color_cls}">{icon_svg}</span>'
        f'<span class="panel-title-text">{title}</span>{hint_html}'
        f'</div>'
    )


ICON_SETTINGS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
ICON_MIC = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/></svg>'
ICON_BOOK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>'
ICON_CHAT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
ICON_TRASH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>'


with gr.Blocks(title="全能语音 AI Agent") as demo:
    memory_state = gr.State([])
    hero = gr.HTML(render_hero("DeepSeek-Chat", "自动"))

    with gr.Row(equal_height=False):
        # ============ 左侧：控制台（Tabs 收纳）============
        with gr.Column(scale=1, min_width=300, elem_id="sidebar"):
            with gr.Group(elem_classes="panel-card"):
                with gr.Tabs():
                    with gr.Tab("会话设置"):
                        gr.HTML(_panel_header("模型与识别", ICON_SETTINGS))
                        model_dd = gr.Dropdown(
                            choices=list(MODEL_CONFIGS.keys()),
                            value="DeepSeek-Chat",
                            label="模型底座",
                        )
                        lang_dd = gr.Dropdown(
                            choices=["自动", "中文", "英文"],
                            value="自动",
                            label="语音识别语言",
                        )
                        clear_btn = gr.Button(
                            "🗑  清空对话与记忆",
                            elem_classes="chip-btn",
                        )

                    with gr.Tab("语音输入"):
                        gr.HTML(_panel_header("语音收发", ICON_MIC, red=True))
                        with gr.Column(elem_id="voice-panel"):
                            audio_in = gr.Audio(
                                sources=["microphone"],
                                type="filepath",
                                label="按下录音，松开自动识别",
                            )
                            audio_out = gr.Audio(
                                label="AI 语音回复",
                                autoplay=True,
                            )

                    with gr.Tab("知识库"):
                        gr.HTML(_panel_header("扩展 RAG", ICON_BOOK, hint="txt / md"))
                        kb_upload = gr.File(
                            label="上传后自动切分入库",
                            file_count="multiple",
                            file_types=[".txt", ".md"],
                        )
                        kb_status = gr.Markdown("_尚未导入新文件_")

        # ============ 右侧：对话主区 ============
        with gr.Column(scale=2, min_width=440, elem_id="chat-panel"):
            with gr.Group(elem_classes="panel-card"):
                gr.HTML(_panel_header("对话历史", ICON_CHAT, hint="流式回复 · 支持工具链"))
                chatbot = gr.Chatbot(
                    label=None,
                    show_label=False,
                    height=540,
                    avatar_images=(None, None),
                    placeholder=(
                        "<div style='text-align:center;padding:40px 20px;color:var(--text-muted);'>"
                        "<div style='font-size:44px;margin-bottom:12px;'>💬</div>"
                        "<div style='font-size:15px;font-weight:600;color:var(--text);margin-bottom:6px;'>开启一段对话</div>"
                        "<div style='font-size:13px;line-height:1.6;'>试试点下方的建议 · 或用麦克风说一句话</div>"
                        "</div>"
                    ),
                )

                with gr.Row(elem_id="suggestion-chips"):
                    chip_btns = [
                        gr.Button(s, elem_classes="chip-btn", size="sm")
                        for s in SUGGESTIONS
                    ]

            # Composer bar
            with gr.Group(elem_id="composer"):
                with gr.Row():
                    text_in = gr.Textbox(
                        placeholder="输入消息 · 回车发送，Shift+Enter 换行",
                        show_label=False,
                        scale=8,
                        lines=1,
                        max_lines=4,
                        container=False,
                        autofocus=True,
                    )
                    send_btn = gr.Button("发送", elem_classes="send-btn", scale=1, min_width=88)

    gr.HTML(FEATURE_HTML)
    gr.HTML('<div id="app-footer">Powered by Whisper · LangChain · DeepSeek / GLM-4 · Edge-TTS</div>')

    # ============ 事件绑定 ============
    def _update_hero(model, lang):
        return render_hero(model, lang)

    model_dd.change(_update_hero, inputs=[model_dd, lang_dd], outputs=[hero])
    lang_dd.change(_update_hero, inputs=[model_dd, lang_dd], outputs=[hero])

    audio_in.stop_recording(
        process_voice,
        inputs=[audio_in, model_dd, lang_dd, chatbot, memory_state],
        outputs=[chatbot, memory_state, audio_out],
    )

    send_btn.click(
        process_text,
        inputs=[text_in, model_dd, chatbot, memory_state],
        outputs=[chatbot, memory_state, audio_out, text_in],
    )
    text_in.submit(
        process_text,
        inputs=[text_in, model_dd, chatbot, memory_state],
        outputs=[chatbot, memory_state, audio_out, text_in],
    )

    # 建议 chip 点击 = 塞进输入框 + 发送
    for btn, phrase in zip(chip_btns, SUGGESTIONS):
        btn.click(
            lambda p=phrase: p,
            inputs=None,
            outputs=[text_in],
        ).then(
            process_text,
            inputs=[text_in, model_dd, chatbot, memory_state],
            outputs=[chatbot, memory_state, audio_out, text_in],
        )

    kb_upload.upload(ingest_files, inputs=[kb_upload], outputs=[kb_status])
    clear_btn.click(lambda: ([], [], None), None, [chatbot, memory_state, audio_out])

if __name__ == "__main__":
    log.info("✅ 初始化完毕！")
    demo.launch(
        server_name="0.0.0.0",
        server_port=7860,
        theme=GRADIO_THEME,
        css=CUSTOM_CSS,
    )
