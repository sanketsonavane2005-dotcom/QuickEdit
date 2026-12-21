import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Paintbrush,
  Eraser,
} from 'lucide-react';
import { ASPECT_RATIO_DIMS } from '../data/presets';
import { renderComposition } from '../engine/canvasRenderer';
import type { AspectRatio, TimelineClip } from '../types/editor';

interface CanvasPreviewProps {
  aspectRatio: AspectRatio;
  clips: TimelineClip[];
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  showSafeZone: boolean;
  selectedClip: TimelineClip | null;
  brushMode: 'none' | 'erase' | 'restore';
  brushSize: number;
  onSetBrushMode: (mode: 'none' | 'erase' | 'restore') => void;
  onPaintMask: (normX: number, normY: number) => void;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onUpdateClipTransform: (clipId: string, dxPct: number, dyPct: number) => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  hideTransport?: boolean;
}

function formatTimecode(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * 30);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
}

export const CanvasPreview: React.FC<CanvasPreviewProps> = ({
  aspectRatio,
  clips,
  currentTime,
  duration,
  isPlaying,
  showSafeZone,
  selectedClip,
  brushMode,
  onSetBrushMode,
  onPaintMask,
  onTogglePlay,
  onSeek,
  onUpdateClipTransform,
  canvasRef,
  hideTransport = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<'fit' | number>('fit');
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [, setRenderTick] = useState(0);
  const dragRef = useRef<{
    type: 'move-clip' | 'pan' | 'brush';
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const dims = ASPECT_RATIO_DIMS[aspectRatio] || ASPECT_RATIO_DIMS['9:16'];

  // Render composition whenever state or time changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width !== dims.w) canvas.width = dims.w;
    if (canvas.height !== dims.h) canvas.height = dims.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderComposition(ctx, {
      aspectRatio,
      clips,
      currentTime,
      isPlaying,
      showSafeZone,
      isExport: false,
      onMediaReady: () => setRenderTick((t) => t + 1),
    });
  }, [aspectRatio, clips, currentTime, isPlaying, showSafeZone, dims.w, dims.h, canvasRef]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    if (brushMode !== 'none') {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      onPaintMask(nx, ny);
      dragRef.current = {
        type: 'brush',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }

    if (e.altKey || e.button === 1) {
      dragRef.current = {
        type: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }

    if (selectedClip && (selectedClip.kind === 'text' || selectedClip.kind === 'image' || selectedClip.kind === 'video')) {
      dragRef.current = {
        type: 'move-clip',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (dragRef.current.type === 'brush') {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      onPaintMask(nx, ny);
      return;
    }

    if (dragRef.current.type === 'pan') {
      setPan({
        x: dragRef.current.origPanX + (e.clientX - dragRef.current.startX),
        y: dragRef.current.origPanY + (e.clientY - dragRef.current.startY),
      });
      return;
    }

    if (dragRef.current.type === 'move-clip' && selectedClip) {
      const rect = canvas.getBoundingClientRect();
      const dxPct = ((e.clientX - dragRef.current.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - dragRef.current.startY) / rect.height) * 100;
      dragRef.current.startX = e.clientX;
      dragRef.current.startY = e.clientY;
      onUpdateClipTransform(selectedClip.id, dxPct, dyPct);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current) {
      try {
        canvasRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      dragRef.current = null;
    }
  };

  const computedStyle: React.CSSProperties =
    zoom === 'fit'
      ? {
          maxWidth: '100%',
          maxHeight: '100%',
          aspectRatio: `${dims.w} / ${dims.h}`,
          transform: `translate(${pan.x}px, ${pan.y}px)`,
        }
      : {
          height: `${zoom * 540}px`,
          aspectRatio: `${dims.w} / ${dims.h}`,
          transform: `translate(${pan.x}px, ${pan.y}px)`,
        };

  return (
    <div className="flex-1 flex flex-col bg-[#0D0D0F] min-w-0 min-h-0 relative select-none">
      {/* Brush Refinement Floating Banner (only when actively refining mask) */}
      {brushMode !== 'none' && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-[#16161A] border border-[#F59E0B]/50 rounded-full px-3 py-1 flex items-center gap-2 shadow-lg">
          {brushMode === 'erase' ? (
            <Eraser className="w-3.5 h-3.5 text-[#F59E0B]" />
          ) : (
            <Paintbrush className="w-3.5 h-3.5 text-[#F59E0B]" />
          )}
          <span className="text-[11px] font-medium text-[#F4F4F5]">
            Mask {brushMode === 'erase' ? 'Erase' : 'Restore'} Brush Active — Paint on Canvas
          </span>
          <button
            onClick={() => onSetBrushMode('none')}
            className="text-[11px] px-2 py-0.5 rounded-full bg-[#F59E0B] text-[#0D0D0F] font-semibold"
          >
            Done
          </button>
        </div>
      )}

      {/* Canvas Viewport */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 flex items-center justify-center p-2 overflow-hidden relative"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={computedStyle}
          className={`rounded-sm shadow-[0_12px_48px_rgba(0,0,0,0.7)] border border-[#242429] bg-black ${
            brushMode !== 'none' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
          }`}
        />
      </div>

      {/* Transport & Zoom Bar */}
      {!hideTransport && (
      <div className="h-10 bg-[#16161A] border-t border-[#242429] px-4 flex items-center justify-between shrink-0">
        {/* Left: Timecode */}
        <div className="flex items-center gap-2 font-mono-num text-[11px]">
          <span className="text-[#F59E0B] font-medium">{formatTimecode(currentTime)}</span>
          <span className="text-[#52525B]">/</span>
          <span className="text-[#A1A1AA]">{formatTimecode(duration)}</span>
        </div>

        {/* Center: Play / Pause / Restart */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onSeek(0)}
            title="Jump to Start"
            className="p-1.5 rounded hover:bg-[#24242B] text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
            className="w-7 h-7 rounded-full bg-[#F4F4F5] hover:bg-[#F59E0B] text-[#0D0D0F] flex items-center justify-center transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </button>
        </div>

        {/* Right: Zoom Controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setZoom((z) => Math.max(0.5, (z === 'fit' ? 1 : z) - 0.25))}
            title="Zoom Out"
            className="p-1 rounded hover:bg-[#24242B] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setZoom('fit');
              setPan({ x: 0, y: 0 });
            }}
            className="px-2 py-0.5 rounded bg-[#1D1D22] border border-[#242429] text-[11px] font-mono-num text-[#E4E4E7] hover:border-[#32323A]"
          >
            {zoom === 'fit' ? 'Fit' : `${Math.round(zoom * 100)}%`}
          </button>
          <button
            onClick={() => setZoom((z) => Math.min(2.5, (z === 'fit' ? 1 : z) + 0.25))}
            title="Zoom In"
            className="p-1 rounded hover:bg-[#24242B] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => {
              setZoom('fit');
              setPan({ x: 0, y: 0 });
            }}
            title="Reset View"
            className="p-1 rounded hover:bg-[#24242B] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      )}
    </div>
  );
};
