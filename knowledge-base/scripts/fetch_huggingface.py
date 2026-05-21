#!/usr/bin/env python3
"""
HuggingFace 医学数据集下载器（在你本地跑，沙箱环境内存不够）

数据集介绍：
- Huatuo-26M: 中文医学问答，26M 条，涵盖百科/医患对话/考试题
- ChatMed: 50 万条中文医患对话
- DISC-Med-SFT: 47 万条医学指令微调数据
- ShenNong-TCM: 11 万条中医药数据
- CMB: 中文医学考试 26 万题

用法：
  pip install datasets
  python3 fetch_huggingface.py [dataset_name]

可选参数: huatuo / chatmed / disc / cmb / shennong / all
"""
import os
import sys
import json

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "raw", "huatuo")
os.makedirs(OUT_DIR, exist_ok=True)

DATASETS = {
    "huatuo": {
        "id": "FreedomIntelligence/huatuo_encyclopedia_qa",
        "split": "train",
        "fields": ("questions", "answers"),
        "limit": 5000,
    },
    "chatmed": {
        "id": "michaelwzhu/ChatMed_Consult_Dataset",
        "split": "train",
        "fields": ("query", "response"),
        "limit": 5000,
    },
    "cmb": {
        "id": "FreedomIntelligence/CMB",
        "split": "exam",
        "fields": ("question", "answer"),
        "limit": 3000,
    },
    "shennong": {
        "id": "michaelwzhu/ShenNong_TCM_Dataset",
        "split": "train",
        "fields": ("query", "response"),
        "limit": 3000,
    },
}


def download_one(name: str):
    try:
        from datasets import load_dataset
    except ImportError:
        print("请先安装：pip install datasets")
        sys.exit(1)

    cfg = DATASETS[name]
    print(f"\n=== 下载 {name}: {cfg['id']} ===")
    try:
        ds = load_dataset(cfg["id"], split=cfg["split"], streaming=True)
    except Exception as e:
        print(f"下载失败: {e}")
        return

    out_file = os.path.join(OUT_DIR, f"{name}.jsonl")
    count = 0
    with open(out_file, "w", encoding="utf-8") as f:
        for item in ds:
            q_field, a_field = cfg["fields"]
            q = item.get(q_field, "")
            a = item.get(a_field, "")
            if isinstance(q, list):
                q = q[0] if q else ""
            if isinstance(a, list):
                a = a[0] if a else ""
            if not q or not a:
                continue
            record = {
                "title": str(q)[:100],
                "content": f"问：{q}\n答：{a}",
                "source": f"huggingface:{cfg['id']}",
                "category": name,
            }
            f.write(json.dumps(record, ensure_ascii=False) + "\n")
            count += 1
            if count >= cfg["limit"]:
                break
            if count % 500 == 0:
                print(f"  已下载 {count} 条...")
    print(f"完成 {name}: {count} 条 → {out_file}")


def main():
    target = sys.argv[1] if len(sys.argv) > 1 else "all"
    if target == "all":
        for name in DATASETS:
            download_one(name)
    elif target in DATASETS:
        download_one(target)
    else:
        print(f"可用数据集: {list(DATASETS.keys())} 或 'all'")


if __name__ == "__main__":
    main()
