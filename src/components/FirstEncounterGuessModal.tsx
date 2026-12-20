import React, { useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, Sparkles, XCircle } from 'lucide-react';
import type { Lexeme } from '../types';

interface Props {
  lexeme: Lexeme;
  sentence: string;
  allLexicon: Lexeme[];
  onComplete: (guessedCorrectly: boolean | null) => void;
}

export const FirstEncounterGuessModal: React.FC<Props> = ({
  lexeme,
  sentence,
  allLexicon,
  onComplete,
}) => {
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);

  const correctMeaning = lexeme.senses[0]?.zh || '查看详细释义';

  const { options, correctIdx } = useMemo(() => {
    // Pick 3 plausible distractors from same CEFR/kind without duplicating the real meaning
    const pool = allLexicon.filter(
      (l) =>
        l.id !== lexeme.id &&
        l.senses[0]?.zh &&
        l.senses[0].zh !== correctMeaning &&
        (l.kind === lexeme.kind || l.cefr === lexeme.cefr),
    );
    const fallbackPool = allLexicon.filter(
      (l) => l.id !== lexeme.id && l.senses[0]?.zh && l.senses[0].zh !== correctMeaning,
    );
    const source = pool.length >= 6 ? pool : fallbackPool;

    // Deterministic-ish shuffle seeded by lexeme id
    const shuffled = [...source].sort((a, b) => {
      const ha = (a.id.charCodeAt(0) * 31 + lexeme.id.length * 17) % 97;
      const hb = (b.id.charCodeAt(0) * 31 + lexeme.id.length * 17) % 97;
      return ha - hb;
    });

    const distractors: string[] = [];
    for (const item of shuffled) {
      const m = item.senses[0].zh.split(/[；;]/)[0].trim();
      if (m && m !== correctMeaning && !distractors.includes(m)) {
        distractors.push(m);
      }
      if (distractors.length >= 3) break;
    }

    const correctShort = correctMeaning.split(/[；;]/)[0].trim() || correctMeaning;
    const combined = [correctShort, ...distractors];
    // Deterministic slot for correct answer
    const targetSlot = lexeme.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % combined.length;
    [combined[0], combined[targetSlot]] = [combined[targetSlot], combined[0]];

    return { options: combined, correctIdx: targetSlot };
  }, [allLexicon, lexeme, correctMeaning]);

  const answered = pickedIndex !== null;
  const isCorrect = pickedIndex === correctIdx;

  const handleChoose = (idx: number) => {
    if (answered) return;
    setPickedIndex(idx);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg space-y-4 rounded-2xl border border-fuchsia-400/40 bg-gradient-to-b from-[#211142] to-[#140b29] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-200">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Gemi 初见猜词挑战 · 猜中 +15 星砂，猜错无惩罚！</span>
          </div>
          <button
            onClick={() => onComplete(null)}
            className="text-xs text-purple-300/75 hover:text-white"
          >
            跳过直接看词典 →
          </button>
        </div>

        <div className="rounded-xl border border-purple-400/20 bg-[#100822] p-4">
          <div className="text-xs text-purple-300/75">在当前语境中，下面这个表达最可能是什么意思？</div>
          <div className="mt-1.5 text-xl font-extrabold text-fuchsia-200">{lexeme.headword}</div>
          <p className="mt-2.5 text-sm leading-relaxed text-purple-100/90">“{sentence}”</p>
        </div>

        <div className="space-y-2">
          {options.map((opt, idx) => {
            let cls =
              'border-purple-400/25 bg-purple-950/55 text-purple-100 hover:border-fuchsia-400/60 hover:bg-purple-900/60';
            if (answered) {
              if (idx === correctIdx) {
                cls = 'border-emerald-400 bg-emerald-500/25 text-emerald-100 font-semibold';
              } else if (idx === pickedIndex) {
                cls = 'border-pink-400/60 bg-pink-500/20 text-pink-200';
              } else {
                cls = 'border-purple-400/15 bg-purple-950/30 text-purple-300/50';
              }
            }
            return (
              <button
                key={idx}
                onClick={() => handleChoose(idx)}
                disabled={answered}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${cls}`}
              >
                <span>
                  <strong className="mr-2 text-fuchsia-300">{String.fromCharCode(65 + idx)}.</strong>
                  {opt}
                </span>
                {answered && idx === correctIdx && <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
                {answered && idx === pickedIndex && idx !== correctIdx && <XCircle className="h-4 w-4 text-pink-300" />}
              </button>
            );
          })}
        </div>

        {answered && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-purple-400/25 bg-purple-950/70 px-4 py-3">
            <div className="text-xs leading-relaxed">
              {isCorrect ? (
                <span className="font-bold text-emerald-300">
                  ✨ 猜中啦！语感超敏锐，获得 +15 星砂奖励！
                </span>
              ) : (
                <span className="text-purple-200">
                  💡 没关系（无任何惩罚）！答案是 <strong className="text-emerald-300">{options[correctIdx]}</strong>
                </span>
              )}
            </div>
            <button
              onClick={() => onComplete(isCorrect)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-4 py-2 text-xs font-bold text-white shadow hover:brightness-110"
            >
              <Sparkles className="h-3.5 w-3.5" />
              展开完整词典面板 →
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
