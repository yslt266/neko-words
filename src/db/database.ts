import Dexie, { type Table } from 'dexie';
import type {
  AICacheEntry,
  AdventureProfile,
  ArticleReadRecord,
  ExampleSentence,
  LLMProviderConfig,
  Lexeme,
  ReadingArticle,
  UserWordState,
} from '../types';

export const DEFAULT_PROFILE: AdventureProfile = {
  id: 'player',
  masterName: '主人',
  gemiName: 'Gemi',
  starDust: 120,
  affection: 20,
  cleanStreak: 0,
  bestCleanStreak: 0,
  totalWordsRead: 0,
  totalQuizzesAnswered: 0,
  totalQuizzesCorrect: 0,
  totalGuesses: 0,
  totalGuessesCorrect: 0,
  unlockedItemIds: ['star_lamp'],
  equippedItemIds: ['star_lamp'],
  ttsAccent: 'en-US',
  ttsRate: 0.8,
  affectionLogs: [],
};

export const DEFAULT_LLM_CONFIGS: LLMProviderConfig[] = [
  {
    id: 'gemini-default',
    name: 'Google Gemini (推荐)',
    type: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    apiKey: '',
    model: 'gemini-2.5-flash',
    temperature: 0.7,
    enabled: true,
  },
  {
    id: 'openai-compat',
    name: 'OpenAI 兼容接口 (DeepSeek / OpenRouter / Ollama)',
    type: 'openai_compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    model: 'deepseek-chat',
    temperature: 0.7,
    enabled: false,
  },
];

class NekoWordsDB extends Dexie {
  lexicon!: Table<Lexeme, string>;
  examples!: Table<ExampleSentence, string>;
  articles!: Table<ReadingArticle, string>;
  userWords!: Table<UserWordState, string>;
  readRecords!: Table<ArticleReadRecord, string>;
  profile!: Table<AdventureProfile, string>;
  llmConfigs!: Table<LLMProviderConfig, string>;
  aiCache!: Table<AICacheEntry, string>;

  constructor() {
    super('NekoWordsDB_v1');
    this.version(1).stores({
      lexicon: 'id, lemma, cefr, kind',
      examples: 'id, cefr, contextTag, *lexemeIds',
      articles: 'id, cefr, regionId, sourceType',
      userWords: 'lexemeId, stage, inNekoNotebook, updatedAt',
      readRecords: 'articleId, status, completedAt',
      profile: 'id',
      llmConfigs: 'id, enabled',
      aiCache: 'key, createdAt',
    });
  }
}

export const db = new NekoWordsDB();

const CORPUS_SYNC_KEY = 'neko_words_corpus_built_at';

export async function ensureSeedDataLoaded(): Promise<void> {
  const existingProfile = await db.profile.get('player');
  if (!existingProfile) {
    await db.profile.put(DEFAULT_PROFILE);
  }

  const cfgCount = await db.llmConfigs.count();
  if (cfgCount === 0) {
    await db.llmConfigs.bulkPut(DEFAULT_LLM_CONFIGS);
  }

  const manifestRes = await fetch('/data/manifest.json').catch(() => null);
  const manifest = manifestRes?.ok ? await manifestRes.json() : null;
  const remoteBuiltAt: string = manifest?.builtAt ?? 'v1';
  const localBuiltAt = typeof window !== 'undefined' ? window.localStorage.getItem(CORPUS_SYNC_KEY) : null;
  const lexCount = await db.lexicon.count();

  if (lexCount === 0 || localBuiltAt !== remoteBuiltAt) {
    const [lexRes, exRes, artRes] = await Promise.all([
      fetch('/data/lexicon.json'),
      fetch('/data/examples.json'),
      fetch('/data/articles.json'),
    ]);
    const [lexicon, examples, articles] = await Promise.all([
      lexRes.json() as Promise<Lexeme[]>,
      exRes.json() as Promise<ExampleSentence[]>,
      artRes.json() as Promise<ReadingArticle[]>,
    ]);

    await db.transaction('rw', db.lexicon, db.examples, db.articles, async () => {
      await db.lexicon.bulkPut(lexicon);
      await db.examples.bulkPut(examples);
      // Upsert built-in articles while preserving any user-imported articles
      await db.articles.bulkPut(articles);
    });

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(CORPUS_SYNC_KEY, remoteBuiltAt);
    }
  }
}

export async function resetLocalGameData(includePersonalConfig: boolean): Promise<void> {
  await db.transaction(
    'rw',
    [db.userWords, db.readRecords, db.profile, db.aiCache, db.articles, db.llmConfigs],
    async () => {
      await db.userWords.clear();
      await db.readRecords.clear();
      await db.aiCache.clear();
      // Remove any user-imported custom articles while keeping built-in articles intact
      await db.articles.where('sourceType').equals('user_import').delete();

      if (includePersonalConfig) {
        await db.profile.put({ ...DEFAULT_PROFILE, unlockedItemIds: [...DEFAULT_PROFILE.unlockedItemIds], equippedItemIds: [...DEFAULT_PROFILE.equippedItemIds], affectionLogs: [] });
        await db.llmConfigs.clear();
        await db.llmConfigs.bulkPut(DEFAULT_LLM_CONFIGS.map((c) => ({ ...c })));
      } else {
        const existing = await db.profile.get('player');
        await db.profile.put({
          ...DEFAULT_PROFILE,
          masterName: existing?.masterName ?? DEFAULT_PROFILE.masterName,
          gemiName: existing?.gemiName ?? DEFAULT_PROFILE.gemiName,
          ttsAccent: existing?.ttsAccent ?? DEFAULT_PROFILE.ttsAccent,
          ttsRate: existing?.ttsRate ?? DEFAULT_PROFILE.ttsRate,
          unlockedItemIds: [...DEFAULT_PROFILE.unlockedItemIds],
          equippedItemIds: [...DEFAULT_PROFILE.equippedItemIds],
          affectionLogs: [],
        });
      }
    },
  );

  if (includePersonalConfig && typeof window !== 'undefined') {
    window.localStorage.removeItem('neko_words_sfx_muted');
  }
}
