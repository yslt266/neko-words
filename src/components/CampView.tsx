import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  BookCheck,
  BookOpen,
  Flame,
  Grid,
  Heart,
  Lock,
  ShieldCheck,
  Sparkles,
  Store,
  Volume2,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { CAMP_ITEMS, CATEGORY_META } from '../data/campCatalog';
import { speakEnglish } from '../services/tts';
import { sfx } from '../services/sfx';
import { StarryStudyRoom } from './StarryStudyRoom';

type CampSubTab = 'room_shop' | 'codex' | 'records';

const ITEM_CAT_LABELS: Record<string, string> = {
  ALL: '全部道具',
  furniture: '书房家具',
  decor: '星语摆件',
  gear: '探险装备',
  companion: '猫娘好物',
};

export const CampView: React.FC = () => {
  const {
    profile,
    userWords,
    readRecords,
    articles,
    lexiconMap,
    hasApiConfigured,
    buyCampItem,
    toggleEquipCampItem,
    openArticle,
  } = useGameStore();

  const [subTab, setSubTab] = useState<CampSubTab>('room_shop');
  const [shopCat, setShopCat] = useState<string>('ALL');
  const [expandedArticleId, setExpandedArticleId] = useState<string | null>(null);

  const masteredCount = Object.values(userWords).filter(
    (w) => w.stage === 'mastered' || w.stage === 'familiar',
  ).length;
  const collectedWordsCount = Object.keys(userWords).length;

  const conqueredArticles = useMemo(() => {
    return Object.values(readRecords)
      .filter((r) => Boolean(r.completedAt))
      .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0))
      .map((rec) => ({ rec, article: articles.find((a) => a.id === rec.articleId) }))
      .filter((x): x is { rec: (typeof readRecords)[string]; article: NonNullable<(typeof x)['article']> } =>
        Boolean(x.article),
      );
  }, [readRecords, articles]);

  const cleanCompleted = conqueredArticles.filter((x) => x.rec.status === 'completed_clean').length;
  const overallQuizAccuracy =
    profile.totalQuizzesAnswered > 0
      ? Math.round((profile.totalQuizzesCorrect / profile.totalQuizzesAnswered) * 100)
      : null;
  const overallGuessRate =
    profile.totalGuesses > 0
      ? Math.round((profile.totalGuessesCorrect / profile.totalGuesses) * 100)
      : null;

  const filteredShopItems = CAMP_ITEMS.filter((i) => shopCat === 'ALL' || i.category === shopCat);
  const collectionPct = Math.round((profile.unlockedItemIds.length / CAMP_ITEMS.length) * 100);

  return (
    <div className="space-y-5">
      {/* Camp Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-400/20 bg-[#170d30]/90 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              sfx.playClick();
              setSubTab('room_shop');
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'room_shop'
                ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow'
                : 'text-purple-200 hover:bg-purple-900/50'
            }`}
          >
            <Store className="h-3.5 w-3.5" /> 星空书房 &amp; 商店
          </button>
          <button
            onClick={() => {
              sfx.playClick();
              setSubTab('codex');
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'codex'
                ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow'
                : 'text-purple-200 hover:bg-purple-900/50'
            }`}
          >
            <Grid className="h-3.5 w-3.5" /> 道具图鉴 ({profile.unlockedItemIds.length}/{CAMP_ITEMS.length})
          </button>
          <button
            onClick={() => {
              sfx.playClick();
              setSubTab('records');
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'records'
                ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow'
                : 'text-purple-200 hover:bg-purple-900/50'
            }`}
          >
            <BookCheck className="h-3.5 w-3.5" /> 数据总结 &amp; 已征服篇章 ({conqueredArticles.length})
          </button>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-200">
          <Sparkles className="h-3.5 w-3.5" /> 可用星砂：{profile.starDust}
        </span>
      </div>

      {/* TAB 1: Visual Starry Study Room + 16-Item Shop */}
      {subTab === 'room_shop' && (
        <div className="space-y-6">
          <StarryStudyRoom />

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white">✨ 星砂书房商店（购买后立即真实摆进房间！）</h2>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(ITEM_CAT_LABELS).map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => {
                      sfx.playClick();
                      setShopCat(k);
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                      shopCat === k
                        ? 'border-fuchsia-400 bg-fuchsia-500/25 text-white'
                        : 'border-purple-400/20 bg-purple-950/60 text-purple-300 hover:border-purple-400/45'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredShopItems.map((item) => {
                const owned = profile.unlockedItemIds.includes(item.id);
                const equipped = profile.equippedItemIds.includes(item.id);
                const canAfford = profile.starDust >= item.cost;

                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between rounded-2xl border border-purple-400/20 bg-[#180f32]/90 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">{item.emoji}</span>
                        <span className="rounded-full bg-purple-950/80 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
                          {item.cost === 0 ? '初始赠送' : `✨ ${item.cost} 星砂`}
                        </span>
                      </div>
                      <h3 className="mt-2 font-bold text-white">{item.name}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-purple-200/75">{item.description}</p>
                    </div>

                    <div className="mt-4">
                      {owned ? (
                        <button
                          onClick={() => toggleEquipCampItem(item.id)}
                          className={`w-full rounded-xl border py-2 text-xs font-semibold transition ${
                            equipped
                              ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                              : 'border-purple-400/30 bg-purple-950/60 text-purple-200 hover:bg-purple-900/60'
                          }`}
                        >
                          {equipped ? '已摆放在书房中 ✓（点击收起）' : '摆放到书房画布'}
                        </button>
                      ) : (
                        <button
                          onClick={() => buyCampItem(item.id)}
                          disabled={!canAfford}
                          className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {canAfford ? '购买并放进书房' : `还差 ${item.cost - profile.starDust} 星砂`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 5.4 Collectible Codex */}
      {subTab === 'codex' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-purple-400/25 bg-gradient-to-r from-[#281350] to-[#34165c] p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold text-white">📖 星语图书馆藏品图鉴</span>
              <span className="font-bold text-amber-200">
                收集进度：{profile.unlockedItemIds.length} / {CAMP_ITEMS.length} ({collectionPct}%)
              </span>
            </div>
            <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-purple-950">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-400 via-fuchsia-400 to-amber-300 transition-all duration-500"
                style={{ width: `${collectionPct}%` }}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CAMP_ITEMS.map((item) => {
              const owned = profile.unlockedItemIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-4 transition ${
                    owned
                      ? 'border-fuchsia-400/35 bg-[#1b1038]/90'
                      : 'border-purple-400/15 bg-[#120926]/70 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-2xl ${owned ? '' : 'grayscale opacity-40'}`}>{item.emoji}</span>
                    <span className="rounded-md bg-purple-950/80 px-2 py-0.5 text-[10px] text-purple-300">
                      {ITEM_CAT_LABELS[item.category]}
                    </span>
                  </div>
                  <h3 className="mt-2 font-bold text-white">{owned ? item.name : '???（未收录藏品）'}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-purple-200/80">
                    {owned ? item.lore : `需在书房商店使用 ✨ ${item.cost} 星砂解锁此藏品。`}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: 5.7 SLA Analytics Dashboard + Conquered Articles & Learned Expressions */}
      {subTab === 'records' && (
        <div className="space-y-6">
          {/* Rich SLA Stats */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-purple-400/20 bg-[#170e2e]/90 p-4">
              <div className="flex items-center gap-1 text-[11px] text-purple-300">
                <BookOpen className="h-3.5 w-3.5 text-fuchsia-300" /> 累计阅读词数
              </div>
              <div className="mt-1 text-xl font-extrabold text-white">{profile.totalWordsRead}</div>
            </div>
            <div className="rounded-2xl border border-purple-400/20 bg-[#170e2e]/90 p-4">
              <div className="flex items-center gap-1 text-[11px] text-purple-300">
                <Award className="h-3.5 w-3.5 text-amber-300" /> 零偷看 / 总通关
              </div>
              <div className="mt-1 text-xl font-extrabold text-amber-200">
                {cleanCompleted} / {conqueredArticles.length}
              </div>
            </div>
            <div className="rounded-2xl border border-purple-400/20 bg-[#170e2e]/90 p-4">
              <div className="flex items-center gap-1 text-[11px] text-purple-300">
                <BarChart3 className="h-3.5 w-3.5 text-emerald-300" /> 检验平均正确率
              </div>
              <div className="mt-1 text-xl font-extrabold text-emerald-300">
                {overallQuizAccuracy !== null ? `${overallQuizAccuracy}%` : '—'}
              </div>
            </div>
            <div className="rounded-2xl border border-purple-400/20 bg-[#170e2e]/90 p-4">
              <div className="flex items-center gap-1 text-[11px] text-purple-300">
                <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" /> 初见猜词命中率
              </div>
              <div className="mt-1 text-xl font-extrabold text-fuchsia-200">
                {overallGuessRate !== null ? `${overallGuessRate}%` : '—'}
              </div>
            </div>
            <div className="rounded-2xl border border-purple-400/20 bg-[#170e2e]/90 p-4">
              <div className="flex items-center gap-1 text-[11px] text-purple-300">
                <Flame className="h-3.5 w-3.5 text-pink-400" /> 最高连胜 / 词库
              </div>
              <div className="mt-1 text-xl font-extrabold text-white">
                {profile.bestCleanStreak} / {masteredCount}熟
              </div>
            </div>
            <div className="rounded-2xl border border-purple-400/20 bg-[#170e2e]/90 p-4">
              <div className="flex items-center gap-1 text-[11px] text-purple-300">
                <Heart className="h-3.5 w-3.5 text-pink-400" /> 真实好感 / 收藏词
              </div>
              <div className="mt-1 text-xl font-extrabold text-pink-200">
                {hasApiConfigured ? `💜${profile.affection}` : '离线'} · {collectedWordsCount}
              </div>
            </div>
          </div>

          {/* AI Affection Growth Journal */}
          <div className="rounded-2xl border border-purple-400/20 bg-[#170e2e]/90 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Heart className="h-4 w-4 text-pink-400" /> Gemi 真实好感心动记录（由自由探讨中的真实交流触发）
            </h3>
            {!hasApiConfigured ? (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-purple-300/75">
                <Lock className="h-3.5 w-3.5" /> 当前未连接 AI 模型。接入 Gemini 或兼容 API 后，在阅读时与 Gemi 自由探讨真实想法即可开启心动记录！
              </p>
            ) : profile.affectionLogs.length === 0 ? (
              <p className="mt-2 text-xs text-purple-300/75">
                已接入 AI！快去任意文章点开「自由探讨 (AI)」，和 Gemi 分享你对文章的真实感想吧~
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {profile.affectionLogs.slice(0, 6).map((log, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-2 rounded-xl border border-purple-400/15 bg-[#120926] px-3.5 py-2 text-xs"
                  >
                    <span className="text-purple-100">{log.reason}</span>
                    <span
                      className={`shrink-0 font-bold ${log.delta > 0 ? 'text-pink-300' : 'text-slate-400'}`}
                    >
                      {log.delta > 0 ? `+${log.delta} 💜` : `${log.delta}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5.7: Conquered Articles & Corresponding Learned Expressions */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-white">
              🏆 已征服篇章与已学表达档案（点击篇章展开复习表达）
            </h2>

            {conqueredArticles.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-purple-400/25 bg-[#150c2b]/80 p-8 text-center text-sm text-purple-300/80">
                还没有已征服的篇章哦~ 去「探险星图」读完第一篇长文并完成检验题，它就会点亮并归档在这里！
              </div>
            ) : (
              <div className="space-y-3">
                {conqueredArticles.map(({ rec, article }) => {
                  const isOpen = expandedArticleId === article.id;
                  const cat = CATEGORY_META[article.category ?? 'culture'];
                  const learnedIds = Array.from(
                    new Set([
                      ...(rec.learnedLexemeIds ?? []),
                      ...article.paragraphs.flatMap((p) => p.keyLexemeIds),
                    ]),
                  );

                  return (
                    <div
                      key={article.id}
                      className="rounded-2xl border border-purple-400/25 bg-[#180e31]/90 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          onClick={() => {
                            sfx.playClick();
                            setExpandedArticleId(isOpen ? null : article.id);
                          }}
                          className="text-left focus:outline-none"
                        >
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="rounded bg-purple-900/70 px-2 py-0.5 font-bold text-fuchsia-200">
                              {article.cefr}
                            </span>
                            <span className="text-purple-300">
                              {cat.emoji} {cat.label}
                            </span>
                            {rec.status === 'completed_clean' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2 py-0.5 font-semibold text-amber-200">
                                <ShieldCheck className="h-3 w-3" /> 零偷看金箱
                              </span>
                            ) : (
                              <span className="rounded-full bg-pink-500/20 px-2 py-0.5 text-pink-200">
                                🐾 曾偷看（{rec.chestTierEarned}）
                              </span>
                            )}
                            {typeof rec.quizAccuracy === 'number' && (
                              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-200">
                                检验正确率 {rec.quizAccuracy}% ({rec.quizCorrect}/{rec.quizTotal})
                              </span>
                            )}
                            {typeof rec.bonusTranslationScore === 'number' && (
                              <span className="rounded-full bg-fuchsia-500/20 px-2 py-0.5 font-semibold text-fuchsia-200">
                                AI 互译 {rec.bonusTranslationScore} 分
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 text-base font-bold text-white hover:text-fuchsia-200">
                            {article.titleEn}
                          </h3>
                          <p className="text-xs text-purple-300/75">
                            {article.titleZh} · 包含 {learnedIds.length} 个核心表达（点击{isOpen ? '收起' : '展开复习'}）
                          </p>
                        </button>

                        <button
                          onClick={() => openArticle(article.id)}
                          className="rounded-xl border border-purple-400/30 bg-purple-950/70 px-3.5 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-900/70"
                        >
                          重温文章 →
                        </button>
                      </div>

                      {isOpen && (
                        <div className="mt-4 grid gap-2 border-t border-purple-400/15 pt-4 sm:grid-cols-2">
                          {learnedIds.map((lid) => {
                            const lex = lexiconMap[lid];
                            if (!lex) return null;
                            const uw = userWords[lid];
                            return (
                              <div
                                key={lid}
                                className="flex items-start justify-between gap-2 rounded-xl border border-purple-400/15 bg-[#120926] p-3 text-xs"
                              >
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-fuchsia-200">{lex.headword}</span>
                                    <span className="rounded bg-purple-900/60 px-1.5 py-0.5 text-[10px] text-purple-200">
                                      {lex.cefr}
                                    </span>
                                    {uw?.stage === 'mastered' && (
                                      <span className="text-[10px] text-emerald-300">已掌握 ✓</span>
                                    )}
                                  </div>
                                  <p className="mt-1 text-purple-100/85">{lex.senses[0]?.zh}</p>
                                </div>
                                <button
                                  onClick={() => {
                                    sfx.playSoftTap();
                                    speakEnglish(
                                      lex.headword.replace(/\.\.\./g, 'something'),
                                      profile.ttsAccent,
                                      profile.ttsRate,
                                    );
                                  }}
                                  className="rounded-lg p-1.5 text-purple-300 hover:bg-purple-900/60 hover:text-white"
                                  title="朗读复习"
                                >
                                  <Volume2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
