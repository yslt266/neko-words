import React from 'react';
import { Award, Flame, Home, RotateCcw, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import type { CompletionSummary } from '../store/useGameStore';
import { sfx } from '../services/sfx';

interface Props {
  summary: CompletionSummary;
  onRestartClean: () => void;
  onGoCamp: () => void;
  onGoAtlas: () => void;
  onClose: () => void;
}

const CONFETTI_SPOTS = [
  { left: '8%', delay: '0s', emoji: '✨' },
  { left: '20%', delay: '0.4s', emoji: '💜' },
  { left: '34%', delay: '0.9s', emoji: '⭐' },
  { left: '52%', delay: '0.2s', emoji: '🎉' },
  { left: '68%', delay: '0.7s', emoji: '✨' },
  { left: '82%', delay: '0.3s', emoji: '🌟' },
  { left: '92%', delay: '1.1s', emoji: '💜' },
];

export const CompletionModal: React.FC<Props> = ({
  summary,
  onRestartClean,
  onGoCamp,
  onGoAtlas,
  onClose,
}) => {
  const mins = Math.max(1, Math.round(summary.readSeconds / 60));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-fuchsia-300/45 bg-gradient-to-b from-[#2b1358] via-[#1c0d3a] to-[#110824] p-6 shadow-2xl shadow-purple-950/90 sm:p-8">
        {/* Confetti Particles */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-48 overflow-hidden">
          {CONFETTI_SPOTS.map((c, idx) => (
            <span
              key={idx}
              style={{ left: c.left, animationDelay: c.delay }}
              className="animate-confetti absolute top-0 text-xl"
            >
              {c.emoji}
            </span>
          ))}
        </div>

        {/* Top Title & Celebratory Gemi */}
        <div className="relative z-10 flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
          <div className="relative shrink-0">
            <div className="flex h-36 w-36 items-end justify-center overflow-hidden rounded-2xl border border-amber-300/45 bg-gradient-to-b from-purple-700/45 to-[#140a29] shadow-lg shadow-fuchsia-700/30">
              <img
                src="/portraits/celebration.png"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.src.endsWith('praise_sparkle.png')) {
                    target.src = '/portraits/praise_sparkle.png';
                  }
                }}
                alt="Gemi Celebration Portrait"
                className="max-h-36 w-auto object-contain"
              />
            </div>
            <img
              src="/sprites/px_happy.png"
              alt="Happy Pixel Gemi"
              className="pixel-art animate-happy-bounce absolute -bottom-2 -right-3 h-14 w-14 drop-shadow-lg"
            />
          </div>

          <div className="flex-1 space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-amber-400/20 px-3 py-1 text-xs font-bold text-amber-200">
              <Trophy className="h-3.5 w-3.5" />
              {summary.pawCleared
                ? '猫爪印擦除！补领星辉金宝箱'
                : summary.cleanRun
                  ? '澄澈星眸 · 零偷看完美通关！'
                  : summary.chestTier === 'silver'
                    ? '探险通关 · 星银宝箱'
                    : '双语导览完成 · 探险铜箱'}
            </div>
            <h2 className="text-2xl font-extrabold text-white">{summary.articleTitleEn}</h2>
            <p className="text-xs text-purple-200/80">{summary.articleTitleZh}</p>
            <p className="rounded-xl border border-purple-300/20 bg-purple-950/60 px-3.5 py-2 text-xs leading-relaxed text-purple-100">
              “{summary.closingRemark}”
            </p>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="relative z-10 mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-purple-400/20 bg-[#140a29]/85 p-3 text-center">
            <div className="text-[11px] text-purple-300">阅读规模</div>
            <div className="mt-1 text-lg font-extrabold text-white">{summary.wordCount} 词</div>
            <div className="text-[10px] text-purple-300/70">约 {mins} 分钟</div>
          </div>

          <div className="rounded-2xl border border-purple-400/20 bg-[#140a29]/85 p-3 text-center">
            <div className="text-[11px] text-purple-300">检验正确率</div>
            <div className="mt-1 text-lg font-extrabold text-emerald-300">
              {summary.quizTotal > 0 ? `${summary.quizAccuracy}%` : '—'}
            </div>
            <div className="text-[10px] text-purple-300/70">
              {summary.quizTotal > 0 ? `${summary.quizCorrect}/${summary.quizTotal} 题` : '自定义篇章'}
            </div>
          </div>

          <div className="rounded-2xl border border-purple-400/20 bg-[#140a29]/85 p-3 text-center">
            <div className="text-[11px] text-purple-300">初见猜词</div>
            <div className="mt-1 text-lg font-extrabold text-fuchsia-200">
              {summary.guessTotal > 0 ? `${summary.guessCorrect}/${summary.guessTotal}` : '未触发'}
            </div>
            <div className="text-[10px] text-purple-300/70">
              偷看爪印：{summary.peekCount} 次
            </div>
          </div>

          <div className="rounded-2xl border border-amber-300/35 bg-amber-500/10 p-3 text-center">
            <div className="text-[11px] text-amber-200">总计星砂奖励</div>
            <div className="mt-1 text-lg font-extrabold text-amber-300">+{summary.totalDustEarned} ✨</div>
            <div className="text-[10px] text-amber-200/80">
              {typeof summary.bonusTranslationScore === 'number'
                ? `含互译 ${summary.bonusTranslationScore} 分`
                : `纯英连胜 ${summary.newCleanStreak}`}
            </div>
          </div>
        </div>

        {/* Reward Breakdown Chips */}
        <div className="relative z-10 mt-4 flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full bg-purple-900/60 px-2.5 py-1 text-purple-100">
            基础宝箱 +{summary.baseDust}
          </span>
          {summary.streakBonusDust > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 px-2.5 py-1 font-semibold text-amber-200">
              <Flame className="h-3 w-3" /> 连胜加成 +{summary.streakBonusDust}
            </span>
          )}
          {summary.milestoneBonusDust > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/60 bg-amber-400/30 px-2.5 py-1 font-bold text-amber-100">
              <Award className="h-3 w-3" /> 里程碑「{summary.milestoneTitle}」+{summary.milestoneBonusDust}!
            </span>
          )}
          {summary.quizBonusDust > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-emerald-200">
              <ShieldCheck className="h-3 w-3" /> 答题奖励 +{summary.quizBonusDust}
            </span>
          )}
          {summary.translationBonusDust > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-fuchsia-500/25 px-2.5 py-1 text-fuchsia-200">
              <Sparkles className="h-3 w-3" /> AI 互译加分 +{summary.translationBonusDust}
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-purple-400/20 pt-4">
          {!summary.cleanRun && (
            <button
              onClick={() => {
                sfx.playClick();
                onRestartClean();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/45 bg-amber-500/20 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/35"
            >
              <RotateCcw className="h-3.5 w-3.5" /> 纯英重读擦爪印
            </button>
          )}
          <button
            onClick={() => {
              sfx.playClick();
              onGoCamp();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-950/80 px-4 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-900/80"
          >
            <Home className="h-3.5 w-3.5" /> 去星空书房逛逛
          </button>
          <button
            onClick={() => {
              sfx.playClick();
              onGoAtlas();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-5 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110"
          >
            继续探索下一篇 →
          </button>
          <button
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            className="rounded-xl px-3 py-2 text-xs text-purple-300 hover:text-white"
          >
            留在本页自由探讨
          </button>
        </div>
      </div>
    </div>
  );
};
