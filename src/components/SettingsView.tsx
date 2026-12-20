import React, { useState } from 'react';
import { CheckCircle2, Cpu, Loader2, RotateCcw, Save, ShieldAlert, Trash2, Volume2, Sparkles } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { testLLMConnection } from '../services/llm';
import { speakEnglish } from '../services/tts';
import type { LLMProviderConfig } from '../types';

const PRESETS: { label: string; type: 'gemini' | 'openai_compatible'; baseUrl: string; model: string }[] = [
  { label: 'Google Gemini', type: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash' },
  { label: 'DeepSeek', type: 'openai_compatible', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { label: 'OpenRouter', type: 'openai_compatible', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.5-flash' },
  { label: '本地 Ollama', type: 'openai_compatible', baseUrl: 'http://localhost:11434/v1', model: 'qwen2.5:7b' },
];

export const SettingsView: React.FC = () => {
  const { profile, llmConfigs, updateProfile, saveLLMConfig, setActiveLLMConfig, resetProgress } = useGameStore();
  const [editing, setEditing] = useState<Record<string, LLMProviderConfig>>(() => {
    const map: Record<string, LLMProviderConfig> = {};
    for (const c of llmConfigs) map[c.id] = { ...c };
    return map;
  });
  const [testState, setTestState] = useState<Record<string, { loading: boolean; msg?: string; ok?: boolean }>>({});
  const [confirmResetMode, setConfirmResetMode] = useState<null | 'progress' | 'full'>(null);
  const [resetting, setResetting] = useState(false);

  const handleReset = async (includePersonalConfig: boolean) => {
    setResetting(true);
    try {
      await resetProgress(includePersonalConfig);
      if (includePersonalConfig) {
        setEditing({});
        setTestState({});
      }
      setConfirmResetMode(null);
    } finally {
      setResetting(false);
    }
  };

  const getDraft = (cfg: LLMProviderConfig) => editing[cfg.id] ?? cfg;

  const updateDraft = (id: string, patch: Partial<LLMProviderConfig>, base: LLMProviderConfig) => {
    setEditing((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? base), ...patch },
    }));
  };

  const handleSave = async (cfg: LLMProviderConfig) => {
    const draft = getDraft(cfg);
    await saveLLMConfig(draft);
  };

  const handleTest = async (cfg: LLMProviderConfig) => {
    const draft = getDraft(cfg);
    await saveLLMConfig(draft);
    setTestState((s) => ({ ...s, [cfg.id]: { loading: true } }));
    try {
      const reply = await testLLMConnection(draft);
      setTestState((s) => ({ ...s, [cfg.id]: { loading: false, ok: true, msg: reply } }));
    } catch (err) {
      setTestState((s) => ({
        ...s,
        [cfg.id]: { loading: false, ok: false, msg: err instanceof Error ? err.message : '连接失败' },
      }));
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-purple-400/20 bg-gradient-to-r from-[#27124d] to-[#34165c] p-5">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-fuchsia-200">
          <Cpu className="h-4 w-4 text-amber-300" />
          <span>多模型 AI 适配层 &amp; 朗读偏好设置</span>
        </div>
        <h1 className="mt-1 text-xl font-bold text-white">离线即可畅玩；接入 Gemini 或兼容 API 解锁实时猫娘伴读</h1>
        <p className="mt-1 text-xs text-purple-200/80">
          所有 API Key 仅保存在你本地浏览器的 IndexedDB 中，不会上传至任何第三方中转服务器。
        </p>
      </div>

      {/* Personal & TTS Preferences */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-purple-400/20 bg-[#170e2e]/90 p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Sparkles className="h-4 w-4 text-fuchsia-300" /> 称呼设定
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-purple-300">猫娘昵称</label>
              <input
                value={profile.gemiName}
                onChange={(e) => updateProfile({ gemiName: e.target.value })}
                className="w-full rounded-xl border border-purple-400/25 bg-[#0e071e] px-3 py-2 text-sm text-white focus:border-fuchsia-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-purple-300">Gemi 对你的称呼</label>
              <input
                value={profile.masterName}
                onChange={(e) => updateProfile({ masterName: e.target.value })}
                className="w-full rounded-xl border border-purple-400/25 bg-[#0e071e] px-3 py-2 text-sm text-white focus:border-fuchsia-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-purple-400/20 bg-[#170e2e]/90 p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Volume2 className="h-4 w-4 text-fuchsia-300" /> 英语教材自然朗读设置
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={profile.ttsAccent}
              onChange={(e) => updateProfile({ ttsAccent: e.target.value as 'en-US' | 'en-GB' })}
              className="rounded-xl border border-purple-400/25 bg-[#0e071e] px-3 py-2 text-sm text-white focus:border-fuchsia-400 focus:outline-none"
            >
              <option value="en-US">美式自然英语 (en-US)</option>
              <option value="en-GB">英式自然英语 (en-GB)</option>
            </select>

            <div className="flex flex-1 flex-col gap-1.5 text-xs text-purple-200">
              <div className="flex items-center justify-between">
                <span>语速 {profile.ttsRate.toFixed(2)}x（最高 0.95x）</span>
                <div className="flex gap-1">
                  {[
                    { l: '慢速', r: 0.65 },
                    { l: '舒适', r: 0.8 },
                    { l: '原速', r: 0.95 },
                  ].map((p) => (
                    <button
                      key={p.l}
                      type="button"
                      onClick={() => updateProfile({ ttsRate: p.r })}
                      className={`rounded border px-1.5 py-0.5 text-[10px] ${
                        Math.abs(profile.ttsRate - p.r) < 0.03
                          ? 'border-fuchsia-400 bg-fuchsia-500/30 text-white'
                          : 'border-purple-400/25 bg-purple-950/60 text-purple-300'
                      }`}
                    >
                      {p.l}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="range"
                min={0.55}
                max={0.95}
                step={0.05}
                value={profile.ttsRate}
                onChange={(e) => updateProfile({ ttsRate: Number(e.target.value) })}
                className="w-full accent-fuchsia-500"
              />
            </div>

            <button
              onClick={() =>
                speakEnglish(
                  'Curiosity always pays off when you wander off the beaten path.',
                  profile.ttsAccent,
                  profile.ttsRate,
                )
              }
              className="rounded-xl border border-purple-400/30 bg-purple-950/70 px-3 py-2 text-xs font-semibold text-purple-100 hover:bg-purple-900/70"
            >
              试听朗读
            </button>
          </div>
        </div>
      </div>

      {/* Multi-Provider LLM Cards */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white">大模型 API 配置（支持 Gemini + OpenAI 兼容协议）</h2>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => {
                  const target = llmConfigs.find((c) => c.type === p.type) ?? llmConfigs[0];
                  if (target) {
                    updateDraft(target.id, { baseUrl: p.baseUrl, model: p.model, name: p.label }, target);
                  }
                }}
                className="rounded-lg border border-purple-400/25 bg-purple-950/60 px-2.5 py-1 text-[11px] text-purple-200 hover:border-fuchsia-400/50"
              >
                套用 {p.label} 模板
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {llmConfigs.map((cfg) => {
            const draft = getDraft(cfg);
            const tState = testState[cfg.id];
            return (
              <div
                key={cfg.id}
                className={`space-y-3 rounded-2xl border p-5 transition ${
                  cfg.enabled
                    ? 'border-fuchsia-400/50 bg-[#1d103a]/95 shadow-lg shadow-purple-950/50'
                    : 'border-purple-400/20 bg-[#150c2b]/85'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="rounded bg-purple-800/60 px-2 py-0.5 text-[10px] font-bold uppercase text-purple-200">
                      {cfg.type === 'gemini' ? 'Gemini 原生协议' : 'OpenAI-Compatible'}
                    </span>
                    <h3 className="mt-1 font-bold text-white">{draft.name}</h3>
                  </div>
                  <button
                    onClick={() => setActiveLLMConfig(cfg.id)}
                    className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      cfg.enabled
                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                        : 'border-purple-400/30 bg-purple-950/60 text-purple-200 hover:border-fuchsia-400/50'
                    }`}
                  >
                    {cfg.enabled && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {cfg.enabled ? '当前启用中' : '切换为此通道'}
                  </button>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="mb-1 block text-purple-300">Base URL</label>
                    <input
                      value={draft.baseUrl}
                      onChange={(e) => updateDraft(cfg.id, { baseUrl: e.target.value }, cfg)}
                      className="w-full rounded-xl border border-purple-400/25 bg-[#0d061c] px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-purple-300">Model Name</label>
                    <input
                      value={draft.model}
                      onChange={(e) => updateDraft(cfg.id, { model: e.target.value }, cfg)}
                      className="w-full rounded-xl border border-purple-400/25 bg-[#0d061c] px-3 py-2 text-white focus:border-fuchsia-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-purple-300">API Key（本地 Ollama 可填任意占位符如 ollama）</label>
                    <input
                      type="password"
                      value={draft.apiKey}
                      onChange={(e) => updateDraft(cfg.id, { apiKey: e.target.value }, cfg)}
                      placeholder="粘贴你的 API Key..."
                      className="w-full rounded-xl border border-purple-400/25 bg-[#0d061c] px-3 py-2 text-white placeholder-purple-400/40 focus:border-fuchsia-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => handleSave(cfg)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-900/50 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-800/60"
                  >
                    <Save className="h-3.5 w-3.5" /> 保存配置
                  </button>
                  <button
                    onClick={() => handleTest(cfg)}
                    disabled={tState?.loading}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                  >
                    {tState?.loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    测试与 Gemi 连通
                  </button>
                </div>

                {tState?.msg && (
                  <div
                    className={`rounded-xl border p-3 text-xs leading-relaxed ${
                      tState.ok
                        ? 'border-emerald-400/35 bg-emerald-950/40 text-emerald-200'
                        : 'border-pink-400/35 bg-pink-950/40 text-pink-200'
                    }`}
                  >
                    {tState.msg}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Data & Progress Reset */}
      <div className="space-y-3 rounded-2xl border border-rose-400/25 bg-[#1a0d2a]/90 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldAlert className="h-4 w-4 text-rose-300" /> 本地进度与个人数据管理
            </h2>
            <p className="mt-1 text-xs text-purple-200/75">
              所有存档、生词本与 API Key 均仅存于当前浏览器的本地 IndexedDB，不会写入项目源码目录。
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={resetting}
            onClick={() => setConfirmResetMode('progress')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> 仅清空游玩进度（保留 API 与朗读设置）
          </button>
          <button
            type="button"
            disabled={resetting}
            onClick={() => setConfirmResetMode('full')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/25 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> 完全重置（清空进度、自导入文章与个人 API 配置）
          </button>
        </div>

        {confirmResetMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-400/40 bg-rose-950/50 p-3.5 text-xs text-rose-100">
            <span>
              {confirmResetMode === 'full'
                ? '确认完全恢复出厂状态？将永久清空当前浏览器内的全部游玩记录、词汇熟练度、星空书房道具、自导入文章以及所有 API Key 配置。'
                : '确认清空当前浏览器内的全部游玩进度（阅读记录、FSRS 生词状态、星砂、好感度与书房家具）？API 配置与朗读偏好将保留。'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setConfirmResetMode(null)}
                className="rounded-lg border border-purple-300/30 bg-purple-950/60 px-3 py-1.5 text-purple-100 hover:bg-purple-900/60"
              >
                取消
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => handleReset(confirmResetMode === 'full')}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {resetting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                确认清空
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
