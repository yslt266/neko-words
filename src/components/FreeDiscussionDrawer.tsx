import React, { useState } from 'react';
import { BookOpen, Heart, Loader2, MessageCircle, Quote, Send, Sparkles, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { freeDiscussWithGemi } from '../services/llm';
import { sfx } from '../services/sfx';
import type { ReadingArticle } from '../types';

interface Props {
  article: ReadingArticle;
  open: boolean;
  quotedText: string;
  onClearQuote: () => void;
  onClose: () => void;
}

interface ChatMsg {
  role: 'user' | 'gemi';
  text: string;
  quote?: string;
  affectionDelta?: number;
  affectionReason?: string;
}

export const FreeDiscussionDrawer: React.FC<Props> = ({
  article,
  open,
  quotedText,
  onClearQuote,
  onClose,
}) => {
  const { hasApiConfigured, profile, applyAiAffection, setActiveTab, setGemiMood } = useGameStore();
  const [includeFullArticle, setIncludeFullArticle] = useState(true);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'gemi',
      text: `主人！随时可以选中文章里的任意句子，或者直接带上整篇《${article.titleZh}》和我自由探讨喵~ 不管是聊观点、吐槽细节、问语法，还是试着用英文表达想法，我都会认真倾听哦！`,
    },
  ]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    sfx.playClick();
    const userText = input.trim();
    const currentQuote = quotedText.trim();
    setInput('');
    setError(null);
    if (currentQuote) onClearQuote();

    const nextHistory: ChatMsg[] = [
      ...messages,
      { role: 'user', text: userText, quote: currentQuote || undefined },
    ];
    setMessages(nextHistory);
    setSending(true);

    try {
      const res = await freeDiscussWithGemi({
        article,
        selectedQuote: currentQuote || undefined,
        includeFullArticle,
        history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        userMessage: userText,
        masterName: profile.masterName,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'gemi',
          text: res.reply,
          affectionDelta: res.affectionDelta,
          affectionReason: res.affectionReason,
        },
      ]);

      if (res.affectionDelta !== 0) {
        await applyAiAffection(res.affectionDelta, res.affectionReason);
      }
      if (res.affectionDelta > 0) {
        setGemiMood('praise_sparkle', 'px_happy', `刚才聊得超开心喵！${res.affectionReason || '好感度上升啦~'}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '请求失败，请检查模型配置。');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-40 flex w-full max-w-lg flex-col border-l border-fuchsia-400/30 bg-[#140b29]/95 shadow-2xl shadow-black/75 backdrop-blur-xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-purple-400/20 px-5 py-4">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-5 w-5 text-fuchsia-300" />
          <div>
            <h3 className="text-sm font-bold text-white">与 {profile.gemiName} 自由探讨（AI 共读聊天室）</h3>
            <p className="text-[11px] text-purple-300/75">
              真诚交流想法、试着用英文输出，由 Gemi 自主评定真实好感度 💜
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            sfx.playClick();
            onClose();
          }}
          className="rounded-lg p-1.5 text-purple-300 hover:bg-purple-900/60 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Context Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-400/15 bg-[#1b0f38]/80 px-5 py-2.5 text-xs">
        <label className="inline-flex cursor-pointer items-center gap-2 text-purple-200">
          <input
            type="checkbox"
            checked={includeFullArticle}
            onChange={(e) => {
              sfx.playSoftTap();
              setIncludeFullArticle(e.target.checked);
            }}
            className="h-3.5 w-3.5 accent-fuchsia-500"
          />
          <BookOpen className="h-3.5 w-3.5 text-fuchsia-300" />
          <span>携带整篇文章上下文给 AI</span>
        </label>

        {hasApiConfigured ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-pink-400/35 bg-pink-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-pink-200">
            <Heart className="h-3 w-3 fill-pink-400 text-pink-400" /> 真实好感已开启 ({profile.affection})
          </span>
        ) : (
          <button
            onClick={() => {
              onClose();
              setActiveTab('settings');
            }}
            className="rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/25"
          >
            未配置 API · 点此去设置 →
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-5 text-sm">
        {messages.map((m, i) => (
          <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
            {m.quote && (
              <div className="mb-1 max-w-[88%] rounded-lg border-l-2 border-fuchsia-400 bg-purple-950/70 px-2.5 py-1.5 text-[11px] italic text-purple-200/85">
                “{m.quote}”
              </div>
            )}
            <div
              className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 leading-relaxed ${
                m.role === 'user'
                  ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white'
                  : 'border border-purple-400/25 bg-[#1e103b] text-purple-100'
              }`}
            >
              {m.text}
            </div>
            {typeof m.affectionDelta === 'number' && m.affectionDelta !== 0 && (
              <div
                className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  m.affectionDelta > 0
                    ? 'border border-pink-400/40 bg-pink-500/20 text-pink-200'
                    : 'border border-slate-500/40 bg-slate-800/70 text-slate-300'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                好感度 {m.affectionDelta > 0 ? `+${m.affectionDelta}` : m.affectionDelta}
                {m.affectionReason ? ` · ${m.affectionReason}` : ''}
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-purple-300">
            <Loader2 className="h-4 w-4 animate-spin text-fuchsia-400" />
            <span>{profile.gemiName} 正在认真思考你的话...</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-pink-400/40 bg-pink-950/40 p-3 text-xs text-pink-200">
            {error}
          </div>
        )}
      </div>

      {/* Quoted Preview + Input */}
      <form onSubmit={handleSend} className="border-t border-purple-400/20 bg-[#120926] p-4 space-y-2.5">
        {quotedText && (
          <div className="flex items-start justify-between gap-2 rounded-xl border border-fuchsia-400/35 bg-purple-950/70 px-3 py-2 text-xs text-purple-100">
            <div className="flex items-start gap-1.5">
              <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
              <span className="line-clamp-3 italic">“{quotedText}”</span>
            </div>
            <button type="button" onClick={onClearQuote} className="text-purple-300 hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="flex gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend(e);
              }
            }}
            placeholder={
              hasApiConfigured
                ? '聊一聊你对这篇文章的看法、提问任意句子，或试着用英文表达感受（Enter 发送）...'
                : '请先在“模型设置”配置 Gemini 或兼容 API Key 以开启自由探讨...'
            }
            className="flex-1 resize-none rounded-xl border border-purple-400/25 bg-[#0b0518] px-3 py-2 text-xs text-white placeholder-purple-400/50 focus:border-fuchsia-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-4 text-xs font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-45"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
