import { db } from '../db/database';
import type {
  CefrLevel,
  FreeChatResponse,
  LLMProviderConfig,
  ReadingArticle,
  TranslationChallenge,
  TranslationGradeResult,
} from '../types';

export async function getActiveLLMConfig(): Promise<LLMProviderConfig | null> {
  const all = await db.llmConfigs.toArray();
  return all.find((c) => c.enabled && c.apiKey.trim().length > 0) ?? null;
}

async function callLLM(
  config: LLMProviderConfig,
  systemPrompt: string,
  userPrompt: string,
): Promise<string> {
  if (config.type === 'gemini') {
    const base = config.baseUrl.replace(/\/$/, '');
    const url = `${base}/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: config.temperature ?? 0.7 },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API 请求失败 (${res.status}): ${errText.slice(0, 180)}`);
    }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini API 返回内容为空');
    return text.trim();
  }

  const base = config.baseUrl.replace(/\/$/, '');
  const url = `${base}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model,
      temperature: config.temperature ?? 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`兼容 API 请求失败 (${res.status}): ${errText.slice(0, 180)}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('兼容 API 返回内容为空');
  return text.trim();
}

function extractJsonObject<T>(raw: string): T | null {
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

export async function testLLMConnection(config: LLMProviderConfig): Promise<string> {
  return callLLM(
    config,
    '你是热爱探险和看书的渐变紫 Gemini 猫娘 Gemi。请用一句简短可爱的话打招呼，证明连接正常。',
    'Hi Gemi! 准备出发看书了吗？',
  );
}

export async function explainLexemeInContext(
  term: string,
  sentence: string,
  cefr: CefrLevel,
): Promise<string> {
  const cacheKey = `explain::${term.toLowerCase()}::${sentence.slice(0, 120)}`;
  const cached = await db.aiCache.get(cacheKey);
  if (cached) return cached.value;

  const cfg = await getActiveLLMConfig();
  if (!cfg) {
    throw new Error('尚未配置可用模型 API（请前往右上角“模型设置”填入 Gemini 或兼容 API Key）。');
  }

  const systemPrompt =
    '你是精通二语习得(SLA)的英语伴读猫娘 Gemi（性格好奇俏皮、讲解精准克制）。' +
    '面向 B1-C1 进阶学习者，请用简洁中文分3点解释该词/短语在当前句子中的精准语境含义、搭配/熟词僻义提示，并额外造1条现代自然英文例句（附简短中文）。末尾可加一句俏皮猫娘鼓励。';
  const userPrompt = `目标表达：${term}\n难度级别：${cefr}\n所在原句：${sentence}`;

  const output = await callLLM(cfg, systemPrompt, userPrompt);
  await db.aiCache.put({ key: cacheKey, value: output, createdAt: Date.now() });
  return output;
}

export async function freeDiscussWithGemi(params: {
  article: ReadingArticle;
  selectedQuote?: string;
  includeFullArticle: boolean;
  history: { role: 'user' | 'gemi'; text: string }[];
  userMessage: string;
  masterName: string;
}): Promise<FreeChatResponse> {
  const cfg = await getActiveLLMConfig();
  if (!cfg) {
    throw new Error('自由探讨与真实好感度评估需要接入 Gemini 或兼容模型 API，请先前往“模型设置”配置 API Key。');
  }

  const fullText = params.article.paragraphs.map((p, i) => `[P${i + 1}] ${p.en}`).join('\n');
  const recentHist = params.history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? params.masterName : 'Gemi'}: ${m.text}`)
    .join('\n');

  const systemPrompt = `你是爱和${params.masterName}一起探险和看书的 Gemini 猫娘 Gemi（渐变紫长发、聪明温暖、好奇俏皮，偶尔自然带点“喵”）。
现在你和${params.masterName}正在围绕一篇英文阅读材料进行自由探讨。

你的职责：
1. 真诚回应${params.masterName}的问题、句子讨论或个人感想。如果对方问句意/语法/文化，就拆解得通透自然；如果对方用英文表达观点，先肯定内容再顺带温和地给一句更地道的表达建议。
2. 你同时拥有独立真实的「好感度」判断：请严格基于${params.masterName}本轮消息的【真诚思考深度、观点共鸣、以及主动用英文输出的努力程度】来决定好感度变化 affectionDelta（整数，范围 -1 到 +5）：
   - 0：敷衍水字数（如“嗯”“好”“哈哈”）、纯粹机械查词或无关闲聊；
   - +1 ~ +2：提出了认真的阅读疑问、分享了真实想法或对文章有感触；
   - +3 ~ +5：输出了很有见地的长想法、真诚情感共鸣，或主动尝试用英文表达观点/造句！
   - -1：明显不礼貌或恶意敷衍。
3. 必须严格输出合法 JSON（不要附加 Markdown 以外的闲话），格式：
{"reply":"你的回复正文（自然亲切，可中英结合）","affectionDelta":2,"affectionReason":"简短说明好感度变化原因（不超过24字；若为0可留空字符串）"}`;

  const userPrompt = [
    `当前阅读文章：《${params.article.titleEn}》（${params.article.cefr}）`,
    params.includeFullArticle ? `【全文上下文】\n${fullText}` : '（未附加全文，仅围绕标题与引用句讨论）',
    params.selectedQuote ? `【${params.masterName}选定的句子/段落】\n"${params.selectedQuote}"` : '',
    recentHist ? `【最近对话】\n${recentHist}` : '',
    `【${params.masterName}刚刚说】\n${params.userMessage}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const raw = await callLLM(cfg, systemPrompt, userPrompt);
  const parsed = extractJsonObject<FreeChatResponse>(raw);
  if (parsed && typeof parsed.reply === 'string') {
    const clamped = Math.max(-1, Math.min(5, Math.round(Number(parsed.affectionDelta) || 0)));
    return {
      reply: parsed.reply.trim(),
      affectionDelta: clamped,
      affectionReason: String(parsed.affectionReason || '').trim(),
    };
  }
  return {
    reply: raw,
    affectionDelta: 0,
    affectionReason: '',
  };
}

export async function gradeTranslationChallenge(params: {
  challenge: TranslationChallenge;
  userTranslation: string;
  cefr: CefrLevel;
}): Promise<TranslationGradeResult> {
  const cfg = await getActiveLLMConfig();
  if (!cfg) {
    throw new Error('星辉互译加分题需要连接 Gemini 或兼容模型 API 才能进行智能打分哦~');
  }

  const systemPrompt = `你是精通英语教学与翻译评阅的猫娘导师 Gemi。请客观、鼓励性地为学习者的中英互译作答打分（0-100分）。
评分维度：语义准确度(40%) + 英语自然地道度与搭配(35%) + 语法准确度(25%)。
必须严格输出 JSON：
{"score":88,"verdict":"一句猫娘风格的总评（如：超地道喵！搭配用得特别自然！）","strengths":"具体表扬1-2个亮点","improvements":"指出1-2个可提升的表达或语法细节","polishedVersion":"更地道的参考润色版本"}`;

  const userPrompt = `难度级别：${params.cefr}
原句（中文题目）：${params.challenge.promptZh}
参考英文：${params.challenge.referenceEn}
建议参考词块：${params.challenge.hintWords.join(', ')}
学习者作答：${params.userTranslation}`;

  const raw = await callLLM(cfg, systemPrompt, userPrompt);
  const parsed = extractJsonObject<TranslationGradeResult>(raw);
  if (parsed && typeof parsed.score === 'number') {
    return {
      score: Math.max(0, Math.min(100, Math.round(parsed.score))),
      verdict: parsed.verdict || '表现很棒喵！',
      strengths: parsed.strengths || '核心语义传达准确。',
      improvements: parsed.improvements || '可以再多留意英文短语搭配。',
      polishedVersion: parsed.polishedVersion || params.challenge.referenceEn,
    };
  }
  return {
    score: 80,
    verdict: 'AI 已完成评阅喵！',
    strengths: raw.slice(0, 140),
    improvements: '可对照参考表达体会语序与搭配。',
    polishedVersion: params.challenge.referenceEn,
  };
}
