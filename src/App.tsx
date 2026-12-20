import React, { useEffect } from 'react';
import { BookOpen, Brain, Compass, Home, Settings, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useGameStore, type AppTab } from './store/useGameStore';
import { NekoCompanionPanel } from './components/NekoCompanionPanel';
import { AtlasView } from './components/AtlasView';
import { ReaderView } from './components/ReaderView';
import { ReviewView } from './components/ReviewView';
import { CampView } from './components/CampView';
import { SettingsView } from './components/SettingsView';

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'atlas', label: '探险星图', icon: Compass },
  { id: 'reader', label: '共读长文', icon: BookOpen },
  { id: 'review', label: '语境回捞', icon: Brain },
  { id: 'camp', label: '星空书房', icon: Home },
  { id: 'settings', label: '模型设置', icon: Settings },
];

export const App: React.FC = () => {
  const { initialized, activeTab, setActiveTab, profile, toastMessage, sfxMuted, toggleSfxMute, init } =
    useGameStore();

  useEffect(() => {
    void init();
  }, [init]);

  if (!initialized) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 text-purple-200">
        <img src="/sprites/px_walk.png" alt="Loading Gemi" className="pixel-art h-24 w-24 animate-bounce" />
        <p className="text-sm font-medium tracking-wide">正在唤醒双子星语图书馆与 15,000+ 词库数据...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-purple-400/20 bg-[#120926]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <img
              src="/sprites/px_idle.png"
              alt="Neko Words Icon"
              className="pixel-art h-9 w-9 rounded-lg border border-purple-400/30 bg-purple-950/70 p-0.5"
            />
            <div>
              <div className="bg-gradient-to-r from-violet-200 via-fuchsia-300 to-pink-200 bg-clip-text text-base font-extrabold tracking-tight text-transparent">
                Neko Words · 星语猫旅
              </div>
              <div className="text-[11px] text-purple-300/70">SLA 泛读共读 × Gemini 猫娘探险</div>
            </div>
          </div>

          {/* Nav Pills */}
          <nav className="flex flex-wrap items-center gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-md shadow-purple-700/40'
                      : 'text-purple-200/80 hover:bg-purple-900/45 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Resource Badges + SFX Toggle */}
          <div className="flex items-center gap-2 text-xs">
            <span className="hidden items-center gap-1 rounded-full border border-amber-300/30 bg-amber-400/15 px-3 py-1 font-semibold text-amber-200 sm:inline-flex">
              <Sparkles className="h-3.5 w-3.5" /> {profile.starDust} 星砂
            </span>
            <span className="hidden rounded-full border border-fuchsia-400/30 bg-fuchsia-500/15 px-3 py-1 font-semibold text-fuchsia-200 sm:inline">
              🔥 {profile.cleanStreak} 连胜
            </span>
            <button
              onClick={toggleSfxMute}
              title={sfxMuted ? '开启 UI 音效' : '静音 UI 音效'}
              className="rounded-xl border border-purple-400/25 bg-purple-950/60 p-2 text-purple-200 transition hover:border-fuchsia-400/50 hover:text-white"
            >
              {sfxMuted ? <VolumeX className="h-4 w-4 text-purple-400" /> : <Volume2 className="h-4 w-4 text-fuchsia-300" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[310px_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-20 lg:self-start">
          <NekoCompanionPanel />
        </div>

        <section className="min-w-0">
          {activeTab === 'atlas' && <AtlasView />}
          {activeTab === 'reader' && <ReaderView />}
          {activeTab === 'review' && <ReviewView />}
          {activeTab === 'camp' && <CampView />}
          {activeTab === 'settings' && <SettingsView />}
        </section>
      </main>

      {/* Floating Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 rounded-2xl border border-fuchsia-400/50 bg-[#25114a]/95 px-4 py-3 text-xs font-semibold text-white shadow-2xl shadow-purple-950/80">
          ✨ {toastMessage}
        </div>
      )}
    </div>
  );
};

export default App;
