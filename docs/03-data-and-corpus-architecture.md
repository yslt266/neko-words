# 数据模型、语料管线与多模型架构规范（Data & Tech Architecture）

---

## 1. 核心数据 Schema（TypeScript 契约）

所有离线核心数据在构建期由 Python 管线预处理为结构化 JSON / SQLite 分片，在 Web 端首次启动时导入 `IndexedDB (Dexie.js)`，保证毫秒级查词与离线流畅体验。

### 1.1 词条与语块（`Lexeme`）
不仅支持单词，还原生将**短语动词（Phrasal Verbs）**、**固定搭配（Collocations）**与**习语（Idioms）**作为一等公民词条。

```typescript
export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type LexemeKind = 'word' | 'phrasal_verb' | 'collocation' | 'idiom';

export interface LexemeSense {
  pos: string;                 // n. / v. / adj. / phr.
  zh: string;                  // 精炼中文释义
  en?: string;                 // 简明英英释义（防母语依赖辅助提示）
  register?: 'formal' | 'neutral' | 'informal' | 'literary' | 'slang';
  notes?: string;              // 用法辨析或常见陷阱
}

export interface Lexeme {
  id: string;                  // 规范化主键，如 "take_for_granted" / "resilient"
  headword: string;            // 原形展示，如 "take ... for granted" / "resilient"
  lemma: string;               // 小写归并键，便于查词匹配
  kind: LexemeKind;
  phoneticUs?: string;         // 美音音标
  phoneticUk?: string;         // 英音音标
  cefr: CefrLevel;
  cocaRank?: number;           // 词频排名（越小越常用）
  tags: string[];              // ['ielts', 'gre', 'oxford5000', 'spoken']
  inflections: string[];       // 词形变化：['resilience', 'resiliently'] 或不规则动词形态
  senses: LexemeSense[];
  collocations: string[];      // 关联高频搭配，如 ["highly resilient", "resilient economy"]
  exampleIds: string[];        // 关联的 3-8 条多语境例句 ID
}
```

### 1.2 多语境例句（`ExampleSentence`）
```typescript
export interface ExampleSentence {
  id: string;
  en: string;                  // 英文原句
  zh: string;                  // 自然中文译文（默认星雾隐藏，点按查看）
  cefr: CefrLevel;
  contextTag: 'daily' | 'news' | 'academic' | 'fiction' | 'tech' | 'dialogue';
  source: string;              // 'tatoeba' | 'cefr-sp' | 'curated' | 'ai-verified'
  lexemeIds: string[];         // 本句覆盖的目标词/搭配 ID
  audioUrl?: string;           // 预生成标准朗读音频路径（可选）
}
```

### 1.3 分级双语长文（`ReadingArticle`）
支持**段落级中英对照**与**星雾防偷看状态追踪**。

```typescript
export interface ArticleToken {
  surface: string;             // 原文表面文本，如 "took"
  lemma?: string;              // 词形还原键，如 "take"
  lexemeId?: string;           // 命中的词典 ID（若属于某个短语则关联短语 ID）
  phraseGroupId?: string;      // 多词短语组标识，如 "come to terms with"
  isWord: boolean;             // 区分词汇与标点/空白
}

export interface ArticleParagraph {
  index: number;
  en: string;                  // 英文原文段落
  zh: string;                  // 对应中文译文（默认星雾封印）
  grammarHint?: string;        // 一级无惩罚提示（长难句意群切分/英文提示，不剧透中文）
  tokens?: ArticleToken[];     // 预分词结果（导入自定义文章时前端轻量生成）
  keyLexemeIds: string[];      // 本段重点 B1–C1 词汇与搭配
}

export interface ReadingArticle {
  id: string;
  titleEn: string;
  titleZh: string;
  regionId: string;            // 探险世界所属区域，如 "tech_dome" / "classic_manor"
  cefr: CefrLevel;
  wordCount: number;
  estimatedMinutes: number;
  topics: string[];            // ['science', 'psychology', 'short-story']
  sourceType: 'builtin_cc' | 'builtin_pd' | 'builtin_original' | 'user_import' | 'ai_generated';
  licenseNote?: string;        // 署名/许可信息（CC BY-SA / Public Domain）
  nekoIntro: string;           // 猫娘开篇探险导读台词
  paragraphs: ArticleParagraph[];
  uniqueLexemeIds: string[];   // 全文去重词条集合，用于快速计算玩家已知词覆盖率
}
```

### 1.4 玩家记忆状态与防偷看记录（`UserWordState` & `ArticleReadRecord`）
```typescript
import type { Card as FsrsCard } from 'ts-fsrs';

export type MasteryStage = 'new' | 'encountered' | 'learning' | 'familiar' | 'mastered';

export interface UserWordState {
  lexemeId: string;
  stage: MasteryStage;
  fsrs: FsrsCard;              // ts-fsrs 标准卡片状态（due, stability, difficulty 等）
  exposureCount: number;       // 在长文/例句中累计自然遇见次数
  lookupCount: number;         // 玩家主动点击查词次数
  inNekoNotebook: boolean;     // 是否被猫娘记进“偷看小本本”优先复习
  savedContexts: {
    articleId: string;
    paragraphIndex: number;
    sentence: string;
    savedAt: number;
  }[];
  updatedAt: number;
}

export interface ArticleReadRecord {
  articleId: string;
  status: 'unread' | 'in_progress' | 'completed_clean' | 'completed_peeked' | 'bilingual_guided';
  freePeekAllowance: number;   // 本篇“猫娘特许望远镜”豁免次数（默认 1）
  peekedParagraphs: number[];  // 被揭开星雾的段落索引（对应显示小猫爪印）
  pawPrintCleared: boolean;    // 是否通过二次纯英重读擦除了爪印
  chestTierEarned: 'none' | 'bronze' | 'silver' | 'gold';
  readSeconds: number;
  completedAt?: number;
}
```

---

## 2. 离线语料加工管线架构（`scripts/corpus_pipeline/`）

为了让前端完全轻量、无需在浏览器里跑重型 NLP 模型，我们在本地用 Python 建立一条**可复现、分步骤的数据构建管线**：

```text
[开源原始数据 downloads/]
  ├─ ECDICT (ecdict.csv)
  ├─ Kaikki Wiktionary JSONL (短语动词/习语/搭配/英英释义)
  ├─ CEFR-J / Words-CEFR-Dataset (A1–C2 映射)
  ├─ Tatoeba (en-zh 句对)
  └─ 长文素材源 (Simple Wikipedia / VOA / Standard Ebooks / 原创 B1–C1 文章)
          │
          ▼  (Python 清洗与构建脚本)
  1. build_lexicon.py   → 合并词典+搭配+词形表，筛选 B1–C1 核心及高频基础词
  2. build_examples.py  → 清洗 Tatoeba（长度/标点/自然度过滤），建立词条→例句倒排索引
  3. build_articles.py  → 英文分段、词形还原、短语匹配、CEFR 难度与覆盖率标注、补齐双语对照
  4. validate_bundle.py → 校验引用完整性、缺失译文、许可署名与包体大小
          │
          ▼
[前端静态数据包 data/dist/]
  ├─ lexicon.json       (核心词典与搭配包)
  ├─ examples.json      (精选多语境例句包)
  ├─ articles.json      (首批分级双语长文包)
  └─ manifest.json      (版本号、统计数据与开源署名清单)
```

---

## 3. 多模型 AI 适配层设计（Gemini + 兼容其他模型）

为避免绑定单一供应商，所有 AI 功能均通过统一的 `LLMService` 抽象调用，配置持久化在本地（API Key 仅存于用户本地浏览器/客户端，不上传第三方服务器）。

```typescript
export type LLMProviderType = 'gemini' | 'openai_compatible';

export interface LLMProviderConfig {
  id: string;
  name: string;                // 如 "Gemini 2.5 Flash" / "DeepSeek-V3" / "Local Ollama"
  type: LLMProviderType;
  baseUrl?: string;            // OpenAI 兼容端点，如 https://api.deepseek.com/v1 或 http://localhost:11434/v1
  apiKey: string;
  model: string;
  temperature?: number;
  enabled: boolean;
}

export interface LLMTaskPrompts {
  explainInContext: (wordOrPhrase: string, sentence: string, cefr: CefrLevel) => Promise<ContextExplanation>;
  analyzeLongSentence: (sentence: string) => Promise<SentenceBreakdown>;
  nekoCompanionChat: (context: NekoChatContext) => Promise<string>;
  generateGradedArticle: (targetLexemes: string[], cefr: CefrLevel, topic: string) => Promise<ReadingArticle>;
}
```

### AI 调用的 4 项硬性工程约束
1. **严格结果缓存**：同一个段落的长难句拆解、同一句的语境解释均缓存在 IndexedDB 中，二次点开零 Token 消耗。
2. **结构化 JSON 输出校验**：对生成文章、语法拆解强制使用 Schema / JSON 模式并做容错解析，防止模型输出跑偏破坏界面。
3. **猫娘人设 Prompt 解耦**：教学解析（精准克制）与猫娘吐槽（萌系口吻）分字段输出，避免“卖萌盖过知识点”。
4. **无缝离线降级**：未配置 API Key 或网络断开时，UI 自动隐藏/灰显仅在线功能，核心查词、例句、长文阅读、防偷看互动与 FSRS 复习 **100% 正常工作**。
