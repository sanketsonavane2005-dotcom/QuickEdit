import type {
  AudioTrackAsset,
  ColorGrade,
  EffectsConfig,
  FontCategory,
  SpeedNode,
  TransformConfig,
} from '../types/editor';

export const DEFAULT_TRANSFORM: TransformConfig = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  opacity: 1,
};

export const DEFAULT_COLOR_GRADE: ColorGrade = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  clarity: 0,
  saturation: 0,
  temperature: 0,
  sharpness: 0,
};

export const DEFAULT_EFFECTS: EffectsConfig = {
  vignette: 0,
  filmGrain: 0,
  chromaticAberration: 0,
  blur: 0,
  glow: 0,
  cameraShake: 0,
  flash: 0,
  vhs: 0,
};

export const DEFAULT_SPEED_NODES: SpeedNode[] = [
  { t: 0, speed: 1 },
  { t: 0.25, speed: 1 },
  { t: 0.5, speed: 1 },
  { t: 0.75, speed: 1 },
  { t: 1, speed: 1 },
];

export interface StudioPreset {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  previewGradient: string;
  colorGrade: Partial<ColorGrade>;
  filterId: string;
  filterIntensity: number;
  effects: Partial<EffectsConfig>;
}

export const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: 'bw-fine-art',
    name: 'B&W Fine-Art Studio',
    subtitle: 'High-contrast monochrome, deep shadows, crisp highlights',
    badge: 'STUDIO',
    previewGradient: 'linear-gradient(135deg, #09090b 0%, #3f3f46 50%, #f4f4f5 100%)',
    colorGrade: {
      exposure: 4,
      contrast: 46,
      highlights: 18,
      shadows: -32,
      clarity: 58,
      saturation: -100,
      temperature: 0,
      sharpness: 35,
    },
    filterId: 'bw-fine-art',
    filterIntensity: 90,
    effects: { vignette: 35, filmGrain: 14 },
  },
  {
    id: 'sharp-clarity',
    name: 'Sharp Clarity',
    subtitle: 'Clarity boost, controlled highlights, subtle vignette',
    badge: 'CRISP',
    previewGradient: 'linear-gradient(135deg, #18181b 0%, #78350f 55%, #f59e0b 100%)',
    colorGrade: {
      exposure: 2,
      contrast: 32,
      highlights: -18,
      shadows: -16,
      clarity: 72,
      saturation: -12,
      temperature: 6,
      sharpness: 42,
    },
    filterId: 'moody-dark',
    filterIntensity: 45,
    effects: { vignette: 42, filmGrain: 8 },
  },
  {
    id: 'clean-white-studio',
    name: 'Clean White Studio',
    subtitle: 'Bright neutral exposure, crisp whites, balanced skin tone',
    badge: 'PORTRAIT',
    previewGradient: 'linear-gradient(135deg, #e4e4e7 0%, #ffffff 60%, #d4d4d8 100%)',
    colorGrade: {
      exposure: 16,
      contrast: 12,
      highlights: 10,
      shadows: 24,
      clarity: 20,
      saturation: 6,
      temperature: -4,
      sharpness: 22,
    },
    filterId: 'crisp-studio',
    filterIntensity: 70,
    effects: { vignette: 0, glow: 8 },
  },
  {
    id: 'dramatic-red-backdrop',
    name: 'Dramatic Red Backdrop',
    subtitle: 'Bold contrast with warm rim-light vibe',
    badge: 'EDITORIAL',
    previewGradient: 'linear-gradient(135deg, #450a0a 0%, #b91c1c 55%, #f87171 100%)',
    colorGrade: {
      exposure: -4,
      contrast: 38,
      highlights: 14,
      shadows: -28,
      clarity: 44,
      saturation: 22,
      temperature: 18,
      sharpness: 28,
    },
    filterId: 'warm-film',
    filterIntensity: 60,
    effects: { vignette: 48, glow: 14 },
  },
  {
    id: 'moody-cinematic',
    name: 'Moody Cinematic',
    subtitle: 'Desaturated shadows, punchy contrast, gritty film grain',
    badge: 'REEL',
    previewGradient: 'linear-gradient(135deg, #090d0b 0%, #1f2922 50%, #52525b 100%)',
    colorGrade: {
      exposure: -8,
      contrast: 40,
      highlights: -10,
      shadows: -30,
      clarity: 54,
      saturation: -28,
      temperature: -14,
      sharpness: 30,
    },
    filterId: 'teal-orange',
    filterIntensity: 55,
    effects: { vignette: 38, filmGrain: 28 },
  },
];

export interface LutFilterSpec {
  id: string;
  name: string;
  swatch: string;
}

export const LUT_FILTERS: LutFilterSpec[] = [
  { id: 'none', name: 'Original', swatch: 'linear-gradient(135deg,#27272a,#52525b)' },
  { id: 'bw-fine-art', name: 'B&W Fine Art', swatch: 'linear-gradient(135deg,#09090b,#e4e4e7)' },
  { id: 'moody-dark', name: 'Moody Dark', swatch: 'linear-gradient(135deg,#0f172a,#334155)' },
  { id: 'warm-film', name: 'Warm Film', swatch: 'linear-gradient(135deg,#7c2d12,#fbbf24)' },
  { id: 'cyberpunk', name: 'Cyberpunk', swatch: 'linear-gradient(135deg,#701a75,#06b6d4)' },
  { id: 'teal-orange', name: 'Teal & Orange', swatch: 'linear-gradient(135deg,#0f766e,#ea580c)' },
  { id: 'golden-hour', name: 'Golden Hour', swatch: 'linear-gradient(135deg,#b45309,#fde68a)' },
  { id: 'fade', name: 'Fade', swatch: 'linear-gradient(135deg,#3f3f46,#a1a1aa)' },
  { id: 'crisp-studio', name: 'Crisp Studio', swatch: 'linear-gradient(135deg,#18181b,#f4f4f5)' },
];

export interface FontItem {
  name: string;
  family: string;
  categories: Exclude<FontCategory, 'All'>[];
  sample: string;
  isMarathi?: boolean;
}

export const FONTS_LIBRARY: FontItem[] = [
  {
    name: 'Poppins',
    family: "'Poppins', sans-serif",
    categories: ['Bold', 'Clean'],
    sample: 'FRAME CRAFT',
  },
  {
    name: 'Inter',
    family: "'Inter', sans-serif",
    categories: ['Clean'],
    sample: 'Studio Grade',
  },
  {
    name: 'Teko',
    family: "'Teko', sans-serif",
    categories: ['Bold', 'Marathi'],
    sample: 'ताकद • POWER',
    isMarathi: true,
  },
  {
    name: 'Noto Sans Devanagari',
    family: "'Noto Sans Devanagari', sans-serif",
    categories: ['Marathi', 'Clean'],
    sample: 'मराठी स्टुडिओ',
    isMarathi: true,
  },
  {
    name: 'Rozha One',
    family: "'Rozha One', serif",
    categories: ['Marathi', 'Bold'],
    sample: 'शिस्त आणि मेहनत',
    isMarathi: true,
  },
  {
    name: 'Yatra One',
    family: "'Yatra One', display",
    categories: ['Marathi', 'Bold'],
    sample: 'स्वप्न पूर्ण करा',
    isMarathi: true,
  },
  {
    name: 'Kalam',
    family: "'Kalam', cursive",
    categories: ['Marathi', 'Handwritten'],
    sample: 'दररोज प्रगती',
    isMarathi: true,
  },
  {
    name: 'Gotu',
    family: "'Gotu', sans-serif",
    categories: ['Marathi', 'Clean'],
    sample: 'सकाळची ऊर्जा',
    isMarathi: true,
  },
  {
    name: 'Mukta',
    family: "'Mukta', sans-serif",
    categories: ['Marathi', 'Clean', 'Bold'],
    sample: 'लक्ष्य निश्चित',
    isMarathi: true,
  },
  {
    name: 'Tillana',
    family: "'Tillana', cursive",
    categories: ['Marathi', 'Handwritten'],
    sample: 'जल्लोष • Vibe',
    isMarathi: true,
  },
];

export interface SpeedCurvePreset {
  id: string;
  name: string;
  nodes: SpeedNode[];
}

export const SPEED_CURVE_PRESETS: SpeedCurvePreset[] = [
  {
    id: 'linear',
    name: 'Normal',
    nodes: [
      { t: 0, speed: 1 },
      { t: 0.25, speed: 1 },
      { t: 0.5, speed: 1 },
      { t: 0.75, speed: 1 },
      { t: 1, speed: 1 },
    ],
  },
  {
    id: 'montage',
    name: 'Montage',
    nodes: [
      { t: 0, speed: 0.5 },
      { t: 0.25, speed: 2.8 },
      { t: 0.5, speed: 0.6 },
      { t: 0.75, speed: 3.2 },
      { t: 1, speed: 0.8 },
    ],
  },
  {
    id: 'hero',
    name: 'Hero',
    nodes: [
      { t: 0, speed: 2.4 },
      { t: 0.3, speed: 2.0 },
      { t: 0.5, speed: 0.35 },
      { t: 0.7, speed: 2.2 },
      { t: 1, speed: 2.6 },
    ],
  },
  {
    id: 'bullet',
    name: 'Bullet',
    nodes: [
      { t: 0, speed: 4.0 },
      { t: 0.25, speed: 0.4 },
      { t: 0.5, speed: 0.35 },
      { t: 0.75, speed: 0.45 },
      { t: 1, speed: 3.8 },
    ],
  },
  {
    id: 'jump-cut',
    name: 'Jump Cut',
    nodes: [
      { t: 0, speed: 1.0 },
      { t: 0.25, speed: 4.2 },
      { t: 0.5, speed: 0.9 },
      { t: 0.75, speed: 4.5 },
      { t: 1, speed: 1.0 },
    ],
  },
  {
    id: 'flash-in',
    name: 'Flash In',
    nodes: [
      { t: 0, speed: 5.0 },
      { t: 0.25, speed: 2.4 },
      { t: 0.5, speed: 1.0 },
      { t: 0.75, speed: 1.0 },
      { t: 1, speed: 1.0 },
    ],
  },
  {
    id: 'flash-out',
    name: 'Flash Out',
    nodes: [
      { t: 0, speed: 1.0 },
      { t: 0.25, speed: 1.0 },
      { t: 0.5, speed: 1.0 },
      { t: 0.75, speed: 2.8 },
      { t: 1, speed: 5.2 },
    ],
  },
];

function makeWaveform(seed: number, count = 48): number[] {
  const arr: number[] = [];
  for (let i = 0; i < count; i++) {
    const v = Math.abs(Math.sin(i * 0.47 + seed) * 0.55 + Math.cos(i * 1.13 + seed * 2) * 0.35);
    arr.push(Math.min(1, Math.max(0.15, v)));
  }
  return arr;
}

export const BUILTIN_AUDIO_TRACKS: AudioTrackAsset[] = [
  {
    id: 'audio-phonk-iron',
    title: 'Iron Pulse Phonk',
    artist: 'QuickEdit Studio',
    category: 'Phonk / Bass',
    duration: 15,
    bpm: 132,
    synthStyle: 'phonk',
    waveform: makeWaveform(1.2),
  },
  {
    id: 'audio-reels-bounce',
    title: 'Midnight Reel Bounce',
    artist: 'QuickEdit Beats',
    category: 'Trending Reels',
    duration: 15,
    bpm: 122,
    synthStyle: 'reels',
    waveform: makeWaveform(2.7),
  },
  {
    id: 'audio-lofi-studio',
    title: 'Late Night Edit Lo-Fi',
    artist: 'Tape Deck 94',
    category: 'Lo-Fi',
    duration: 16,
    bpm: 84,
    synthStyle: 'lofi',
    waveform: makeWaveform(4.1),
  },
  {
    id: 'audio-cinematic-rise',
    title: 'Apex Horizon',
    artist: 'Resolve Brass',
    category: 'Cinematic',
    duration: 14,
    bpm: 96,
    synthStyle: 'cinematic',
    waveform: makeWaveform(5.5),
  },
  {
    id: 'audio-chai-vibes',
    title: 'Monsoon Chai & Vinyl',
    artist: 'Pune Acoustics',
    category: 'Soft/Chai Vibes',
    duration: 16,
    bpm: 78,
    synthStyle: 'chai',
    waveform: makeWaveform(6.9),
  },
];

export const ASPECT_RATIO_DIMS: Record<string, { w: number; h: number; label: string }> = {
  '9:16': { w: 1080, h: 1920, label: '9:16 Reels' },
  '1:1': { w: 1080, h: 1080, label: '1:1 Square' },
  '16:9': { w: 1920, h: 1080, label: '16:9 Wide' },
  '4:5': { w: 1080, h: 1350, label: '4:5 Portrait' },
};

export interface VideoTemplate {
  id: string;
  name: string;
  tag: string;
  gradient: string;
  presetId: string;
  speedPresetId: string;
  audioTrackId: string;
  captionText: string;
  captionFont: string;
  captionLanguage: 'en' | 'mr';
  captionStyle: 'karaoke' | 'pop' | 'minimal' | 'bold-outline';
}

export const VIDEO_TEMPLATES: VideoTemplate[] = [
  {
    id: 'tpl-viral-marathi',
    name: 'Viral मराठी Reel',
    tag: 'TRENDING',
    gradient: 'linear-gradient(135deg, #b45309 0%, #f59e0b 55%, #18181b 100%)',
    presetId: 'sharp-clarity',
    speedPresetId: 'montage',
    audioTrackId: 'audio-reels-bounce',
    captionText: 'शिस्त आणि मेहनत',
    captionFont: "'Rozha One', serif",
    captionLanguage: 'mr',
    captionStyle: 'karaoke',
  },
  {
    id: 'tpl-travel-vlog',
    name: 'Cinematic Travel',
    tag: 'VLOG',
    gradient: 'linear-gradient(135deg, #0f766e 0%, #ea580c 60%, #1c1917 100%)',
    presetId: 'dramatic-red-backdrop',
    speedPresetId: 'hero',
    audioTrackId: 'audio-chai-vibes',
    captionText: 'GOLDEN HOUR • VIBES',
    captionFont: "'Poppins', sans-serif",
    captionLanguage: 'en',
    captionStyle: 'minimal',
  },
  {
    id: 'tpl-bw-beat',
    name: 'B&W Beat Sync',
    tag: 'STUDIO',
    gradient: 'linear-gradient(135deg, #09090b 0%, #52525b 55%, #f4f4f5 100%)',
    presetId: 'bw-fine-art',
    speedPresetId: 'bullet',
    audioTrackId: 'audio-phonk-iron',
    captionText: 'PURE FOCUS',
    captionFont: "'Poppins', sans-serif",
    captionLanguage: 'en',
    captionStyle: 'bold-outline',
  },
  {
    id: 'tpl-retro-vhs',
    name: 'Retro VHS Montage',
    tag: 'RETRO',
    gradient: 'linear-gradient(135deg, #581c87 0%, #db2777 55%, #18181b 100%)',
    presetId: 'moody-cinematic',
    speedPresetId: 'jump-cut',
    audioTrackId: 'audio-lofi-studio',
    captionText: 'जल्लोष • Memories',
    captionFont: "'Kalam', cursive",
    captionLanguage: 'mr',
    captionStyle: 'pop',
  },
  {
    id: 'tpl-clean-promo',
    name: 'Clean Minimal',
    tag: 'CLEAN',
    gradient: 'linear-gradient(135deg, #3f3f46 0%, #d4d4d8 60%, #ffffff 100%)',
    presetId: 'clean-white-studio',
    speedPresetId: 'linear',
    audioTrackId: 'audio-cinematic-rise',
    captionText: 'NEW DROP • 2026',
    captionFont: "'Poppins', sans-serif",
    captionLanguage: 'en',
    captionStyle: 'pop',
  },
];
