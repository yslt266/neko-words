import { create } from 'zustand';
import { db, DEFAULT_PROFILE, ensureSeedDataLoaded, resetLocalGameData } from '../db/database';
import {
  addWordsToNekoNotebook,
  createInitialWordState,
  recordWordLookup,
  reviewWordWithFsrs,
  setWordStage,
} from '../services/fsrsService';
import { sfx } from '../services/sfx';
import type { Grade } from 'ts-fsrs';
import type {
  AdventureProfile,
  ArticleReadRecord,
  ChestTier,
  ExampleSentence,
  GemiExpression,
  LLMProviderConfig,
  Lexeme,
  MasteryStage,
  NekoLinesBundle,
  PixelAnimState,
  ReadingArticle,
  SavedContext,
  UserWordState,
} from '../types';
import { CAMP_ITEMS, getStreakProgress, STREAK_MILESTONES } from '../data/campCatalog';

export type AppTab = 'atlas' | 'reader' | 'review' | 'camp' | 'settings';

export interface CompletionSummary {
  articleTitleEn: string;
  articleTitleZh: string;
  wordCount: number;
  readSeconds: number;
  chestTier: ChestTier;
  baseDust: number;
  streakBonusDust: number;
  milestoneBonusDust: number;
  milestoneTitle?: string;
  quizBonusDust: number;
  translationBonusDust: number;
  totalDustEarned: number;
  pawCleared: boolean;
  cleanRun: boolean;
  newCleanStreak: number;
  peekCount: number;
  quizCorrect: number;
  quizTotal: number;
  quizAccuracy: number;
  guessCorrect: number;
  guessTotal: number;
  bonusTranslationScore?: number;
  closingRemark: string;
}

interface GameStore {
  initialized: boolean;
  activeTab: AppTab;
  activeArticleId: string | null;

  lexicon: Lexeme[];
  lexiconMap: Record<string, Lexeme>;
  examples: ExampleSentence[];
  articles: ReadingArticle[];
  userWords: Record<string, UserWordState>;
  readRecords: Record<string, ArticleReadRecord>;
  profile: AdventureProfile;
  llmConfigs: LLMProviderConfig[];
  hasApiConfigured: boolean;
  nekoLines: NekoLinesBundle | null;

  // Live Gemi companion state
  gemiExpression: GemiExpression;
  pixelAnim: PixelAnimState;
  gemiSpeech: string;
  gemiShakeKey: number;
  affectionBurst: { delta: number; reason: string; key: number } | null;
  toastMessage: string | null;
  sfxMuted: boolean;

  init: () => Promise<void>;
  toggleSfxMute: () => void;
  setActiveTab: (tab: AppTab) => void;
  openArticle: (articleId: string) => void;
  setGemiMood: (expression: GemiExpression, pixelAnim: PixelAnimState, speech: string, shake?: boolean) => void;
  restoreReadingSmile: (customSpeech?: string) => void;
  triggerNekoCategory: (category: string, fallbackText?: string) => void;
  petGemi: () => void;
  applyAiAffection: (delta: number, reason: string) => Promise<void>;
  showToast: (msg: string) => void;

  // Lexeme & FSRS actions
  lookupLexeme: (lexemeId: string, context?: Omit<SavedContext, 'savedAt'>) => Promise<void>;
  recordFirstGuessResult: (lexemeId: string, correct: boolean, headword: string) => Promise<void>;
  updateLexemeStage: (lexemeId: string, stage: MasteryStage) => Promise<void>;
  submitFsrsReview: (lexemeId: string, rating: Grade) => Promise<void>;
  notePeekedWords: (lexemeIds: string[]) => Promise<void>;

  // Reading & Ceremonial Completion
  saveReadCompletion: (params: {
    articleId: string;
    articleTitleEn: string;
    articleTitleZh: string;
    wordCount: number;
    readSeconds: number;
    freePeeksUsed: number;
    peekedParagraphs: number[];
    totalParagraphs: number;
    quizCorrect: number;
    quizTotal: number;
    guessCorrect: number;
    guessTotal: number;
    bonusTranslationScore?: number;
    learnedLexemeIds: string[];
  }) => Promise<CompletionSummary>;

  addCustomArticle: (article: ReadingArticle) => Promise<void>;
  buyCampItem: (itemId: string) => Promise<boolean>;
  toggleEquipCampItem: (itemId: string) => Promise<void>;
  updateProfile: (patch: Partial<AdventureProfile>) => Promise<void>;
  saveLLMConfig: (config: LLMProviderConfig) => Promise<void>;
  setActiveLLMConfig: (id: string) => Promise<void>;
  resetProgress: (includePersonalConfig: boolean) => Promise<void>;
}

function mapExpression(raw: string): GemiExpression {
  if (raw === 'praise_sparkle') return 'praise_sparkle';
  if (raw === 'reading_focus') return 'reading_focus';
  if (raw === 'caught_squint' || raw === 'caught_pout') return 'caught_squint';
  if (raw === 'celebration') return 'celebration';
  return 'idle_smile';
}

function hydrateProfile(raw: Partial<AdventureProfile> | undefined): AdventureProfile {
  const merged: AdventureProfile = {
    ...DEFAULT_PROFILE,
    ...(raw ?? {}),
    affectionLogs: Array.isArray(raw?.affectionLogs) ? raw!.affectionLogs : [],
    unlockedItemIds: Array.isArray(raw?.unlockedItemIds) ? raw!.unlockedItemIds : DEFAULT_PROFILE.unlockedItemIds,
    equippedItemIds: Array.isArray(raw?.equippedItemIds) ? raw!.equippedItemIds : DEFAULT_PROFILE.equippedItemIds,
  };
  // Clamp TTS rate so current max speed is 0.95x
  merged.ttsRate = Math.min(0.95, Math.max(0.55, merged.ttsRate || 0.8));
  return merged;
}

function computeHasApi(configs: LLMProviderConfig[]): boolean {
  return configs.some((c) => c.enabled && c.apiKey.trim().length > 0);
}

export const useGameStore = create<GameStore>((set, get) => ({
  initialized: false,
  activeTab: 'atlas',
  activeArticleId: null,

  lexicon: [],
  lexiconMap: {},
  examples: [],
  articles: [],
  userWords: {},
  readRecords: {},
  profile: DEFAULT_PROFILE,
  llmConfigs: [],
  hasApiConfigured: false,
  nekoLines: null,

  gemiExpression: 'idle_smile',
  pixelAnim: 'px_idle',
  gemiSpeech: '欢迎来到双子星语图书馆，主人！今天咱们一起翻开哪片文字遗迹喵？',
  gemiShakeKey: 0,
  affectionBurst: null,
  toastMessage: null,
  sfxMuted: sfx.isMuted(),

  init: async () => {
    if (get().initialized) return;
    await ensureSeedDataLoaded();

    const [lexicon, examples, articles, userWordArr, recordArr, rawProfile, llmConfigs, nekoRes] = await Promise.all([
      db.lexicon.toArray(),
      db.examples.toArray(),
      db.articles.toArray(),
      db.userWords.toArray(),
      db.readRecords.toArray(),
      db.profile.get('player'),
      db.llmConfigs.toArray(),
      fetch('/data/neko_lines.json').then((r) => r.json() as Promise<NekoLinesBundle>).catch(() => null),
    ]);

    const profile = hydrateProfile(rawProfile);
    await db.profile.put(profile);

    const lexiconMap: Record<string, Lexeme> = {};
    for (const l of lexicon) lexiconMap[l.id] = l;

    const userWords: Record<string, UserWordState> = {};
    for (const uw of userWordArr) userWords[uw.lexemeId] = uw;

    const readRecords: Record<string, ArticleReadRecord> = {};
    for (const rr of recordArr) readRecords[rr.articleId] = rr;

    const hour = new Date().getHours();
    const greetingCat = hour >= 22 || hour < 5 ? 'greeting_night' : 'greeting_morning';

    set({
      initialized: true,
      lexicon,
      lexiconMap,
      examples,
      articles,
      userWords,
      readRecords,
      profile,
      llmConfigs,
      hasApiConfigured: computeHasApi(llmConfigs),
      nekoLines: nekoRes,
    });

    get().triggerNekoCategory(greetingCat);
  },

  toggleSfxMute: () => {
    const next = !get().sfxMuted;
    sfx.setMuted(next);
    set({ sfxMuted: next });
    if (!next) sfx.playClick();
  },

  setActiveTab: (tab) => {
    sfx.playClick();
    set({ activeTab: tab });
    if (tab === 'atlas') {
      set({ gemiExpression: 'idle_smile', pixelAnim: 'px_walk' });
    } else if (tab === 'reader') {
      set({ gemiExpression: 'idle_smile', pixelAnim: 'px_read' });
    } else if (tab === 'review') {
      set({
        gemiExpression: 'reading_focus',
        pixelAnim: 'px_read',
        gemiSpeech: '拿出我的星语手账啦！咱们在真实语境里把这些地道表达再回味一遍喵~',
      });
    } else if (tab === 'camp') {
      set({
        gemiExpression: 'idle_smile',
        pixelAnim: 'px_idle',
        gemiSpeech: '回到咱们的星空书房啦！看看你亲手布置的家具、图鉴收藏和战绩档案吧~',
      });
    }
  },

  openArticle: (articleId) => {
    sfx.playClick();
    const art = get().articles.find((a) => a.id === articleId);
    // 5.1: While reading normally, Gemi smiles warmly watching the player (idle_smile)
    set({
      activeArticleId: articleId,
      activeTab: 'reader',
      gemiExpression: 'idle_smile',
      pixelAnim: 'px_read',
      gemiSpeech: art?.nekoIntro || '出发读长文啦！我正微笑着陪你一起看呢，遇到生词点一下我再一起查书喵~',
    });
  },

  setGemiMood: (expression, pixelAnim, speech, shake = false) => {
    set((s) => ({
      gemiExpression: expression,
      pixelAnim,
      gemiSpeech: speech,
      gemiShakeKey: shake ? s.gemiShakeKey + 1 : s.gemiShakeKey,
    }));
  },

  restoreReadingSmile: (customSpeech) => {
    set((s) => ({
      gemiExpression: 'idle_smile',
      pixelAnim: 'px_read',
      gemiSpeech: customSpeech ?? (s.activeTab === 'reader' ? '查明白啦~我们继续往后读吧，我就在旁边看着你喵！' : s.gemiSpeech),
    }));
  },

  triggerNekoCategory: (category, fallbackText) => {
    const bundle = get().nekoLines;
    const list = bundle?.categories?.[category];
    if (list && list.length > 0) {
      const picked = list[Math.floor(Math.random() * list.length)];
      const isCatch = category.startsWith('peek_caught');
      if (isCatch) sfx.playCaughtPeek();
      get().setGemiMood(mapExpression(picked.expression), picked.pixelAnim, picked.text, isCatch);
    } else if (fallbackText) {
      set({ gemiSpeech: fallbackText });
    }
  },

  petGemi: () => {
    // 5.3: Petting is playful & affectionate visual/audio feedback ONLY; genuine affection comes from AI real conversation!
    sfx.playSoftTap();
    const hasApi = get().hasApiConfigured;
    const lines = hasApi
      ? [
          '呼噜呼噜~摸头好舒服喵！想要更了解我、提升咱俩的真实羁绊，记得在阅读时多和我自由聊聊你的想法哦~',
          '嘿嘿，耳朵痒痒的喵~快把你对文章的真实感想讲给我听吧！',
        ]
      : [
          '呼噜呼噜~摸头充能完毕喵！（提示：前往“模型设置”接入 AI API 后，就可以通过自由探讨开启真实好感度羁绊系统哦~）',
          '喵呜~虽然现在是离线模式，但我也会一直陪主人认真看书哒！',
        ];
    set({
      gemiExpression: 'praise_sparkle',
      pixelAnim: 'px_happy',
      gemiSpeech: lines[Math.floor(Math.random() * lines.length)],
    });
  },

  applyAiAffection: async (delta, reason) => {
    if (!get().hasApiConfigured || delta === 0) return;
    const cur = get().profile;
    const nextAffection = Math.max(0, cur.affection + delta);
    const logEntry = {
      delta,
      reason: reason || (delta > 0 ? '与 Gemi 进行了真诚的阅读交流' : '敷衍回复让猫娘有点失落'),
      at: Date.now(),
    };
    const updated: AdventureProfile = {
      ...cur,
      affection: nextAffection,
      affectionLogs: [logEntry, ...cur.affectionLogs].slice(0, 30),
    };
    await db.profile.put(updated);
    if (delta > 0) {
      sfx.playAffectionUp();
    }
    set((s) => ({
      profile: updated,
      affectionBurst: { delta, reason: logEntry.reason, key: Date.now() + s.gemiShakeKey },
    }));
  },

  showToast: (msg) => {
    set({ toastMessage: msg });
    window.setTimeout(() => {
      if (get().toastMessage === msg) {
        set({ toastMessage: null });
      }
    }, 3600);
  },

  lookupLexeme: async (lexemeId, context) => {
    const updated = await recordWordLookup(lexemeId, context);
    set((s) => ({
      userWords: { ...s.userWords, [lexemeId]: updated },
    }));
  },

  recordFirstGuessResult: async (lexemeId, correct, headword) => {
    const existing = (await db.userWords.get(lexemeId)) ?? createInitialWordState(lexemeId, 'learning');
    const updatedWord: UserWordState = {
      ...existing,
      firstGuessDone: true,
      firstGuessCorrect: correct,
      updatedAt: Date.now(),
    };
    const cur = get().profile;
    const dustBonus = correct ? 15 : 0;
    const updatedProfile: AdventureProfile = {
      ...cur,
      starDust: cur.starDust + dustBonus,
      totalGuesses: cur.totalGuesses + 1,
      totalGuessesCorrect: cur.totalGuessesCorrect + (correct ? 1 : 0),
    };
    await db.transaction('rw', db.userWords, db.profile, async () => {
      await db.userWords.put(updatedWord);
      await db.profile.put(updatedProfile);
    });

    set((s) => ({
      userWords: { ...s.userWords, [lexemeId]: updatedWord },
      profile: updatedProfile,
    }));

    if (correct) {
      sfx.playGuessCorrect();
      get().showToast(`初见猜词命中「${headword}」！获得 +15 星砂 ✨`);
      get().setGemiMood(
        'praise_sparkle',
        'px_happy',
        `猜中啦！主人结合上下文猜「${headword}」的语感超敏锐喵！+15 星砂收好，再来看看它的地道搭配吧~`,
      );
    } else {
      sfx.playGuessWrong();
      get().setGemiMood(
        'reading_focus',
        'px_read',
        `差一点点喵，完全没关系！我把「${headword}」翻出来啦，看看例句马上就能印在脑海里~`,
      );
    }
  },

  updateLexemeStage: async (lexemeId, stage) => {
    sfx.playClick();
    const updated = await setWordStage(lexemeId, stage);
    set((s) => ({
      userWords: { ...s.userWords, [lexemeId]: updated },
    }));
    if (stage === 'learning') {
      get().triggerNekoCategory('word_collected');
    } else if (stage === 'mastered') {
      sfx.playGuessCorrect();
      get().setGemiMood('praise_sparkle', 'px_happy', '哇！又点亮一颗已掌握的词汇星辰喵！');
    }
  },

  submitFsrsReview: async (lexemeId, rating) => {
    const updated = await reviewWordWithFsrs(lexemeId, rating);
    const cur = get().profile;
    const bonusDust = rating >= 3 ? 10 : 3;
    if (rating >= 3) sfx.playGuessCorrect();
    else sfx.playSoftTap();
    const nextProfile: AdventureProfile = {
      ...cur,
      starDust: cur.starDust + bonusDust,
    };
    await db.profile.put(nextProfile);
    set((s) => ({
      userWords: { ...s.userWords, [lexemeId]: updated },
      profile: nextProfile,
    }));
  },

  notePeekedWords: async (lexemeIds) => {
    if (lexemeIds.length === 0) return;
    await addWordsToNekoNotebook(lexemeIds);
    const refreshed = await db.userWords.toArray();
    const map: Record<string, UserWordState> = {};
    for (const uw of refreshed) map[uw.lexemeId] = uw;
    set({ userWords: map });
  },

  saveReadCompletion: async ({
    articleId,
    articleTitleEn,
    articleTitleZh,
    wordCount,
    readSeconds,
    freePeeksUsed,
    peekedParagraphs,
    totalParagraphs,
    quizCorrect,
    quizTotal,
    guessCorrect,
    guessTotal,
    bonusTranslationScore,
    learnedLexemeIds,
  }) => {
    const prev = get().readRecords[articleId];
    const cleanRun = peekedParagraphs.length === 0;
    const heavyPeek = peekedParagraphs.length >= Math.ceil(totalParagraphs / 2);
    const pawCleared = Boolean(prev && prev.peekedParagraphs.length > 0 && cleanRun);

    let chestTier: ChestTier = 'gold';
    let baseDust = 80;
    let status: ArticleReadRecord['status'] = 'completed_clean';

    if (cleanRun) {
      chestTier = 'gold';
      baseDust = pawCleared ? 100 : 80;
      status = 'completed_clean';
    } else if (heavyPeek) {
      chestTier = 'bronze';
      baseDust = 25;
      status = 'bilingual_guided';
    } else {
      chestTier = 'silver';
      baseDust = 45;
      status = 'completed_peeked';
    }

    const cur = get().profile;
    const newCleanStreak = cleanRun ? cur.cleanStreak + 1 : 0;
    const streakInfo = getStreakProgress(cur.cleanStreak);
    const streakBonusDust = cleanRun ? Math.round((baseDust * streakInfo.activeBonusPct) / 100) : 0;

    // Milestone reward when hitting exact 3 / 5 / 10 streak
    const hitMilestone = cleanRun ? STREAK_MILESTONES.find((m) => m.target === newCleanStreak) : undefined;
    const milestoneBonusDust = hitMilestone ? hitMilestone.bonusDust : 0;

    const quizAccuracy = quizTotal > 0 ? Math.round((quizCorrect / quizTotal) * 100) : 100;
    const quizBonusDust = quizTotal > 0 ? quizCorrect * 15 : 0;
    const translationBonusDust =
      typeof bonusTranslationScore === 'number' ? Math.round(bonusTranslationScore * 0.5) : 0;

    const totalDustEarned = baseDust + streakBonusDust + milestoneBonusDust + quizBonusDust + translationBonusDust;

    const mergedLearned = Array.from(new Set([...(prev?.learnedLexemeIds ?? []), ...learnedLexemeIds]));

    const record: ArticleReadRecord = {
      articleId,
      status,
      freePeekAllowance: 1,
      freePeeksUsed,
      peekedParagraphs: cleanRun ? [] : peekedParagraphs,
      pawPrintCleared: pawCleared || Boolean(prev?.pawPrintCleared),
      chestTierEarned: chestTier,
      readSeconds,
      quizCorrect,
      quizTotal,
      quizAccuracy,
      guessCorrect,
      guessTotal,
      bonusTranslationScore: bonusTranslationScore ?? prev?.bonusTranslationScore,
      learnedLexemeIds: mergedLearned,
      completedAt: Date.now(),
    };

    const nextProfile: AdventureProfile = {
      ...cur,
      starDust: cur.starDust + totalDustEarned,
      cleanStreak: newCleanStreak,
      bestCleanStreak: Math.max(cur.bestCleanStreak, newCleanStreak),
      totalWordsRead: cur.totalWordsRead + wordCount,
      totalQuizzesAnswered: cur.totalQuizzesAnswered + quizTotal,
      totalQuizzesCorrect: cur.totalQuizzesCorrect + quizCorrect,
    };

    await db.transaction('rw', db.readRecords, db.profile, async () => {
      await db.readRecords.put(record);
      await db.profile.put(nextProfile);
    });

    set((s) => ({
      readRecords: { ...s.readRecords, [articleId]: record },
      profile: nextProfile,
    }));

    sfx.playCelebration();

    let closingRemark = '';
    if (cleanRun && quizAccuracy >= 90) {
      closingRemark = '零偷看 + 高分理解通关！你的英文直觉正在飞速生长，这片文字遗迹已经被我们彻底点亮啦喵！';
    } else if (cleanRun) {
      closingRemark = '坚持纯英通读超级棒！检验题里的小细节再回头瞄一眼，下次遇到同题材就能游刃有余啦~';
    } else if (quizAccuracy >= 67) {
      closingRemark = '虽然途中被我抓到偷看星雾，但阅读理解完成得很稳！改天不看译文重读一遍就能擦掉爪印补领金箱哦！';
    } else {
      closingRemark = '这篇星雾有点浓，能坚持读完并做完检验已经很了不起啦！多读几篇同级 B 级材料很快就能轻松拿下喵~';
    }

    get().setGemiMood(
      cleanRun ? 'celebration' : 'praise_sparkle',
      'px_happy',
      closingRemark,
    );

    return {
      articleTitleEn,
      articleTitleZh,
      wordCount,
      readSeconds,
      chestTier,
      baseDust,
      streakBonusDust,
      milestoneBonusDust,
      milestoneTitle: hitMilestone?.title,
      quizBonusDust,
      translationBonusDust,
      totalDustEarned,
      pawCleared,
      cleanRun,
      newCleanStreak,
      peekCount: peekedParagraphs.length,
      quizCorrect,
      quizTotal,
      quizAccuracy,
      guessCorrect,
      guessTotal,
      bonusTranslationScore,
      closingRemark,
    };
  },

  addCustomArticle: async (article) => {
    sfx.playBuyItem();
    await db.articles.put(article);
    set((s) => ({ articles: [article, ...s.articles] }));
    get().showToast(`已导入《${article.titleEn}》，准备出发探险！`);
  },

  buyCampItem: async (itemId) => {
    const item = CAMP_ITEMS.find((i) => i.id === itemId);
    const cur = get().profile;
    if (!item || cur.unlockedItemIds.includes(itemId) || cur.starDust < item.cost) return false;

    sfx.playBuyItem();
    const updated: AdventureProfile = {
      ...cur,
      starDust: cur.starDust - item.cost,
      unlockedItemIds: [...cur.unlockedItemIds, itemId],
      equippedItemIds: [...cur.equippedItemIds, itemId],
    };
    await db.profile.put(updated);
    set({
      profile: updated,
      gemiExpression: 'praise_sparkle',
      pixelAnim: 'px_happy',
      gemiSpeech: `哇！新摆件「${item.name}」已经放到星空书房里啦！快去房间画布里看看效果喵~`,
    });
    return true;
  },

  toggleEquipCampItem: async (itemId) => {
    sfx.playClick();
    const cur = get().profile;
    const isEquipped = cur.equippedItemIds.includes(itemId);
    const next = isEquipped
      ? cur.equippedItemIds.filter((id) => id !== itemId)
      : [...cur.equippedItemIds, itemId];
    const updated: AdventureProfile = { ...cur, equippedItemIds: next };
    await db.profile.put(updated);
    set({ profile: updated });
  },

  updateProfile: async (patch) => {
    const updated: AdventureProfile = hydrateProfile({ ...get().profile, ...patch });
    await db.profile.put(updated);
    set({ profile: updated });
  },

  saveLLMConfig: async (config) => {
    sfx.playClick();
    await db.llmConfigs.put(config);
    const all = await db.llmConfigs.toArray();
    set({ llmConfigs: all, hasApiConfigured: computeHasApi(all) });
    get().showToast(`已保存模型配置：${config.name}`);
  },

  setActiveLLMConfig: async (id) => {
    sfx.playClick();
    const all = await db.llmConfigs.toArray();
    const updated = all.map((c) => ({ ...c, enabled: c.id === id }));
    await db.llmConfigs.bulkPut(updated);
    set({ llmConfigs: updated, hasApiConfigured: computeHasApi(updated) });
  },

  resetProgress: async (includePersonalConfig) => {
    await resetLocalGameData(includePersonalConfig);
    if (includePersonalConfig) {
      sfx.setMuted(false);
    }
    const [articles, rawProfile, llmConfigs] = await Promise.all([
      db.articles.toArray(),
      db.profile.get('player'),
      db.llmConfigs.toArray(),
    ]);
    const profile = hydrateProfile(rawProfile);
    set({
      activeTab: 'atlas',
      activeArticleId: null,
      articles,
      userWords: {},
      readRecords: {},
      profile,
      llmConfigs,
      hasApiConfigured: computeHasApi(llmConfigs),
      sfxMuted: sfx.isMuted(),
      gemiExpression: 'idle_smile',
      pixelAnim: 'px_idle',
      affectionBurst: null,
      gemiSpeech: includePersonalConfig
        ? '所有游玩进度与个人配置都已清空啦！欢迎重新开始一场崭新的星语探险喵~'
        : '游玩进度已清空（保留了你的模型与朗读配置）！我们从零重新出发吧喵~',
    });
    get().showToast(includePersonalConfig ? '已完全重置所有进度与个人配置' : '已清空游戏游玩进度');
  },
}));
