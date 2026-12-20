import type { ArticleParagraph, ArticleToken, CefrLevel, Lexeme, ReadingArticle } from '../types';

const TOKEN_RE = /[A-Za-z]+(?:['’-][A-Za-z]+)*|\s+|[^\w\s]+/g;

export function tokenizeCustomParagraph(text: string, lexicon: Lexeme[]): { tokens: ArticleToken[]; lexemeIds: string[] } {
  const lemmaMap = new Map<string, string>();
  const inflectionMap = new Map<string, string>();
  const phraseList: { parts: string[]; id: string }[] = [];

  for (const lex of lexicon) {
    const l = lex.lemma.toLowerCase();
    if (l.includes(' ')) {
      phraseList.push({ parts: l.split(/\s+/), id: lex.id });
      for (const inf of lex.inflections) {
        if (inf.includes(' ')) phraseList.push({ parts: inf.toLowerCase().split(/\s+/), id: lex.id });
      }
    } else {
      lemmaMap.set(l, lex.id);
      for (const inf of lex.inflections) {
        inflectionMap.set(inf.toLowerCase(), l);
      }
    }
  }
  phraseList.sort((a, b) => b.parts.length - a.parts.length);

  const raw = text.match(TOKEN_RE) ?? [];
  const tokens: ArticleToken[] = [];
  const wordIdxs: number[] = [];

  for (const surf of raw) {
    const isWord = /^[A-Za-z]/.test(surf);
    if (isWord) {
      const low = surf.toLowerCase().replace(/^['’]+|['’]+$/g, '');
      const lemma = lemmaMap.has(low) ? low : (inflectionMap.get(low) ?? low);
      const tok: ArticleToken = {
        surface: surf,
        lemma,
        isWord: true,
        lexemeId: lemmaMap.get(lemma),
      };
      wordIdxs.push(tokens.length);
      tokens.push(tok);
    } else {
      tokens.push({ surface: surf, isWord: false });
    }
  }

  const matched = new Set<number>();
  let pg = 0;
  for (let i = 0; i < wordIdxs.length; i++) {
    if (matched.has(i)) continue;
    for (const ph of phraseList) {
      if (i + ph.parts.length > wordIdxs.length) continue;
      let ok = true;
      for (let k = 0; k < ph.parts.length; k++) {
        if (matched.has(i + k)) { ok = false; break; }
        const tok = tokens[wordIdxs[i + k]];
        if (tok.surface.toLowerCase() !== ph.parts[k] && tok.lemma !== ph.parts[k]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        pg++;
        const groupId = `custom_pg_${pg}_${ph.id}`;
        for (let k = 0; k < ph.parts.length; k++) {
          matched.add(i + k);
          tokens[wordIdxs[i + k]].lexemeId = ph.id;
          tokens[wordIdxs[i + k]].phraseGroupId = groupId;
        }
        break;
      }
    }
  }

  const lexemeIds = Array.from(new Set(tokens.map((t) => t.lexemeId).filter((v): v is string => Boolean(v))));
  return { tokens, lexemeIds };
}

export function buildCustomArticle(
  titleEn: string,
  titleZh: string,
  cefr: CefrLevel,
  rawEnglish: string,
  rawChinese: string,
  lexicon: Lexeme[],
): ReadingArticle {
  const enParas = rawEnglish
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const zhParas = rawChinese
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  let wordCount = 0;
  const allLex = new Set<string>();
  const paragraphs: ArticleParagraph[] = enParas.map((en, idx) => {
    const { tokens, lexemeIds } = tokenizeCustomParagraph(en, lexicon);
    wordCount += tokens.filter((t) => t.isWord).length;
    lexemeIds.forEach((id) => allLex.add(id));
    return {
      index: idx,
      en,
      zh: zhParas[idx] || '（未提供该段中文译文——纯英挑战模式！）',
      grammarHint: 'Tip: Find the main subject and verb of the longest sentence first, then group modifiers.',
      tokens,
      keyLexemeIds: lexemeIds.slice(0, 4),
    };
  });

  return {
    id: `custom_${Date.now()}`,
    titleEn: titleEn.trim() || 'My Imported Expedition',
    titleZh: titleZh.trim() || '自定义探险长文',
    regionId: 'custom_island',
    category: 'custom',
    cefr,
    wordCount,
    estimatedMinutes: Math.max(2, Math.round(wordCount / 140)),
    topics: ['custom'],
    sourceType: 'user_import',
    nekoIntro: '哇！这是主人亲自带来的秘密藏宝图喵！我已经帮你把词块标好了，咱们一起攻克它吧~',
    paragraphs,
    uniqueLexemeIds: Array.from(allLex),
    comprehensionQuiz: [],
  };
}
