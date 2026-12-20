import type { Card as FsrsCard } from 'ts-fsrs';

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type LexemeKind = 'word' | 'phrasal_verb' | 'collocation' | 'idiom';
export type MasteryStage = 'new' | 'encountered' | 'learning' | 'familiar' | 'mastered';
export type ArticleCategory = 'science' | 'psychology' | 'culture' | 'story' | 'custom';

export type GemiExpression = 'idle_smile' | 'praise_sparkle' | 'reading_focus' | 'caught_squint' | 'celebration';
export type PixelAnimState = 'px_idle' | 'px_walk' | 'px_read' | 'px_happy' | 'px_catch' | 'px_sleep';

export interface LexemeSense {
  pos: string;
  zh: string;
  en?: string;
  register?: 'formal' | 'neutral' | 'informal' | 'literary' | 'slang';
  notes?: string;
}

export interface Lexeme {
  id: string;
  headword: string;
  lemma: string;
  kind: LexemeKind;
  phoneticUs?: string;
  phoneticUk?: string;
  cefr: CefrLevel;
  cocaRank?: number | null;
  tags: string[];
  inflections: string[];
  senses: LexemeSense[];
  collocations: string[];
  exampleIds: string[];
}

export interface ExampleSentence {
  id: string;
  en: string;
  zh: string;
  cefr: CefrLevel;
  contextTag: 'daily' | 'news' | 'academic' | 'fiction' | 'tech' | 'dialogue';
  source: string;
  lexemeIds: string[];
  audioUrl?: string;
}

export interface ArticleToken {
  surface: string;
  lemma?: string;
  lexemeId?: string;
  phraseGroupId?: string;
  isWord: boolean;
}

export interface ArticleParagraph {
  index: number;
  en: string;
  zh: string;
  grammarHint?: string;
  tokens?: ArticleToken[];
  keyLexemeIds: string[];
}

export interface ComprehensionQuestion {
  id: string;
  type: 'mcq' | 'tf' | 'cloze';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TranslationChallenge {
  direction: 'zh2en' | 'en2zh';
  promptZh: string;
  referenceEn: string;
  hintWords: string[];
}

export interface ReadingArticle {
  id: string;
  titleEn: string;
  titleZh: string;
  regionId: string;
  category?: ArticleCategory;
  cefr: CefrLevel;
  wordCount: number;
  estimatedMinutes: number;
  topics: string[];
  sourceType: 'builtin_cc' | 'builtin_pd' | 'builtin_original' | 'user_import' | 'ai_generated';
  licenseNote?: string;
  nekoIntro: string;
  paragraphs: ArticleParagraph[];
  uniqueLexemeIds: string[];
  comprehensionQuiz?: ComprehensionQuestion[];
  translationChallenge?: TranslationChallenge;
}

export interface SavedContext {
  articleId: string;
  paragraphIndex: number;
  sentence: string;
  savedAt: number;
}

export interface UserWordState {
  lexemeId: string;
  stage: MasteryStage;
  fsrs: FsrsCard;
  exposureCount: number;
  lookupCount: number;
  inNekoNotebook: boolean;
  firstGuessDone?: boolean;
  firstGuessCorrect?: boolean;
  savedContexts: SavedContext[];
  updatedAt: number;
}

export type ChestTier = 'none' | 'bronze' | 'silver' | 'gold';

export interface ArticleReadRecord {
  articleId: string;
  status: 'unread' | 'in_progress' | 'completed_clean' | 'completed_peeked' | 'bilingual_guided';
  freePeekAllowance: number;
  freePeeksUsed: number;
  peekedParagraphs: number[];
  pawPrintCleared: boolean;
  chestTierEarned: ChestTier;
  readSeconds: number;
  quizCorrect?: number;
  quizTotal?: number;
  quizAccuracy?: number; // 0..100
  guessCorrect?: number;
  guessTotal?: number;
  bonusTranslationScore?: number; // 0..100
  learnedLexemeIds?: string[];
  completedAt?: number;
}

export interface CampItem {
  id: string;
  name: string;
  emoji: string;
  imagePath: string;
  cost: number;
  description: string;
  lore: string;
  category: 'furniture' | 'decor' | 'gear' | 'companion';
  roomPos: { leftPct: number; topPct: number; widthPct: number };
}

export interface AffectionLogEntry {
  delta: number;
  reason: string;
  at: number;
}

export interface AdventureProfile {
  id: string;
  masterName: string;
  gemiName: string;
  starDust: number;
  affection: number;
  cleanStreak: number;
  bestCleanStreak: number;
  totalWordsRead: number;
  totalQuizzesAnswered: number;
  totalQuizzesCorrect: number;
  totalGuesses: number;
  totalGuessesCorrect: number;
  unlockedItemIds: string[];
  equippedItemIds: string[];
  ttsAccent: 'en-US' | 'en-GB';
  ttsRate: number; // 0.55 .. 0.95 (0.95 is current max speed)
  affectionLogs: AffectionLogEntry[];
}

export type LLMProviderType = 'gemini' | 'openai_compatible';

export interface LLMProviderConfig {
  id: string;
  name: string;
  type: LLMProviderType;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  enabled: boolean;
}

export interface AICacheEntry {
  key: string;
  value: string;
  createdAt: number;
}

export interface NekoLineItem {
  id: string;
  expression: string;
  pixelAnim: PixelAnimState;
  text: string;
}

export interface NekoLinesBundle {
  character: {
    id: string;
    defaultName: string;
    masterTerm: string;
  };
  categories: Record<string, NekoLineItem[]>;
}

export interface TranslationGradeResult {
  score: number;
  verdict: string;
  strengths: string;
  improvements: string;
  polishedVersion: string;
}

export interface FreeChatResponse {
  reply: string;
  affectionDelta: number;
  affectionReason: string;
}
