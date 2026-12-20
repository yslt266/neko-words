import React, { useState } from 'react';
import { Flame, Heart, Lock, Sparkles } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { getStreakProgress } from '../data/campCatalog';

const PORTRAIT_MAP = {
  idle_smile: '/portraits/idle_smile.png',
  praise_sparkle: '/portraits/praise_sparkle.png',
  reading_focus: '/portraits/reading_focus.png',
  caught_squint: '/portraits/caught_squint.png',
  celebration: '/portraits/celebration.png',
};

const PIXEL_MAP = {
  px_idle: '/sprites/px_idle.png',
  px_walk: '/sprites/px_walk.png',
  px_read: '/sprites/px_read.png',
  px_happy: '/sprites/px_happy.png',
  px_catch: '/sprites/px_catch.png',
  px_sleep: '/sprites/px_sleep.png',
};

const MOOD_BADGE = {
  idle_smile: { label: '微笑伴读中 😊', color: 'bg-purple-500/20 text-purple-200 border-purple-400/30' },
  praise_sparkle: { label: '疯狂夸夸中 ✨', color: 'bg-amber-400/20 text-amber-200 border-amber-300/40' },
  reading_focus: { label: '翻书查词中 📖', color: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/30' },
  caught_squint: { label: '抓包偷看中 🔍', color: 'bg-pink-500/25 text-pink-200 border-pink-400/40' },
  celebration: { label: '通关大庆祝 🎉', color: 'bg-amber-400/30 text-amber-100 border-amber-300/60' },
};

export const NekoCompanionPanel: React.FC = () => {
  const {
    gemiExpression,
    pixelAnim,
    gemiSpeech,
    gemiShakeKey,
    affectionBurst,
    hasApiConfigured,
    profile,
    petGemi,
  } = useGameStore();
  const [petSpark, setPetSpark] = useState(false);

  const badge = MOOD_BADGE[gemiExpression];
  const isCatching = pixelAnim === 'px_catch';
  const isHappy = pixelAnim === 'px_happy';
  const streakInfo = getStreakProgress(profile.cleanStreak);

  const handlePet = () => {
    setPetSpark(true);
    petGemi();
    window.setTimeout(() => setPetSpark(false), 750);
  };

  return (
    <aside className="flex flex-col gap-3 rounded-2xl border border-purple-400/20 bg-gradient-to-b from-[#1d1138]/90 via-[#150c2b]/95 to-[#100921]/95 p-4 shadow-xl shadow-purple-950/40 backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-fuchsia-300" />
          <span className="font-bold tracking-wide text-purple-100">{profile.gemiName}</span>
          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.color}`}>
            {badge.label}
          </span>
        </div>

        {/* 5.3: Real AI Affection badge */}
        {hasApiConfigured ? (
          <div
            title="通过自由探讨与真诚输出由 AI 动态评估"
            className="flex items-center gap-1 rounded-full border border-pink-400/35 bg-pink-500/15 px-2 py-0.5 text-xs font-semibold text-pink-200"
          >
            <Heart className="h-3.5 w-3.5 fill-pink-400 text-pink-400" />
            <span>{profile.affection}</span>
          </div>
        ) : (
          <div
            title="前往“模型设置”接入 API 后开启真实好感度羁绊"
            className="flex items-center gap-1 rounded-full border border-purple-400/25 bg-purple-950/60 px-2 py-0.5 text-[10px] text-purple-300/75"
          >
            <Lock className="h-3 w-3" />
            <span>API好感</span>
          </div>
        )}
      </div>

      {/* Anime Portrait Showcase */}
      <div
        key={`portrait-${gemiShakeKey}`}
        className={`relative flex h-60 items-end justify-center overflow-hidden rounded-xl border border-purple-400/20 bg-gradient-to-b from-purple-900/40 via-fuchsia-950/30 to-[#120a24] ${
          isCatching ? 'animate-catch-shake ring-2 ring-pink-400/60' : ''
        }`}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(192,132,252,0.22),transparent_68%)]" />
        <img
          src={PORTRAIT_MAP[gemiExpression]}
          onError={(e) => {
            // Graceful fallback before Codex delivers celebration.png
            const target = e.currentTarget;
            if (!target.src.endsWith('praise_sparkle.png')) {
              target.src = '/portraits/praise_sparkle.png';
            }
          }}
          alt="Gemi Anime Portrait"
          className={`relative z-10 max-h-[228px] w-auto object-contain drop-shadow-[0_10px_24px_rgba(168,85,247,0.35)] transition-all duration-300 ${
            gemiExpression === 'idle_smile' ? 'scale-105 translate-y-2' : ''
          }`}
        />

        {/* Floating Affection Burst Effect (5.3) */}
        {affectionBurst && (
          <div
            key={affectionBurst.key}
            className={`pointer-events-none absolute inset-x-3 top-3 z-30 animate-affection-burst rounded-xl border px-3 py-1.5 text-center text-xs font-bold shadow-xl backdrop-blur-md ${
              affectionBurst.delta > 0
                ? 'border-pink-300/70 bg-gradient-to-r from-pink-600/90 to-fuchsia-600/90 text-white'
                : 'border-slate-400/50 bg-slate-900/90 text-slate-200'
            }`}
          >
            <div>
              {affectionBurst.delta > 0 ? `💜 好感度 +${affectionBurst.delta} ✨` : `💔 好感度 ${affectionBurst.delta}`}
            </div>
            {affectionBurst.reason && (
              <div className="mt-0.5 text-[10px] font-normal opacity-95">{affectionBurst.reason}</div>
            )}
          </div>
        )}

        {petSpark && (
          <div className="pointer-events-none absolute right-4 top-3 z-20 animate-bounce text-lg">
            ✨🐾
          </div>
        )}
      </div>

      {/* Speech Bubble */}
      <div className="relative rounded-xl border border-purple-300/20 bg-purple-950/60 p-3 text-sm leading-relaxed text-purple-100 shadow-inner">
        <div className="absolute -top-2 left-8 h-3 w-3 rotate-45 border-l border-t border-purple-300/20 bg-[#251348]" />
        <p>{gemiSpeech}</p>
      </div>

      {/* 5.2: Clean Reading Streak Progress & Expected Reward Card */}
      <div className="rounded-xl border border-amber-300/25 bg-gradient-to-r from-purple-950/75 via-[#251245]/80 to-fuchsia-950/60 p-3">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1 font-bold text-amber-200">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            纯英连胜：{profile.cleanStreak} 篇
          </span>
          <span className="text-[11px] font-semibold text-fuchsia-200">
            当前星砂加成 +{streakInfo.activeBonusPct}%
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-purple-950/90">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-fuchsia-400 to-pink-400 transition-all duration-500"
            style={{ width: `${Math.max(8, streakInfo.progressPct)}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-purple-200/80">
          <span>
            {streakInfo.remaining > 0
              ? `再连胜 ${streakInfo.remaining} 篇解锁「${streakInfo.next.title}」`
              : `已达成最高称号「${streakInfo.next.title}」`}
          </span>
          <span className="font-semibold text-amber-300">+{streakInfo.next.bonusDust} 星砂</span>
        </div>
      </div>

      {/* Interactive Pixel Gemi Mini Stage */}
      <div className="flex items-center justify-between rounded-xl border border-purple-400/20 bg-[#120a26]/90 px-3 py-2.5">
        <button
          onClick={handlePet}
          title="点我摸摸头互动！"
          className="group relative flex items-center gap-3 text-left focus:outline-none"
        >
          <div
            key={`px-${gemiShakeKey}`}
            className={`flex h-16 w-16 items-center justify-center rounded-xl border border-purple-400/25 bg-gradient-to-br from-purple-800/40 to-fuchsia-900/30 p-1 transition-transform group-hover:scale-105 ${
              isCatching
                ? 'animate-catch-shake border-pink-400/70'
                : isHappy
                  ? 'animate-happy-bounce border-amber-300/60'
                  : 'animate-float-slow'
            }`}
          >
            <img
              src={PIXEL_MAP[pixelAnim]}
              alt="Pixel Gemi"
              className="pixel-art h-14 w-14 object-contain"
            />
          </div>
          <div>
            <div className="text-xs font-semibold text-purple-200 group-hover:text-fuchsia-200">
              像素小 Gemi · 摸摸头
            </div>
            <div className="mt-0.5 text-[11px] text-purple-300/70">
              {isCatching
                ? '正在拿放大镜盯紧星雾！'
                : isHappy
                  ? '开心得尾巴摇成螺旋桨~'
                  : '陪主人一起探险看书中'}
            </div>
          </div>
        </button>
      </div>
    </aside>
  );
};
