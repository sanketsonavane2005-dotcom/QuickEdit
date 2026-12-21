import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw } from 'lucide-react';
import type {
  CaptionStylePreset,
  ColorGrade,
  SpeedConfig,
  SpeedNode,
  TextStyleConfig,
  TimelineClip,
  TransformConfig,
} from '../types/editor';
import { DEFAULT_COLOR_GRADE, SPEED_CURVE_PRESETS } from '../data/presets';
import { evaluateSpeedCurve } from '../engine/canvasRenderer';
import type { RawSuggestion } from '../engine/aiCopilot';

interface RightInspectorProps {
  selectedClip: TimelineClip | null;
  onUpdateTransform: (patch: Partial<TransformConfig>) => void;
  onUpdateColorGrade: (patch: Partial<ColorGrade>) => void;
  onResetColorGrade: () => void;
  onUpdateSpeed: (patch: Partial<SpeedConfig>) => void;
  onUpdateTextStyle: (patch: Partial<TextStyleConfig>) => void;
  onUpdateAudioProps: (patch: { audioVolume?: number; fadeIn?: number; fadeOut?: number }) => void;
  suggestions: RawSuggestion[];
  onApplySuggestion: (actionId: RawSuggestion['actionId']) => void;
}

const GRADE_SLIDERS: Array<{ key: keyof ColorGrade; label: string; min: number; max: number }> = [
  { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
  { key: 'highlights', label: 'Highlights', min: -100, max: 100 },
  { key: 'shadows', label: 'Shadows', min: -100, max: 100 },
  { key: 'clarity', label: 'Clarity / Structure', min: 0, max: 100 },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
  { key: 'temperature', label: 'Temperature', min: -100, max: 100 },
  { key: 'sharpness', label: 'Sharpness', min: 0, max: 100 },
];

export const RightInspector: React.FC<RightInspectorProps> = ({
  selectedClip,
  onUpdateTransform,
  onUpdateColorGrade,
  onResetColorGrade,
  onUpdateSpeed,
  onUpdateTextStyle,
  onUpdateAudioProps,
  suggestions,
  onApplySuggestion,
}) => {
  const [inspectorTab, setInspectorTab] = useState<'adjust' | 'speed' | 'text'>('adjust');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingNodeRef = useRef<number | null>(null);

  const effectiveTab =
    selectedClip?.kind === 'text'
      ? inspectorTab === 'speed'
        ? 'text'
        : inspectorTab
      : inspectorTab === 'text'
      ? 'adjust'
      : inspectorTab;

  // Interactive SVG Bezier Speed Graph helpers
  const renderSpeedCurvePath = (nodes: SpeedNode[], w: number, h: number) => {
    const pts: string[] = [];
    const samples = 40;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const spd = evaluateSpeedCurve(nodes, t);
      const x = t * w;
      // Map speed 0.1..5.5 -> y (bottom to top)
      const normY = Math.min(1, Math.max(0, (spd - 0.1) / 5.4));
      const y = h - normY * (h - 16) - 8;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingNodeRef.current === null || !selectedClip || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const normY = 1 - Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const newSpeed = Number((0.1 + normY * 5.4).toFixed(2));
    const idx = draggingNodeRef.current;

    const nextNodes = selectedClip.speed.nodes.map((n, i) =>
      i === idx ? { ...n, speed: newSpeed } : n
    );
    onUpdateSpeed({ curvePreset: 'custom', nodes: nextNodes });
  };

  return (
    <aside className="w-76 bg-[#16161A] border-l border-[#242429] flex flex-col h-full select-none shrink-0 z-10">
      {/* Header Tabs */}
      <div className="h-9 px-2 border-b border-[#242429] flex items-center gap-1 shrink-0">
        <button
          onClick={() => setInspectorTab('adjust')}
          className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
            effectiveTab === 'adjust'
              ? 'bg-[#24242B] text-[#F59E0B]'
              : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
          }`}
        >
          Inspector
        </button>
        {selectedClip && (selectedClip.kind === 'video' || selectedClip.kind === 'image') && (
          <button
            onClick={() => setInspectorTab('speed')}
            className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
              effectiveTab === 'speed'
                ? 'bg-[#24242B] text-[#F59E0B]'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            Speed Curve
          </button>
        )}
        {selectedClip?.kind === 'text' && (
          <button
            onClick={() => setInspectorTab('text')}
            className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
              effectiveTab === 'text'
                ? 'bg-[#24242B] text-[#F59E0B]'
                : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
            }`}
          >
            Caption Style
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {!selectedClip ? (
          <div className="text-center py-10 text-[#71717A] text-[11.5px]">
            Select a clip on the timeline to inspect transforms, color grading, or speed curves.
          </div>
        ) : (
          <>
            {/* Clip Summary */}
            <div className="flex items-center justify-between pb-2 border-b border-[#242429]">
              <span className="text-[11.5px] font-semibold text-[#F4F4F5] truncate">
                {selectedClip.name}
              </span>
              <span className="text-[9.5px] uppercase font-mono-num px-1.5 py-0.5 rounded bg-[#0D0D0F] text-[#A1A1AA] border border-[#242429]">
                {selectedClip.kind}
              </span>
            </div>

            {/* AUDIO CLIP CONTROLS */}
            {selectedClip.kind === 'audio' && (
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#A1A1AA]">Volume</span>
                    <span className="font-mono-num text-[#E4E4E7]">
                      {Math.round((selectedClip.audioVolume ?? 0.8) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((selectedClip.audioVolume ?? 0.8) * 100)}
                    onChange={(e) =>
                      onUpdateAudioProps({ audioVolume: Number(e.target.value) / 100 })
                    }
                    className="studio-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#A1A1AA]">Fade In</span>
                    <span className="font-mono-num text-[#E4E4E7]">
                      {(selectedClip.fadeIn ?? 0).toFixed(1)}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    step={0.1}
                    value={selectedClip.fadeIn ?? 0}
                    onChange={(e) => onUpdateAudioProps({ fadeIn: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-[#A1A1AA]">Fade Out</span>
                    <span className="font-mono-num text-[#E4E4E7]">
                      {(selectedClip.fadeOut ?? 0).toFixed(1)}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    step={0.1}
                    value={selectedClip.fadeOut ?? 0}
                    onChange={(e) => onUpdateAudioProps({ fadeOut: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </div>
              </div>
            )}

            {/* TRANSFORM & COLOR GRADING */}
            {effectiveTab === 'adjust' && selectedClip.kind !== 'audio' && (
              <>
                <div className="space-y-2.5">
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#71717A]">
                    Transform
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex justify-between text-[10px] text-[#A1A1AA] mb-1">
                        <span>Scale</span>
                        <span className="font-mono-num">
                          {Math.round(selectedClip.transform.scale * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={250}
                        value={Math.round(selectedClip.transform.scale * 100)}
                        onChange={(e) =>
                          onUpdateTransform({ scale: Number(e.target.value) / 100 })
                        }
                        className="studio-slider"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] text-[#A1A1AA] mb-1">
                        <span>Rotation</span>
                        <span className="font-mono-num">{selectedClip.transform.rotation}°</span>
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={selectedClip.transform.rotation}
                        onChange={(e) =>
                          onUpdateTransform({ rotation: Number(e.target.value) })
                        }
                        className="studio-slider"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-[#A1A1AA] mb-1">
                      <span>Opacity</span>
                      <span className="font-mono-num">
                        {Math.round(selectedClip.transform.opacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(selectedClip.transform.opacity * 100)}
                      onChange={(e) =>
                        onUpdateTransform({ opacity: Number(e.target.value) / 100 })
                      }
                      className="studio-slider"
                    />
                  </div>
                </div>

                {/* Color Grading */}
                {(selectedClip.kind === 'image' || selectedClip.kind === 'video') && (
                  <div className="space-y-2.5 pt-2 border-t border-[#242429]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#71717A]">
                        Color Grading
                      </span>
                      <button
                        onClick={onResetColorGrade}
                        title="Reset Color Grade"
                        className="text-[10px] text-[#A1A1AA] hover:text-[#F59E0B] flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    </div>

                    {GRADE_SLIDERS.map((s) => {
                      const val = selectedClip.colorGrade[s.key] ?? DEFAULT_COLOR_GRADE[s.key];
                      return (
                        <div key={s.key}>
                          <div className="flex justify-between text-[10.5px] mb-1">
                            <span className="text-[#A1A1AA]">{s.label}</span>
                            <span className="font-mono-num text-[#E4E4E7]">{val}</span>
                          </div>
                          <input
                            type="range"
                            min={s.min}
                            max={s.max}
                            value={val}
                            onChange={(e) =>
                              onUpdateColorGrade({ [s.key]: Number(e.target.value) })
                            }
                            className="studio-slider"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {/* SPEED & BEZIER SPEED GRAPH */}
            {effectiveTab === 'speed' &&
              (selectedClip.kind === 'video' || selectedClip.kind === 'image') && (
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[#A1A1AA]">Base Speed</span>
                      <span className="font-mono-num text-[#F59E0B]">
                        {selectedClip.speed.baseSpeed.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={10}
                      step={0.1}
                      value={selectedClip.speed.baseSpeed}
                      onChange={(e) => onUpdateSpeed({ baseSpeed: Number(e.target.value) })}
                      className="studio-slider"
                    />
                  </div>

                  <label className="flex items-center justify-between text-[11px] text-[#E4E4E7] py-1 cursor-pointer">
                    <span>Preserve Audio Pitch</span>
                    <input
                      type="checkbox"
                      checked={selectedClip.speed.pitchPreserve}
                      onChange={(e) => onUpdateSpeed({ pitchPreserve: e.target.checked })}
                      className="accent-[#F59E0B]"
                    />
                  </label>

                  {/* Interactive Bezier Speed Graph */}
                  <div className="space-y-1.5 pt-2 border-t border-[#242429]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#71717A]">
                        Bezier Speed Graph
                      </span>
                      <span className="text-[10px] text-[#71717A]">Drag nodes</span>
                    </div>

                    <div className="bg-[#0D0D0F] border border-[#242429] rounded p-1.5">
                      <svg
                        ref={svgRef}
                        viewBox="0 0 240 120"
                        onPointerMove={handleSvgPointerMove}
                        onPointerUp={() => {
                          draggingNodeRef.current = null;
                        }}
                        onPointerLeave={() => {
                          draggingNodeRef.current = null;
                        }}
                        className="w-full h-32 touch-none"
                      >
                        {/* 1x baseline */}
                        <line
                          x1={0}
                          y1={120 - ((1 - 0.1) / 5.4) * 104 - 8}
                          x2={240}
                          y2={120 - ((1 - 0.1) / 5.4) * 104 - 8}
                          stroke="#27272F"
                          strokeDasharray="4 4"
                        />
                        <path
                          d={renderSpeedCurvePath(selectedClip.speed.nodes, 240, 120)}
                          fill="none"
                          stroke="#F59E0B"
                          strokeWidth="2.2"
                        />
                        {selectedClip.speed.nodes.map((node, idx) => {
                          const cx = node.t * 240;
                          const normY = Math.min(1, Math.max(0, (node.speed - 0.1) / 5.4));
                          const cy = 120 - normY * 104 - 8;
                          return (
                            <g key={idx}>
                              <circle
                                cx={cx}
                                cy={cy}
                                r={6}
                                fill="#0D0D0F"
                                stroke="#F59E0B"
                                strokeWidth={2}
                                className="cursor-ns-resize"
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  draggingNodeRef.current = idx;
                                }}
                              />
                            </g>
                          );
                        })}
                      </svg>
                    </div>

                    {/* Curve Presets */}
                    <div className="grid grid-cols-3 gap-1 pt-1">
                      {SPEED_CURVE_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          onClick={() =>
                            onUpdateSpeed({ curvePreset: p.id, nodes: p.nodes })
                          }
                          className={`py-1 px-1.5 rounded text-[10px] font-medium border transition-colors ${
                            selectedClip.speed.curvePreset === p.id
                              ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                              : 'border-[#242429] bg-[#1D1D22] text-[#A1A1AA] hover:text-[#F4F4F5]'
                          }`}
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

            {/* TEXT / CAPTION STYLING */}
            {effectiveTab === 'text' && selectedClip.kind === 'text' && selectedClip.textStyle && (
              <div className="space-y-3">
                <div>
                  <label className="text-[10.5px] text-[#A1A1AA] block mb-1">
                    Caption / Text Content (EN / मराठी)
                  </label>
                  <textarea
                    rows={3}
                    value={selectedClip.textStyle.text}
                    onChange={(e) => onUpdateTextStyle({ text: e.target.value })}
                    className="w-full bg-[#0D0D0F] border border-[#242429] focus:border-[#F59E0B] rounded p-2 text-[12px] text-[#F4F4F5] outline-none resize-none"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[10.5px] mb-1">
                    <span className="text-[#A1A1AA]">Font Size</span>
                    <span className="font-mono-num text-[#E4E4E7]">
                      {selectedClip.textStyle.fontSize}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={24}
                    max={140}
                    value={selectedClip.textStyle.fontSize}
                    onChange={(e) => onUpdateTextStyle({ fontSize: Number(e.target.value) })}
                    className="studio-slider"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-[#A1A1AA] block mb-1">Text Color</label>
                    <input
                      type="color"
                      value={selectedClip.textStyle.color}
                      onChange={(e) => onUpdateTextStyle({ color: e.target.value })}
                      className="w-full h-7 rounded bg-[#0D0D0F] border border-[#242429] cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[#A1A1AA] block mb-1">Stroke Color</label>
                    <input
                      type="color"
                      value={selectedClip.textStyle.strokeColor}
                      onChange={(e) => onUpdateTextStyle({ strokeColor: e.target.value })}
                      className="w-full h-7 rounded bg-[#0D0D0F] border border-[#242429] cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[10.5px] text-[#A1A1AA] block mb-1">
                    Reel Animation Style
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: 'karaoke', label: 'Karaoke' },
                        { id: 'pop', label: 'Pop' },
                        { id: 'minimal', label: 'Minimal' },
                        { id: 'bold-outline', label: 'Bold Outline' },
                      ] as Array<{ id: CaptionStylePreset; label: string }>
                    ).map((st) => (
                      <button
                        key={st.id}
                        onClick={() => onUpdateTextStyle({ captionStyle: st.id })}
                        className={`py-1 px-2 rounded text-[10px] font-medium border ${
                          selectedClip.textStyle?.captionStyle === st.id
                            ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                            : 'border-[#242429] bg-[#1D1D22] text-[#A1A1AA]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Collapsible Unobtrusive Suggest Drawer */}
      <div className="border-t border-[#242429] bg-[#121215]">
        <button
          onClick={() => setSuggestOpen((o) => !o)}
          className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
        >
          <span>Suggest ({suggestions.length})</span>
          {suggestOpen ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5" />
          )}
        </button>
        {suggestOpen && (
          <div className="px-3 pb-2.5 max-h-40 overflow-y-auto space-y-1.5">
            {suggestions.slice(0, 3).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 p-1.5 rounded bg-[#1D1D22] border border-[#242429]"
              >
                <span className="text-[10.5px] text-[#E4E4E7] truncate">{s.title}</span>
                <button
                  onClick={() => onApplySuggestion(s.actionId)}
                  className="px-2 py-0.5 rounded bg-[#24242B] hover:bg-[#F59E0B] hover:text-[#0D0D0F] text-[10px] font-medium text-[#F59E0B] shrink-0"
                >
                  Apply
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
