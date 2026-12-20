import React, { useMemo, useState } from 'react';
import { BookMarked, CheckCircle2, Eye, Sparkles, Volume2, X, Loader2 } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { speakEnglish } from '../services/tts';
import { explainLexemeInContext } from '../services/llm';
import type { Lexeme, MasteryStage } from '../types';

interface Props {
  lexeme: Lexeme | null;
  contextSentence: string;
  onClose: () => void;
}

const STAGE_OPTIONS: { stage: MasteryStage; label: string; color: string }[] = [
  { stage: 'learning', label: '收藏学习', color: 'border-amber-400/50 bg-amber-500/20 text-amber-200' },
  { stage: 'familiar', label: '已熟悉', color: 'border-violet-400/50 bg-violet-500/20 text-violet-200' },
  { stage: 'mastered', label: '已掌握', color: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200' },
];

const KIND_LABELS: Record<string, string> = {
  word: '核心词',
  phrasal_verb: '短语动词',
  collocation: '固定搭配',
  idiom: '地道习语',
};

export const LexemeDrawer: React.FC<Props> = ({ lexeme, contextSentence, onClose }) => {
  const { examples, userWords, profile, updateLexemeStage } = useGameStore();
  const [revealedExIds, setRevealedExIds] = useState<Record<string, boolean>>({});
  const [aiExplain, setAiExplain] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const relatedExamples = useMemo(() => {
    if (!lexeme) return [];
    return examples.filter((ex) => ex.lexemeIds.includes(lexeme.id));
  }, [examples, lexeme]);

  if (!lexeme) return null;

  const userState = userWords[lexeme.id];
  const currentStage = userState?.stage ?? 'new';

  const handleAskAI = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await explainLexemeInContext(lexeme.headword, contextSentence, lexeme.cefr);
      setAiExplain(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI 讲解请求失败');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-purple-400/25 bg-[#140b29]/95 shadow-2xl shadow-black/70 backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-purple-400/20 p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md border border-fuchsia-400/40 bg-fuchsia-500/20 px-2 py-0.5 text-[11px] font-bold text-fuchsia-200">
              {lexeme.cefr}
            </span>
            <span className="rounded-md border border-purple-400/30 bg-purple-900/50 px-2 py-0.5 text-[11px] text-purple-200">
              {KIND_LABELS[lexeme.kind] ?? lexeme.kind}
            </span>
            {userState?.inNekoNotebook && (
              <span className="rounded-md border border-pink-400/40 bg-pink-500/20 px-2 py-0.5 text-[11px] text-pink-200">
                🐾 猫娘小本本
              </span>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2.5">
            <h3 className="text-2xl font-bold text-white">{lexeme.headword}</h3>
            <button
              onClick={() => speakEnglish(lexeme.headword.replace(/\.\.\./g, 'something'), profile.ttsAccent, profile.ttsRate)}
              className="rounded-full border border-purple-400/30 bg-purple-800/40 p-1.5 text-purple-200 transition hover:bg-purple-700/60"
              title="朗读发音"
            >
              <Volume2 className="h-4 w-4" />
            </button>
          </div>
          {lexeme.phoneticUs && <p className="mt-0.5 text-xs text-purple-300/80">{lexeme.phoneticUs}</p>}
        </div>

        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-purple-300 transition hover:bg-purple-900/60 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Mastery Stage Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-purple-300">
            <span className="flex items-center gap-1 font-medium">
              <BookMarked className="h-3.5 w-3.5 text-fuchsia-300" />
              掌握状态（FSRS 同步追踪）
            </span>
            <span>遇见 {userState?.exposureCount ?? 1} 次</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {STAGE_OPTIONS.map((opt) => (
              <button
                key={opt.stage}
                onClick={() => updateLexemeStage(lexeme.id, opt.stage)}
                className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-semibold transition ${
                  currentStage === opt.stage
                    ? `${opt.color} ring-1 ring-white/25`
                    : 'border-purple-400/20 bg-purple-950/40 text-purple-300 hover:border-purple-400/40'
                }`}
              >
                {currentStage === opt.stage && <CheckCircle2 className="h-3.5 w-3.5" />}
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Senses */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-purple-300/80">核心释义与语感点拨</h4>
          {lexeme.senses.map((s, idx) => (
            <div key={idx} className="rounded-xl border border-purple-400/20 bg-[#1c1038]/80 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="rounded bg-purple-700/50 px-1.5 py-0.5 text-[11px] font-bold text-purple-100">
                  {s.pos}
                </span>
                {s.register && (
                  <span className="text-[11px] text-fuchsia-300/80">语域：{s.register}</span>
                )}
              </div>
              <p className="text-sm font-semibold text-white">{s.zh}</p>
              {s.en && <p className="text-xs italic text-purple-200/85">{s.en}</p>}
              {s.notes && (
                <p className="mt-1 rounded-lg bg-purple-950/70 px-2.5 py-1.5 text-xs leading-relaxed text-amber-200/90">
                  💡 {s.notes}
                </p>
              )}
            </div>
          ))}
        </div>

        {/* Collocations */}
        {lexeme.collocations.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-purple-300/80">高频固定搭配</h4>
            <div className="flex flex-wrap gap-2">
              {lexeme.collocations.map((col) => (
                <button
                  key={col}
                  onClick={() => speakEnglish(col, profile.ttsAccent, profile.ttsRate)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/25 bg-purple-900/35 px-2.5 py-1 text-xs text-purple-100 transition hover:border-fuchsia-400/50 hover:bg-purple-800/50"
                >
                  <Volume2 className="h-3 w-3 text-fuchsia-300" />
                  {col}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Multi-context Examples */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-purple-300/80">
              多语境真实复现例句 ({relatedExamples.length})
            </h4>
            <span className="text-[11px] text-purple-300/60">译文默认微雾，点按查看</span>
          </div>
          {relatedExamples.length === 0 ? (
            <p className="text-xs text-purple-300/60">当前种子库暂无额外例句，后续接入 Tatoeba 后将展示 5+ 场景例句。</p>
          ) : (
            relatedExamples.map((ex) => {
              const shown = Boolean(revealedExIds[ex.id]);
              return (
                <div key={ex.id} className="rounded-xl border border-purple-400/20 bg-[#1a0f33]/75 p-3.5">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="rounded bg-indigo-500/25 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200">
                      #{ex.contextTag} · {ex.cefr}
                    </span>
                    <button
                      onClick={() => speakEnglish(ex.en, profile.ttsAccent, profile.ttsRate)}
                      className="text-purple-300 hover:text-white"
                      title="朗读例句"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-sm leading-relaxed text-purple-50">{ex.en}</p>
                  <button
                    onClick={() => setRevealedExIds((s) => ({ ...s, [ex.id]: !s[ex.id] }))}
                    className="mt-2 flex w-full items-center gap-1.5 rounded-lg bg-purple-950/60 px-2.5 py-1.5 text-left text-xs text-purple-200 transition hover:bg-purple-900/60"
                  >
                    <Eye className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
                    <span className={shown ? '' : 'star-mist-blur'}>{ex.zh}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* AI Contextual Explanation */}
        <div className="space-y-2 border-t border-purple-400/15 pt-4">
          <button
            onClick={handleAskAI}
            disabled={aiLoading}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-fuchsia-400/40 bg-gradient-to-r from-purple-600/80 to-fuchsia-600/80 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:brightness-110 disabled:opacity-60"
          >
            {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            让 Gemi 结合当前原句精讲（AI）
          </button>
          {aiError && (
            <p className="rounded-xl border border-pink-400/30 bg-pink-950/40 p-3 text-xs text-pink-200">
              {aiError}
            </p>
          )}
          {aiExplain && (
            <div className="whitespace-pre-wrap rounded-xl border border-fuchsia-400/30 bg-purple-950/70 p-3.5 text-xs leading-relaxed text-purple-100">
              {aiExplain}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
