import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { CAMP_ITEMS } from '../data/campCatalog';
import { useGameStore } from '../store/useGameStore';
import { sfx } from '../services/sfx';
import type { CampItem } from '../types';

const RoomItemNode: React.FC<{
  item: CampItem;
  selected: boolean;
  onSelect: () => void;
}> = ({ item, selected, onSelect }) => {
  const [imgBroken, setImgBroken] = useState(false);

  return (
    <button
      onClick={() => {
        sfx.playSoftTap();
        onSelect();
      }}
      style={{
        left: `${item.roomPos.leftPct}%`,
        top: `${item.roomPos.topPct}%`,
        width: `${item.roomPos.widthPct}%`,
      }}
      title={`${item.name} — 点击查看图鉴故事`}
      className={`group absolute -translate-x-1/2 -translate-y-1/2 transition-transform duration-200 hover:scale-110 focus:outline-none ${
        selected ? 'z-30 scale-115' : 'z-20'
      }`}
    >
      {!imgBroken ? (
        <img
          src={item.imagePath}
          alt={item.name}
          onError={() => setImgBroken(true)}
          className="aspect-square w-full object-contain drop-shadow-[0_4px_5px_rgba(0,0,0,0.5)]"
        />
      ) : (
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl border shadow-lg backdrop-blur-sm transition sm:h-14 sm:w-14 ${
            selected
              ? 'border-amber-300 bg-purple-800/90 ring-2 ring-amber-300/60'
              : 'border-purple-300/40 bg-[#25134a]/85 group-hover:border-fuchsia-300'
          }`}
        >
          <span className="text-2xl drop-shadow">{item.emoji}</span>
        </div>
      )}
      <span className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-purple-100 opacity-0 transition group-hover:opacity-100">
        {item.name}
      </span>
    </button>
  );
};

export const StarryStudyRoom: React.FC = () => {
  const { profile, petGemi } = useGameStore();
  const [bgBroken, setBgBroken] = useState(false);
  const [activeItem, setActiveItem] = useState<CampItem | null>(null);

  const equippedItems = CAMP_ITEMS.filter((i) => profile.equippedItemIds.includes(i.id));
  const hasCushion = profile.equippedItemIds.includes('lavender_cushion');

  return (
    <div className="space-y-3">
      {/* 16:9 Cozy Starry Library Room Canvas */}
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-purple-400/35 bg-[#150b2d] shadow-2xl">
        {/* Optional Custom Room Art from Codex */}
        {!bgBroken && (
          <img
            src="/rooms/starry_study_bg.png"
            alt="Starry Study Room"
            onError={() => setBgBroken(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}

        {/* Built-in Layered Starry Library Vector/CSS Scene Fallback */}
        {bgBroken && (
          <div className="pointer-events-none absolute inset-0">
            {/* Upper Wall */}
            <div className="absolute inset-x-0 top-0 h-[62%] bg-gradient-to-b from-[#231048] via-[#2b1454] to-[#21103f]" />
            {/* Arched Starry Window Center */}
            <div className="absolute left-1/2 top-[9%] h-[46%] w-[36%] -translate-x-1/2 overflow-hidden rounded-t-full border-4 border-[#4c287a] bg-gradient-to-b from-[#0b0620] via-[#1c0f45] to-[#3b1b6e] shadow-[0_0_45px_rgba(168,85,247,0.35)]">
              <div className="absolute right-6 top-5 h-7 w-7 rounded-full bg-amber-200/90 shadow-[0_0_24px_rgba(251,191,36,0.75)]" />
              <span className="animate-star-pulse absolute left-6 top-8 text-xs text-amber-200">✦</span>
              <span className="animate-star-pulse absolute left-16 top-16 text-[10px] text-fuchsia-300">✦</span>
              <span className="animate-star-pulse absolute right-14 top-14 text-xs text-violet-200">✦</span>
              <span className="animate-star-pulse absolute left-1/2 top-6 text-[9px] text-purple-200">✧</span>
              {/* Window sill */}
              <div className="absolute inset-x-0 bottom-0 h-2.5 bg-[#4c287a]" />
            </div>
            {/* Wooden Wainscoting Divider */}
            <div className="absolute inset-x-0 top-[62%] h-2 bg-[#4a2b69]" />
            {/* Cozy Wooden Floor */}
            <div className="absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-b from-[#2d1a46] via-[#231338] to-[#180c29]" />
            {/* Soft Purple Rug Center */}
            <div className="absolute bottom-[8%] left-1/2 h-[22%] w-[52%] -translate-x-1/2 rounded-full border border-fuchsia-400/25 bg-gradient-to-r from-purple-700/35 via-fuchsia-600/30 to-purple-700/35 blur-[1px]" />
            {/* Desk Silhouette Left-Center */}
            <div className="absolute left-[18%] top-[57%] h-[14%] w-[28%] rounded-t-xl border-t-2 border-purple-300/30 bg-[#3a205c]/80 shadow-lg" />
          </div>
        )}

        {/* Room Title Overlay */}
        <div className="pointer-events-none absolute left-4 top-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-purple-300/30 bg-[#120824]/75 px-3 py-1 text-[11px] font-semibold text-purple-100 backdrop-blur-sm">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          <span>{profile.masterName} &amp; {profile.gemiName} 的星空书房（已摆放 {equippedItems.length} 件）</span>
        </div>

        {/* Placed Collectible Items */}
        {equippedItems.map((item) => (
          <RoomItemNode
            key={item.id}
            item={item}
            selected={activeItem?.id === item.id}
            onSelect={() => setActiveItem((cur) => (cur?.id === item.id ? null : item))}
          />
        ))}

        {/* Pixel Gemi Hanging Out Inside Her Study */}
        <button
          onClick={petGemi}
          style={{ left: hasCushion ? '54%' : '49%', top: hasCushion ? '75.5%' : '74%', width: '14%' }}
          title="点我和书房里的像素小 Gemi 互动！"
          className="group absolute z-30 -translate-x-1/2 -translate-y-1/2 transition-transform hover:scale-110 focus:outline-none"
        >
          <img
            src={hasCushion ? '/sprites/px_sleep.png' : '/sprites/px_idle.png'}
            alt="Pixel Gemi in Study Room"
            className="pixel-art aspect-square w-full object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.55)]"
          />
        </button>

        {/* Active Item Lore Bar */}
        {activeItem && (
          <div className="absolute inset-x-4 bottom-3 z-40 flex items-center justify-between gap-3 rounded-xl border border-amber-300/40 bg-[#140929]/92 px-4 py-2.5 text-xs backdrop-blur-md">
            <div>
              <span className="font-bold text-amber-200">
                {activeItem.emoji} {activeItem.name}
              </span>
              <span className="mx-2 text-purple-400">·</span>
              <span className="text-purple-100">{activeItem.lore}</span>
            </div>
            <button
              onClick={() => setActiveItem(null)}
              className="shrink-0 text-[11px] text-purple-300 hover:text-white"
            >
              收起
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
