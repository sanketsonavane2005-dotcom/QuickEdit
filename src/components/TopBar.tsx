import React from 'react';
import {
  Undo2,
  Redo2,
  Download,
  Smartphone,
  Square,
  Monitor,
  RectangleVertical,
  Shield,
  Film,
} from 'lucide-react';
import type { AspectRatio } from '../types/editor';

interface TopBarProps {
  projectName: string;
  onProjectNameChange: (name: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  aspectRatio: AspectRatio;
  onAspectRatioChange: (ratio: AspectRatio) => void;
  showSafeZone: boolean;
  onToggleSafeZone: () => void;
  onOpenExport: () => void;
}

const RATIOS: Array<{ id: AspectRatio; label: string; icon: React.ReactNode }> = [
  { id: '9:16', label: '9:16 Reels', icon: <Smartphone className="w-3.5 h-3.5" /> },
  { id: '4:5', label: '4:5', icon: <RectangleVertical className="w-3.5 h-3.5" /> },
  { id: '1:1', label: '1:1', icon: <Square className="w-3.5 h-3.5" /> },
  { id: '16:9', label: '16:9', icon: <Monitor className="w-3.5 h-3.5" /> },
];

export const TopBar: React.FC<TopBarProps> = ({
  projectName,
  onProjectNameChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  aspectRatio,
  onAspectRatioChange,
  showSafeZone,
  onToggleSafeZone,
  onOpenExport,
}) => {
  return (
    <header className="h-12 bg-[#16161A] border-b border-[#242429] px-3 flex items-center justify-between select-none shrink-0 z-20">
      {/* Left: Brand + Project Name + Undo/Redo */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 pr-2 border-r border-[#242429]">
          <div className="w-6 h-6 rounded bg-[#F59E0B] flex items-center justify-center text-[#0D0D0F]">
            <Film className="w-3.5 h-3.5 stroke-[2.5]" />
          </div>
          <span className="font-semibold tracking-tight text-[13px] text-[#F4F4F5]">
            QuickEdit
          </span>
        </div>

        <input
          type="text"
          value={projectName}
          onChange={(e) => onProjectNameChange(e.target.value)}
          aria-label="Project Name"
          className="bg-transparent hover:bg-[#1D1D22] focus:bg-[#1D1D22] border border-transparent focus:border-[#32323A] rounded px-2 py-1 text-[12px] font-medium text-[#E4E4E7] outline-none w-44 transition-colors"
        />

        <div className="flex items-center gap-1 pl-2 border-l border-[#242429]">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl/Cmd + Z)"
            className="p-1.5 rounded hover:bg-[#24242B] disabled:opacity-30 disabled:pointer-events-none text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl/Cmd + Shift + Z)"
            className="p-1.5 rounded hover:bg-[#24242B] disabled:opacity-30 disabled:pointer-events-none text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center: Aspect Ratio Selector */}
      <div className="flex items-center bg-[#0D0D0F] border border-[#242429] rounded-md p-0.5 gap-0.5">
        {RATIOS.map((r) => {
          const active = aspectRatio === r.id;
          return (
            <button
              key={r.id}
              onClick={() => onAspectRatioChange(r.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                active
                  ? 'bg-[#24242B] text-[#F59E0B] shadow-sm'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              {r.icon}
              <span>{r.label}</span>
            </button>
          );
        })}
      </div>

      {/* Right: Reels Safe-Zone Toggle + Export */}
      <div className="flex items-center gap-2">
        <button
          onClick={onToggleSafeZone}
          title="Toggle Instagram Reels Safe-Zone Overlay (excluded from export)"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded border text-[11px] font-medium transition-colors ${
            showSafeZone
              ? 'bg-[#F59E0B]/15 border-[#F59E0B]/50 text-[#F59E0B]'
              : 'bg-[#1D1D22] border-[#242429] text-[#A1A1AA] hover:text-[#F4F4F5]'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>Reels Safe-Zone</span>
        </button>

        <button
          onClick={onOpenExport}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0D0D0F] font-semibold text-[12px] transition-colors shadow-sm cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
