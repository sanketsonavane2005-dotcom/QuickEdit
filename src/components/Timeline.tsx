import React, { useRef, useState } from 'react';
import {
  Scissors,
  Trash2,
  ZoomIn,
  ZoomOut,
  Film,
  Music,
  Type,
  Wand2,
} from 'lucide-react';
import type { TimelineClip } from '../types/editor';

interface TimelineProps {
  clips: TimelineClip[];
  duration: number;
  currentTime: number;
  selectedClipId: string | null;
  onSelectClip: (id: string | null) => void;
  onSeek: (time: number) => void;
  onSplitAtPlayhead: () => void;
  onDeleteSelected: () => void;
  onMoveClip: (id: string, newStart: number) => void;
  onTrimClip: (id: string, newStart: number, newDuration: number) => void;
}

const TRACKS: Array<{
  id: TimelineClip['trackId'];
  label: string;
  icon: React.ReactNode;
  color: string;
}> = [
  { id: 'effects', label: 'Effects', icon: <Wand2 className="w-3 h-3" />, color: 'bg-purple-500/20 border-purple-500/40' },
  { id: 'text', label: 'Text / Captions', icon: <Type className="w-3 h-3" />, color: 'bg-sky-500/20 border-sky-500/40' },
  { id: 'video', label: 'Video / Photo', icon: <Film className="w-3 h-3" />, color: 'bg-amber-500/20 border-amber-500/40' },
  { id: 'audio', label: 'Audio', icon: <Music className="w-3 h-3" />, color: 'bg-emerald-500/20 border-emerald-500/40' },
];

export const Timeline: React.FC<TimelineProps> = ({
  clips,
  duration,
  currentTime,
  selectedClipId,
  onSelectClip,
  onSeek,
  onSplitAtPlayhead,
  onDeleteSelected,
  onMoveClip,
  onTrimClip,
}) => {
  const [pxPerSec, setPxPerSec] = useState(56);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    type: 'scrub' | 'move' | 'trim-left' | 'trim-right';
    clipId?: string;
    startX: number;
    origStart: number;
    origDur: number;
  } | null>(null);

  const totalWidth = Math.max(800, Math.ceil((duration + 2) * pxPerSec));

  // Beat markers from first audio clip with BPM
  const audioWithBpm = clips.find((c) => c.kind === 'audio' && c.bpm);
  const beatMarkers: number[] = [];
  if (audioWithBpm && audioWithBpm.bpm) {
    const beatStep = 60 / audioWithBpm.bpm;
    for (let t = audioWithBpm.startTime; t < audioWithBpm.startTime + audioWithBpm.duration; t += beatStep) {
      beatMarkers.push(t);
    }
  }

  const timeFromClientX = (clientX: number): number => {
    const el = scrollRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft;
    return Math.max(0, Math.min(duration, x / pxPerSec));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return;
    const d = dragState.current;
    if (d.type === 'scrub') {
      onSeek(timeFromClientX(e.clientX));
      return;
    }
    const dxSec = (e.clientX - d.startX) / pxPerSec;
    if (d.type === 'move' && d.clipId) {
      onMoveClip(d.clipId, Math.max(0, Number((d.origStart + dxSec).toFixed(2))));
    } else if (d.type === 'trim-left' && d.clipId) {
      const clampedDx = Math.min(d.origDur - 0.3, Math.max(-d.origStart, dxSec));
      onTrimClip(
        d.clipId,
        Number((d.origStart + clampedDx).toFixed(2)),
        Number((d.origDur - clampedDx).toFixed(2))
      );
    } else if (d.type === 'trim-right' && d.clipId) {
      const nextDur = Math.max(0.3, d.origDur + dxSec);
      onTrimClip(d.clipId, d.origStart, Number(nextDur.toFixed(2)));
    }
  };

  const handlePointerUp = () => {
    dragState.current = null;
  };

  const ticks: number[] = [];
  for (let t = 0; t <= Math.ceil(duration + 1); t += 1) {
    ticks.push(t);
  }

  return (
    <section
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className="h-56 bg-[#16161A] border-t border-[#242429] flex flex-col select-none shrink-0 z-10"
    >
      {/* Timeline Toolbar */}
      <div className="h-9 px-3 border-b border-[#242429] flex items-center justify-between bg-[#121215] shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            onClick={onSplitAtPlayhead}
            disabled={!selectedClipId}
            title="Split Selected Clip at Playhead (S)"
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#1D1D22] hover:bg-[#24242B] disabled:opacity-35 text-[11px] text-[#E4E4E7] border border-[#242429] cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>Split</span>
          </button>
          <button
            onClick={onDeleteSelected}
            disabled={!selectedClipId}
            title="Delete Selected Clip (Del)"
            className="flex items-center gap-1 px-2 py-1 rounded bg-[#1D1D22] hover:bg-red-500/20 disabled:opacity-35 text-[11px] text-[#E4E4E7] hover:text-red-300 border border-[#242429] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>

        <div className="text-[10.5px] text-[#71717A] hidden sm:block">
          Shortcuts: <span className="text-[#A1A1AA] font-mono-num">Space</span> Play •{' '}
          <span className="text-[#A1A1AA] font-mono-num">S</span> Split •{' '}
          <span className="text-[#A1A1AA] font-mono-num">Del</span> Remove •{' '}
          <span className="text-[#A1A1AA] font-mono-num">Ctrl+Z</span> Undo
        </div>

        <div className="flex items-center gap-1.5">
          <ZoomOut className="w-3.5 h-3.5 text-[#71717A]" />
          <input
            type="range"
            min={24}
            max={120}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
            className="studio-slider !w-24"
          />
          <ZoomIn className="w-3.5 h-3.5 text-[#71717A]" />
        </div>
      </div>

      {/* Tracks + Ruler Area */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Track Headers */}
        <div className="w-36 bg-[#121215] border-r border-[#242429] shrink-0 flex flex-col">
          <div className="h-6 border-b border-[#242429]" />
          {TRACKS.map((tr) => (
            <div
              key={tr.id}
              className="flex-1 px-2.5 border-b border-[#242429]/60 flex items-center gap-2 text-[10.5px] font-medium text-[#A1A1AA]"
            >
              <span className="text-[#71717A]">{tr.icon}</span>
              <span className="truncate">{tr.label}</span>
            </div>
          ))}
        </div>

        {/* Scrollable Timeline Canvas */}
        <div ref={scrollRef} className="flex-1 overflow-x-auto overflow-y-hidden relative bg-[#0D0D0F]">
          <div style={{ width: totalWidth }} className="h-full flex flex-col relative">
            {/* Time Ruler */}
            <div
              onPointerDown={(e) => {
                dragState.current = {
                  type: 'scrub',
                  startX: e.clientX,
                  origStart: 0,
                  origDur: 0,
                };
                onSeek(timeFromClientX(e.clientX));
              }}
              className="h-6 border-b border-[#242429] bg-[#16161A] relative cursor-ew-resize shrink-0"
            >
              {ticks.map((t) => (
                <div
                  key={t}
                  style={{ left: t * pxPerSec }}
                  className="absolute top-0 bottom-0 border-l border-[#2A2A32] pl-1 text-[9.5px] font-mono-num text-[#71717A] flex items-center"
                >
                  {t}s
                </div>
              ))}
              {/* Beat Markers */}
              {beatMarkers.map((bt, idx) => (
                <div
                  key={idx}
                  style={{ left: bt * pxPerSec }}
                  className="absolute bottom-0 w-1 h-1.5 bg-[#F59E0B]/70 rounded-t-sm pointer-events-none"
                />
              ))}
            </div>

            {/* Track Lanes */}
            {TRACKS.map((tr) => {
              const laneClips = clips.filter((c) => c.trackId === tr.id);
              return (
                <div
                  key={tr.id}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) onSelectClip(null);
                  }}
                  className="flex-1 border-b border-[#242429]/50 relative"
                >
                  {laneClips.map((clip) => {
                    const left = clip.startTime * pxPerSec;
                    const width = Math.max(22, clip.duration * pxPerSec);
                    const isSelected = selectedClipId === clip.id;
                    return (
                      <div
                        key={clip.id}
                        style={{ left, width }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onSelectClip(clip.id);
                          dragState.current = {
                            type: 'move',
                            clipId: clip.id,
                            startX: e.clientX,
                            origStart: clip.startTime,
                            origDur: clip.duration,
                          };
                        }}
                        className={`absolute top-1 bottom-1 rounded border px-2 flex items-center overflow-hidden cursor-grab active:cursor-grabbing transition-shadow ${
                          tr.color
                        } ${
                          isSelected
                            ? 'ring-1 ring-[#F59E0B] border-[#F59E0B]'
                            : 'hover:border-[#52525B]'
                        }`}
                      >
                        {/* Left Trim Handle */}
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            onSelectClip(clip.id);
                            dragState.current = {
                              type: 'trim-left',
                              clipId: clip.id,
                              startX: e.clientX,
                              origStart: clip.startTime,
                              origDur: clip.duration,
                            };
                          }}
                          className="absolute left-0 top-0 bottom-0 w-1.5 bg-white/20 hover:bg-[#F59E0B] cursor-ew-resize"
                        />

                        {/* Audio Waveform bars inside audio clip */}
                        {clip.kind === 'audio' && clip.waveform ? (
                          <div className="flex items-center gap-[2px] w-full h-full py-1 pointer-events-none opacity-65">
                            {clip.waveform.map((pk, i) => (
                              <div
                                key={i}
                                style={{ height: `${Math.round(pk * 100)}%` }}
                                className="flex-1 bg-emerald-400/80 rounded-sm"
                              />
                            ))}
                          </div>
                        ) : null}

                        <span className="text-[10.5px] font-medium text-[#F4F4F5] truncate relative z-10 pointer-events-none drop-shadow">
                          {clip.name}
                        </span>

                        {/* Right Trim Handle */}
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            onSelectClip(clip.id);
                            dragState.current = {
                              type: 'trim-right',
                              clipId: clip.id,
                              startX: e.clientX,
                              origStart: clip.startTime,
                              origDur: clip.duration,
                            };
                          }}
                          className="absolute right-0 top-0 bottom-0 w-1.5 bg-white/20 hover:bg-[#F59E0B] cursor-ew-resize"
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Playhead */}
            <div
              style={{ left: currentTime * pxPerSec }}
              className="absolute top-0 bottom-0 w-[1.5px] bg-[#F59E0B] pointer-events-none z-20"
            >
              <div className="w-2.5 h-3 -ml-[4.5px] bg-[#F59E0B] rounded-b-sm" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
