# Neko Words · 星语猫旅

与热爱探险和看书的渐变紫发 Gemini 猫娘 **Gemi** 一起，通过**二语习得（SLA）泛读 + 语境查词 + FSRS 间隔复习 + 星空书房养成**系统学习英语单词与地道表达。

> **隐私与离线优先**：所有内置词典、例句、长文与进度均运行在本地浏览器（IndexedDB）。项目仓库本身**不包含任何个人存档、配置或 API Key**，开箱即用；你也可随时在「模型设置」中一键清空本地进度或个人配置。

---

## 核心特色

- **二语习得驱动的长文泛读**：内置 12 篇以 B1+/B2 为主力的双语分级长文（涵盖科技科普、心理认知、文化漫游与文学故事），支持按难度与题材双轴筛选，并支持导入自定义英语文本自动分词。
- **星雾防偷看机制**：中文译文默认隐藏在星雾之下（每篇 1 次免费望远镜额度，长按 1.1s 揭晓）；零偷看纯英通读可累积连胜倍率、解锁星砂里程碑与金宝箱；偷看会被像素小 Gemi 抓包并盖上猫爪印，相关生词自动记入优先复习手账。
- **初见猜词 + 客观阅读检验 + AI 互译加分题**：首次点击重点词触发上下文猜词（猜中 +15 星砂、猜错零惩罚）；篇末配备 3 道客观理解题（单选/判断/选词填空）检验阅读质量；接入 API 后额外解锁高难度「中英互译加分题」与 AI 评分点评。
- **自由探讨 & 真实羁绊好感度**：支持离线完整游玩，也可接入 **Google Gemini** 或任意 **OpenAI 兼容接口**（DeepSeek、OpenRouter、本地 Ollama 等）开启语境精讲与自由聊天；好感度由 AI 根据玩家真实思考与表达动态评定。
- **双画风视觉 + 可视化星空书房**：内置 5 套渐变紫发猫娘二次元立绘、6 套像素小猫娘贴图、星空书房场景与 16 件可收集摆放的书房道具与图鉴，并配备 Web Audio 交互音效与可调速（`0.55x–0.95x`）自然英语朗读。

---

## 快速启动

### 方式一：Windows 一键启动（推荐）
直接双击项目根目录的 [`start-neko-words.bat`](./start-neko-words.bat)，脚本会自动检查 Node.js、安装依赖并打开 `http://localhost:5173`。

### 方式二：命令行启动
```bash
npm install
npm run dev
```

构建生产版本：
```bash
npm run build
```

---

## 语料重建（可选）

运行时所需的 `lexicon.json`（15,032 词条）、`examples.json`（5,444 条双语例句）与 `articles.json`（12 篇双语长文）已预构建在 `public/data/` 中，克隆后无需重新抓取即可运行。如需自行扩展或重建语料库：

```bash
python scripts/corpus_pipeline/fetch_sources.py
python scripts/corpus_pipeline/build_corpus.py
```

---

## 文档目录

- [`docs/01-game-design-document.md`](./docs/01-game-design-document.md) — 游戏核心设计与二语习得映射
- [`docs/02-character-and-art-bible.md`](./docs/02-character-and-art-bible.md) — Gemi 角色设定、双画风规范与语音方案
- [`docs/03-data-and-corpus-architecture.md`](./docs/03-data-and-corpus-architecture.md) — 数据模型、语料管线与多模型适配架构
- [`docs/04-asset-and-preparation-checklist.md`](./docs/04-asset-and-preparation-checklist.md) — 素材与开发清单
- [`docs/05-game-overview-and-mechanics-summary.md`](./docs/05-game-overview-and-mechanics-summary.md) — v0.2 完整玩法与系统设计总览

---

## 开源数据与版权鸣谢

- **ECDICT**（MIT License）— 基础英汉释义、音标与词形变化表
- **CEFR-J & Octanove Vocabulary Profile**（CC BY-SA 4.0）— A1–C2 CEFR 难度分级
- **Tatoeba EN-ZH**（CC BY 2.0 FR）— 多语境双语例句库
- **Public Domain Literature** — 公版文学改编素材
