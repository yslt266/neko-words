import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Compass, Flame, Plus, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { CATEGORY_META, REGION_META } from '../data/campCatalog';
import { buildCustomArticle } from '../services/tokenizer';
import { sfx } from '../services/sfx';
import type { ArticleCategory, CefrLevel } from '../types';

const CEFR_BADGE: Record<string, string> = {
  B1: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30',
  B2: 'bg-violet-500/25 text-violet-200 border-violet-400/40',
  C1: 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/40',
};

export const AtlasView: React.FC = () => {
  const { articles, readRecords, userWords, lexicon, openArticle, addCustomArticle } = useGameStore();
  const [filterCefr, setFilterCefr] = useState<'ALL' | 'B1' | 'B2' | 'C1'>('ALL');
  const [filterCat, setFilterCat] = useState<'ALL' | ArticleCategory>('ALL');
  const [showImport, setShowImport] = useState(false);

  const [impTitleEn, setImpTitleEn] = useState('');
  const [impTitleZh, setImpTitleZh] = useState('');
  const [impCefr, setImpCefr] = useState<CefrLevel>('B2');
  const [impEn, setImpEn] = useState('');
  const [impZh, setImpZh] = useState('');

  const filtered = useMemo(
    () =>
      articles.filter((a) => {
        const matchCefr = filterCefr === 'ALL' || a.cefr === filterCefr;
        const cat: ArticleCategory = a.category ?? (a.sourceType === 'user_import' ? 'custom' : 'culture');
        const matchCat = filterCat === 'ALL' || cat === filterCat;
        return matchCefr && matchCat;
      }),
    [articles, filterCefr, filterCat],
  );

  const calcCoverage = (uniqueIds: string[]) => {
    if (uniqueIds.length === 0) return { pct: 97, dueCount: 0 };
    let known = 0;
    let dueCount = 0;
    for (const id of uniqueIds) {
      const uw = userWords[id];
      if (uw && (uw.stage === 'familiar' || uw.stage === 'mastered')) known++;
      if (uw && (uw.inNekoNotebook || uw.stage === 'learning')) dueCount++;
    }
    const estimatedPct = Math.min(99, Math.round(93 + (known / uniqueIds.length) * 6));
    return { pct: estimatedPct, dueCount };
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!impEn.trim()) return;
    const art = buildCustomArticle(impTitleEn, impTitleZh, impCefr, impEn, impZh, lexicon);
    await addCustomArticle(art);
    setShowImport(false);
    setImpTitleEn('');
    setImpTitleZh('');
    setImpEn('');
    setImpZh('');
    openArticle(art.id);
  };

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-purple-400/25 bg-gradient-to-r from-[#2c1557] via-[#3a1a6d] to-[#4c1d73] p-6 shadow-xl">
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-300/30 bg-purple-950/50 px-3 py-1 text-xs text-purple-200">
              <Compass className="h-3.5 w-3.5 text-amber-300" />
              <span>双子星语图书馆 · B 级主力泛读星图（12 篇精编双语长文）</span>
            </div>
            <h1 className="text-2xl font-bold text-white">挑一片星雾遗迹，和 Gemi 一起出发吧！</h1>
            <p className="max-w-xl text-sm text-purple-200/85">
              初见重点词先凭语境<strong className="text-amber-300">猜词拿奖励</strong>，读完完成<strong className="text-fuchsia-200">客观阅读检验</strong>即可点亮篇章；全程零偷看可叠加纯英连胜拿金宝箱！
            </p>
          </div>

          <button
            onClick={() => {
              sfx.playClick();
              setShowImport(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-300/40 bg-fuchsia-500/25 px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-fuchsia-500/40"
          >
            <Plus className="h-4 w-4" />
            导入我的英文长文
          </button>
        </div>
      </div>

      {/* 5.7: Dual-Axis Filters (Difficulty + Genre/Category) */}
      <div className="space-y-2.5 rounded-2xl border border-purple-400/20 bg-[#160d2d]/85 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-purple-300">按难度：</span>
            {(['ALL', 'B1', 'B2', 'C1'] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => {
                  sfx.playClick();
                  setFilterCefr(lvl);
                }}
                className={`rounded-xl border px-3 py-1 text-xs font-semibold transition ${
                  filterCefr === lvl
                    ? 'border-fuchsia-400 bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-md'
                    : 'border-purple-400/20 bg-[#1a1033]/80 text-purple-200 hover:border-purple-400/40'
                }`}
              >
                {lvl === 'ALL' ? '全部级别' : lvl === 'B2' ? 'B2 主力推荐' : `${lvl} 进阶`}
              </button>
            ))}
          </div>
          <span className="text-xs text-purple-300/75">显示 {filtered.length} / {articles.length} 篇</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-purple-300">按题材：</span>
          <button
            onClick={() => {
              sfx.playClick();
              setFilterCat('ALL');
            }}
            className={`rounded-xl border px-3 py-1 text-xs font-semibold transition ${
              filterCat === 'ALL'
                ? 'border-amber-300/60 bg-amber-400/20 text-amber-100'
                : 'border-purple-400/20 bg-[#1a1033]/80 text-purple-200 hover:border-purple-400/40'
            }`}
          >
            全部题材
          </button>
          {(Object.keys(CATEGORY_META) as ArticleCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => {
                sfx.playClick();
                setFilterCat(cat);
              }}
              className={`rounded-xl border px-3 py-1 text-xs font-semibold transition ${
                filterCat === cat
                  ? 'border-amber-300/60 bg-amber-400/20 text-amber-100'
                  : 'border-purple-400/20 bg-[#1a1033]/80 text-purple-200 hover:border-purple-400/40'
              }`}
            >
              {CATEGORY_META[cat].emoji} {CATEGORY_META[cat].label}
            </button>
          ))}
        </div>
      </div>

      {/* Article Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((art) => {
          const rec = readRecords[art.id];
          const region = REGION_META[art.regionId] ?? REGION_META.custom_island;
          const catMeta = CATEGORY_META[art.category ?? 'culture'];
          const { pct, dueCount } = calcCoverage(art.uniqueLexemeIds);
          const hasPawPrint = rec && rec.peekedParagraphs.length > 0 && !rec.pawPrintCleared;

          return (
            <div
              key={art.id}
              onClick={() => openArticle(art.id)}
              className={`group cursor-pointer rounded-2xl border border-purple-400/20 bg-gradient-to-br ${region.gradient} via-[#180e30]/95 to-[#120a24]/95 p-5 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:border-fuchsia-400/50 hover:shadow-purple-700/25`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-lg bg-purple-950/75 px-2 py-0.5 text-[11px] font-medium text-purple-200">
                    {catMeta.emoji} {catMeta.label}
                  </span>
                  <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${CEFR_BADGE[art.cefr] ?? CEFR_BADGE.B2}`}>
                    {art.cefr}
                  </span>
                  <span className="text-[11px] text-purple-300/75">
                    {art.wordCount} 词 · {art.comprehensionQuiz?.length ?? 0} 题
                  </span>
                </div>

                {rec?.status === 'completed_clean' && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                    <ShieldCheck className="h-3.5 w-3.5" /> 零偷看
                    {typeof rec.quizAccuracy === 'number' ? ` · ${rec.quizAccuracy}%` : ''}
                  </span>
                )}
                {hasPawPrint && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-pink-400/40 bg-pink-500/20 px-2 py-0.5 text-[11px] font-semibold text-pink-200">
                    🐾 有爪印{typeof rec.quizAccuracy === 'number' ? ` · ${rec.quizAccuracy}%` : ''}
                  </span>
                )}
                {!rec && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/25 bg-purple-950/60 px-2 py-0.5 text-[11px] text-purple-300">
                    未探索
                  </span>
                )}
              </div>

              <h2 className="mt-3 text-lg font-bold text-white group-hover:text-fuchsia-200">
                {art.titleEn}
              </h2>
              <p className="mt-0.5 text-xs text-purple-200/70">{art.titleZh}</p>

              <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-purple-100/80">
                {art.paragraphs[0]?.en}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-purple-400/15 pt-3 text-xs">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    预估熟词 {pct}%
                  </span>
                  {dueCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-amber-300">
                      <Flame className="h-3.5 w-3.5" />
                      {dueCount} 复习词
                    </span>
                  )}
                  {rec?.completedAt && (
                    <span className="inline-flex items-center gap-1 text-purple-300/80">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      已通关
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1 font-semibold text-fuchsia-300 group-hover:translate-x-0.5 transition">
                  <BookOpen className="h-3.5 w-3.5" />
                  进入共读 →
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Custom Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleImportSubmit}
            className="w-full max-w-2xl space-y-4 rounded-2xl border border-purple-400/30 bg-[#170e2e] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">导入自定义英文长文（自动接入星雾防偷看）</h3>
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  setShowImport(false);
                }}
                className="rounded-lg p-1 text-purple-300 hover:bg-purple-900/50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <input
                value={impTitleEn}
                onChange={(e) => setImpTitleEn(e.target.value)}
                placeholder="英文标题（如 My Favorite Essay）"
                className="sm:col-span-2 rounded-xl border border-purple-400/25 bg-[#0f0820] px-3 py-2 text-sm text-white placeholder-purple-400/50 focus:border-fuchsia-400 focus:outline-none"
                required
              />
              <select
                value={impCefr}
                onChange={(e) => setImpCefr(e.target.value as CefrLevel)}
                className="rounded-xl border border-purple-400/25 bg-[#0f0820] px-3 py-2 text-sm text-white focus:border-fuchsia-400 focus:outline-none"
              >
                <option value="B1">B1 进阶</option>
                <option value="B2">B2 中高级</option>
                <option value="C1">C1 高级</option>
              </select>
            </div>

            <input
              value={impTitleZh}
              onChange={(e) => setImpTitleZh(e.target.value)}
              placeholder="中文标题（可选）"
              className="w-full rounded-xl border border-purple-400/25 bg-[#0f0820] px-3 py-2 text-sm text-white placeholder-purple-400/50 focus:border-fuchsia-400 focus:outline-none"
            />

            <div>
              <label className="mb-1 block text-xs text-purple-200">英文正文（用空行分段）*</label>
              <textarea
                rows={5}
                value={impEn}
                onChange={(e) => setImpEn(e.target.value)}
                placeholder="Paste your English article paragraphs here..."
                className="w-full rounded-xl border border-purple-400/25 bg-[#0f0820] p-3 text-sm text-white placeholder-purple-400/50 focus:border-fuchsia-400 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-purple-200">对应中文译文（用空行分段，导入后默认星雾封印，可选）</label>
              <textarea
                rows={4}
                value={impZh}
                onChange={(e) => setImpZh(e.target.value)}
                placeholder="粘贴对应段落中文译文（留空则纯英挑战）..."
                className="w-full rounded-xl border border-purple-400/25 bg-[#0f0820] p-3 text-sm text-white placeholder-purple-400/50 focus:border-fuchsia-400 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  sfx.playClick();
                  setShowImport(false);
                }}
                className="rounded-xl border border-purple-400/25 px-4 py-2 text-sm text-purple-200 hover:bg-purple-900/40"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-5 py-2 text-sm font-semibold text-white shadow-lg hover:brightness-110"
              >
                解析词块并开始共读
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
