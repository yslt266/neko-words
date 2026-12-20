import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Gauge,
  Loader2,
  Lock,
  MessageCircle,
  Quote,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useGameStore, type CompletionSummary } from '../store/useGameStore';
import { speakEnglish } from '../services/tts';
import { gradeTranslationChallenge } from '../services/llm';
import { sfx } from '../services/sfx';
import { LexemeDrawer } from './LexemeDrawer';
import { FirstEncounterGuessModal } from './FirstEncounterGuessModal';
import { FreeDiscussionDrawer } from './FreeDiscussionDrawer';
import { CompletionModal } from './CompletionModal';
import type { ArticleParagraph, ArticleToken, ChestTier, Lexeme, TranslationGradeResult } from '../types';

const HOLD_DURATION_MS = 1100;

const SPEED_PRESETS = [
  { label: '慢速精听', rate: 0.65 },
  { label: '舒适跟读', rate: 0.8 },
  { label: '原速流利', rate: 0.95 },
];

interface ParagraphMistProps {
  paragraph: ArticleParagraph;
  isRevealed: boolean;
  wasCaughtPeek: boolean;
  usedFreeAllowance: boolean;
  freeAllowanceLeft: number;
  onUnlock: () => void;
  onReseal: () => void;
}

const StarMistControl: React.FC<ParagraphMistProps> = ({
  paragraph,
  isRevealed,
  wasCaughtPeek,
  usedFreeAllowance,
  freeAllowanceLeft,
  onUnlock,
  onReseal,
}) => {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const stopHold = () => {
    setHolding(false);
    setProgress(0);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const startHold = () => {
    if (isRevealed) return;
    setHolding(true);
    startRef.current = performance.now();
    const tick = (now: number) => {
      const pct = Math.min(100, ((now - startRef.current) / HOLD_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        stopHold();
        onUnlock();
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => stopHold(), []);

  if (isRevealed) {
    return (
      <div className="mt-3 rounded-xl border border-purple-400/30 bg-gradient-to-r from-[#231246]/90 to-[#2b1448]/80 p-4 transition-all">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            {wasCaughtPeek ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-pink-400/50 bg-pink-500/25 px-2.5 py-0.5 font-semibold text-pink-200">
                🐾 被 Gemi 抓包偷看啦！本段已盖猫爪印
              </span>
            ) : usedFreeAllowance ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/40 bg-indigo-500/25 px-2.5 py-0.5 font-semibold text-indigo-200">
                🔭 猫娘特许望远镜（本次豁免，不算偷看）
              </span>
            ) : null}
          </div>
          <button
            onClick={() => {
              sfx.playSoftTap();
              onReseal();
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-purple-400/25 bg-purple-950/60 px-2.5 py-1 text-[11px] text-purple-200 hover:bg-purple-900/60"
          >
            <EyeOff className="h-3 w-3" /> 重新覆上星雾
          </button>
        </div>
        <p className="text-sm leading-relaxed text-purple-100/95">{paragraph.zh}</p>
      </div>
    );
  }

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-purple-400/25 bg-[#150c2b]/75 px-3.5 py-2.5">
      <div className="flex items-center gap-2 text-xs text-purple-300/80">
        <Sparkles className="h-3.5 w-3.5 text-fuchsia-400 animate-star-pulse" />
        <span className="star-mist-blur max-w-[180px] truncate sm:max-w-xs">{paragraph.zh}</span>
        <span className="text-[11px] text-purple-300/75">（中文译文已被星雾封印）</span>
      </div>

      <button
        onMouseDown={startHold}
        onMouseUp={stopHold}
        onMouseLeave={stopHold}
        onTouchStart={(e) => {
          e.preventDefault();
          startHold();
        }}
        onTouchEnd={stopHold}
        className="relative overflow-hidden rounded-lg border border-purple-400/35 bg-purple-950/80 px-3 py-1.5 text-xs font-medium text-purple-200 select-none transition hover:border-fuchsia-400/60"
      >
        <div
          className="pointer-events-none absolute inset-y-0 left-0 bg-gradient-to-r from-purple-600/80 to-pink-500/80 transition-[width] duration-75"
          style={{ width: `${progress}%` }}
        />
        <span className="relative z-10 flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5" />
          {holding
            ? '正在拨开星雾...'
            : freeAllowanceLeft > 0
              ? `长按 1.1s 揭开（含 ${freeAllowanceLeft} 次豁免）`
              : '长按 1.1s 偷看译文（小心抓包！）'}
        </span>
      </button>
    </div>
  );
};

export const ReaderView: React.FC = () => {
  const {
    articles,
    activeArticleId,
    lexicon,
    lexiconMap,
    userWords,
    profile,
    hasApiConfigured,
    setActiveTab,
    updateProfile,
    lookupLexeme,
    recordFirstGuessResult,
    triggerNekoCategory,
    notePeekedWords,
    saveReadCompletion,
    setGemiMood,
    restoreReadingSmile,
  } = useGameStore();

  const article = useMemo(
    () => articles.find((a) => a.id === activeArticleId) ?? articles[0],
    [articles, activeArticleId],
  );

  const startTimeRef = useRef<number>(Date.now());
  const [hoveredGroup, setHoveredGroup] = useState<string | null>(null);
  const [pendingGuess, setPendingGuess] = useState<{ lexeme: Lexeme; paragraph: ArticleParagraph } | null>(null);
  const [selectedLexeme, setSelectedLexeme] = useState<{ lexeme: Lexeme; sentence: string } | null>(null);
  const [shownHints, setShownHints] = useState<Record<number, boolean>>({});
  const [revealedMist, setRevealedMist] = useState<Record<number, boolean>>({});
  const [freeUsedParagraphs, setFreeUsedParagraphs] = useState<number[]>([]);
  const [caughtPeekParagraphs, setCaughtPeekParagraphs] = useState<number[]>([]);

  // Session guess & learned tracking
  const [sessionGuessCorrect, setSessionGuessCorrect] = useState(0);
  const [sessionGuessTotal, setSessionGuessTotal] = useState(0);
  const [sessionLookedUpIds, setSessionLookedUpIds] = useState<string[]>([]);

  // 3a: Objective comprehension quiz answers
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  // 4b: AI bonus translation challenge
  const [transInput, setTransInput] = useState('');
  const [transGrading, setTransGrading] = useState(false);
  const [transResult, setTransResult] = useState<TranslationGradeResult | null>(null);
  const [transError, setTransError] = useState<string | null>(null);

  // 3b: Free Discussion Drawer
  const [chatOpen, setChatOpen] = useState(false);
  const [quotedText, setQuotedText] = useState('');
  const [selectionQuote, setSelectionQuote] = useState('');

  // 5.6: Ceremonial Completion Modal
  const [completionSummary, setCompletionSummary] = useState<CompletionSummary | null>(null);

  useEffect(() => {
    startTimeRef.current = Date.now();
    setShownHints({});
    setRevealedMist({});
    setFreeUsedParagraphs([]);
    setCaughtPeekParagraphs([]);
    setPendingGuess(null);
    setSelectedLexeme(null);
    setQuizAnswers({});
    setSessionGuessCorrect(0);
    setSessionGuessTotal(0);
    setSessionLookedUpIds([]);
    setTransInput('');
    setTransResult(null);
    setTransError(null);
    setCompletionSummary(null);
    setQuotedText('');
    setSelectionQuote('');
  }, [article?.id]);

  if (!article) return null;

  const freeAllowanceTotal = 1;
  const freeAllowanceLeft = Math.max(0, freeAllowanceTotal - freeUsedParagraphs.length);
  const predictedChest: ChestTier =
    caughtPeekParagraphs.length === 0
      ? 'gold'
      : caughtPeekParagraphs.length >= Math.ceil(article.paragraphs.length / 2)
        ? 'bronze'
        : 'silver';

  const quizList = article.comprehensionQuiz ?? [];
  const answeredQuizCount = quizList.filter((q) => typeof quizAnswers[q.id] === 'number').length;
  const allQuizzesDone = quizList.length === 0 || answeredQuizCount === quizList.length;
  const quizCorrectCount = quizList.filter((q) => quizAnswers[q.id] === q.correctIndex).length;

  const handleTextSelection = () => {
    const sel = window.getSelection()?.toString().trim() ?? '';
    if (sel.length >= 8 && sel.length <= 420) {
      setSelectionQuote(sel);
    } else {
      setSelectionQuote('');
    }
  };

  const handleUnlockParagraph = async (p: ArticleParagraph) => {
    setRevealedMist((s) => ({ ...s, [p.index]: true }));
    if (freeUsedParagraphs.includes(p.index) || caughtPeekParagraphs.includes(p.index)) return;

    if (freeAllowanceLeft > 0) {
      sfx.playSoftTap();
      setFreeUsedParagraphs((arr) => [...arr, p.index]);
      triggerNekoCategory('free_peek_used');
      return;
    }

    const nextCaught = [...caughtPeekParagraphs, p.index];
    setCaughtPeekParagraphs(nextCaught);
    if (nextCaught.length === 1) {
      triggerNekoCategory('peek_caught_light');
    } else if (nextCaught.length < Math.ceil(article.paragraphs.length / 2)) {
      triggerNekoCategory('peek_caught_medium');
      await notePeekedWords(p.keyLexemeIds);
    } else {
      triggerNekoCategory('peek_caught_heavy');
      await notePeekedWords(p.keyLexemeIds);
    }
  };

  const openLexemeDrawer = async (lex: Lexeme, paragraph: ArticleParagraph, customMoodSpeech?: string) => {
    setSelectedLexeme({ lexeme: lex, sentence: paragraph.en });
    setSessionLookedUpIds((prev) => (prev.includes(lex.id) ? prev : [...prev, lex.id]));
    await lookupLexeme(lex.id, {
      articleId: article.id,
      paragraphIndex: paragraph.index,
      sentence: paragraph.en,
    });
    // 5.1: Switch to reading_focus ONLY while inspecting a word!
    setGemiMood(
      'reading_focus',
      'px_read',
      customMoodSpeech ?? `我来帮你翻翻「${lex.headword}」的搭配和例句喵~关掉窗口后我再继续陪你往下读！`,
    );
  };

  const handleTokenClick = async (tok: ArticleToken, paragraph: ArticleParagraph) => {
    if (!tok.lexemeId) return;
    const lex = lexiconMap[tok.lexemeId];
    if (!lex) return;
    sfx.playClick();

    // 5.5: Trigger First-Encounter Guess Challenge for first-time key/advanced expressions!
    const existing = userWords[lex.id];
    const isTargetExpression =
      Boolean(tok.phraseGroupId) ||
      paragraph.keyLexemeIds.includes(lex.id) ||
      lex.kind !== 'word' ||
      lex.cefr === 'B2' ||
      lex.cefr === 'C1' ||
      lex.cefr === 'C2';

    if (isTargetExpression && !existing?.firstGuessDone) {
      setGemiMood(
        'reading_focus',
        'px_read',
        `咦，第一次点开「${lex.headword}」喵！先结合上下文猜一猜它的意思，猜中有 +15 星砂奖励哦~`,
      );
      setPendingGuess({ lexeme: lex, paragraph });
      return;
    }

    await openLexemeDrawer(lex, paragraph);
  };

  const handleGuessComplete = async (guessedCorrectly: boolean | null) => {
    if (!pendingGuess) return;
    const { lexeme, paragraph } = pendingGuess;
    setPendingGuess(null);

    if (guessedCorrectly !== null) {
      setSessionGuessTotal((n) => n + 1);
      if (guessedCorrectly) setSessionGuessCorrect((n) => n + 1);
      await recordFirstGuessResult(lexeme.id, guessedCorrectly, lexeme.headword);
      await openLexemeDrawer(
        lexeme,
        paragraph,
        guessedCorrectly
          ? `太强啦主人！「${lexeme.headword}」猜得一击即中，快再瞄一眼它的固定搭配和例句吧~`
          : `没关系喵！我已经帮你把「${lexeme.headword}」翻出来了，结合例句看一遍就牢牢记住啦~`,
      );
    } else {
      await openLexemeDrawer(lexeme, paragraph);
    }
  };

  const handleCloseLexemeDrawer = () => {
    sfx.playSoftTap();
    setSelectedLexeme(null);
    // 5.1: Immediately restore Gemi smiling warmly at the player!
    restoreReadingSmile();
  };

  const handleSelectQuizOption = (qId: string, optIdx: number, correctIdx: number) => {
    if (typeof quizAnswers[qId] === 'number') return;
    setQuizAnswers((prev) => ({ ...prev, [qId]: optIdx }));
    if (optIdx === correctIdx) {
      sfx.playGuessCorrect();
    } else {
      sfx.playGuessWrong();
    }
  };

  const handleGradeTranslation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!article.translationChallenge || !transInput.trim() || transGrading) return;
    sfx.playClick();
    setTransGrading(true);
    setTransError(null);
    try {
      const res = await gradeTranslationChallenge({
        challenge: article.translationChallenge,
        userTranslation: transInput.trim(),
        cefr: article.cefr,
      });
      setTransResult(res);
      sfx.playGuessCorrect();
      setGemiMood(
        'praise_sparkle',
        'px_happy',
        `星辉互译得分 ${res.score} 分！${res.verdict}`,
      );
    } catch (err) {
      setTransError(err instanceof Error ? err.message : '评分请求失败');
    } finally {
      setTransGrading(false);
    }
  };

  const handleFinishReading = async () => {
    const readSeconds = Math.max(20, Math.round((Date.now() - startTimeRef.current) / 1000));
    const keyIds = Array.from(
      new Set([
        ...article.paragraphs.flatMap((p) => p.keyLexemeIds),
        ...sessionLookedUpIds,
      ]),
    );
    const summary = await saveReadCompletion({
      articleId: article.id,
      articleTitleEn: article.titleEn,
      articleTitleZh: article.titleZh,
      wordCount: article.wordCount,
      readSeconds,
      freePeeksUsed: freeUsedParagraphs.length,
      peekedParagraphs: caughtPeekParagraphs,
      totalParagraphs: article.paragraphs.length,
      quizCorrect: quizCorrectCount,
      quizTotal: quizList.length,
      guessCorrect: sessionGuessCorrect,
      guessTotal: sessionGuessTotal,
      bonusTranslationScore: transResult?.score,
      learnedLexemeIds: keyIds,
    });
    setCompletionSummary(summary);
  };

  const handleRestartCleanRun = () => {
    startTimeRef.current = Date.now();
    setShownHints({});
    setRevealedMist({});
    setFreeUsedParagraphs([]);
    setCaughtPeekParagraphs([]);
    setQuizAnswers({});
    setCompletionSummary(null);
    setGemiMood('idle_smile', 'px_walk', '复仇纯英挑战开始！这次咱们一口气零偷看拿回金宝箱喵！');
  };

  const getTokenStyle = (tok: ArticleToken) => {
    if (!tok.lexemeId) return 'text-slate-100';
    const lex = lexiconMap[tok.lexemeId];
    const isGroupHovered = Boolean(tok.phraseGroupId && hoveredGroup === tok.phraseGroupId);
    const uw = userWords[tok.lexemeId];
    if (isGroupHovered) {
      return 'cursor-pointer rounded bg-fuchsia-500/40 px-0.5 text-white underline decoration-fuchsia-300 decoration-2 underline-offset-4 transition';
    }
    if (uw?.inNekoNotebook) {
      return 'cursor-pointer rounded bg-pink-500/20 px-0.5 text-pink-100 underline decoration-pink-400 decoration-wavy underline-offset-4 hover:bg-pink-500/35';
    }
    if (uw?.stage === 'mastered') {
      return 'cursor-pointer text-slate-100 hover:bg-emerald-500/20 rounded px-0.5 transition';
    }
    if (uw?.stage === 'learning' || uw?.stage === 'familiar') {
      return 'cursor-pointer rounded bg-amber-400/15 px-0.5 text-amber-100 underline decoration-amber-300/70 underline-offset-4 hover:bg-amber-400/30';
    }
    const isPhraseOrAdvanced =
      Boolean(tok.phraseGroupId) ||
      (lex && (lex.kind !== 'word' || lex.cefr === 'B2' || lex.cefr === 'C1' || lex.cefr === 'C2'));
    if (isPhraseOrAdvanced) {
      return 'cursor-pointer rounded bg-purple-500/20 px-0.5 text-purple-100 underline decoration-purple-400/80 underline-offset-4 hover:bg-fuchsia-500/35 transition';
    }
    return 'cursor-pointer rounded text-slate-100 hover:bg-purple-500/25 hover:text-purple-100 transition';
  };

  return (
    <div className="space-y-5" onMouseUp={handleTextSelection}>
      {/* Sticky Telemetry + Speech Speed + Free Chat Bar */}
      <div className="sticky top-16 z-20 space-y-2.5 rounded-2xl border border-purple-400/25 bg-[#160c2e]/95 px-4 py-3 shadow-xl backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={() => setActiveTab('atlas')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/25 bg-purple-950/60 px-3 py-1.5 text-xs font-semibold text-purple-200 transition hover:bg-purple-900/60"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> 返回星图
          </button>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full border border-indigo-400/35 bg-indigo-500/20 px-2.5 py-1 text-indigo-200">
              🔭 豁免 {freeAllowanceLeft}/{freeAllowanceTotal}
            </span>
            <span
              className={`rounded-full border px-2.5 py-1 font-semibold ${
                caughtPeekParagraphs.length === 0
                  ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
                  : 'border-pink-400/45 bg-pink-500/20 text-pink-200'
              }`}
            >
              🐾 爪印 {caughtPeekParagraphs.length}
            </span>
            <span className="rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 font-semibold text-amber-200">
              {predictedChest === 'gold'
                ? '🏆 金宝箱'
                : predictedChest === 'silver'
                  ? '🥈 银宝箱'
                  : '🥉 铜宝箱'}
            </span>
            <button
              onClick={() => {
                sfx.playClick();
                setChatOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-3 py-1.5 text-xs font-bold text-white shadow hover:brightness-110"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              自由探讨 (AI)
            </button>
          </div>
        </div>

        {/* 4a: Adjustable TTS Speed Control (3 Presets + Slider, 0.95x Max) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-purple-400/15 pt-2 text-[11px]">
          <div className="flex items-center gap-1.5 text-purple-200">
            <Gauge className="h-3.5 w-3.5 text-fuchsia-300" />
            <span className="font-semibold">朗读语速：{profile.ttsRate.toFixed(2)}x</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              {SPEED_PRESETS.map((p) => {
                const active = Math.abs(profile.ttsRate - p.rate) < 0.03;
                return (
                  <button
                    key={p.label}
                    onClick={() => {
                      sfx.playSoftTap();
                      void updateProfile({ ttsRate: p.rate });
                    }}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition ${
                      active
                        ? 'border-fuchsia-400 bg-fuchsia-500/30 text-white'
                        : 'border-purple-400/20 bg-purple-950/60 text-purple-300 hover:border-purple-400/45'
                    }`}
                  >
                    {p.label} ({p.rate}x)
                  </button>
                );
              })}
            </div>
            <input
              type="range"
              min={0.55}
              max={0.95}
              step={0.05}
              value={profile.ttsRate}
              onChange={(e) => void updateProfile({ ttsRate: Number(e.target.value) })}
              className="w-24 accent-fuchsia-400"
              title="滑动精细调节朗读语速（最高 0.95x）"
            />
          </div>
        </div>

        {/* Floating Selection Quote Helper */}
        {selectionQuote && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-fuchsia-400/45 bg-fuchsia-950/70 px-3 py-1.5 text-xs">
            <span className="truncate text-fuchsia-100">已选中：“{selectionQuote}”</span>
            <button
              onClick={() => {
                sfx.playClick();
                setQuotedText(selectionQuote);
                setSelectionQuote('');
                setChatOpen(true);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-fuchsia-500 px-2.5 py-1 text-[11px] font-bold text-white hover:brightness-110"
            >
              <Quote className="h-3 w-3" /> 引用给 Gemi 探讨
            </button>
          </div>
        )}
      </div>

      {/* Article Paper Surface */}
      <article className="rounded-2xl border border-purple-400/20 bg-gradient-to-b from-[#1b1035]/95 to-[#130a26]/95 p-6 shadow-2xl sm:p-8">
        <header className="border-b border-purple-400/15 pb-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-purple-300">
            <span className="rounded-md border border-fuchsia-400/40 bg-fuchsia-500/20 px-2 py-0.5 font-bold text-fuchsia-200">
              {article.cefr}
            </span>
            <span>{article.wordCount} 词</span>
            <span>·</span>
            <span>约 {article.estimatedMinutes} 分钟</span>
            <span>·</span>
            <span className="text-purple-200/80">首次点击重点词可猜词赢星砂；拖选任意句子可发给 Gemi 探讨</span>
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {article.titleEn}
          </h1>
          <p className="mt-1 text-sm text-purple-300/75">{article.titleZh}</p>
        </header>

        {/* Paragraphs */}
        <div className="mt-6 space-y-8">
          {article.paragraphs.map((p) => {
            const isCaught = caughtPeekParagraphs.includes(p.index);
            const isFreeUsed = freeUsedParagraphs.includes(p.index);
            const isRevealed = Boolean(revealedMist[p.index]);
            const hintOpen = Boolean(shownHints[p.index]);

            return (
              <section
                key={p.index}
                className={`relative rounded-2xl border p-5 transition ${
                  isCaught
                    ? 'border-pink-400/40 bg-pink-950/15'
                    : 'border-purple-400/15 bg-[#120926]/65'
                }`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-purple-900/60 px-2 py-0.5 text-[11px] font-bold text-purple-200">
                      P{p.index + 1}
                    </span>
                    {isCaught && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-pink-500/25 px-2 py-0.5 text-[11px] font-semibold text-pink-200">
                        🐾 Gemi 抓包爪印
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      onClick={() => {
                        sfx.playSoftTap();
                        speakEnglish(p.en, profile.ttsAccent, profile.ttsRate);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-purple-400/25 bg-purple-950/60 px-2.5 py-1 text-xs text-purple-200 transition hover:border-purple-400/50 hover:text-white"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-fuchsia-300" />
                      朗读 ({profile.ttsRate}x)
                    </button>
                    {p.grammarHint && (
                      <button
                        onClick={() => {
                          sfx.playClick();
                          setShownHints((s) => ({ ...s, [p.index]: !s[p.index] }));
                        }}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs transition ${
                          hintOpen
                            ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                            : 'border-purple-400/25 bg-purple-950/60 text-purple-200 hover:border-emerald-400/40'
                        }`}
                      >
                        <Compass className="h-3.5 w-3.5" />
                        结构提示
                      </button>
                    )}
                    <button
                      onClick={() => {
                        sfx.playClick();
                        setQuotedText(p.en);
                        setChatOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-purple-400/25 bg-purple-950/60 px-2.5 py-1 text-xs text-purple-200 transition hover:border-fuchsia-400/50 hover:text-fuchsia-200"
                      title="引用本段内容与 Gemi 自由探讨"
                    >
                      <Quote className="h-3.5 w-3.5 text-fuchsia-300" />
                      探讨本段
                    </button>
                  </div>
                </div>

                {/* English Text */}
                <p className="text-[17px] leading-[1.95] tracking-[0.01em] text-slate-100">
                  {p.tokens && p.tokens.length > 0
                    ? p.tokens.map((tok, idx) => (
                        <span
                          key={idx}
                          onMouseEnter={() => tok.phraseGroupId && setHoveredGroup(tok.phraseGroupId)}
                          onMouseLeave={() => tok.phraseGroupId && setHoveredGroup(null)}
                          onClick={() => handleTokenClick(tok, p)}
                          className={getTokenStyle(tok)}
                        >
                          {tok.surface}
                        </span>
                      ))
                    : p.en}
                </p>

                {hintOpen && p.grammarHint && (
                  <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-950/35 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-100">
                    <strong className="text-emerald-300">🧭 无剧透意群提示：</strong>
                    {p.grammarHint}
                  </div>
                )}

                <StarMistControl
                  paragraph={p}
                  isRevealed={isRevealed}
                  wasCaughtPeek={isCaught}
                  usedFreeAllowance={isFreeUsed}
                  freeAllowanceLeft={freeAllowanceLeft}
                  onUnlock={() => handleUnlockParagraph(p)}
                  onReseal={() => setRevealedMist((s) => ({ ...s, [p.index]: false }))}
                />
              </section>
            );
          })}
        </div>

        {/* 3a: Objective Reading Comprehension & Cloze Verification */}
        {quizList.length > 0 && (
          <section className="mt-10 space-y-4 rounded-2xl border border-violet-400/30 bg-[#150b2d]/90 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/40 bg-violet-500/20 px-2.5 py-0.5 text-[11px] font-bold text-violet-200">
                  📝 客观阅读理解检验（完成即可结算通关）
                </span>
                <h2 className="mt-1.5 text-lg font-bold text-white">确认你真的读懂啦！每答对 1 题额外 +15 星砂</h2>
              </div>
              <div className="rounded-xl border border-purple-400/25 bg-purple-950/70 px-3 py-1.5 text-xs text-purple-200">
                进度：{answeredQuizCount}/{quizList.length} 题 · 当前答对{' '}
                <strong className="text-emerald-300">{quizCorrectCount}</strong> 题
              </div>
            </div>

            <div className="space-y-4">
              {quizList.map((q, qIdx) => {
                const picked = quizAnswers[q.id];
                const isDone = typeof picked === 'number';
                const badgeLabel = q.type === 'mcq' ? '阅读理解' : q.type === 'tf' ? '正误判断' : '语境选词填空';

                return (
                  <div key={q.id} className="rounded-xl border border-purple-400/20 bg-[#110823] p-4 space-y-3">
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5 shrink-0 rounded bg-purple-800/70 px-2 py-0.5 text-[10px] font-bold text-purple-100">
                        Q{qIdx + 1} · {badgeLabel}
                      </span>
                      <p className="text-sm font-semibold leading-relaxed text-white">{q.question}</p>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, oIdx) => {
                        let cls =
                          'border-purple-400/20 bg-purple-950/50 text-purple-100 hover:border-fuchsia-400/60';
                        if (isDone) {
                          if (oIdx === q.correctIndex) {
                            cls = 'border-emerald-400 bg-emerald-500/20 text-emerald-100 font-semibold';
                          } else if (oIdx === picked) {
                            cls = 'border-pink-400/60 bg-pink-500/20 text-pink-200';
                          } else {
                            cls = 'border-purple-400/10 bg-purple-950/25 text-purple-400/60';
                          }
                        }
                        return (
                          <button
                            key={oIdx}
                            onClick={() => handleSelectQuizOption(q.id, oIdx, q.correctIndex)}
                            disabled={isDone}
                            className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${cls}`}
                          >
                            <span>{opt}</span>
                            {isDone && oIdx === q.correctIndex && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />}
                            {isDone && oIdx === picked && oIdx !== q.correctIndex && (
                              <XCircle className="h-4 w-4 shrink-0 text-pink-300" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {isDone && (
                      <div className="rounded-lg bg-purple-950/70 px-3 py-2 text-xs text-purple-200">
                        💡 <strong className="text-fuchsia-200">解析：</strong>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 4b: AI Connected Bonus Challenge — Translation Output & Scoring */}
        {article.translationChallenge && (
          <section className="mt-6 rounded-2xl border border-amber-300/30 bg-gradient-to-br from-[#241247]/90 to-[#160b2f]/90 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
                <Sparkles className="h-4 w-4 text-amber-300" />
                <span>高阶输出加分题：星辉中英互译挑战（可选，最高额外 +50 星砂）</span>
              </div>
              {!hasApiConfigured && (
                <button
                  onClick={() => setActiveTab('settings')}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/25"
                >
                  <Lock className="h-3 w-3" /> 接入 API 解锁智能打分 →
                </button>
              )}
            </div>

            <div className="mt-3 rounded-xl border border-purple-400/20 bg-[#100822] p-3.5">
              <div className="text-[11px] text-purple-300/80">请尝试把下面这句核心中文译成自然地道的英文：</div>
              <p className="mt-1 text-sm font-semibold text-white">“{article.translationChallenge.promptZh}”</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-purple-300">
                <span>提示词块：</span>
                {article.translationChallenge.hintWords.map((w) => (
                  <span key={w} className="rounded bg-purple-900/70 px-2 py-0.5 text-fuchsia-200">
                    {w}
                  </span>
                ))}
              </div>
            </div>

            <form onSubmit={handleGradeTranslation} className="mt-3 space-y-2.5">
              <textarea
                rows={2}
                value={transInput}
                onChange={(e) => setTransInput(e.target.value)}
                disabled={!hasApiConfigured || transGrading}
                placeholder={
                  hasApiConfigured
                    ? 'Write your English translation here...'
                    : '连接 Gemini 或兼容模型 API 后即可在此作答并获得 Gemi 智能打分与润色！'
                }
                className="w-full rounded-xl border border-purple-400/25 bg-[#0c061b] px-3.5 py-2.5 text-sm text-white placeholder-purple-400/45 focus:border-amber-300 focus:outline-none disabled:opacity-55"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-purple-300/70">
                  主动英文输出是 B2→C1 突破的关键一步喵！
                </span>
                <button
                  type="submit"
                  disabled={!hasApiConfigured || !transInput.trim() || transGrading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-fuchsia-600 px-4 py-2 text-xs font-bold text-white shadow hover:brightness-110 disabled:opacity-45"
                >
                  {transGrading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  提交给 Gemi 打分
                </button>
              </div>
            </form>

            {transError && (
              <p className="mt-2 rounded-xl border border-pink-400/35 bg-pink-950/40 p-2.5 text-xs text-pink-200">
                {transError}
              </p>
            )}

            {transResult && (
              <div className="mt-3 space-y-2 rounded-xl border border-amber-300/40 bg-[#1a0e36] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-200">{transResult.verdict}</span>
                  <span className="rounded-full bg-amber-400/25 px-3 py-0.5 text-sm font-extrabold text-amber-200">
                    {transResult.score} / 100 分
                  </span>
                </div>
                <p className="text-emerald-200">
                  <strong>✨ 亮点：</strong>
                  {transResult.strengths}
                </p>
                <p className="text-purple-200">
                  <strong>🔧 可优化：</strong>
                  {transResult.improvements}
                </p>
                <p className="rounded-lg bg-purple-950/75 p-2.5 text-fuchsia-100">
                  <strong>📖 地道润色参考：</strong>
                  {transResult.polishedVersion}
                </p>
              </div>
            )}
          </section>
        )}

        {/* Final Ceremonial Settlement CTA */}
        <div className="mt-8 flex flex-col items-center gap-3 border-t border-purple-400/15 pt-6">
          <button
            onClick={handleFinishReading}
            disabled={!allQuizzesDone}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 px-8 py-3.5 text-base font-bold text-white shadow-xl shadow-fuchsia-900/40 transition hover:scale-[1.02] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Trophy className="h-5 w-5 text-amber-200" />
            {allQuizzesDone ? '完成本次共读探险 · 开启结算仪式 ✨' : `请先完成上方 ${quizList.length - answeredQuizCount} 道阅读检验题`}
          </button>
          <p className="text-xs text-purple-300/75">
            {caughtPeekParagraphs.length === 0
              ? '目前保持零偷看纪录！结算即可累加纯英连胜并领取星辉金宝箱 ✨'
              : `本篇触发了 ${caughtPeekParagraphs.length} 次偷看爪印，结算后可随时二刷纯英重读擦掉爪印哦~`}
          </p>
        </div>
      </article>

      {/* 5.5: First-Encounter Context Guess Modal */}
      {pendingGuess && (
        <FirstEncounterGuessModal
          lexeme={pendingGuess.lexeme}
          sentence={pendingGuess.paragraph.en}
          allLexicon={lexicon}
          onComplete={handleGuessComplete}
        />
      )}

      {/* Lexeme Side Drawer (restores idle_smile on close!) */}
      <LexemeDrawer
        lexeme={selectedLexeme?.lexeme ?? null}
        contextSentence={selectedLexeme?.sentence ?? ''}
        onClose={handleCloseLexemeDrawer}
      />

      {/* 3b: Free Discussion Drawer */}
      <FreeDiscussionDrawer
        article={article}
        open={chatOpen}
        quotedText={quotedText}
        onClearQuote={() => setQuotedText('')}
        onClose={() => setChatOpen(false)}
      />

      {/* 5.6: Ceremonial Completion Modal */}
      {completionSummary && (
        <CompletionModal
          summary={completionSummary}
          onRestartClean={handleRestartCleanRun}
          onGoCamp={() => {
            setCompletionSummary(null);
            setActiveTab('camp');
          }}
          onGoAtlas={() => {
            setCompletionSummary(null);
            setActiveTab('atlas');
          }}
          onClose={() => setCompletionSummary(null)}
        />
      )}
    </div>
  );
};
