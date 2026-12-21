import type { AspectRatio, TimelineClip } from '../types/editor';

export interface CanvasMetrics {
  avgBrightness: number; // 0..255
  contrastSpread: number; // std dev 0..100
  avgSaturation: number; // 0..1
  warmthBias: number; // -1..1
}

export function analyzeCanvasFrame(canvas: HTMLCanvasElement | null): CanvasMetrics {
  if (!canvas || canvas.width === 0 || canvas.height === 0) {
    return { avgBrightness: 110, contrastSpread: 42, avgSaturation: 0.35, warmthBias: 0.05 };
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { avgBrightness: 110, contrastSpread: 42, avgSaturation: 0.35, warmthBias: 0.05 };
  }

  const sw = Math.min(48, canvas.width);
  const sh = Math.min(48, canvas.height);
  const off = document.createElement('canvas');
  off.width = sw;
  off.height = sh;
  const oCtx = off.getContext('2d', { willReadFrequently: true })!;
  oCtx.drawImage(canvas, 0, 0, sw, sh);
  const data = oCtx.getImageData(0, 0, sw, sh).data;

  let lumSum = 0;
  let lumSqSum = 0;
  let satSum = 0;
  let warmSum = 0;
  const count = sw * sh;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    lumSum += lum;
    lumSqSum += lum * lum;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    satSum += max === 0 ? 0 : (max - min) / max;
    warmSum += (r - b) / 255;
  }

  const avgBrightness = lumSum / count;
  const variance = Math.max(0, lumSqSum / count - avgBrightness * avgBrightness);
  const contrastSpread = Math.sqrt(variance);
  return {
    avgBrightness,
    contrastSpread,
    avgSaturation: satSum / count,
    warmthBias: warmSum / count,
  };
}

export type AiActionId =
  | 'bw-studio'
  | 'sharp-clarity'
  | 'lift-exposure'
  | 'add-grain'
  | 'sync-beat'
  | 'add-marathi-hook'
  | 'add-en-hook'
  | 'reels-ratio'
  | 'speed-montage'
  | 'warm-cinematic'
  | 'auto-bg-matte';

export interface RawSuggestion {
  id: string;
  title: string;
  description: string;
  category: 'color' | 'audio' | 'fx' | 'caption';
  actionId: AiActionId;
}

export function buildCopilotSuggestions(
  metrics: CanvasMetrics,
  aspectRatio: AspectRatio,
  clips: TimelineClip[]
): RawSuggestion[] {
  const suggestions: RawSuggestion[] = [];
  const hasAudio = clips.some((c) => c.kind === 'audio');
  const hasText = clips.some((c) => c.kind === 'text');
  const primary = clips.find((c) => c.kind === 'image' || c.kind === 'video');

  if (metrics.contrastSpread < 46 || (primary && primary.colorGrade.clarity < 25)) {
    suggestions.push({
      id: 'sug-clarity',
      title: 'Boost contrast & clarity',
      description: `Contrast spread is ${Math.round(metrics.contrastSpread)}%. Enhance midtones for sharper detail.`,
      category: 'color',
      actionId: 'sharp-clarity',
    });
  }

  if (metrics.avgBrightness < 85) {
    suggestions.push({
      id: 'sug-exposure',
      title: 'Lift shadows & exposure',
      description: `Luminance is low (${Math.round(metrics.avgBrightness)}/255). Recover shadow detail cleanly.`,
      category: 'color',
      actionId: 'lift-exposure',
    });
  }

  suggestions.push({
    id: 'sug-bw',
    title: 'B&W Fine-Art Studio look',
    description: 'High-contrast monochrome grade with deep blacks and crisp highlights.',
    category: 'color',
    actionId: 'bw-studio',
  });

  if (!hasAudio) {
    suggestions.push({
      id: 'sug-beat',
      title: 'Sync cut to 132 BPM beat',
      description: 'Add Phonk / Bass track with beat markers on the timeline.',
      category: 'audio',
      actionId: 'sync-beat',
    });
  }

  if (!primary || primary.effects.filmGrain < 10) {
    suggestions.push({
      id: 'sug-grain',
      title: 'Add 35mm film grain',
      description: 'Organic analog texture (16% grain + 25% vignette).',
      category: 'fx',
      actionId: 'add-grain',
    });
  }

  if (!hasText) {
    suggestions.push({
      id: 'sug-mr-caption',
      title: 'Add मराठी Reel hook',
      description: 'Insert "शिस्त आणि मेहनत" animated caption.',
      category: 'caption',
      actionId: 'add-marathi-hook',
    });
  }

  if (aspectRatio !== '9:16') {
    suggestions.push({
      id: 'sug-reels',
      title: 'Switch to 9:16 Reels',
      description: 'Optimize framing for vertical Reels with Safe-Zone guides.',
      category: 'fx',
      actionId: 'reels-ratio',
    });
  }

  return suggestions.slice(0, 5);
}

export interface AiCommandPlan {
  summary: string;
  actions: AiActionId[];
}

/**
 * Local AI Command Parser (supports English & Roman/Devanagari Marathi prompts)
 */
export function parseAiCommand(
  prompt: string,
  metrics: CanvasMetrics,
  clips: TimelineClip[]
): AiCommandPlan {
  const q = prompt.toLowerCase().trim();
  const actions: AiActionId[] = [];
  const appliedNotes: string[] = [];

  if (/b&w|black|white|mono|monochrome/.test(q)) {
    actions.push('bw-studio');
    appliedNotes.push('B&W Studio look');
  } else if (/warm|cinematic|film|golden|moody|dark/.test(q)) {
    actions.push('warm-cinematic');
    appliedNotes.push('Warm Cinematic grade');
  } else if (/bright|light|exposure|ujaad|ujed|clear|sharp|hd/.test(q)) {
    if (metrics.avgBrightness < 110) actions.push('lift-exposure');
    actions.push('sharp-clarity');
    appliedNotes.push('Brightness & Sharp Clarity');
  }

  if (/grain|retro|vintage|vhs|film/.test(q)) {
    actions.push('add-grain');
    appliedNotes.push('35mm Film Grain');
  }

  if (/speed|fast|slow|ramp|montage|sync/.test(q)) {
    actions.push('speed-montage');
    appliedNotes.push('Montage Speed Curve');
  }

  if (/music|song|beat|audio|sound|gaana|gana/.test(q)) {
    actions.push('sync-beat');
    appliedNotes.push('Beat Audio Track');
  }

  if (/marathi|मराठी|caption|text|subtitle|hook/.test(q)) {
    if (/english|en\b/.test(q) && !/marathi|मराठी/.test(q)) {
      actions.push('add-en-hook');
      appliedNotes.push('English Hook Caption');
    } else {
      actions.push('add-marathi-hook');
      appliedNotes.push('Marathi Hook Caption');
    }
  }

  if (/bg|background|remove|cutout|studio/.test(q)) {
    actions.push('auto-bg-matte');
    appliedNotes.push('AI Background Cutout');
  }

  if (/reel|reels|insta|9:16|vertical/.test(q)) {
    actions.push('reels-ratio');
    appliedNotes.push('9:16 Reels Safe-Zone');
  }

  // Fallback smart auto-edit if prompt is general like "auto edit", "make it cool", "edit kar"
  if (actions.length === 0) {
    return buildMagicAutoEditPlan(metrics, clips);
  }

  return {
    summary: `AI applied: ${appliedNotes.join(' + ')}`,
    actions,
  };
}

export function buildMagicAutoEditPlan(
  metrics: CanvasMetrics,
  clips: TimelineClip[]
): AiCommandPlan {
  const actions: AiActionId[] = [];
  const notes: string[] = [];

  if (metrics.avgBrightness < 95) {
    actions.push('lift-exposure');
    notes.push('Exposure Boost');
  }
  actions.push('sharp-clarity', 'add-grain', 'speed-montage');
  notes.push('Sharp Clarity', 'Film Grain', 'Montage Speed');

  if (!clips.some((c) => c.kind === 'audio')) {
    actions.push('sync-beat');
    notes.push('132 BPM Beat');
  }
  if (!clips.some((c) => c.kind === 'text')) {
    actions.push('add-marathi-hook');
    notes.push('Marathi Caption');
  }

  return {
    summary: `AI Magic Reel: ${notes.join(' • ')}`,
    actions,
  };
}
