import React, { useState } from 'react';
import { X, Download, CheckCircle2 } from 'lucide-react';
import { ASPECT_RATIO_DIMS } from '../data/presets';
import { renderComposition } from '../engine/canvasRenderer';
import type { AspectRatio, TimelineClip } from '../types/editor';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  aspectRatio: AspectRatio;
  clips: TimelineClip[];
  duration: number;
  currentTime: number;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  projectName,
  aspectRatio,
  clips,
  duration,
}) => {
  const [fps, setFps] = useState(30);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const dims = ASPECT_RATIO_DIMS[aspectRatio] || ASPECT_RATIO_DIMS['9:16'];
  const safeFileBase = (projectName || 'quickedit-export').replace(/[^a-z0-9-_]/gi, '_');

  const triggerDownload = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleExport = async () => {
    setExporting(true);
    setProgress(0);
    setDoneMsg(null);

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = dims.w;
    exportCanvas.height = dims.h;
    const ctx = exportCanvas.getContext('2d')!;

    // Video Export via MediaRecorder + Canvas stream
    try {
      const stream = exportCanvas.captureStream(fps);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 6_000_000,
      });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const donePromise = new Promise<void>((resolve) => {
        recorder.onstop = () => {
          const blob = new Blob(chunks, { type: mimeType });
          const url = URL.createObjectURL(blob);
          triggerDownload(url, `${safeFileBase}.webm`);
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          resolve();
        };
      });

      recorder.start();
      const exportDur = Math.max(1, Math.min(duration, 15));
      const frameStep = 1 / fps;
      let t = 0;

      while (t <= exportDur) {
        renderComposition(ctx, {
          aspectRatio,
          clips,
          currentTime: t,
          isPlaying: true,
          showSafeZone: false,
          isExport: true,
          targetWidth: dims.w,
          targetHeight: dims.h,
        });
        setProgress(Math.min(99, Math.round((t / exportDur) * 100)));
        t += frameStep;
        await new Promise((r) => setTimeout(r, Math.round(1000 / fps)));
      }

      recorder.stop();
      await donePromise;
      setProgress(100);
      setDoneMsg(`Exported ${dims.w}×${dims.h} WebM video (${exportDur.toFixed(1)}s).`);
    } catch {
      setDoneMsg('Video export failed in this browser.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#16161A] border border-[#242429] rounded-lg shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#242429] flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-[#F4F4F5]">Export Video</h2>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-[#24242B] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between text-[11.5px] bg-[#0D0D0F] border border-[#242429] rounded p-2.5">
            <span className="text-[#A1A1AA]">Output Resolution</span>
            <span className="font-mono-num text-[#F4F4F5] font-medium">
              {dims.w} × {dims.h} ({aspectRatio})
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#A1A1AA]">Frame Rate</span>
            <div className="flex gap-1.5">
              {[24, 30, 60].map((v) => (
                <button
                  key={v}
                  onClick={() => setFps(v)}
                  className={`px-2.5 py-1 rounded border font-mono-num ${
                    fps === v
                      ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                      : 'border-[#242429] bg-[#1D1D22] text-[#A1A1AA]'
                  }`}
                >
                  {v} fps
                </button>
              ))}
            </div>
          </div>

          <p className="text-[10.5px] text-[#71717A]">
            Exports WebM video with Reels Safe-Zone guides automatically excluded.
          </p>

          {exporting && (
            <div className="space-y-1">
              <div className="w-full h-1.5 bg-[#0D0D0F] rounded overflow-hidden">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-[#F59E0B] transition-all"
                />
              </div>
              <div className="text-[10.5px] font-mono-num text-[#A1A1AA] text-right">
                Rendering {progress}%
              </div>
            </div>
          )}

          {doneMsg && (
            <div className="flex items-center gap-2 p-2.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-[11.5px] text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{doneMsg}</span>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-[#242429] bg-[#121215] flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded border border-[#242429] text-[11.5px] text-[#A1A1AA] hover:text-[#F4F4F5]"
          >
            Close
          </button>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-50 text-[#0D0D0F] font-semibold text-[12px] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Exporting Video...' : 'Export Video (WebM)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
