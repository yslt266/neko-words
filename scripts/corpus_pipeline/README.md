# Neko Words 语料与词库处理管线

本目录负责将开源英语词典、例句库、分级词表与双语长文统一清洗、分词、短语识别并打包为前端 `IndexedDB` 可直接导入的标准化数据包（输出至 `data/dist/`）。

## 目录结构

- `fetch_sources.py`：下载开源基础语料（ECDICT、CEFR 分级表、Tatoeba 中英例句），存入 `data/raw/`。
- `build_corpus.py`：合并种子库（`data/seed/`）与已下载的开源原始数据（`data/raw/`），完成词形还原、短语/搭配匹配、文章难度分布计算与完整性校验，输出至 `data/dist/`。

## 快速运行

### 1. 仅用内置 B1–C1 精选种子库生成可验证数据包（无需联网，秒级完成）
```powershell
python scripts/corpus_pipeline/build_corpus.py
```

### 2. 下载开源全量/中量语料并融合构建
```powershell
python scripts/corpus_pipeline/fetch_sources.py --ecdict --cefr
python scripts/corpus_pipeline/build_corpus.py --max-ecdict 25000
```

## 输出产物（`data/dist/`）
- `lexicon.json`：词条 + 短语动词 + 固定搭配 + 词形变化映射表
- `examples.json`：多语境双语例句库
- `articles.json`：预分词、带短语分组与星雾双语对照的 B1–C1 分级长文
- `neko_lines.json`：猫娘离线伴读、夸夸与防偷看抓包台词包
- `manifest.json`：数据包统计指标与开源版权署名清单
