# 素材收集、创作与准备进度清单（Asset & Preparation Checklist）

> 状态标记：`[ ]` 待办 · `[/]` 进行中 · `[x]` 已完成

---

## 阶段一：设计定稿与文档规范
- [x] 确定核心游戏定位（React/TS Web 跨端、B1–C1 泛读共读养成、离线+多模型 API）
- [x] 确定猫娘人设（爱探险与看书的 Gemini 猫娘）与双画风策略（立绘 + 像素小猫娘）
- [x] 确定中英对照“星雾防偷看”正负反馈玩法
- [x] 完成开源猫娘音源与 TTS 版权调研，确立双轨语音策略
- [x] 产出 GDD、角色美术规范、数据架构文档（`docs/01`–`04`）

---

## 阶段二：美术与角色视觉资产（双画风）

### P0（MVP 必备）
- [x] **Gemini 猫娘渐变紫概念图与切图（立绘风）**：按 `ai-gijinka-art-world/characters/gemini.md` 更新为蓝紫粉渐变配色（`assets/concept/gemi_anime_purple_concept.jpg`），并切分 4 套透明立绘入库 `public/portraits/`
- [x] **Gemini 猫娘渐变紫像素动作表与切图（`48×48` 风格）**：重绘渐变紫 2×3 动作表（`assets/concept/gemi_pixel_purple_concept.jpg`），并切分 6 张透明像素贴图入库 `public/sprites/`
- [x] **可玩 MVP 原型（React + TS + Vite + Tailwind + Dexie + ts-fsrs）**：跑通探险星图、星雾防偷看长文阅读器、多语境查词与搭配抽屉、FSRS 回捞、星空书房与 Gemini/OpenAI-Compatible 多模型设置
- [ ] **立绘补充表情差分（+4 张）**：待生图额度恢复后补齐歪头好奇、鼓腮叉腰、困倦打盹、温柔鼓励 4 套全新渐变紫立绘
- [ ] **核心背景图（2 张）**：双子星空书房（日间暖光 / 夜间星海）
- [ ] **探险星图与关键 UI 小图标**：星雾纹理、猫爪偷看印记、金/银/铜探险宝箱、星砂、猫娘望远镜图标

### P1（体验完善）
- [ ] 探险区域主题插图（科技穹顶、古典庄园、人文港湾、奇幻林海）
- [ ] 星空书房可摆放像素小家具（10–15 件：望远镜、书堆、软垫、热可可、猫爬架等）
- [ ] 猫娘换装立绘/像素配件（2–3 套，如雨夜侦探装、冬日毛衣书虫装）

---

## 阶段三：语料与词库数据资产

### P0（MVP 必备）
- [x] **语料加工与校验管线（`scripts/corpus_pipeline/`）**：已实现 `fetch_sources.py` 与 `build_corpus.py`，支持 ECDICT + CEFR 合并、Tatoeba 例句抽取、词形还原、短语动词与可分离习语（如 `take ... for granted`）自动识别、双语完整度校验与前端自动同步
- [x] **开源词典与 CEFR 分级扩库**：已完成 `ECDICT`（MIT）+ `CEFR-J / Octanove`（CC BY-SA 4.0）合并，入库 **15,032 词条**（含 B1–C1 核心 12,196 词 + A1–A2 基础全覆盖，中英双解 + 音标 + 词形表）
- [x] **多语境例句库扩充**：已从 `Tatoeba EN-ZH`（CC BY 2.0 FR）筛选并索引 **5,445 条双语例句**（覆盖 3,692 个 B1–C1 词条 + 26 条精选习语/短语动词多场景例句）
- [x] **首批 B1–C1 双语长文与猫娘离线台词包**：已扩充至 **12 篇以 B 级为主力的防偷看双语长文**（3 B1 + 7 B2 + 2 C1，共 2,215 词），每篇配齐 3 道客观检验题（36 题）与 AI 互译加分题（12 题），前端 `IndexedDB` 自动增量同步
- [x] **游戏设计与玩法详细概括文档**：已产出 [05-game-overview-and-mechanics-summary.md](./05-game-overview-and-mechanics-summary.md) 供审阅改进
- [x] **MCP 美术追加交接**：已将庆祝立绘（`celebration.png`）、星空书房背景（`starry_study_bg.png`）与 16 件书房道具贴图规格通过 `antigravity-codex-bridge`（消息 `#3`）交接给 Codex/GPT
- [ ] **搭配与短语库深度扩充**：后续从 `Kaikki / Wiktionary JSON` 批量抽取 2,000–3,000+ 高频短语动词与固定搭配，并将书库扩充至 30 篇以上

### P1（语料扩充）
- [ ] 扩展至 100+ 篇覆盖 5 大探险区域的双语长文
- [ ] 支持用户导入 `.txt` / `.md` / `.epub` 自动分词与在线一键补全隐藏译文

---

## 阶段四：音频与语音资产

### P0（MVP 必备）
- [ ] 英语朗读：集成浏览器 `Web Speech API`（立即可用，支持美音/英音与语速调节）
- [ ] 猫娘角色语音脚本清单：整理 40–60 句高频猫娘台词（含抓包、夸夸、问候），预留 `audioKey` 映射

### P1（音频升级）
- [ ] 用 `Kokoro-82M` 或 `Edge TTS` 批量预生成内置长文与核心例句的标准 MP3/OGG 音频
- [ ] 用 `Gemini TTS`（风格导演提示词）批量预生成猫娘角色语音包
- [ ] 收集并裁剪 CC0 轻柔 Lo-fi BGM（2–3 首）与交互音效（翻书、星雾、抓包、猫爪盖章、开宝箱）

---

## 版权与开源合规清单（必须遵守）
1. **ECDICT**：MIT 协议，在应用“关于/鸣谢”页保留原作者与协议声明。
2. **Kaikki / Wiktionary & Simple Wikipedia**：CC BY-SA 协议，必须在鸣谢页署名并标明来源与协议链接。
3. **Tatoeba**：CC BY 2.0 FR 协议，保留每条/整体例句来源署名。
4. **Project Gutenberg / Standard Ebooks**：仅使用明确处于公共领域的文本，遵循 Standard Ebooks 的公版/CC0 规范。
5. **音源合规**：不打包任何未经授权的商业动漫角色克隆模型；若使用 VOICEVOX 角色短音效，须在鸣谢页严格按该角色《利用规约》署名。
