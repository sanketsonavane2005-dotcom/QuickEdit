import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AspectRatio,
  AudioTrackAsset,
  BackdropMode,
  CaptionStylePreset,
  ColorGrade,
  MediaAsset,
  ProjectState,
  SpeedConfig,
  TextStyleConfig,
  TimelineClip,
} from './types/editor';
import {
  BUILTIN_AUDIO_TRACKS,
  DEFAULT_COLOR_GRADE,
  DEFAULT_EFFECTS,
  DEFAULT_SPEED_NODES,
  DEFAULT_TRANSFORM,
  SPEED_CURVE_PRESETS,
  STUDIO_PRESETS,
} from './data/presets';
import type { StudioPreset, VideoTemplate } from './data/presets';
import {
  createBuiltInSampleAssets,
  loadProjectFromStorage,
  saveProjectToStorage,
} from './engine/storage';
import { audioEngine } from './engine/audioEngine';
import { generateSubjectMask, paintMaskStroke } from './engine/bgRemoval';
import {
  analyzeCanvasFrame,
  buildCopilotSuggestions,
  buildMagicAutoEditPlan,
  parseAiCommand,
  type AiActionId,
  type CanvasMetrics,
  type RawSuggestion,
} from './engine/aiCopilot';
import { getCachedImage, getCachedVideo } from './engine/canvasRenderer';
import { MobileTopBar } from './components/MobileTopBar';
import { CanvasPreview } from './components/CanvasPreview';
import { MobileTimeline } from './components/MobileTimeline';
import { MobileBottomSheet, type MobileTab } from './components/MobileBottomSheet';
import { ExportModal } from './components/ExportModal';

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function createClipFromMedia(asset: MediaAsset, startTime = 0): TimelineClip {
  return {
    id: makeId('clip'),
    trackId: 'video',
    kind: asset.kind,
    name: asset.name,
    startTime,
    duration: asset.duration,
    trimStart: 0,
    assetId: asset.id,
    src: asset.src,
    transform: { ...DEFAULT_TRANSFORM },
    colorGrade: { ...DEFAULT_COLOR_GRADE },
    filter: { id: 'none', intensity: 0 },
    effects: { ...DEFAULT_EFFECTS },
    speed: {
      baseSpeed: 1,
      pitchPreserve: true,
      curvePreset: 'linear',
      nodes: DEFAULT_SPEED_NODES.map((n) => ({ ...n })),
    },
    bgRemoval: {
      enabled: false,
      backdrop: 'original',
      sensitivity: 36,
      feather: 6,
    },
  };
}

function createInitialProject(): ProjectState {
  const saved = loadProjectFromStorage();
  if (saved && saved.clips.length > 0) {
    return saved;
  }
  const samples = createBuiltInSampleAssets();
  const initialClip = createClipFromMedia(samples[0], 0);
  initialClip.duration = 8;
  return {
    id: 'proj-default',
    name: 'Studio Reel #01',
    aspectRatio: '9:16',
    showSafeZone: false,
    duration: 10,
    clips: [initialClip],
    mediaAssets: samples,
    selectedClipId: initialClip.id,
  };
}

export function App() {
  const [project, setProject] = useState<ProjectState>(createInitialProject);
  const [history, setHistory] = useState<ProjectState[]>([]);
  const [redoStack, setRedoStack] = useState<ProjectState[]>([]);

  const [activeTab, setActiveTab] = useState<MobileTab | null>('presets');
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioTracks, setAudioTracks] = useState<AudioTrackAsset[]>([]);
  const [exportOpen, setExportOpen] = useState(false);

  const [bgProcessing, setBgProcessing] = useState(false);
  const [brushMode, setBrushMode] = useState<'none' | 'erase' | 'restore'>('none');
  const brushSize = 32;

  const [suggestions, setSuggestions] = useState<RawSuggestion[]>([]);
  const [canvasMetrics, setCanvasMetrics] = useState<CanvasMetrics>({
    avgBrightness: 110,
    contrastSpread: 42,
    avgSaturation: 0.35,
    warmthBias: 0.05,
  });
  const [aiStatus, setAiStatus] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);

  // Commit state change with undo history
  const commitProject = useCallback((updater: (prev: ProjectState) => ProjectState, recordHistory = true) => {
    setProject((prev) => {
      const next = updater(prev);
      if (recordHistory) {
        setHistory((h) => [...h.slice(-29), prev]);
        setRedoStack([]);
      }
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setRedoStack((r) => [...r, project]);
      setProject(previous);
      return h.slice(0, -1);
    });
  }, [project]);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setHistory((h) => [...h, project]);
      setProject(next);
      return r.slice(0, -1);
    });
  }, [project]);

  // Save lightweight project state to localStorage
  useEffect(() => {
    saveProjectToStorage(project);
  }, [project]);

  // Refresh AI Copilot suggestions when clips, aspectRatio, or tab changes
  const refreshSuggestions = useCallback(() => {
    const metrics = analyzeCanvasFrame(canvasRef.current);
    setCanvasMetrics(metrics);
    setSuggestions(buildCopilotSuggestions(metrics, project.aspectRatio, project.clips));
  }, [project.aspectRatio, project.clips]);

  useEffect(() => {
    const timer = window.setTimeout(refreshSuggestions, 120);
    return () => window.clearTimeout(timer);
  }, [refreshSuggestions]);

  // Playback loop (60fps) + Audio sync
  useEffect(() => {
    if (!isPlaying) {
      audioEngine.syncTimelinePlayback(project.clips, currentTime, false);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    lastFrameTimeRef.current = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastFrameTimeRef.current) / 1000;
      lastFrameTimeRef.current = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        const wrapped = next >= project.duration ? 0 : next;
        audioEngine.syncTimelinePlayback(project.clips, wrapped, true);
        return wrapped;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, project.duration, project.clips]);

  const selectedClip =
    project.clips.find((c) => c.id === project.selectedClipId) ||
    project.clips.find((c) => c.kind === 'image' || c.kind === 'video') ||
    null;

  const updateSelectedClip = useCallback(
    (updater: (c: TimelineClip) => TimelineClip, record = true) => {
      if (!selectedClip) return;
      commitProject(
        (prev) => ({
          ...prev,
          clips: prev.clips.map((c) => (c.id === selectedClip.id ? updater(c) : c)),
        }),
        record
      );
    },
    [selectedClip, commitProject]
  );

  // Split & Delete handlers
  const handleSplitAtPlayhead = useCallback(() => {
    if (!project.selectedClipId) return;
    const clip = project.clips.find((c) => c.id === project.selectedClipId);
    if (!clip) return;
    if (currentTime <= clip.startTime + 0.2 || currentTime >= clip.startTime + clip.duration - 0.2) {
      return;
    }
    const leftDur = Number((currentTime - clip.startTime).toFixed(2));
    const rightDur = Number((clip.duration - leftDur).toFixed(2));
    const leftClip: TimelineClip = { ...clip, duration: leftDur };
    const rightClip: TimelineClip = {
      ...clip,
      id: makeId('clip'),
      startTime: Number(currentTime.toFixed(2)),
      duration: rightDur,
      trimStart: clip.trimStart + leftDur,
    };
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.flatMap((c) => (c.id === clip.id ? [leftClip, rightClip] : [c])),
      selectedClipId: rightClip.id,
    }));
  }, [project.selectedClipId, project.clips, currentTime, commitProject]);

  const handleDeleteSelected = useCallback(() => {
    if (!project.selectedClipId) return;
    commitProject((prev) => ({
      ...prev,
      clips: prev.clips.filter((c) => c.id !== prev.selectedClipId),
      selectedClipId: null,
    }));
  }, [project.selectedClipId, commitProject]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleSplitAtPlayhead, handleDeleteSelected]);

  // Media Upload
  const handleUploadMedia = async (files: FileList) => {
    const newAssets: MediaAsset[] = [];
    for (const file of Array.from(files)) {
      const url = URL.createObjectURL(file);
      const isVideo = file.type.startsWith('video/');
      if (isVideo) {
        const vid = document.createElement('video');
        vid.src = url;
        vid.muted = true;
        await new Promise<void>((res) => {
          vid.onloadeddata = () => res();
          vid.onerror = () => res();
        });
        vid.currentTime = Math.min(0.5, vid.duration || 0);
        await new Promise<void>((res) => {
          vid.onseeked = () => res();
          setTimeout(res, 300);
        });
        const thumbC = document.createElement('canvas');
        thumbC.width = 240;
        thumbC.height = 320;
        const tCtx = thumbC.getContext('2d');
        if (tCtx && vid.videoWidth) {
          tCtx.drawImage(vid, 0, 0, 240, 320);
        }
        newAssets.push({
          id: makeId('asset'),
          name: file.name,
          kind: 'video',
          src: url,
          duration: Math.max(3, Math.min(30, vid.duration || 6)),
          width: vid.videoWidth || 1080,
          height: vid.videoHeight || 1920,
          thumbnail: thumbC.toDataURL('image/jpeg', 0.7),
        });
      } else {
        newAssets.push({
          id: makeId('asset'),
          name: file.name,
          kind: 'image',
          src: url,
          duration: 5,
          width: 1080,
          height: 1920,
          thumbnail: url,
        });
      }
    }

    if (newAssets.length > 0) {
      const firstClip = createClipFromMedia(newAssets[0], 0);
      commitProject((prev) => ({
        ...prev,
        mediaAssets: [...newAssets, ...prev.mediaAssets],
        clips: [firstClip, ...prev.clips.filter((c) => c.trackId !== 'video')],
        duration: Math.max(prev.duration, firstClip.duration),
        selectedClipId: firstClip.id,
      }));
      setCurrentTime(0);
    }
  };

  const handleAddMediaToTimeline = (asset: MediaAsset) => {
    const existingEnd = project.clips
      .filter((c) => c.trackId === 'video')
      .reduce((acc, c) => Math.max(acc, c.startTime + c.duration), 0);
    const clip = createClipFromMedia(asset, existingEnd);
    commitProject((prev) => ({
      ...prev,
      clips: [...prev.clips, clip],
      duration: Math.max(prev.duration, clip.startTime + clip.duration),
      selectedClipId: clip.id,
    }));
  };

  // Audio Upload & Add
  const handleUploadAudio = async (files: FileList) => {
    const added: AudioTrackAsset[] = [];
    for (const file of Array.from(files)) {
      const url = URL.createObjectURL(file);
      const waveform = await audioEngine.extractWaveformFromUrl(url);
      added.push({
        id: makeId('aud'),
        title: file.name.replace(/\.[^.]+$/, ''),
        artist: 'Local Audio',
        category: 'Trending Reels',
        duration: 15,
        bpm: 120,
        src: url,
        waveform,
      });
    }
    setAudioTracks((prev) => [...added, ...prev]);
  };

  const handleAddAudioToTimeline = (track: AudioTrackAsset) => {
    const clip: TimelineClip = {
      id: makeId('clip'),
      trackId: 'audio',
      kind: 'audio',
      name: track.title,
      startTime: 0,
      duration: Math.min(project.duration, track.duration),
      trimStart: 0,
      src: track.src,
      synthStyle: track.synthStyle,
      bpm: track.bpm,
      waveform: track.waveform,
      audioVolume: 0.85,
      fadeIn: 0.3,
      fadeOut: 0.8,
      transform: { ...DEFAULT_TRANSFORM },
      colorGrade: { ...DEFAULT_COLOR_GRADE },
      filter: { id: 'none', intensity: 0 },
      effects: { ...DEFAULT_EFFECTS },
      speed: {
        baseSpeed: 1,
        pitchPreserve: true,
        curvePreset: 'linear',
        nodes: DEFAULT_SPEED_NODES,
      },
      bgRemoval: { enabled: false, backdrop: 'original', sensitivity: 36, feather: 6 },
    };
    commitProject((prev) => ({
      ...prev,
      clips: [...prev.clips, clip],
      selectedClipId: clip.id,
    }));
  };

  // Text & Auto Captions
  const handleAddTextClip = (opts: {
    text: string;
    fontFamily: string;
    language: 'en' | 'mr';
    captionStyle: CaptionStylePreset;
    startTime?: number;
    duration?: number;
    yOffset?: number;
  }) => {
    const clip: TimelineClip = {
      id: makeId('txt'),
      trackId: 'text',
      kind: 'text',
      name: opts.text.slice(0, 22),
      startTime: opts.startTime ?? Number(currentTime.toFixed(2)),
      duration: opts.duration ?? 3.5,
      trimStart: 0,
      transform: { ...DEFAULT_TRANSFORM, y: opts.yOffset ?? 22 },
      colorGrade: { ...DEFAULT_COLOR_GRADE },
      filter: { id: 'none', intensity: 0 },
      effects: { ...DEFAULT_EFFECTS },
      speed: {
        baseSpeed: 1,
        pitchPreserve: true,
        curvePreset: 'linear',
        nodes: DEFAULT_SPEED_NODES,
      },
      bgRemoval: { enabled: false, backdrop: 'original', sensitivity: 36, feather: 6 },
      textStyle: {
        text: opts.text,
        fontFamily: opts.fontFamily,
        fontSize: 64,
        color: '#FFFFFF',
        strokeColor: '#000000',
        strokeWidth: 4,
        bgColor: '#000000',
        bgOpacity: opts.captionStyle === 'minimal' ? 0.55 : 0,
        bold: true,
        italic: false,
        align: 'center',
        captionStyle: opts.captionStyle,
        language: opts.language,
      },
    };
    commitProject((prev) => ({
      ...prev,
      clips: [...prev.clips, clip],
      selectedClipId: clip.id,
    }));
  };

  const handleGenerateAutoCaptions = (language: 'en' | 'mr', style: CaptionStylePreset) => {
    const phrases =
      language === 'mr'
        ? [
            'शिस्त आणि मेहनत',
            'दररोज थोडी प्रगती',
            'स्वप्न मोठं ठेवा • QuickEdit',
          ]
        : ['DISCIPLINE OVER MOTIVATION', 'EVERY REP COUNTS', 'STUDIO CUT • NO EXCUSES'];

    const fontFamily =
      language === 'mr' ? "'Noto Sans Devanagari', sans-serif" : "'Poppins', sans-serif";

    const newClips: TimelineClip[] = phrases.map((phrase, idx) => ({
      id: makeId('cap'),
      trackId: 'text',
      kind: 'text',
      name: phrase.slice(0, 20),
      startTime: idx * 2.6,
      duration: 2.5,
      trimStart: 0,
      transform: { ...DEFAULT_TRANSFORM, y: 24 },
      colorGrade: { ...DEFAULT_COLOR_GRADE },
      filter: { id: 'none', intensity: 0 },
      effects: { ...DEFAULT_EFFECTS },
      speed: {
        baseSpeed: 1,
        pitchPreserve: true,
        curvePreset: 'linear',
        nodes: DEFAULT_SPEED_NODES,
      },
      bgRemoval: { enabled: false, backdrop: 'original', sensitivity: 36, feather: 6 },
      textStyle: {
        text: phrase,
        fontFamily,
        fontSize: 60,
        color: '#FFFFFF',
        strokeColor: '#000000',
        strokeWidth: 4,
        bgColor: '#000000',
        bgOpacity: style === 'minimal' ? 0.5 : 0,
        bold: true,
        italic: false,
        align: 'center',
        captionStyle: style,
        language,
      },
    }));

    commitProject((prev) => ({
      ...prev,
      clips: [...prev.clips, ...newClips],
      selectedClipId: newClips[0].id,
    }));
  };

  // Presets, Templates, Filters, Effects
  const handleApplyPreset = (preset: StudioPreset) => {
    updateSelectedClip((c) => ({
      ...c,
      colorGrade: { ...DEFAULT_COLOR_GRADE, ...preset.colorGrade },
      filter: { id: preset.filterId, intensity: preset.filterIntensity },
      effects: { ...DEFAULT_EFFECTS, ...preset.effects },
    }));
  };

  const handleApplyTemplate = (tpl: VideoTemplate) => {
    const preset = STUDIO_PRESETS.find((p) => p.id === tpl.presetId);
    const speedCurve = SPEED_CURVE_PRESETS.find((s) => s.id === tpl.speedPresetId);
    const audioTrack = BUILTIN_AUDIO_TRACKS.find((a) => a.id === tpl.audioTrackId);

    commitProject((prev) => {
      const nextClips = prev.clips
        .filter((c) => c.kind !== 'audio' && c.kind !== 'text')
        .map((c) => {
          if (c.kind === 'video' || c.kind === 'image') {
            return {
              ...c,
              colorGrade: preset ? { ...DEFAULT_COLOR_GRADE, ...preset.colorGrade } : c.colorGrade,
              filter: preset ? { id: preset.filterId, intensity: preset.filterIntensity } : c.filter,
              effects: {
                ...DEFAULT_EFFECTS,
                ...(preset?.effects || {}),
                ...(tpl.id === 'tpl-retro-vhs' ? { vhs: 35 } : {}),
              },
              speed: speedCurve
                ? { ...c.speed, curvePreset: speedCurve.id, nodes: speedCurve.nodes }
                : c.speed,
            };
          }
          return c;
        });

      if (audioTrack) {
        nextClips.push({
          id: makeId('aud'),
          trackId: 'audio',
          kind: 'audio',
          name: audioTrack.title,
          startTime: 0,
          duration: Math.min(prev.duration, audioTrack.duration),
          trimStart: 0,
          synthStyle: audioTrack.synthStyle,
          bpm: audioTrack.bpm,
          waveform: audioTrack.waveform,
          audioVolume: 0.85,
          fadeIn: 0.3,
          fadeOut: 0.8,
          transform: { ...DEFAULT_TRANSFORM },
          colorGrade: { ...DEFAULT_COLOR_GRADE },
          filter: { id: 'none', intensity: 0 },
          effects: { ...DEFAULT_EFFECTS },
          speed: {
            baseSpeed: 1,
            pitchPreserve: true,
            curvePreset: 'linear',
            nodes: DEFAULT_SPEED_NODES,
          },
          bgRemoval: { enabled: false, backdrop: 'original', sensitivity: 36, feather: 6 },
        });
      }

      nextClips.push({
        id: makeId('txt'),
        trackId: 'text',
        kind: 'text',
        name: tpl.captionText,
        startTime: 0.2,
        duration: 4,
        trimStart: 0,
        transform: { ...DEFAULT_TRANSFORM, y: 22 },
        colorGrade: { ...DEFAULT_COLOR_GRADE },
        filter: { id: 'none', intensity: 0 },
        effects: { ...DEFAULT_EFFECTS },
        speed: {
          baseSpeed: 1,
          pitchPreserve: true,
          curvePreset: 'linear',
          nodes: DEFAULT_SPEED_NODES,
        },
        bgRemoval: { enabled: false, backdrop: 'original', sensitivity: 36, feather: 6 },
        textStyle: {
          text: tpl.captionText,
          fontFamily: tpl.captionFont,
          fontSize: 64,
          color: '#FFFFFF',
          strokeColor: '#000000',
          strokeWidth: 4,
          bgColor: '#000000',
          bgOpacity: tpl.captionStyle === 'minimal' ? 0.55 : 0,
          bold: true,
          italic: false,
          align: 'center',
          captionStyle: tpl.captionStyle,
          language: tpl.captionLanguage,
        },
      });

      return {
        ...prev,
        aspectRatio: '9:16',
        clips: nextClips,
      };
    });
    setCurrentTime(0);
  };

  // Background Removal + Brush Refinement
  const handleRunBgRemoval = async () => {
    const visual =
      selectedClip && (selectedClip.kind === 'image' || selectedClip.kind === 'video')
        ? selectedClip
        : project.clips.find((c) => c.kind === 'image' || c.kind === 'video');
    if (!visual || !visual.src) return;

    setBgProcessing(true);
    try {
      const off = document.createElement('canvas');
      off.width = 480;
      off.height = 640;
      const ctx = off.getContext('2d')!;

      if (visual.kind === 'image') {
        const img = getCachedImage(visual.src);
        if (img) {
          off.width = Math.min(720, img.naturalWidth);
          off.height = Math.round((off.width / img.naturalWidth) * img.naturalHeight);
          ctx.drawImage(img, 0, 0, off.width, off.height);
        }
      } else {
        const vid = getCachedVideo(visual.src);
        if (vid && vid.videoWidth) {
          off.width = Math.min(720, vid.videoWidth);
          off.height = Math.round((off.width / vid.videoWidth) * vid.videoHeight);
          ctx.drawImage(vid, 0, 0, off.width, off.height);
        }
      }

      const maskUrl = await generateSubjectMask(
        off,
        visual.bgRemoval.sensitivity,
        visual.bgRemoval.feather
      );
      commitProject((prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === visual.id
            ? {
                ...c,
                bgRemoval: {
                  ...c.bgRemoval,
                  enabled: true,
                  backdrop:
                    c.bgRemoval.backdrop === 'original' ? 'matte-black' : c.bgRemoval.backdrop,
                  maskDataUrl: maskUrl,
                },
              }
            : c
        ),
      }));
    } finally {
      setBgProcessing(false);
    }
  };

  const handlePaintMask = async (normX: number, normY: number) => {
    const visual =
      selectedClip && (selectedClip.kind === 'image' || selectedClip.kind === 'video')
        ? selectedClip
        : project.clips.find((c) => c.kind === 'image' || c.kind === 'video');
    if (!visual || brushMode === 'none') return;

    const nextMask = await paintMaskStroke(
      visual.bgRemoval.maskDataUrl || '',
      480,
      640,
      normX,
      normY,
      brushSize,
      brushMode
    );
    commitProject(
      (prev) => ({
        ...prev,
        clips: prev.clips.map((c) =>
          c.id === visual.id
            ? { ...c, bgRemoval: { ...c.bgRemoval, enabled: true, maskDataUrl: nextMask } }
            : c
        ),
      }),
      false
    );
  };

  // AI Copilot ("Edit Copilot") one-click apply
  const handleApplySuggestion = (actionId: RawSuggestion['actionId']) => {
    const visual = project.clips.find((c) => c.kind === 'image' || c.kind === 'video');
    switch (actionId) {
      case 'bw-studio': {
        const p = STUDIO_PRESETS.find((x) => x.id === 'bw-fine-art')!;
        if (visual) {
          commitProject((prev) => ({
            ...prev,
            clips: prev.clips.map((c) =>
              c.id === visual.id
                ? {
                    ...c,
                    colorGrade: { ...DEFAULT_COLOR_GRADE, ...p.colorGrade },
                    filter: { id: p.filterId, intensity: p.filterIntensity },
                    effects: { ...DEFAULT_EFFECTS, ...p.effects },
                  }
                : c
            ),
          }));
        }
        break;
      }
      case 'sharp-clarity': {
        const p = STUDIO_PRESETS.find((x) => x.id === 'sharp-clarity')!;
        if (visual) {
          commitProject((prev) => ({
            ...prev,
            clips: prev.clips.map((c) =>
              c.id === visual.id
                ? {
                    ...c,
                    colorGrade: { ...DEFAULT_COLOR_GRADE, ...p.colorGrade },
                    filter: { id: p.filterId, intensity: p.filterIntensity },
                    effects: { ...DEFAULT_EFFECTS, ...p.effects },
                  }
                : c
            ),
          }));
        }
        break;
      }
      case 'lift-exposure': {
        if (visual) {
          commitProject((prev) => ({
            ...prev,
            clips: prev.clips.map((c) =>
              c.id === visual.id
                ? {
                    ...c,
                    colorGrade: {
                      ...c.colorGrade,
                      exposure: Math.min(45, c.colorGrade.exposure + 22),
                      shadows: Math.min(50, c.colorGrade.shadows + 28),
                    },
                  }
                : c
            ),
          }));
        }
        break;
      }
      case 'add-grain': {
        if (visual) {
          commitProject((prev) => ({
            ...prev,
            clips: prev.clips.map((c) =>
              c.id === visual.id
                ? {
                    ...c,
                    effects: { ...c.effects, filmGrain: 16, vignette: 25 },
                  }
                : c
            ),
          }));
        }
        break;
      }
      case 'sync-beat': {
        handleAddAudioToTimeline(BUILTIN_AUDIO_TRACKS[0]);
        break;
      }
      case 'add-marathi-hook': {
        handleAddTextClip({
          text: 'शिस्त आणि मेहनत',
          fontFamily: "'Rozha One', serif",
          language: 'mr',
          captionStyle: 'karaoke',
        });
        break;
      }
      case 'add-en-hook': {
        handleAddTextClip({
          text: 'NO DAYS OFF • STUDIO CUT',
          fontFamily: "'Poppins', sans-serif",
          language: 'en',
          captionStyle: 'karaoke',
        });
        break;
      }
      case 'reels-ratio': {
        commitProject((prev) => ({ ...prev, aspectRatio: '9:16', showSafeZone: true }));
        break;
      }
      case 'speed-montage': {
        const montage = SPEED_CURVE_PRESETS.find((s) => s.id === 'montage');
        if (visual && montage) {
          commitProject((prev) => ({
            ...prev,
            clips: prev.clips.map((c) =>
              c.id === visual.id
                ? { ...c, speed: { ...c.speed, curvePreset: 'montage', nodes: montage.nodes } }
                : c
            ),
          }));
        }
        break;
      }
      case 'warm-cinematic': {
        const p = STUDIO_PRESETS.find((x) => x.id === 'dramatic-red-backdrop')!;
        if (visual) {
          commitProject((prev) => ({
            ...prev,
            clips: prev.clips.map((c) =>
              c.id === visual.id
                ? {
                    ...c,
                    colorGrade: { ...DEFAULT_COLOR_GRADE, ...p.colorGrade },
                    filter: { id: p.filterId, intensity: p.filterIntensity },
                    effects: { ...DEFAULT_EFFECTS, ...p.effects },
                  }
                : c
            ),
          }));
        }
        break;
      }
      case 'auto-bg-matte': {
        void handleRunBgRemoval();
        break;
      }
    }
  };

  const runAiPlan = (plan: { summary: string; actions: AiActionId[] }) => {
    plan.actions.forEach((act) => handleApplySuggestion(act));
    setAiStatus(plan.summary);
    window.setTimeout(() => setAiStatus(null), 4500);
  };

  const handleRunAiPrompt = (prompt: string) => {
    const metrics = analyzeCanvasFrame(canvasRef.current);
    setCanvasMetrics(metrics);
    const plan = parseAiCommand(prompt, metrics, project.clips);
    runAiPlan(plan);
  };

  const handleRunMagicAutoEdit = () => {
    const metrics = analyzeCanvasFrame(canvasRef.current);
    setCanvasMetrics(metrics);
    const plan = buildMagicAutoEditPlan(metrics, project.clips);
    runAiPlan(plan);
  };

  const RATIOS: AspectRatio[] = ['9:16', '4:5', '1:1', '16:9'];
  const cycleAspectRatio = () => {
    const idx = RATIOS.indexOf(project.aspectRatio);
    const next = RATIOS[(idx + 1) % RATIOS.length];
    commitProject((p) => ({ ...p, aspectRatio: next }));
  };

  return (
    <div className="w-screen h-[100dvh] bg-[#09090B] text-[#F4F4F5] flex justify-center overflow-hidden">
      {/* Mobile-First App Shell (Full-width on Phone, sleek centered studio on Desktop) */}
      <div className="w-full max-w-[520px] h-full bg-[#0D0D0F] sm:border-x sm:border-[#242429] flex flex-col overflow-hidden">
        <MobileTopBar
          canUndo={history.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          aspectRatio={project.aspectRatio}
          onCycleAspectRatio={cycleAspectRatio}
          showSafeZone={project.showSafeZone}
          onToggleSafeZone={() =>
            commitProject((p) => ({ ...p, showSafeZone: !p.showSafeZone }), false)
          }
          onOpenExport={() => {
            setIsPlaying(false);
            setExportOpen(true);
          }}
        />

        {/* Large Center Canvas Preview */}
        <CanvasPreview
          aspectRatio={project.aspectRatio}
          clips={project.clips}
          currentTime={currentTime}
          duration={project.duration}
          isPlaying={isPlaying}
          showSafeZone={project.showSafeZone}
          selectedClip={selectedClip}
          brushMode={brushMode}
          brushSize={brushSize}
          onSetBrushMode={setBrushMode}
          onPaintMask={handlePaintMask}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSeek={(t) => {
            setIsPlaying(false);
            setCurrentTime(t);
          }}
          onUpdateClipTransform={(clipId, dxPct, dyPct) =>
            commitProject(
              (prev) => ({
                ...prev,
                clips: prev.clips.map((c) =>
                  c.id === clipId
                    ? {
                        ...c,
                        transform: {
                          ...c.transform,
                          x: Number((c.transform.x + dxPct).toFixed(2)),
                          y: Number((c.transform.y + dyPct).toFixed(2)),
                        },
                      }
                    : c
                ),
              }),
              false
            )
          }
          canvasRef={canvasRef}
          hideTransport
        />

        {/* Compact Touch-Friendly Timeline */}
        <MobileTimeline
          clips={project.clips}
          duration={project.duration}
          currentTime={currentTime}
          isPlaying={isPlaying}
          selectedClipId={project.selectedClipId}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onSeek={(t) => {
            setIsPlaying(false);
            setCurrentTime(t);
          }}
          onSelectClip={(id) => commitProject((p) => ({ ...p, selectedClipId: id }), false)}
          onSplitAtPlayhead={handleSplitAtPlayhead}
          onDeleteSelected={handleDeleteSelected}
          onMoveClip={(id, newStart) =>
            commitProject(
              (prev) => ({
                ...prev,
                clips: prev.clips.map((c) => (c.id === id ? { ...c, startTime: newStart } : c)),
              }),
              false
            )
          }
        />

        {/* CapCut / VN Style Bottom Sheet & Navigation */}
        <MobileBottomSheet
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          selectedClip={selectedClip}
          mediaAssets={project.mediaAssets}
          onUploadMedia={handleUploadMedia}
          onAddMediaToTimeline={handleAddMediaToTimeline}
          audioTracks={audioTracks}
          onUploadAudio={handleUploadAudio}
          onAddAudioToTimeline={handleAddAudioToTimeline}
          onAddTextClip={handleAddTextClip}
          onGenerateAutoCaptions={handleGenerateAutoCaptions}
          onUpdateTextStyle={(patch: Partial<TextStyleConfig>) =>
            updateSelectedClip((c) =>
              c.textStyle ? { ...c, textStyle: { ...c.textStyle, ...patch } } : c
            )
          }
          onApplyPreset={handleApplyPreset}
          onApplyTemplate={handleApplyTemplate}
          onUpdateFilter={(filterId, intensity) =>
            updateSelectedClip((c) => ({ ...c, filter: { id: filterId, intensity } }))
          }
          onUpdateColorGrade={(patch: Partial<ColorGrade>) =>
            updateSelectedClip((c) => ({ ...c, colorGrade: { ...c.colorGrade, ...patch } }))
          }
          onUpdateEffect={(key, value) =>
            updateSelectedClip((c) => ({ ...c, effects: { ...c.effects, [key]: value } }))
          }
          onUpdateSpeed={(patch: Partial<SpeedConfig>) =>
            updateSelectedClip((c) => ({ ...c, speed: { ...c.speed, ...patch } }))
          }
          onRunBgRemoval={handleRunBgRemoval}
          bgProcessing={bgProcessing}
          onUpdateBgConfig={(patch: {
            enabled?: boolean;
            backdrop?: BackdropMode;
            customBackdropSrc?: string;
          }) =>
            updateSelectedClip((c) => ({
              ...c,
              bgRemoval: { ...c.bgRemoval, ...patch },
            }))
          }
          brushMode={brushMode}
          onSetBrushMode={setBrushMode}
          suggestions={suggestions}
          canvasMetrics={canvasMetrics}
          aiStatus={aiStatus}
          onApplySuggestion={handleApplySuggestion}
          onRunAiPrompt={handleRunAiPrompt}
          onRunMagicAutoEdit={handleRunMagicAutoEdit}
        />

        <ExportModal
          isOpen={exportOpen}
          onClose={() => setExportOpen(false)}
          projectName={project.name}
          aspectRatio={project.aspectRatio}
          clips={project.clips}
          duration={project.duration}
          currentTime={currentTime}
        />
      </div>
    </div>
  );
}

export default App;
