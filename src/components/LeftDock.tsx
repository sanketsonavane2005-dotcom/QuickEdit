import React, { useRef, useState } from 'react';
import {
  Film,
  Music,
  Type,
  Sparkles,
  Palette,
  Wand2,
  Scissors,
  Lightbulb,
  Upload,
  Plus,
  Play,
  Square,
  Mic,
  Paintbrush,
  Eraser,
  RefreshCw,
} from 'lucide-react';
import type {
  AudioCategory,
  AudioTrackAsset,
  BackdropMode,
  CaptionStylePreset,
  EffectsConfig,
  FontCategory,
  LeftTab,
  MediaAsset,
  TimelineClip,
} from '../types/editor';
import {
  BUILTIN_AUDIO_TRACKS,
  FONTS_LIBRARY,
  LUT_FILTERS,
  STUDIO_PRESETS,
} from '../data/presets';
import type { StudioPreset } from '../data/presets';
import { audioEngine } from '../engine/audioEngine';
import type { RawSuggestion } from '../engine/aiCopilot';

interface LeftDockProps {
  activeTab: LeftTab;
  onSelectTab: (tab: LeftTab) => void;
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
  selectedClip: TimelineClip | null;
  onApplyPreset: (preset: StudioPreset) => void;
  onUpdateFilter: (filterId: string, intensity: number) => void;
  onUpdateEffect: (key: keyof EffectsConfig, value: number) => void;
  onAddEffectClip: (key: keyof EffectsConfig, label: string) => void;
  onRunBgRemoval: () => void;
  bgProcessing: boolean;
  onUpdateBgConfig: (patch: {
    enabled?: boolean;
    backdrop?: BackdropMode;
    customBackdropSrc?: string;
    sensitivity?: number;
    feather?: number;
  }) => void;
  brushMode: 'none' | 'erase' | 'restore';
  brushSize: number;
  onSetBrushMode: (mode: 'none' | 'erase' | 'restore') => void;
  onSetBrushSize: (size: number) => void;
  suggestions: RawSuggestion[];
  onApplySuggestion: (actionId: RawSuggestion['actionId']) => void;
  onRefreshSuggestions: () => void;
}

const RAIL_ITEMS: Array<{ id: LeftTab; label: string; icon: React.ReactNode }> = [
  { id: 'media', label: 'Media', icon: <Film className="w-4 h-4" /> },
  { id: 'audio', label: 'Audio', icon: <Music className="w-4 h-4" /> },
  { id: 'text', label: 'Text', icon: <Type className="w-4 h-4" /> },
  { id: 'presets', label: 'Presets', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'filters', label: 'Filters', icon: <Palette className="w-4 h-4" /> },
  { id: 'effects', label: 'Effects', icon: <Wand2 className="w-4 h-4" /> },
  { id: 'bg-remove', label: 'BG Cut', icon: <Scissors className="w-4 h-4" /> },
  { id: 'suggest', label: 'Suggest', icon: <Lightbulb className="w-4 h-4" /> },
];

const AUDIO_CATEGORIES: AudioCategory[] = [
  'All',
  'Trending Reels',
  'Phonk / Bass',
  'Lo-Fi',
  'Cinematic',
  'Soft/Chai Vibes',
];

const FONT_CATEGORIES: FontCategory[] = ['All', 'Marathi', 'Bold', 'Handwritten', 'Clean'];

const FX_ITEMS: Array<{ key: keyof EffectsConfig; label: string; desc: string }> = [
  { key: 'vignette', label: 'Vignette', desc: 'Darkened studio edges' },
  { key: 'filmGrain', label: 'Film Grain', desc: '35mm analog texture' },
  { key: 'chromaticAberration', label: 'Chromatic', desc: 'RGB lens fringe' },
  { key: 'blur', label: 'Blur', desc: 'Gaussian softness' },
  { key: 'glow', label: 'Glow', desc: 'Halation highlight bloom' },
  { key: 'cameraShake', label: 'Cam Shake', desc: 'Dynamic handheld motion' },
  { key: 'flash', label: 'Flash', desc: 'Strobe beat pulse' },
  { key: 'vhs', label: 'VHS', desc: 'Retro scanline tape' },
];

export const LeftDock: React.FC<LeftDockProps> = ({
  activeTab,
  onSelectTab,
  mediaAssets,
  onUploadMedia,
  onAddMediaToTimeline,
  audioTracks,
  onUploadAudio,
  onAddAudioToTimeline,
  onAddTextClip,
  onGenerateAutoCaptions,
  selectedClip,
  onApplyPreset,
  onUpdateFilter,
  onUpdateEffect,
  onAddEffectClip,
  onRunBgRemoval,
  bgProcessing,
  onUpdateBgConfig,
  brushMode,
  brushSize,
  onSetBrushMode,
  onSetBrushSize,
  suggestions,
  onApplySuggestion,
  onRefreshSuggestions,
}) => {
  const mediaInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const customBgInputRef = useRef<HTMLInputElement>(null);

  const [audioCat, setAudioCat] = useState<AudioCategory>('All');
  const [previewingAudioId, setPreviewingAudioId] = useState<string | null>(null);

  const [fontCat, setFontCat] = useState<FontCategory>('All');
  const [captionLang, setCaptionLang] = useState<'en' | 'mr'>('mr');
  const [captionStyle, setCaptionStyle] = useState<CaptionStylePreset>('karaoke');
  const [dictating, setDictating] = useState(false);

  const allAudio = [...BUILTIN_AUDIO_TRACKS, ...audioTracks];
  const filteredAudio =
    audioCat === 'All' ? allAudio : allAudio.filter((t) => t.category === audioCat);

  const filteredFonts =
    fontCat === 'All'
      ? FONTS_LIBRARY
      : FONTS_LIBRARY.filter((f) => f.categories.includes(fontCat));

  const startLiveDictation = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      onGenerateAutoCaptions(captionLang, captionStyle);
      return;
    }

    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      rec.lang = captionLang === 'mr' ? 'mr-IN' : 'en-US';
      rec.interimResults = false;
      setDictating(true);
      rec.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          onAddTextClip({
            text: transcript,
            fontFamily: captionLang === 'mr' ? "'Noto Sans Devanagari', sans-serif" : "'Poppins', sans-serif",
            language: captionLang,
            captionStyle,
          });
        }
        setDictating(false);
      };
      rec.onerror = () => {
        setDictating(false);
        onGenerateAutoCaptions(captionLang, captionStyle);
      };
      rec.onend = () => setDictating(false);
      rec.start();
    } catch {
      setDictating(false);
      onGenerateAutoCaptions(captionLang, captionStyle);
    }
  };

  return (
    <aside className="flex h-full bg-[#16161A] border-r border-[#242429] select-none shrink-0 z-10">
      {/* Icon Rail */}
      <nav className="w-14 bg-[#121215] border-r border-[#242429] flex flex-col items-center py-2 gap-1">
        {RAIL_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-11 py-2 rounded-md flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#24242B] text-[#F59E0B]'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1D1D22]'
              }`}
            >
              {item.icon}
              <span className="text-[9.5px] font-medium tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Expandable Panel */}
      <div className="w-72 flex flex-col h-full overflow-hidden">
        <div className="h-9 px-3 border-b border-[#242429] flex items-center justify-between shrink-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
            {RAIL_ITEMS.find((r) => r.id === activeTab)?.label}
          </span>
          {activeTab === 'suggest' && (
            <button
              onClick={onRefreshSuggestions}
              title="Re-analyze current frame"
              className="p-1 rounded hover:bg-[#24242B] text-[#A1A1AA] hover:text-[#F59E0B]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* MEDIA TAB */}
          {activeTab === 'media' && (
            <>
              <input
                ref={mediaInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                className="hidden"
                onChange={(e) => e.target.files && onUploadMedia(e.target.files)}
              />
              <button
                onClick={() => mediaInputRef.current?.click()}
                className="w-full py-2.5 px-3 rounded-md border border-dashed border-[#32323A] hover:border-[#F59E0B] bg-[#1D1D22]/60 hover:bg-[#1D1D22] flex items-center justify-center gap-2 text-[12px] font-medium text-[#E4E4E7] transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#F59E0B]" />
                <span>Import Photo or Video</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                {mediaAssets.map((asset) => (
                  <div
                    key={asset.id}
                    onClick={() => onAddMediaToTimeline(asset)}
                    className="group relative rounded-md overflow-hidden border border-[#242429] hover:border-[#F59E0B] bg-[#0D0D0F] cursor-pointer transition-colors"
                  >
                    <img
                      src={asset.thumbnail}
                      alt={asset.name}
                      className="w-full h-24 object-cover opacity-90 group-hover:opacity-100"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-1.5 flex items-center justify-between">
                      <span className="text-[10px] text-[#E4E4E7] truncate pr-1">
                        {asset.name}
                      </span>
                      <Plus className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 opacity-0 group-hover:opacity-100" />
                    </div>
                    <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-black/70 text-[9px] font-mono-num text-[#A1A1AA] uppercase">
                      {asset.kind}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* AUDIO TAB */}
          {activeTab === 'audio' && (
            <>
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                multiple
                className="hidden"
                onChange={(e) => e.target.files && onUploadAudio(e.target.files)}
              />
              <button
                onClick={() => audioInputRef.current?.click()}
                className="w-full py-2 px-3 rounded-md border border-dashed border-[#32323A] hover:border-[#F59E0B] bg-[#1D1D22]/60 flex items-center justify-center gap-2 text-[11px] font-medium text-[#E4E4E7] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#F59E0B]" />
                <span>Upload MP3 / WAV</span>
              </button>

              <div className="flex flex-wrap gap-1">
                {AUDIO_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setAudioCat(cat)}
                    className={`px-2 py-1 rounded text-[10px] font-medium transition-colors ${
                      audioCat === cat
                        ? 'bg-[#F59E0B] text-[#0D0D0F]'
                        : 'bg-[#1D1D22] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {filteredAudio.map((track) => {
                  const isPreviewing = previewingAudioId === track.id;
                  return (
                    <div
                      key={track.id}
                      className="p-2.5 rounded-md bg-[#1D1D22] border border-[#242429] hover:border-[#32323A] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={() => {
                            audioEngine.togglePreviewTrack(track, () =>
                              setPreviewingAudioId(audioEngine.getPreviewingId())
                            );
                            setPreviewingAudioId(audioEngine.getPreviewingId());
                          }}
                          className="w-7 h-7 rounded-full bg-[#24242B] hover:bg-[#F59E0B] hover:text-[#0D0D0F] flex items-center justify-center text-[#F4F4F5] shrink-0 transition-colors"
                        >
                          {isPreviewing ? (
                            <Square className="w-3 h-3 fill-current" />
                          ) : (
                            <Play className="w-3 h-3 fill-current ml-0.5" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11.5px] font-medium text-[#F4F4F5] truncate">
                            {track.title}
                          </div>
                          <div className="text-[10px] text-[#71717A] flex items-center gap-2">
                            <span>{track.category}</span>
                            <span className="font-mono-num">{track.bpm} BPM</span>
                          </div>
                        </div>
                        <button
                          onClick={() => onAddAudioToTimeline(track)}
                          title="Add to Timeline"
                          className="p-1.5 rounded bg-[#24242B] hover:bg-[#F59E0B] hover:text-[#0D0D0F] text-[#E4E4E7] transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Mini Waveform Preview */}
                      <div className="h-5 flex items-end gap-[2px] px-0.5">
                        {track.waveform.slice(0, 36).map((peak, idx) => (
                          <div
                            key={idx}
                            style={{ height: `${Math.round(peak * 100)}%` }}
                            className={`flex-1 rounded-t-sm ${
                              isPreviewing ? 'bg-[#F59E0B]' : 'bg-[#3F3F4A]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* TEXT & MARATHI FONTS + AUTO CAPTIONS TAB */}
          {activeTab === 'text' && (
            <>
              {/* Auto Captions Box */}
              <div className="p-2.5 rounded-md bg-[#1D1D22] border border-[#242429] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#F4F4F5]">
                    Auto Captions & Subtitles
                  </span>
                  <div className="flex rounded bg-[#0D0D0F] p-0.5 border border-[#242429]">
                    <button
                      onClick={() => setCaptionLang('en')}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        captionLang === 'en' ? 'bg-[#24242B] text-[#F59E0B]' : 'text-[#71717A]'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      onClick={() => setCaptionLang('mr')}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        captionLang === 'mr' ? 'bg-[#24242B] text-[#F59E0B]' : 'text-[#71717A]'
                      }`}
                    >
                      मराठी
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'karaoke', label: 'Karaoke' },
                      { id: 'pop', label: 'Pop' },
                      { id: 'minimal', label: 'Minimal' },
                      { id: 'bold-outline', label: 'Bold Outline' },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.id}
                      onClick={() => setCaptionStyle(st.id)}
                      className={`py-1 px-2 rounded text-[10px] font-medium border transition-colors ${
                        captionStyle === st.id
                          ? 'border-[#F59E0B] bg-[#F59E0B]/10 text-[#F59E0B]'
                          : 'border-[#242429] bg-[#16161A] text-[#A1A1AA]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1.5">
                  <button
                    onClick={() => onGenerateAutoCaptions(captionLang, captionStyle)}
                    className="flex-1 py-1.5 rounded bg-[#F59E0B] hover:bg-[#FBBF24] text-[#0D0D0F] font-semibold text-[11px] cursor-pointer"
                  >
                    Generate Captions
                  </button>
                  <button
                    onClick={startLiveDictation}
                    title="Dictate via Microphone (Web Speech API)"
                    className={`px-2.5 py-1.5 rounded border text-[11px] flex items-center gap-1 ${
                      dictating
                        ? 'border-red-500 bg-red-500/20 text-red-400'
                        : 'border-[#32323A] bg-[#24242B] text-[#E4E4E7]'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Font Category Filters */}
              <div className="flex flex-wrap gap-1">
                {FONT_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setFontCat(cat)}
                    className={`px-2 py-1 rounded text-[10px] font-medium transition-colors ${
                      fontCat === cat
                        ? 'bg-[#F59E0B] text-[#0D0D0F]'
                        : 'bg-[#1D1D22] text-[#A1A1AA] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Fonts List */}
              <div className="space-y-1.5">
                {filteredFonts.map((font) => (
                  <button
                    key={font.name}
                    onClick={() =>
                      onAddTextClip({
                        text: font.sample,
                        fontFamily: font.family,
                        language: font.isMarathi ? 'mr' : 'en',
                        captionStyle,
                      })
                    }
                    className="w-full text-left p-2.5 rounded-md bg-[#1D1D22] hover:bg-[#24242B] border border-[#242429] hover:border-[#F59E0B]/50 transition-colors flex items-center justify-between group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div
                        style={{ fontFamily: font.family }}
                        className="text-[15px] text-[#F4F4F5] truncate leading-snug"
                      >
                        {font.sample}
                      </div>
                      <div className="text-[10px] text-[#71717A] flex items-center gap-1.5 mt-0.5">
                        <span>{font.name}</span>
                        {font.isMarathi && (
                          <span className="px-1 py-0.2 rounded bg-[#F59E0B]/15 text-[#F59E0B] text-[9px]">
                            मराठी
                          </span>
                        )}
                      </div>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-[#F59E0B] opacity-0 group-hover:opacity-100 shrink-0" />
                  </button>
                ))}
              </div>
            </>
          )}

          {/* STUDIO PRESETS TAB */}
          {activeTab === 'presets' && (
            <div className="space-y-2">
              <p className="text-[11px] text-[#71717A]">
                One-click studio video grades. Select a visual clip to apply.
              </p>
              {STUDIO_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => onApplyPreset(preset)}
                  className="w-full text-left p-2.5 rounded-md bg-[#1D1D22] hover:bg-[#24242B] border border-[#242429] hover:border-[#F59E0B] transition-colors space-y-1.5 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      style={{ background: preset.previewGradient }}
                      className="w-9 h-9 rounded border border-white/10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[12px] font-semibold text-[#F4F4F5] truncate">
                          {preset.name}
                        </span>
                        <span className="text-[9px] font-mono-num px-1.5 py-0.5 rounded bg-[#0D0D0F] text-[#F59E0B] border border-[#242429]">
                          {preset.badge}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#A1A1AA] line-clamp-2 mt-0.5">
                        {preset.subtitle}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* FILTERS TAB */}
          {activeTab === 'filters' && (
            <div className="space-y-3">
              {selectedClip && (
                <div className="p-2.5 rounded-md bg-[#1D1D22] border border-[#242429] space-y-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#A1A1AA]">Filter Intensity</span>
                    <span className="font-mono-num text-[#F59E0B]">
                      {selectedClip.filter.intensity}%
                    </span>
                  </div>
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
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {LUT_FILTERS.map((f) => {
                  const active = selectedClip?.filter.id === f.id;
                  return (
                    <button
                      key={f.id}
                      onClick={() =>
                        onUpdateFilter(
                          f.id,
                          f.id === 'none' ? 0 : selectedClip?.filter.intensity || 80
                        )
                      }
                      className={`p-2 rounded-md border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#F59E0B] bg-[#F59E0B]/10'
                          : 'border-[#242429] bg-[#1D1D22] hover:border-[#32323A]'
                      }`}
                    >
                      <div
                        style={{ background: f.swatch }}
                        className="w-full h-10 rounded mb-1.5 border border-white/10"
                      />
                      <div className="text-[11px] font-medium text-[#E4E4E7] truncate">
                        {f.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* EFFECTS TAB */}
          {activeTab === 'effects' && (
            <div className="space-y-2">
              {FX_ITEMS.map((fx) => {
                const val = selectedClip?.effects[fx.key] ?? 0;
                return (
                  <div
                    key={fx.key}
                    className="p-2.5 rounded-md bg-[#1D1D22] border border-[#242429] space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[11.5px] font-medium text-[#F4F4F5]">{fx.label}</div>
                        <div className="text-[10px] text-[#71717A]">{fx.desc}</div>
                      </div>
                      <button
                        onClick={() => onAddEffectClip(fx.key, fx.label)}
                        title="Add as Effect Track Clip"
                        className="px-2 py-1 rounded bg-[#24242B] hover:bg-[#F59E0B] hover:text-[#0D0D0F] text-[10px] font-medium text-[#E4E4E7] transition-colors"
                      >
                        + Track
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={val}
                        onChange={(e) => onUpdateEffect(fx.key, Number(e.target.value))}
                        className="studio-slider"
                      />
                      <span className="w-8 text-right font-mono-num text-[10px] text-[#A1A1AA]">
                        {val}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* BACKGROUND REMOVAL & STUDIO BACKDROPS TAB */}
          {activeTab === 'bg-remove' && (
            <div className="space-y-3">
              <div className="p-2.5 rounded-md bg-[#1D1D22] border border-[#242429] space-y-2">
                <div className="text-[11.5px] font-semibold text-[#F4F4F5]">
                  Subject Cutout &amp; Studio Backdrops
                </div>
                <p className="text-[10.5px] text-[#A1A1AA] leading-relaxed">
                  Preserves natural skin texture, facial structure, and original proportions.
                </p>
                <button
                  onClick={onRunBgRemoval}
                  disabled={bgProcessing}
                  className="w-full py-2 rounded bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-50 text-[#0D0D0F] font-semibold text-[11.5px] cursor-pointer transition-colors"
                >
                  {bgProcessing ? 'Segmenting Subject...' : 'Auto Remove Background'}
                </button>
              </div>

              {/* Studio Backdrops */}
              <div className="space-y-1.5">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Backdrop Replacement
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'original', label: 'Original', swatch: '#27272a' },
                      { id: 'transparent', label: 'Transparent', swatch: 'repeating-conic-gradient(#27272a 0% 25%, #18181b 0% 50%) 50% / 12px 12px' },
                      { id: 'studio-white', label: 'Studio White', swatch: '#ffffff' },
                      { id: 'matte-black', label: 'Matte Black', swatch: '#09090b' },
                      { id: 'dramatic-red', label: 'Dramatic Red', swatch: 'linear-gradient(135deg,#dc2626,#450a0a)' },
                    ] as const
                  ).map((b) => {
                    const active = selectedClip?.bgRemoval.backdrop === b.id;
                    return (
                      <button
                        key={b.id}
                        onClick={() =>
                          onUpdateBgConfig({ enabled: b.id !== 'original', backdrop: b.id })
                        }
                        className={`p-2 rounded border text-left flex items-center gap-2 cursor-pointer ${
                          active
                            ? 'border-[#F59E0B] bg-[#F59E0B]/10'
                            : 'border-[#242429] bg-[#1D1D22]'
                        }`}
                      >
                        <div
                          style={{ background: b.swatch }}
                          className="w-4 h-4 rounded-sm border border-white/15 shrink-0"
                        />
                        <span className="text-[10.5px] text-[#E4E4E7] truncate">{b.label}</span>
                      </button>
                    );
                  })}

                  <input
                    ref={customBgInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const url = URL.createObjectURL(file);
                      onUpdateBgConfig({
                        enabled: true,
                        backdrop: 'custom',
                        customBackdropSrc: url,
                      });
                    }}
                  />
                  <button
                    onClick={() => customBgInputRef.current?.click()}
                    className="p-2 rounded border border-dashed border-[#32323A] bg-[#1D1D22] text-left flex items-center gap-1.5 text-[10.5px] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#F59E0B]" />
                    <span>Custom BG</span>
                  </button>
                </div>
              </div>

              {/* Sensitivity & Feather */}
              {selectedClip && (
                <div className="p-2.5 rounded-md bg-[#1D1D22] border border-[#242429] space-y-2">
                  <div>
                    <div className="flex justify-between text-[10.5px] mb-1">
                      <span className="text-[#A1A1AA]">Cutout Sensitivity</span>
                      <span className="font-mono-num text-[#E4E4E7]">
                        {selectedClip.bgRemoval.sensitivity}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={80}
                      value={selectedClip.bgRemoval.sensitivity}
                      onChange={(e) =>
                        onUpdateBgConfig({ sensitivity: Number(e.target.value) })
                      }
                      className="studio-slider"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10.5px] mb-1">
                      <span className="text-[#A1A1AA]">Edge Feather</span>
                      <span className="font-mono-num text-[#E4E4E7]">
                        {selectedClip.bgRemoval.feather}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      value={selectedClip.bgRemoval.feather}
                      onChange={(e) =>
                        onUpdateBgConfig({ feather: Number(e.target.value) })
                      }
                      className="studio-slider"
                    />
                  </div>
                </div>
              )}

              {/* Manual Brush Refinement */}
              <div className="p-2.5 rounded-md bg-[#1D1D22] border border-[#242429] space-y-2">
                <span className="text-[11px] font-semibold text-[#F4F4F5]">
                  Manual Brush Refinement
                </span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => onSetBrushMode(brushMode === 'erase' ? 'none' : 'erase')}
                    className={`flex-1 py-1.5 rounded border text-[11px] flex items-center justify-center gap-1.5 cursor-pointer ${
                      brushMode === 'erase'
                        ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                        : 'border-[#242429] bg-[#16161A] text-[#A1A1AA]'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Erase</span>
                  </button>
                  <button
                    onClick={() => onSetBrushMode(brushMode === 'restore' ? 'none' : 'restore')}
                    className={`flex-1 py-1.5 rounded border text-[11px] flex items-center justify-center gap-1.5 cursor-pointer ${
                      brushMode === 'restore'
                        ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                        : 'border-[#242429] bg-[#16161A] text-[#A1A1AA]'
                    }`}
                  >
                    <Paintbrush className="w-3.5 h-3.5" />
                    <span>Restore</span>
                  </button>
                </div>
                <div>
                  <div className="flex justify-between text-[10.5px] mb-1">
                    <span className="text-[#A1A1AA]">Brush Size</span>
                    <span className="font-mono-num text-[#E4E4E7]">{brushSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={90}
                    value={brushSize}
                    onChange={(e) => onSetBrushSize(Number(e.target.value))}
                    className="studio-slider"
                  />
                </div>
              </div>
            </div>
          )}

          {/* AI EDIT COPILOT ("SUGGEST") TAB */}
          {activeTab === 'suggest' && (
            <div className="space-y-2.5">
              <div className="text-[11px] text-[#A1A1AA] leading-relaxed">
                Edit Copilot inspects active canvas luminance, contrast, and timeline tracks locally.
              </div>
              {suggestions.map((sug) => (
                <div
                  key={sug.id}
                  className="p-2.5 rounded-md bg-[#1D1D22] border border-[#242429] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[11.5px] font-semibold text-[#F4F4F5] leading-snug">
                      {sug.title}
                    </div>
                    <span className="text-[9px] uppercase font-mono-num px-1.5 py-0.5 rounded bg-[#0D0D0F] text-[#A1A1AA] border border-[#242429] shrink-0">
                      {sug.category}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[#A1A1AA] leading-relaxed">
                    {sug.description}
                  </p>
                  <button
                    onClick={() => onApplySuggestion(sug.actionId)}
                    className="w-full py-1.5 rounded bg-[#24242B] hover:bg-[#F59E0B] hover:text-[#0D0D0F] text-[#E4E4E7] text-[11px] font-medium transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
