import React, { useRef, useState } from 'react';
import {
  Sliders,
  Sparkles,
  Type,
  Music,
  Wand2,
  ChevronDown,
  Upload,
  Plus,
  Play,
  Square,
  Scissors,
  Gauge,
  Lightbulb,
  Paintbrush,
  Eraser,
  Send,
  Zap,
} from 'lucide-react';
import type {
  AudioTrackAsset,
  BackdropMode,
  CaptionStylePreset,
  ColorGrade,
  EffectsConfig,
  FontCategory,
  MediaAsset,
  SpeedConfig,
  TextStyleConfig,
  TimelineClip,
} from '../types/editor';
import {
  BUILTIN_AUDIO_TRACKS,
  FONTS_LIBRARY,
  LUT_FILTERS,
  SPEED_CURVE_PRESETS,
  STUDIO_PRESETS,
  VIDEO_TEMPLATES,
  type StudioPreset,
  type VideoTemplate,
} from '../data/presets';
import { audioEngine } from '../engine/audioEngine';
import type { AiActionId, CanvasMetrics, RawSuggestion } from '../engine/aiCopilot';

export type MobileTab = 'edit' | 'presets' | 'text' | 'audio' | 'fx';

interface MobileBottomSheetProps {
  activeTab: MobileTab | null;
  onSelectTab: (tab: MobileTab | null) => void;
  selectedClip: TimelineClip | null;
  mediaAssets: MediaAsset[];
  onUploadMedia: (files: FileList) => void;
  onAddMediaToTimeline: (asset: MediaAsset) => void;
  audioTracks: AudioTrackAsset[];
  onUploadAudio: (files: FileList) => void;
  onAddAudioToTimeline: (track: AudioTrackAsset) => void;
  onAddTextClip: (opts: {
    text: string;
    fontFamily: string;
    language: 'en' | 'mr';
    captionStyle: CaptionStylePreset;
  }) => void;
  onGenerateAutoCaptions: (language: 'en' | 'mr', style: CaptionStylePreset) => void;
  onUpdateTextStyle: (patch: Partial<TextStyleConfig>) => void;
  onApplyPreset: (preset: StudioPreset) => void;
  onApplyTemplate: (template: VideoTemplate) => void;
  onUpdateFilter: (filterId: string, intensity: number) => void;
  onUpdateColorGrade: (patch: Partial<ColorGrade>) => void;
  onUpdateEffect: (key: keyof EffectsConfig, value: number) => void;
  onUpdateSpeed: (patch: Partial<SpeedConfig>) => void;
  onRunBgRemoval: () => void;
  bgProcessing: boolean;
  onUpdateBgConfig: (patch: {
    enabled?: boolean;
    backdrop?: BackdropMode;
    customBackdropSrc?: string;
  }) => void;
  brushMode: 'none' | 'erase' | 'restore';
  onSetBrushMode: (mode: 'none' | 'erase' | 'restore') => void;
  suggestions: RawSuggestion[];
  canvasMetrics: CanvasMetrics;
  aiStatus: string | null;
  onApplySuggestion: (actionId: AiActionId) => void;
  onRunAiPrompt: (prompt: string) => void;
  onRunMagicAutoEdit: () => void;
}

const TABS: Array<{ id: MobileTab; label: string; icon: React.ReactNode }> = [
  { id: 'edit', label: 'Edit', icon: <Sliders className="w-4 h-4" /> },
  { id: 'presets', label: 'Presets', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'text', label: 'Text', icon: <Type className="w-4 h-4" /> },
  { id: 'audio', label: 'Audio', icon: <Music className="w-4 h-4" /> },
  { id: 'fx', label: 'FX & AI', icon: <Wand2 className="w-4 h-4" /> },
];

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  activeTab,
  onSelectTab,
  selectedClip,
  mediaAssets,
  onUploadMedia,
  onAddMediaToTimeline,
  audioTracks,
  onUploadAudio,
  onAddAudioToTimeline,
  onAddTextClip,
  onGenerateAutoCaptions,
  onUpdateTextStyle,
  onApplyPreset,
  onApplyTemplate,
  onUpdateFilter,
  onUpdateColorGrade,
  onUpdateEffect,
  onUpdateSpeed,
  onRunBgRemoval,
  bgProcessing,
  onUpdateBgConfig,
  brushMode,
  onSetBrushMode,
  suggestions,
  canvasMetrics,
  aiStatus,
  onApplySuggestion,
  onRunAiPrompt,
  onRunMagicAutoEdit,
}) => {
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const [editSub, setEditSub] = useState<'media' | 'speed' | 'bg'>('media');
  const [presetSub, setPresetSub] = useState<'templates' | 'looks' | 'filters' | 'adjust'>('templates');
  const [fontCat, setFontCat] = useState<FontCategory>('All');
  const [captionLang, setCaptionLang] = useState<'en' | 'mr'>('mr');
  const [previewingAudioId, setPreviewingAudioId] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');

  const allAudio = [...BUILTIN_AUDIO_TRACKS, ...audioTracks];
  const filteredFonts =
    fontCat === 'All'
      ? FONTS_LIBRARY
      : FONTS_LIBRARY.filter((f) => f.categories.includes(fontCat));

  return (
    <div className="bg-[#16161A] border-t border-[#242429] flex flex-col shrink-0 select-none z-20">
      {/* Contextual Slide-Up Drawer */}
      {activeTab !== null && (
        <div className="h-40 border-b border-[#242429] flex flex-col bg-[#16161A] overflow-hidden">
          {/* Drawer Header */}
          <div className="h-8 px-3 border-b border-[#242429]/70 flex items-center justify-between shrink-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
              {TABS.find((t) => t.id === activeTab)?.label}
            </span>
            <button
              onClick={() => onSelectTab(null)}
              title="Collapse Panel"
              className="p-1 rounded hover:bg-[#24242B] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Content */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {/* 1. EDIT TAB (Media, Speed, BG Cut) */}
            {activeTab === 'edit' && (
              <>
                <div className="flex gap-1.5 pb-1">
                  {(
                    [
                      { id: 'media', label: 'Media', icon: <Upload className="w-3 h-3" /> },
                      { id: 'speed', label: 'Speed', icon: <Gauge className="w-3 h-3" /> },
                      { id: 'bg', label: 'BG Cutout', icon: <Scissors className="w-3 h-3" /> },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setEditSub(s.id)}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                        editSub === s.id
                          ? 'bg-[#F59E0B] text-[#0D0D0F]'
                          : 'bg-[#1D1D22] text-[#A1A1AA]'
                      }`}
                    >
                      {s.icon}
                      <span>{s.label}</span>
                    </button>
                  ))}
                </div>

                {editSub === 'media' && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    <input
                      ref={mediaInputRef}
                      type="file"
                      accept="video/*"
                      multiple
                      className="hidden"
                      onChange={(e) => e.target.files && onUploadMedia(e.target.files)}
                    />
                    <button
                      onClick={() => mediaInputRef.current?.click()}
                      className="w-20 h-24 rounded-lg border border-dashed border-[#32323A] bg-[#1D1D22] flex flex-col items-center justify-center gap-1 shrink-0 text-[#F59E0B] cursor-pointer"
                    >
                      <Plus className="w-5 h-5" />
                      <span className="text-[10px] font-medium text-[#E4E4E7]">Add Video</span>
                    </button>
                    {mediaAssets.map((asset) => (
                      <button
                        key={asset.id}
                        onClick={() => onAddMediaToTimeline(asset)}
                        className="w-20 h-24 rounded-lg overflow-hidden border border-[#242429] hover:border-[#F59E0B] relative shrink-0 cursor-pointer"
                      >
                        <img
                          src={asset.thumbnail}
                          alt={asset.name}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 left-1 right-1 text-[9px] text-white bg-black/65 rounded px-1 truncate">
                          {asset.name}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {editSub === 'speed' && selectedClip && (
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="text-[#A1A1AA]">Clip Speed</span>
                        <span className="font-mono-num text-[#F59E0B]">
                          {selectedClip.speed.baseSpeed.toFixed(1)}x
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={5}
                        step={0.1}
                        value={selectedClip.speed.baseSpeed}
                        onChange={(e) => onUpdateSpeed({ baseSpeed: Number(e.target.value) })}
                        className="studio-slider"
                      />
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {SPEED_CURVE_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          onClick={() =>
                            onUpdateSpeed({ curvePreset: p.id, nodes: p.nodes })
                          }
                          className={`px-3 py-1.5 rounded-full text-[11px] font-medium shrink-0 border cursor-pointer ${
                            selectedClip.speed.curvePreset === p.id
                              ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                              : 'border-[#242429] bg-[#1D1D22] text-[#A1A1AA]'
                          }`}
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {editSub === 'bg' && (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <button
                        onClick={onRunBgRemoval}
                        disabled={bgProcessing}
                        className="flex-1 py-2 rounded-lg bg-[#F59E0B] text-[#0D0D0F] font-semibold text-[11.5px] cursor-pointer"
                      >
                        {bgProcessing ? 'Removing BG...' : 'Auto Remove BG'}
                      </button>
                      <button
                        onClick={() =>
                          onSetBrushMode(brushMode === 'erase' ? 'none' : 'erase')
                        }
                        className={`px-3 py-2 rounded-lg border text-[11px] flex items-center gap-1 cursor-pointer ${
                          brushMode === 'erase'
                            ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                            : 'border-[#242429] bg-[#1D1D22] text-[#A1A1AA]'
                        }`}
                      >
                        <Eraser className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          onSetBrushMode(brushMode === 'restore' ? 'none' : 'restore')
                        }
                        className={`px-3 py-2 rounded-lg border text-[11px] flex items-center gap-1 cursor-pointer ${
                          brushMode === 'restore'
                            ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                            : 'border-[#242429] bg-[#1D1D22] text-[#A1A1AA]'
                        }`}
                      >
                        <Paintbrush className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {(
                        [
                          { id: 'original', label: 'Original' },
                          { id: 'transparent', label: 'Transparent' },
                          { id: 'studio-white', label: 'Studio White' },
                          { id: 'matte-black', label: 'Matte Black' },
                          { id: 'dramatic-red', label: 'Red Studio' },
                        ] as const
                      ).map((b) => (
                        <button
                          key={b.id}
                          onClick={() =>
                            onUpdateBgConfig({ enabled: b.id !== 'original', backdrop: b.id })
                          }
                          className={`px-3 py-1.5 rounded-full text-[11px] shrink-0 border cursor-pointer ${
                            selectedClip?.bgRemoval.backdrop === b.id
                              ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                              : 'border-[#242429] bg-[#1D1D22] text-[#A1A1AA]'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* 2. PRESETS / FILTERS / ADJUST TAB */}
            {activeTab === 'presets' && (
              <>
                <div className="flex gap-1.5 pb-1 overflow-x-auto">
                  {(
                    [
                      { id: 'templates', label: 'Templates' },
                      { id: 'looks', label: 'Looks' },
                      { id: 'filters', label: 'Filters' },
                      { id: 'adjust', label: 'Adjust' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setPresetSub(s.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-medium shrink-0 cursor-pointer ${
                        presetSub === s.id
                          ? 'bg-[#F59E0B] text-[#0D0D0F]'
                          : 'bg-[#1D1D22] text-[#A1A1AA]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                {presetSub === 'templates' && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {VIDEO_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        onClick={() => onApplyTemplate(tpl)}
                        className="w-32 p-2 rounded-lg bg-[#1D1D22] border border-[#242429] hover:border-[#F59E0B] shrink-0 text-left space-y-1.5 cursor-pointer"
                      >
                        <div
                          style={{ background: tpl.gradient }}
                          className="w-full h-12 rounded border border-white/10 relative flex items-end p-1"
                        >
                          <span className="text-[8.5px] font-mono-num px-1 py-0.5 rounded bg-black/70 text-[#F59E0B]">
                            {tpl.tag}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-[#F4F4F5] truncate">
                          {tpl.name}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {presetSub === 'looks' && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {STUDIO_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => onApplyPreset(p)}
                        className="w-28 p-2 rounded-lg bg-[#1D1D22] border border-[#242429] hover:border-[#F59E0B] shrink-0 text-left space-y-1.5 cursor-pointer"
                      >
                        <div
                          style={{ background: p.previewGradient }}
                          className="w-full h-12 rounded border border-white/10"
                        />
                        <div className="text-[11px] font-semibold text-[#F4F4F5] truncate">
                          {p.name}
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {presetSub === 'filters' && (
                  <div className="space-y-2">
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {LUT_FILTERS.map((f) => (
                        <button
                          key={f.id}
                          onClick={() =>
                            onUpdateFilter(
                              f.id,
                              f.id === 'none' ? 0 : selectedClip?.filter.intensity || 80
                            )
                          }
                          className={`w-20 p-1.5 rounded-lg border shrink-0 text-left cursor-pointer ${
                            selectedClip?.filter.id === f.id
                              ? 'border-[#F59E0B] bg-[#F59E0B]/10'
                              : 'border-[#242429] bg-[#1D1D22]'
                          }`}
                        >
                          <div
                            style={{ background: f.swatch }}
                            className="w-full h-9 rounded mb-1"
                          />
                          <div className="text-[10px] text-[#E4E4E7] truncate">{f.name}</div>
                        </button>
                      ))}
                    </div>
                    {selectedClip && selectedClip.filter.id !== 'none' && (
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={selectedClip.filter.intensity}
                        onChange={(e) =>
                          onUpdateFilter(selectedClip.filter.id, Number(e.target.value))
                        }
                        className="studio-slider"
                      />
                    )}
                  </div>
                )}

                {presetSub === 'adjust' && selectedClip && (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                    {(
                      [
                        { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
                        { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
                        { key: 'clarity', label: 'Clarity', min: 0, max: 100 },
                        { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
                      ] as const
                    ).map((s) => (
                      <div key={s.key}>
                        <div className="flex justify-between text-[10px] text-[#A1A1AA] mb-1">
                          <span>{s.label}</span>
                          <span className="font-mono-num">{selectedClip.colorGrade[s.key]}</span>
                        </div>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          value={selectedClip.colorGrade[s.key]}
                          onChange={(e) =>
                            onUpdateColorGrade({ [s.key]: Number(e.target.value) })
                          }
                          className="studio-slider"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* 3. TEXT & MARATHI CAPTIONS TAB */}
            {activeTab === 'text' && (
              <>
                {selectedClip?.kind === 'text' && selectedClip.textStyle && (
                  <input
                    type="text"
                    value={selectedClip.textStyle.text}
                    onChange={(e) => onUpdateTextStyle({ text: e.target.value })}
                    placeholder="Edit caption text..."
                    className="w-full bg-[#0D0D0F] border border-[#F59E0B]/50 rounded-lg px-2.5 py-1.5 text-[12px] text-[#F4F4F5] outline-none"
                  />
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1">
                    {(['All', 'Marathi', 'Bold', 'Handwritten'] as FontCategory[]).map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setFontCat(cat)}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium cursor-pointer ${
                          fontCat === cat
                            ? 'bg-[#F59E0B] text-[#0D0D0F]'
                            : 'bg-[#1D1D22] text-[#A1A1AA]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => {
                      const nextLang = captionLang === 'mr' ? 'en' : 'mr';
                      setCaptionLang(nextLang);
                      onGenerateAutoCaptions(captionLang, 'karaoke');
                    }}
                    className="px-2.5 py-1 rounded-full bg-[#24242B] border border-[#32323A] text-[10.5px] font-medium text-[#F59E0B] shrink-0 cursor-pointer"
                  >
                    + Auto Captions ({captionLang === 'mr' ? 'मराठी' : 'EN'})
                  </button>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {filteredFonts.map((font) => (
                    <button
                      key={font.name}
                      onClick={() =>
                        onAddTextClip({
                          text: font.sample,
                          fontFamily: font.family,
                          language: font.isMarathi ? 'mr' : 'en',
                          captionStyle: 'karaoke',
                        })
                      }
                      className="px-3 py-2 rounded-lg bg-[#1D1D22] border border-[#242429] hover:border-[#F59E0B] shrink-0 text-left cursor-pointer"
                    >
                      <div
                        style={{ fontFamily: font.family }}
                        className="text-[14px] text-[#F4F4F5] whitespace-nowrap"
                      >
                        {font.sample}
                      </div>
                      <div className="text-[9.5px] text-[#71717A]">{font.name}</div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* 4. AUDIO TAB */}
            {activeTab === 'audio' && (
              <div className="space-y-2">
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  multiple
                  className="hidden"
                  onChange={(e) => e.target.files && onUploadAudio(e.target.files)}
                />
                <div className="flex gap-2 overflow-x-auto pb-1">
                  <button
                    onClick={() => audioInputRef.current?.click()}
                    className="w-24 p-2 rounded-lg border border-dashed border-[#32323A] bg-[#1D1D22] flex flex-col items-center justify-center gap-1 shrink-0 text-[#F59E0B] cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span className="text-[10px] text-[#E4E4E7]">MP3 / WAV</span>
                  </button>
                  {allAudio.map((track) => {
                    const isPrev = previewingAudioId === track.id;
                    return (
                      <div
                        key={track.id}
                        className="w-44 p-2 rounded-lg bg-[#1D1D22] border border-[#242429] shrink-0 flex flex-col justify-between gap-2"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <button
                            onClick={() => {
                              audioEngine.togglePreviewTrack(track, () =>
                                setPreviewingAudioId(audioEngine.getPreviewingId())
                              );
                              setPreviewingAudioId(audioEngine.getPreviewingId());
                            }}
                            className="w-6 h-6 rounded-full bg-[#24242B] flex items-center justify-center text-[#F59E0B] shrink-0 cursor-pointer"
                          >
                            {isPrev ? (
                              <Square className="w-2.5 h-2.5 fill-current" />
                            ) : (
                              <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-medium text-[#F4F4F5] truncate">
                              {track.title}
                            </div>
                            <div className="text-[9.5px] text-[#71717A]">{track.category}</div>
                          </div>
                          <button
                            onClick={() => onAddAudioToTimeline(track)}
                            className="px-2 py-1 rounded bg-[#F59E0B] text-[#0D0D0F] text-[10px] font-semibold cursor-pointer"
                          >
                            Use
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. FX & AI COPILOT TAB */}
            {activeTab === 'fx' && (
              <div className="space-y-2.5">
                {/* 1-Tap Magic Auto-Edit + Live Frame Stats */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={onRunMagicAutoEdit}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0D0D0F] font-semibold text-[11px] shrink-0 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 fill-current" />
                    <span>AI Magic Reel</span>
                  </button>
                  <div className="flex items-center gap-2 text-[10px] font-mono-num text-[#A1A1AA]">
                    <span>Lum {Math.round(canvasMetrics.avgBrightness)}</span>
                    <span>•</span>
                    <span>Contrast {Math.round(canvasMetrics.contrastSpread)}</span>
                  </div>
                </div>

                {/* Ask QuickEdit AI Prompt Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!aiPrompt.trim()) return;
                    onRunAiPrompt(aiPrompt);
                    setAiPrompt('');
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder='Ask AI (e.g. "B&W + Marathi caption + beat")'
                    className="flex-1 bg-[#0D0D0F] border border-[#242429] focus:border-[#F59E0B] rounded-lg px-2.5 py-1.5 text-[11px] text-[#F4F4F5] outline-none"
                  />
                  <button
                    type="submit"
                    className="p-1.5 rounded-lg bg-[#24242B] hover:bg-[#F59E0B] hover:text-[#0D0D0F] text-[#F59E0B] transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>

                {aiStatus && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-[10.5px] text-[#FBBF24]">
                    {aiStatus}
                  </div>
                )}

                {/* One-tap AI Suggestions */}
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {suggestions.map((sug) => (
                    <button
                      key={sug.id}
                      onClick={() => onApplySuggestion(sug.actionId)}
                      className="px-3 py-1.5 rounded-lg bg-[#1D1D22] border border-[#F59E0B]/35 hover:border-[#F59E0B] flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-[#F59E0B]" />
                      <span className="text-[11px] font-medium text-[#F4F4F5] whitespace-nowrap">
                        {sug.title}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Quick FX Sliders */}
                {selectedClip && (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                    {(
                      [
                        { key: 'vignette', label: 'Vignette' },
                        { key: 'filmGrain', label: 'Film Grain' },
                        { key: 'glow', label: 'Glow' },
                        { key: 'vhs', label: 'VHS' },
                      ] as const
                    ).map((fx) => (
                      <div key={fx.key}>
                        <div className="flex justify-between text-[10px] text-[#A1A1AA] mb-1">
                          <span>{fx.label}</span>
                          <span className="font-mono-num">{selectedClip.effects[fx.key]}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={selectedClip.effects[fx.key]}
                          onChange={(e) => onUpdateEffect(fx.key, Number(e.target.value))}
                          className="studio-slider"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Always-Visible Thumb-Friendly Bottom Navigation */}
      <nav className="h-14 shrink-0 px-2 bg-[#121215] flex items-center justify-around">
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(active ? null : tab.id)}
              className={`flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                active ? 'text-[#F59E0B]' : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              {tab.icon}
              <span className="text-[10px] font-medium">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
