#!/usr/bin/env python3
"""
从中文维基百科批量抓取医学条目（CC BY-SA 协议，可商用）
"""
import json
import time
import urllib.parse
import urllib.request
import os
import sys

# 输出目录
OUT_DIR = os.path.join(os.path.dirname(__file__), "wiki")
os.makedirs(OUT_DIR, exist_ok=True)

# 医学条目列表：疾病、症状、检查、药物、解剖、营养
TOPICS = [
    # 心血管
    "高血压", "低血压", "冠心病", "心肌梗死", "心律失常", "心力衰竭", "动脉粥样硬化",
    "心绞痛", "心房颤动", "高血脂", "高胆固醇血症", "深静脉血栓",
    # 内分泌代谢
    "糖尿病", "1型糖尿病", "2型糖尿病", "妊娠糖尿病", "甲状腺功能亢进症",
    "甲状腺功能减退症", "甲状腺结节", "痛风", "高尿酸血症", "骨质疏松症", "肥胖症",
    # 消化
    "胃炎", "胃溃疡", "胃食管反流病", "幽门螺杆菌", "肝炎", "乙型肝炎", "丙型肝炎",
    "脂肪肝", "肝硬化", "胆结石", "胰腺炎", "便秘", "腹泻", "肠易激综合征",
    # 呼吸
    "感冒", "流行性感冒", "肺炎", "支气管炎", "哮喘", "慢性阻塞性肺病",
    "肺结核", "鼻炎", "鼻窦炎", "咽炎", "扁桃体炎", "睡眠呼吸暂停",
    # 泌尿
    "尿路感染", "肾结石", "肾炎", "慢性肾脏病", "前列腺增生", "前列腺炎",
    # 神经
    "头痛", "偏头痛", "失眠", "焦虑症", "抑郁症", "阿尔茨海默病", "帕金森病",
    "中风", "癫痫", "三叉神经痛", "面神经麻痹",
    # 骨科
    "颈椎病", "腰椎间盘突出", "肩周炎", "骨折", "类风湿性关节炎", "骨关节炎",
    # 妇科
    "月经", "痛经", "多囊卵巢综合征", "子宫肌瘤", "宫颈炎", "更年期", "妊娠",
    # 眼科耳鼻喉
    "近视", "白内障", "青光眼", "干眼症", "结膜炎", "中耳炎", "耳鸣",
    # 皮肤
    "湿疹", "荨麻疹", "痤疮", "银屑病", "白癜风", "带状疱疹",
    # 血液
    "贫血", "缺铁性贫血", "白血病", "血小板减少症",
    # 营养与维生素
    "维生素A", "维生素B12", "维生素C", "维生素D", "维生素E", "叶酸", "铁",
    "钙", "锌", "镁", "膳食纤维", "蛋白质", "胆固醇", "甘油三酯",
    # 检查指标
    "血常规", "尿常规", "肝功能检查", "肾功能", "血脂", "血糖", "糖化血红蛋白",
    "心电图", "B超", "CT扫描", "核磁共振成像",
    # 健康概念
    "体重指数", "代谢综合征", "免疫系统", "睡眠", "运动", "戒烟",
    # 中医
    "中医", "针灸", "中药",
    # 急救
    "心肺复苏", "海姆立克急救法",
    # 传染病
    "艾滋病", "性传播感染", "新型冠状病毒病",
    # 药物分类
    "抗生素", "止痛药", "降压药", "降糖药", "他汀类药物",
]

UA = "Mozilla/5.0 (HealthAI-KB-Bot; for AI competition; CC BY-SA compliant)"


def fetch_page(title: str) -> dict | None:
    """通过 MediaWiki API 抓取条目正文（mobile-sections 端点更干净）"""
    encoded = urllib.parse.quote(title)
    url = f"https://zh.wikipedia.org/w/api.php?action=query&format=json&prop=extracts&explaintext=1&titles={encoded}&redirects=1"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        pages = data.get("query", {}).get("pages", {})
        for _, page in pages.items():
            if "extract" in page and page["extract"]:
                return {
                    "title": page.get("title", title),
                    "content": page["extract"],
                    "source": f"wikipedia:{page.get('title', title)}",
                    "url": f"https://zh.wikipedia.org/wiki/{urllib.parse.quote(page.get('title', title))}",
                    "license": "CC BY-SA 4.0",
                }
    except Exception as e:
        print(f"  ✗ {title}: {e}")
    return None


def main():
    success = 0
    fail = 0
    total_chars = 0

    for i, topic in enumerate(TOPICS, 1):
        out_file = os.path.join(OUT_DIR, f"{topic}.json")
        if os.path.exists(out_file):
            success += 1
            continue

        print(f"[{i}/{len(TOPICS)}] {topic}...", end=" ", flush=True)
        page = fetch_page(topic)
        if page and len(page["content"]) > 200:
            with open(out_file, "w", encoding="utf-8") as f:
                json.dump(page, f, ensure_ascii=False, indent=2)
            print(f"✓ ({len(page['content'])} chars)")
            success += 1
            total_chars += len(page["content"])
        else:
            print("✗")
            fail += 1

        time.sleep(0.3)  # 友好爬取，避免被限流

    print(f"\n完成: {success} 成功, {fail} 失败, 共 {total_chars:,} 字符")


if __name__ == "__main__":
    main()
