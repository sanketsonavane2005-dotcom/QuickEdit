export type AspectRatio = '9:16' | '1:1' | '16:9' | '4:5';

export type LeftTab =
  | 'media'
  | 'audio'
  | 'text'
  | 'presets'
  | 'filters'
  | 'effects'
  | 'bg-remove'
  | 'suggest';

export type FontCategory = 'All' | 'Marathi' | 'Bold' | 'Handwritten' | 'Clean';

export type CaptionStylePreset = 'karaoke' | 'pop' | 'minimal' | 'bold-outline';

export type AudioCategory =
  | 'All'
  | 'Trending Reels'
  | 'Phonk / Bass'
  | 'Lo-Fi'
  | 'Cinematic'
  | 'Soft/Chai Vibes';

export type BackdropMode =
  | 'original'
  | 'transparent'
  | 'studio-white'
  | 'matte-black'
  | 'dramatic-red'
  | 'custom';

export interface TransformConfig {
  x: number; // -50 to 50 (% offset from center)
  y: number; // -50 to 50 (% offset from center)
  scale: number; // 0.1 to 3.0
  rotation: number; // -180 to 180 deg
  opacity: number; // 0 to 1
}

export interface ColorGrade {
  exposure: number; // -100 to 100
  contrast: number; // -100 to 100
  highlights: number; // -100 to 100
  shadows: number; // -100 to 100
  clarity: number; // 0 to 100
  saturation: number; // -100 to 100
  temperature: number; // -100 to 100
  sharpness: number; // 0 to 100
}

export interface FilterConfig {
  id: string;
  intensity: number; // 0 to 100
}

export interface EffectsConfig {
  vignette: number; // 0 to 100
  filmGrain: number; // 0 to 100
  chromaticAberration: number; // 0 to 100
  blur: number; // 0 to 100
  glow: number; // 0 to 100
  cameraShake: number; // 0 to 100
  flash: number; // 0 to 100
  vhs: number; // 0 to 100
}

export interface SpeedNode {
  t: number; // 0 to 1 normalized clip progress
  speed: number; // 0.1 to 10.0
}

export interface SpeedConfig {
  baseSpeed: number; // 0.1 to 10.0
  pitchPreserve: boolean;
  curvePreset: string;
  nodes: SpeedNode[];
}

export interface BgRemovalConfig {
  enabled: boolean;
  backdrop: BackdropMode;
  customBackdropSrc?: string;
  sensitivity: number; // 10 to 80
  feather: number; // 0 to 20
  maskDataUrl?: string; // cached alpha mask PNG data URL
}

export interface TextStyleConfig {
  text: string;
  fontFamily: string;
  fontSize: number; // px relative to 1080p height
  color: string;
  strokeColor: string;
  strokeWidth: number;
  bgColor: string;
  bgOpacity: number;
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  captionStyle: CaptionStylePreset;
  language: 'en' | 'mr';
}

export type ClipKind = 'video' | 'image' | 'audio' | 'text' | 'effect';

export interface MediaAsset {
  id: string;
  name: string;
  kind: 'image' | 'video';
  src: string;
  duration: number; // seconds
  width: number;
  height: number;
  thumbnail: string;
}

export interface AudioTrackAsset {
  id: string;
  title: string;
  artist: string;
  category: Exclude<AudioCategory, 'All'>;
  duration: number;
  bpm: number;
  src?: string; // for uploaded files
  synthStyle?: 'phonk' | 'reels' | 'lofi' | 'cinematic' | 'chai';
  waveform: number[]; // normalized 0..1 peaks
}

export interface TimelineClip {
  id: string;
  trackId: 'video' | 'audio' | 'text' | 'effects';
  kind: ClipKind;
  name: string;
  startTime: number; // timeline start in seconds
  duration: number; // timeline duration in seconds
  trimStart: number; // source offset in seconds
  assetId?: string;
  src?: string;
  transform: TransformConfig;
  colorGrade: ColorGrade;
  filter: FilterConfig;
  effects: EffectsConfig;
  speed: SpeedConfig;
  bgRemoval: BgRemovalConfig;
  textStyle?: TextStyleConfig;
  audioVolume?: number; // 0 to 1
  fadeIn?: number; // seconds
  fadeOut?: number; // seconds
  synthStyle?: AudioTrackAsset['synthStyle'];
  bpm?: number;
  waveform?: number[];
}

export interface ProjectState {
  id: string;
  name: string;
  aspectRatio: AspectRatio;
  showSafeZone: boolean;
  duration: number;
  clips: TimelineClip[];
  mediaAssets: MediaAsset[];
  selectedClipId: string | null;
}

export interface CopilotSuggestion {
  id: string;
  title: string;
  description: string;
  category: 'color' | 'audio' | 'fx' | 'caption';
  actionLabel: string;
  apply: () => void;
}
