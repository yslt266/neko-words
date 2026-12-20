import React, { useMemo, useState } from 'react';
import { Brain, CheckCircle2, Eye, Sparkles, Volume2 } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { isCardDue, Rating } from '../services/fsrsService';
import { speakEnglish } from '../services/tts';
import type { Grade } from 'ts-fsrs';

export const ReviewView: React.FC = () => {
  const { lexicon, examples, userWords, profile, submitFsrsReview, setActiveTab, setGemiMood } = useGameStore();
  const [revealed, setRevealed] = useState(false);

  const dueQueue = useMemo(() => {
    const states = Object.values(userWords).filter(isCardDue);
    // Prioritize Gemi's caught-peeking notebook words first!
    states.sort((a, b) => Number(b.inNekoNotebook) - Number(a.inNekoNotebook) || a.updatedAt - b.updatedAt);

    if (states.length > 0) {
      return states
        .map((st) => ({ state: st, lexeme: lexicon.find((l) => l.id === st.lexemeId) }))
        .filter((x): x is { state: (typeof states)[number]; lexeme: NonNullable<(typeof x)['lexeme']> } =>
          Boolean(x.lexeme),
        );
    }

    // If brand new user hasn't collected words yet, offer 5 high-value seed expressions to warm up
    return lexicon.slice(0, 5).map((lex) => ({ state: userWords[lex.id] ?? null, lexeme: lex }));
  }, [lexicon, userWords]);

  const [cursor, setCursor] = useState(0);
  const current = dueQueue[cursor % Math.max(1, dueQueue.length)];

  const handleGrade = async (rating: Grade) => {
    if (!current) return;
    await submitFsrsReview(current.lexeme.id, rating);
    setRevealed(false);
    setCursor((c) => c + 1);
    if (rating >= Rating.Good) {
      setGemiMood('praise_sparkle', 'px_happy', `太棒了主人！「${current.lexeme.headword}」的记忆稳定度又提升啦 +8 星砂喵！`);
    } else {
      setGemiMood('reading_focus', 'px_read', `没关系，FSRS 已经帮「${current.lexeme.headword}」安排了更贴心的近距离复现时机~`);
    }
  };

  if (!current) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-purple-400/20 bg-[#180e31]/90 p-12 text-center">
        <CheckCircle2 className="h-12 w-12 text-emerald-400" />
        <h2 className="mt-3 text-xl font-bold text-white">今日语境复习全部清空！</h2>
        <p className="mt-1 text-sm text-purple-200/80">去探险星图读一篇新长文，在真实故事里遇见更多地道表达吧~</p>
        <button
          onClick={() => setActiveTab('atlas')}
          className="mt-5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          前往探险星图
        </button>
      </div>
    );
  }

  const { lexeme, state } = current;
  const ctxExamples = examples.filter((e) => e.lexemeIds.includes(lexeme.id));
  const primarySentence = state?.savedContexts?.[0]?.sentence || ctxExamples[0]?.en || '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-400/20 bg-gradient-to-r from-[#27124d] to-[#34165c] p-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-fuchsia-200">
            <Brain className="h-4 w-4 text-amber-300" />
            <span>FSRS 多语境回捞工坊</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-white">在真实原句里激活记忆，而不是死记孤立词表</h1>
        </div>
        <div className="rounded-xl border border-purple-300/25 bg-purple-950/60 px-3.5 py-2 text-xs text-purple-200">
          待回捞队列：<strong className="text-amber-300">{dueQueue.length}</strong> 条
        </div>
      </div>

      {/* Review Card */}
      <div className="rounded-2xl border border-purple-400/25 bg-[#170e2e]/95 p-6 shadow-2xl sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-fuchsia-400/40 bg-fuchsia-500/20 px-2 py-0.5 text-xs font-bold text-fuchsia-200">
              {lexeme.cefr}
            </span>
            {state?.inNekoNotebook && (
              <span className="rounded-full border border-pink-400/45 bg-pink-500/20 px-2.5 py-0.5 text-xs font-semibold text-pink-200">
                🐾 来自猫娘抓包小本本（优先复习）
              </span>
            )}
          </div>
          <button
            onClick={() => speakEnglish(primarySentence || lexeme.headword, profile.ttsAccent, profile.ttsRate)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/30 bg-purple-950/70 px-3 py-1.5 text-xs text-purple-200 hover:text-white"
          >
            <Volume2 className="h-3.5 w-3.5 text-fuchsia-300" />
            听原句发音
          </button>
        </div>

        {/* Target Lexeme + Authentic Context */}
        <div className="mt-6 text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-white">{lexeme.headword}</h2>
          {lexeme.phoneticUs && <p className="mt-1 text-sm text-purple-300/75">{lexeme.phoneticUs}</p>}
        </div>

        {primarySentence && (
          <div className="mt-6 rounded-xl border border-purple-400/20 bg-[#100822] p-4 text-center">
            <p className="text-base leading-relaxed text-purple-50">“{primarySentence}”</p>
            <p className="mt-2 text-[11px] text-purple-300/60">先结合这个真实语境，在脑海里回想它的含义与用法</p>
          </div>
        )}

        {/* Reveal Answer */}
        {!revealed ? (
          <div className="mt-8 flex justify-center">
            <button
              onClick={() => setRevealed(true)}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-8 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
            >
              <Eye className="h-4 w-4" />
              展开释义、搭配与多语境例句
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-5 border-t border-purple-400/15 pt-6">
            <div className="space-y-2">
              {lexeme.senses.map((s, idx) => (
                <div key={idx} className="rounded-xl bg-purple-950/60 p-3.5">
                  <span className="mr-2 rounded bg-purple-700/50 px-1.5 py-0.5 text-xs font-bold text-purple-100">
                    {s.pos}
                  </span>
                  <span className="text-sm font-semibold text-white">{s.zh}</span>
                  {s.en && <p className="mt-1 text-xs italic text-purple-200/80">{s.en}</p>}
                  {s.notes && <p className="mt-1 text-xs text-amber-200/90">💡 {s.notes}</p>}
                </div>
              ))}
            </div>

            {ctxExamples.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-purple-300">多场景对比复现：</div>
                {ctxExamples.slice(0, 2).map((ex) => (
                  <div key={ex.id} className="rounded-xl border border-purple-400/15 bg-[#120926] p-3 text-xs">
                    <p className="text-purple-100">{ex.en}</p>
                    <p className="mt-1 text-purple-300/80">{ex.zh}</p>
                  </div>
                ))}
              </div>
            )}

            {/* FSRS 4-Button Rating */}
            <div className="pt-2">
              <div className="mb-2 text-center text-xs text-purple-300/80">
                <Sparkles className="mr-1 inline h-3.5 w-3.5 text-amber-300" />
                诚实评价你的回忆流畅度，FSRS 将自动计算下次复习间隔：
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <button
                  onClick={() => handleGrade(Rating.Again)}
                  className="rounded-xl border border-pink-400/40 bg-pink-500/20 py-2.5 text-xs font-bold text-pink-200 hover:bg-pink-500/35"
                >
                  忘了 (Again)
                </button>
                <button
                  onClick={() => handleGrade(Rating.Hard)}
                  className="rounded-xl border border-amber-400/40 bg-amber-500/20 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/35"
                >
                  有点模糊 (Hard)
                </button>
                <button
                  onClick={() => handleGrade(Rating.Good)}
                  className="rounded-xl border border-violet-400/45 bg-violet-500/25 py-2.5 text-xs font-bold text-violet-100 hover:bg-violet-500/40"
                >
                  自然想起来 (Good)
                </button>
                <button
                  onClick={() => handleGrade(Rating.Easy)}
                  className="rounded-xl border border-emerald-400/45 bg-emerald-500/20 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/35"
                >
                  秒懂纯熟 (Easy)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
