import React from 'react';
import { Undo2, Redo2, Download, Shield, Smartphone } from 'lucide-react';
import type { AspectRatio } from '../types/editor';

interface MobileTopBarProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  aspectRatio: AspectRatio;
  onCycleAspectRatio: () => void;
  showSafeZone: boolean;
  onToggleSafeZone: () => void;
  onOpenExport: () => void;
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  aspectRatio,
  onCycleAspectRatio,
  showSafeZone,
  onToggleSafeZone,
  onOpenExport,
}) => {
  return (
    <header className="h-12 px-3 bg-[#121215] border-b border-[#242429] flex items-center justify-between shrink-0 select-none">
      {/* Brand */}
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded-md bg-[#F59E0B] text-[#0D0D0F] flex items-center justify-center font-bold text-[12px]">
          QE
        </div>
        <span className="font-semibold text-[13px] tracking-tight text-[#F4F4F5]">
          QuickEdit
        </span>
      </div>

      {/* Center Quick Controls: Aspect Ratio + Safe Zone + Undo/Redo */}
      <div className="flex items-center gap-1">
        <button
          onClick={onCycleAspectRatio}
          title="Tap to switch Aspect Ratio"
          className="flex items-center gap-1 px-2 py-1 rounded-full bg-[#1D1D22] border border-[#242429] text-[11px] font-mono-num text-[#E4E4E7] active:scale-95 transition-transform cursor-pointer"
        >
          <Smartphone className="w-3 h-3 text-[#F59E0B]" />
          <span>{aspectRatio}</span>
        </button>

        <button
          onClick={onToggleSafeZone}
          title="Instagram Reels Safe-Zone"
          className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
            showSafeZone
              ? 'bg-[#F59E0B]/15 border-[#F59E0B]/60 text-[#F59E0B]'
              : 'bg-[#1D1D22] border-[#242429] text-[#A1A1AA]'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo"
          className="p-1.5 rounded-full hover:bg-[#24242B] disabled:opacity-30 text-[#A1A1AA]"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo"
          className="p-1.5 rounded-full hover:bg-[#24242B] disabled:opacity-30 text-[#A1A1AA]"
        >
          <Redo2 className="w-4 h-4" />
        </button>
      </div>

      {/* Export Pill */}
      <button
        onClick={onOpenExport}
        className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#F59E0B] hover:bg-[#FBBF24] active:scale-95 text-[#0D0D0F] font-semibold text-[11.5px] transition-all cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 stroke-[2.5]" />
        <span>Export</span>
      </button>
    </header>
  );
};
