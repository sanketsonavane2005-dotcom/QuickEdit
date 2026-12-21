import React, { useRef } from 'react';
import { Scissors, Trash2, Play, Pause, SkipBack } from 'lucide-react';
import type { TimelineClip } from '../types/editor';

interface MobileTimelineProps {
  clips: TimelineClip[];
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onSelectClip: (id: string | null) => void;
  onSplitAtPlayhead: () => void;
  onDeleteSelected: () => void;
  onMoveClip: (id: string, newStart: number) => void;
}

function formatShortTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MobileTimeline: React.FC<MobileTimelineProps> = ({
  clips,
  duration,
  currentTime,
  isPlaying,
  selectedClipId,
  onTogglePlay,
  onSeek,
  onSelectClip,
  onSplitAtPlayhead,
  onDeleteSelected,
  onMoveClip,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const pxPerSec = 44;
  const totalWidth = Math.max(360, Math.ceil((duration + 1) * pxPerSec));

  const dragRef = useRef<{
    type: 'scrub' | 'move';
    clipId?: string;
    startX: number;
    origStart: number;
  } | null>(null);

  const timeFromClientX = (clientX: number): number => {
    const el = scrollRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft;
    return Math.max(0, Math.min(duration, x / pxPerSec));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    if (dragRef.current.type === 'scrub') {
      onSeek(timeFromClientX(e.clientX));
    } else if (dragRef.current.type === 'move' && dragRef.current.clipId) {
      const dxSec = (e.clientX - dragRef.current.startX) / pxPerSec;
      onMoveClip(
        dragRef.current.clipId,
        Math.max(0, Number((dragRef.current.origStart + dxSec).toFixed(2)))
      );
    }
  };

  const videoClips = clips.filter((c) => c.trackId === 'video');
  const textClips = clips.filter((c) => c.trackId === 'text');
  const audioClips = clips.filter((c) => c.trackId === 'audio');

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      onPointerLeave={() => {
        dragRef.current = null;
      }}
      className="bg-[#121215] border-t border-[#242429] flex flex-col shrink-0 select-none"
    >
      {/* Compact Transport + Quick Clip Actions */}
      <div className="h-9 px-3 flex items-center justify-between border-b border-[#242429]/70">
        <div className="font-mono-num text-[11px] flex items-center gap-1">
          <span className="text-[#F59E0B] font-medium">{formatShortTime(currentTime)}</span>
          <span className="text-[#52525B]">/</span>
          <span className="text-[#A1A1AA]">{formatShortTime(duration)}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onSeek(0)}
            className="p-1 text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onTogglePlay}
            className="w-7 h-7 rounded-full bg-[#F4F4F5] text-[#0D0D0F] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={onSplitAtPlayhead}
            disabled={!selectedClipId}
            title="Split at Playhead"
            className="p-1.5 rounded bg-[#1D1D22] disabled:opacity-30 text-[#E4E4E7] hover:text-[#F59E0B] cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onDeleteSelected}
            disabled={!selectedClipId}
            title="Delete Selected"
            className="p-1.5 rounded bg-[#1D1D22] disabled:opacity-30 text-[#E4E4E7] hover:text-red-400 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrubbable Mini Tracks (Separate shrink-0 rows for Video, Text, Audio — zero overlap) */}
      <div
        ref={scrollRef}
        className="h-[132px] overflow-x-auto overflow-y-hidden relative bg-[#0D0D0F] px-2"
      >
        <div style={{ width: totalWidth }} className="h-full relative flex flex-col justify-center py-1.5 gap-1.5">
          {/* Ruler scrub strip */}
          <div
            onPointerDown={(e) => {
              dragRef.current = { type: 'scrub', startX: e.clientX, origStart: 0 };
              onSeek(timeFromClientX(e.clientX));
            }}
            className="h-4 shrink-0 border-b border-[#242429] relative cursor-ew-resize"
          >
            {Array.from({ length: Math.ceil(duration + 1) }, (_, t) => (
              <span
                key={t}
                style={{ left: t * pxPerSec }}
                className="absolute top-0 text-[9px] font-mono-num text-[#71717A] border-l border-[#242429] pl-1 leading-none"
              >
                {t}s
              </span>
            ))}
          </div>

          {/* 1. Video Track */}
          <div className="h-8 shrink-0 relative bg-[#16161A]/70 rounded">
            {videoClips.map((clip) => {
              const selected = selectedClipId === clip.id;
              return (
                <div
                  key={clip.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectClip(clip.id);
                    dragRef.current = {
                      type: 'move',
                      clipId: clip.id,
                      startX: e.clientX,
                      origStart: clip.startTime,
                    };
                  }}
                  style={{
                    left: clip.startTime * pxPerSec,
                    width: Math.max(32, clip.duration * pxPerSec),
                  }}
                  className={`absolute top-0.5 bottom-0.5 rounded px-2 flex items-center overflow-hidden cursor-grab ${
                    selected
                      ? 'bg-[#F59E0B]/25 border border-[#F59E0B]'
                      : 'bg-[#24242B] border border-[#32323A]'
                  }`}
                >
                  <span className="text-[10px] font-medium text-[#F4F4F5] truncate leading-none">
                    {clip.name}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 2. Text / Captions Track */}
          <div className="h-6 shrink-0 relative bg-[#16161A]/45 rounded">
            {textClips.map((clip) => {
              const selected = selectedClipId === clip.id;
              return (
                <div
                  key={clip.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectClip(clip.id);
                    dragRef.current = {
                      type: 'move',
                      clipId: clip.id,
                      startX: e.clientX,
                      origStart: clip.startTime,
                    };
                  }}
                  style={{
                    left: clip.startTime * pxPerSec,
                    width: Math.max(28, clip.duration * pxPerSec),
                  }}
                  className={`absolute top-0.5 bottom-0.5 rounded px-1.5 flex items-center overflow-hidden cursor-grab bg-sky-500/20 border border-sky-500/40 ${
                    selected ? 'ring-1 ring-[#F59E0B]' : ''
                  }`}
                >
                  <span className="text-[9.5px] text-[#E4E4E7] truncate leading-none">
                    T {clip.name}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 3. Audio Track */}
          <div className="h-6 shrink-0 relative bg-[#16161A]/45 rounded">
            {audioClips.map((clip) => {
              const selected = selectedClipId === clip.id;
              return (
                <div
                  key={clip.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectClip(clip.id);
                    dragRef.current = {
                      type: 'move',
                      clipId: clip.id,
                      startX: e.clientX,
                      origStart: clip.startTime,
                    };
                  }}
                  style={{
                    left: clip.startTime * pxPerSec,
                    width: Math.max(28, clip.duration * pxPerSec),
                  }}
                  className={`absolute top-0.5 bottom-0.5 rounded px-1.5 flex items-center overflow-hidden cursor-grab bg-emerald-500/20 border border-emerald-500/40 ${
                    selected ? 'ring-1 ring-[#F59E0B]' : ''
                  }`}
                >
                  <span className="text-[9.5px] text-[#E4E4E7] truncate leading-none">
                    ♪ {clip.name}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Playhead */}
          <div
            style={{ left: currentTime * pxPerSec }}
            className="absolute top-0 bottom-0 w-[2px] bg-[#F59E0B] pointer-events-none z-20"
          >
            <div className="w-2.5 h-2.5 -ml-[4px] rounded-full bg-[#F59E0B]" />
          </div>
        </div>
      </div>
    </div>
  );
};
