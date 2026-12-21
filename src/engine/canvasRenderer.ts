import type {
  AspectRatio,
  BgRemovalConfig,
  ColorGrade,
  EffectsConfig,
  FilterConfig,
  SpeedNode,
  TimelineClip,
} from '../types/editor';
import { ASPECT_RATIO_DIMS } from '../data/presets';

const imageCache = new Map<string, HTMLImageElement>();
const videoCache = new Map<string, HTMLVideoElement>();
const maskCache = new Map<string, HTMLImageElement>();

export function getCachedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  if (!src) return null;
  let img = imageCache.get(src);
  if (!img) {
    img = new Image();
    img.crossOrigin = 'anonymous';
    if (onLoad) img.onload = onLoad;
    img.src = src;
    imageCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function getCachedMask(dataUrl: string): HTMLImageElement | null {
  if (!dataUrl) return null;
  let img = maskCache.get(dataUrl);
  if (!img) {
    img = new Image();
    img.src = dataUrl;
    maskCache.set(dataUrl, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function getCachedVideo(src: string, onReady?: () => void): HTMLVideoElement | null {
  if (!src) return null;
  let vid = videoCache.get(src);
  if (!vid) {
    vid = document.createElement('video');
    vid.crossOrigin = 'anonymous';
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    if (onReady) {
      vid.onloadeddata = onReady;
      vid.onseeked = onReady;
    }
    vid.src = src;
    videoCache.set(src, vid);
  }
  return vid;
}

export function evaluateSpeedCurve(nodes: SpeedNode[], t: number): number {
  if (!nodes || nodes.length === 0) return 1;
  const clamped = Math.max(0, Math.min(1, t));
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    if (clamped >= a.t && clamped <= b.t) {
      const span = Math.max(0.0001, b.t - a.t);
      const local = (clamped - a.t) / span;
      // Smoothstep interpolation for bezier-like curve feel
      const smooth = local * local * (3 - 2 * local);
      return a.speed + (b.speed - a.speed) * smooth;
    }
  }
  return nodes[nodes.length - 1].speed;
}

export function mapLocalTimeWithSpeed(clip: TimelineClip, localTime: number): number {
  const steps = 16;
  const dt = localTime / steps;
  let sourceOffset = 0;
  for (let i = 0; i < steps; i++) {
    const progress = ((i + 0.5) * dt) / Math.max(0.1, clip.duration);
    const curveSpeed = evaluateSpeedCurve(clip.speed.nodes, progress);
    sourceOffset += dt * clip.speed.baseSpeed * curveSpeed;
  }
  return clip.trimStart + sourceOffset;
}

function buildCssFilter(grade: ColorGrade, filter: FilterConfig, effects: EffectsConfig): string {
  const brightness = 1 + grade.exposure * 0.0055 + (grade.shadows - grade.highlights) * 0.0012;
  const contrast = 1 + grade.contrast * 0.008 + grade.clarity * 0.0035;
  const saturate = Math.max(0, 1 + grade.saturation * 0.01);
  const sepia = grade.temperature > 0 ? grade.temperature * 0.0035 : 0;
  const hueRotate = grade.temperature < 0 ? grade.temperature * 0.22 : 0;
  const blurPx = effects.blur > 0 ? (effects.blur / 100) * 14 : 0;

  let parts = [
    `brightness(${Math.max(0.2, brightness).toFixed(3)})`,
    `contrast(${Math.max(0.2, contrast).toFixed(3)})`,
    `saturate(${saturate.toFixed(3)})`,
  ];
  if (sepia > 0.01) parts.push(`sepia(${sepia.toFixed(3)})`);
  if (Math.abs(hueRotate) > 0.5) parts.push(`hue-rotate(${hueRotate.toFixed(1)}deg)`);
  if (blurPx > 0.1) parts.push(`blur(${blurPx.toFixed(1)}px)`);

  // Apply LUT filter approximations blended by intensity
  const k = filter.intensity / 100;
  if (k > 0.01) {
    switch (filter.id) {
      case 'bw-fine-art':
        parts.push(`grayscale(${k.toFixed(2)})`, `contrast(${(1 + 0.28 * k).toFixed(2)})`);
        break;
      case 'moody-dark':
        parts.push(`brightness(${(1 - 0.14 * k).toFixed(2)})`, `contrast(${(1 + 0.22 * k).toFixed(2)})`, `saturate(${(1 - 0.2 * k).toFixed(2)})`);
        break;
      case 'warm-film':
        parts.push(`sepia(${(0.32 * k).toFixed(2)})`, `saturate(${(1 + 0.25 * k).toFixed(2)})`);
        break;
      case 'cyberpunk':
        parts.push(`hue-rotate(${(-28 * k).toFixed(1)}deg)`, `saturate(${(1 + 0.65 * k).toFixed(2)})`, `contrast(${(1 + 0.2 * k).toFixed(2)})`);
        break;
      case 'teal-orange':
        parts.push(`contrast(${(1 + 0.18 * k).toFixed(2)})`, `saturate(${(1 + 0.22 * k).toFixed(2)})`);
        break;
      case 'golden-hour':
        parts.push(`sepia(${(0.26 * k).toFixed(2)})`, `brightness(${(1 + 0.08 * k).toFixed(2)})`, `saturate(${(1 + 0.3 * k).toFixed(2)})`);
        break;
      case 'fade':
        parts.push(`contrast(${(1 - 0.22 * k).toFixed(2)})`, `brightness(${(1 + 0.1 * k).toFixed(2)})`);
        break;
      case 'crisp-studio':
        parts.push(`contrast(${(1 + 0.16 * k).toFixed(2)})`, `brightness(${(1 + 0.06 * k).toFixed(2)})`);
        break;
    }
  }

  return parts.join(' ');
}

function drawStudioBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bg: BgRemovalConfig,
  isExport: boolean
) {
  if (!bg.enabled || bg.backdrop === 'original') {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (bg.backdrop === 'transparent') {
    if (isExport) {
      ctx.clearRect(0, 0, w, h);
      return;
    }
    // Checkerboard for preview
    const size = Math.max(16, Math.round(w / 32));
    for (let y = 0; y < h; y += size) {
      for (let x = 0; x < w; x += size) {
        const dark = ((x / size + y / size) & 1) === 0;
        ctx.fillStyle = dark ? '#18181b' : '#27272a';
        ctx.fillRect(x, y, size, size);
      }
    }
    return;
  }

  if (bg.backdrop === 'studio-white') {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, w * 0.05, w * 0.5, h * 0.5, w * 0.85);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#e4e4e7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (bg.backdrop === 'matte-black') {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, w * 0.05, w * 0.5, h * 0.5, w * 0.85);
    grad.addColorStop(0, '#18181b');
    grad.addColorStop(1, '#050507');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (bg.backdrop === 'dramatic-red') {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.4, w * 0.05, w * 0.5, h * 0.5, w * 0.85);
    grad.addColorStop(0, '#dc2626');
    grad.addColorStop(0.55, '#7f1d1d');
    grad.addColorStop(1, '#1c0606');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    return;
  }

  if (bg.backdrop === 'custom' && bg.customBackdropSrc) {
    const customImg = getCachedImage(bg.customBackdropSrc);
    if (customImg) {
      const scale = Math.max(w / customImg.naturalWidth, h / customImg.naturalHeight);
      const dw = customImg.naturalWidth * scale;
      const dh = customImg.naturalHeight * scale;
      ctx.drawImage(customImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
      return;
    }
  }

  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, w, h);
}

// Reusable offscreen canvas for BG mask & pixel FX
let fxCanvas: HTMLCanvasElement | null = null;
function getFxCanvas(w: number, h: number): HTMLCanvasElement {
  if (!fxCanvas) fxCanvas = document.createElement('canvas');
  if (fxCanvas.width !== w) fxCanvas.width = w;
  if (fxCanvas.height !== h) fxCanvas.height = h;
  return fxCanvas;
}

export interface RenderOptions {
  aspectRatio: AspectRatio;
  clips: TimelineClip[];
  currentTime: number;
  isPlaying: boolean;
  showSafeZone: boolean;
  isExport?: boolean;
  targetWidth?: number;
  targetHeight?: number;
  onMediaReady?: () => void;
}

export function renderComposition(ctx: CanvasRenderingContext2D, opts: RenderOptions) {
  const dims = ASPECT_RATIO_DIMS[opts.aspectRatio] || ASPECT_RATIO_DIMS['9:16'];
  const w = opts.targetWidth ?? dims.w;
  const h = opts.targetHeight ?? dims.h;

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Active video/image clips
  const activeVisuals = opts.clips.filter(
    (c) =>
      (c.kind === 'image' || c.kind === 'video') &&
      opts.currentTime >= c.startTime &&
      opts.currentTime <= c.startTime + c.duration
  );

  // Active effect clips (from effects track)
  const activeFxClips = opts.clips.filter(
    (c) =>
      c.kind === 'effect' &&
      opts.currentTime >= c.startTime &&
      opts.currentTime <= c.startTime + c.duration
  );

  // Draw backdrop from top visual clip if any
  const primaryVisual = activeVisuals[0];
  if (primaryVisual) {
    drawStudioBackdrop(ctx, w, h, primaryVisual.bgRemoval, Boolean(opts.isExport));
  } else {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, w, h);
  }

  // Merge effects from activeFxClips
  const combinedFx: EffectsConfig = {
    vignette: primaryVisual?.effects.vignette ?? 0,
    filmGrain: primaryVisual?.effects.filmGrain ?? 0,
    chromaticAberration: primaryVisual?.effects.chromaticAberration ?? 0,
    blur: primaryVisual?.effects.blur ?? 0,
    glow: primaryVisual?.effects.glow ?? 0,
    cameraShake: primaryVisual?.effects.cameraShake ?? 0,
    flash: primaryVisual?.effects.flash ?? 0,
    vhs: primaryVisual?.effects.vhs ?? 0,
  };
  for (const fxClip of activeFxClips) {
    (Object.keys(combinedFx) as Array<keyof EffectsConfig>).forEach((k) => {
      combinedFx[k] = Math.min(100, combinedFx[k] + (fxClip.effects[k] || 0));
    });
  }

  // Render each visual clip
  for (const clip of activeVisuals) {
    let sourceEl: HTMLImageElement | HTMLVideoElement | null = null;
    let srcW = 0;
    let srcH = 0;

    if (clip.kind === 'image' && clip.src) {
      const img = getCachedImage(clip.src, opts.onMediaReady);
      if (img) {
        sourceEl = img;
        srcW = img.naturalWidth;
        srcH = img.naturalHeight;
      }
    } else if (clip.kind === 'video' && clip.src) {
      const vid = getCachedVideo(clip.src, opts.onMediaReady);
      if (vid && vid.readyState >= 2) {
        const localTime = opts.currentTime - clip.startTime;
        const targetSrcTime = mapLocalTimeWithSpeed(clip, localTime);
        const clampedSrcTime = vid.duration ? targetSrcTime % vid.duration : targetSrcTime;
        if (Math.abs(vid.currentTime - clampedSrcTime) > 0.08) {
          vid.currentTime = clampedSrcTime;
        }
        sourceEl = vid;
        srcW = vid.videoWidth;
        srcH = vid.videoHeight;
      }
    }

    if (!sourceEl || srcW === 0 || srcH === 0) continue;

    // Fit cover/contain base scale
    const baseScale = Math.min(w / srcW, h / srcH);
    const drawW = srcW * baseScale * clip.transform.scale;
    const drawH = srcH * baseScale * clip.transform.scale;

    // Camera shake offset
    const shakeAmt = (combinedFx.cameraShake / 100) * (w * 0.025);
    const shakeX = shakeAmt > 0 ? Math.sin(opts.currentTime * 37) * shakeAmt : 0;
    const shakeY = shakeAmt > 0 ? Math.cos(opts.currentTime * 43) * shakeAmt : 0;

    const cx = w / 2 + (clip.transform.x / 100) * w + shakeX;
    const cy = h / 2 + (clip.transform.y / 100) * h + shakeY;

    const cssFilter = buildCssFilter(clip.colorGrade, clip.filter, combinedFx);

    // If background removal mask is active, composite onto offscreen canvas first
    const maskImg =
      clip.bgRemoval.enabled && clip.bgRemoval.maskDataUrl
        ? getCachedMask(clip.bgRemoval.maskDataUrl)
        : null;

    ctx.save();
    ctx.globalAlpha = clip.transform.opacity;
    ctx.translate(cx, cy);
    ctx.rotate((clip.transform.rotation * Math.PI) / 180);

    if (maskImg) {
      const off = getFxCanvas(Math.max(1, Math.round(drawW)), Math.max(1, Math.round(drawH)));
      const oCtx = off.getContext('2d')!;
      oCtx.clearRect(0, 0, off.width, off.height);
      oCtx.save();
      oCtx.filter = cssFilter;
      oCtx.drawImage(sourceEl, 0, 0, off.width, off.height);
      oCtx.filter = 'none';
      oCtx.globalCompositeOperation = 'destination-in';
      oCtx.drawImage(maskImg, 0, 0, off.width, off.height);
      oCtx.restore();
      ctx.drawImage(off, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      ctx.filter = cssFilter;
      ctx.drawImage(sourceEl, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.filter = 'none';
    }

    // Subtle Glow overlay
    if (combinedFx.glow > 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = (combinedFx.glow / 100) * 0.35;
      ctx.filter = `blur(${Math.round((w / 1080) * 18)}px) brightness(1.3)`;
      ctx.drawImage(sourceEl, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    // Chromatic Aberration (RGB split edge)
    if (combinedFx.chromaticAberration > 2) {
      const shift = (combinedFx.chromaticAberration / 100) * (w * 0.012);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.28;
      ctx.drawImage(sourceEl, -drawW / 2 - shift, -drawH / 2, drawW, drawH);
      ctx.drawImage(sourceEl, -drawW / 2 + shift, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    ctx.restore();
  }

  // Post-processing frame FX: Teal & Orange tint, VHS scanlines, Vignette, Film Grain, Flash
  if (primaryVisual?.filter.id === 'teal-orange' && primaryVisual.filter.intensity > 0) {
    const k = (primaryVisual.filter.intensity / 100) * 0.16;
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, `rgba(13, 148, 136, ${k})`);
    grad.addColorStop(1, `rgba(234, 88, 12, ${k})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  if (combinedFx.vhs > 2) {
    const alpha = (combinedFx.vhs / 100) * 0.25;
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.35})`;
    const step = Math.max(4, Math.round(h / 140));
    const offset = Math.floor((opts.currentTime * 60) % step);
    for (let y = offset; y < h; y += step * 2) {
      ctx.fillRect(0, y, w, 1);
    }
    ctx.restore();
  }

  if (combinedFx.vignette > 1) {
    const strength = (combinedFx.vignette / 100) * 0.82;
    const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, Math.max(w, h) * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${strength.toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  if (combinedFx.filmGrain > 2) {
    const density = Math.floor((combinedFx.filmGrain / 100) * 2600);
    ctx.save();
    for (let i = 0; i < density; i++) {
      const gx = Math.random() * w;
      const gy = Math.random() * h;
      const bright = Math.random() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${bright},${bright},${bright},0.09)`;
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.restore();
  }

  if (combinedFx.flash > 2) {
    const pulse = Math.max(0, Math.sin(opts.currentTime * 14));
    if (pulse > 0.4) {
      ctx.fillStyle = `rgba(255,255,255,${((combinedFx.flash / 100) * 0.45 * pulse).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Render Text & Animated Captions
  const activeTexts = opts.clips.filter(
    (c) =>
      c.kind === 'text' &&
      c.textStyle &&
      opts.currentTime >= c.startTime &&
      opts.currentTime <= c.startTime + c.duration
  );

  for (const tClip of activeTexts) {
    const ts = tClip.textStyle!;
    const localTime = opts.currentTime - tClip.startTime;
    const progress = Math.max(0, Math.min(1, localTime / Math.max(0.1, tClip.duration)));
    const scaleFactor = w / 1080;

    let animScale = 1;
    if (ts.captionStyle === 'pop') {
      const enter = Math.min(1, localTime / 0.16);
      animScale = 0.7 + 0.35 * Math.sin((enter * Math.PI) / 1.5);
    }

    const fontSize = Math.round(ts.fontSize * scaleFactor * clipScale(tClip));
    const tx = w / 2 + (tClip.transform.x / 100) * w;
    const ty = h / 2 + (tClip.transform.y / 100) * h;

    ctx.save();
    ctx.globalAlpha = tClip.transform.opacity;
    ctx.translate(tx, ty);
    ctx.rotate((tClip.transform.rotation * Math.PI) / 180);
    ctx.scale(animScale, animScale);

    const weight = ts.bold ? '700' : '500';
    const italic = ts.italic ? 'italic ' : '';
    ctx.font = `${italic}${weight} ${fontSize}px ${ts.fontFamily}`;
    ctx.textAlign = ts.align;
    ctx.textBaseline = 'middle';

    const words = ts.text.split(/\s+/).filter(Boolean);
    const activeWordIdx = Math.min(words.length - 1, Math.floor(progress * words.length));

    // Word-wrap text within 84% of canvas width so it never overflows
    const maxLineW = w * 0.84;
    const lines: string[] = [];
    let currentLine = '';
    for (const word of words) {
      const test = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(test).width > maxLineW && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);

    const lineHeight = fontSize * 1.28;
    const maxMeasuredW = Math.max(...lines.map((ln) => ctx.measureText(ln).width), 10);

    // Background pill if enabled
    const padX = fontSize * 0.45;
    const padY = fontSize * 0.32;
    const boxW = maxMeasuredW + padX * 2;
    const boxH = lines.length * lineHeight + padY;
    const boxX = ts.align === 'center' ? -boxW / 2 : ts.align === 'left' ? -padX : -boxW + padX;

    if (ts.bgOpacity > 0.02) {
      ctx.save();
      ctx.globalAlpha *= ts.bgOpacity;
      ctx.fillStyle = ts.bgColor;
      roundRect(ctx, boxX, -boxH / 2, boxW, boxH, fontSize * 0.25);
      ctx.fill();
      ctx.restore();
    }

    const startY = -((lines.length - 1) * lineHeight) / 2;

    if (ts.captionStyle === 'karaoke' && words.length > 1) {
      let globalWordCounter = 0;
      ctx.textAlign = 'left';
      lines.forEach((line, li) => {
        const lineWords = line.split(' ');
        const lineW = ctx.measureText(line).width;
        let cursorX = ts.align === 'center' ? -lineW / 2 : ts.align === 'left' ? 0 : -lineW;
        const ly = startY + li * lineHeight;
        for (let wi = 0; wi < lineWords.length; wi++) {
          const wordStr = lineWords[wi] + (wi < lineWords.length - 1 ? ' ' : '');
          const isCurrent = globalWordCounter === activeWordIdx;
          if (ts.strokeWidth > 0) {
            ctx.lineWidth = ts.strokeWidth * scaleFactor * 2;
            ctx.strokeStyle = ts.strokeColor;
            ctx.strokeText(wordStr, cursorX, ly);
          }
          ctx.fillStyle = isCurrent ? '#F59E0B' : ts.color;
          ctx.fillText(wordStr, cursorX, ly);
          cursorX += ctx.measureText(wordStr).width;
          globalWordCounter++;
        }
      });
    } else {
      const strokeW =
        ts.captionStyle === 'bold-outline'
          ? Math.max(ts.strokeWidth, 6) * scaleFactor * 2
          : ts.strokeWidth * scaleFactor * 2;

      lines.forEach((line, li) => {
        const ly = startY + li * lineHeight;
        if (strokeW > 0 && ts.captionStyle !== 'minimal') {
          ctx.lineJoin = 'round';
          ctx.lineWidth = strokeW;
          ctx.strokeStyle = ts.strokeColor;
          ctx.strokeText(line, 0, ly);
        }
        ctx.fillStyle = ts.color;
        ctx.fillText(line, 0, ly);
      });
    }

    ctx.restore();
  }

  // Instagram Reels Safe-Zone Overlay (NEVER included in exports)
  if (opts.showSafeZone && !opts.isExport) {
    drawReelsSafeZoneOverlay(ctx, w, h);
  }

  ctx.restore();
}

function clipScale(c: TimelineClip): number {
  return c.transform?.scale ?? 1;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawReelsSafeZoneOverlay(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  // Top status/header zone (14%)
  const topH = h * 0.14;
  // Bottom caption & audio bar zone (28%)
  const botH = h * 0.28;
  // Right side Reels action buttons (16% width)
  const rightW = w * 0.16;

  ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
  ctx.fillRect(0, 0, w, topH);
  ctx.fillRect(0, h - botH, w, botH);
  ctx.fillRect(w - rightW, topH, rightW, h - topH - botH);

  // Dashed safe area border
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
  ctx.lineWidth = Math.max(2, w / 420);
  ctx.setLineDash([10, 8]);
  ctx.strokeRect(w * 0.04, topH, w - rightW - w * 0.04, h - topH - botH);
  ctx.setLineDash([]);

  // Labels & mock UI icons
  const labelSize = Math.max(18, Math.round(w * 0.024));
  ctx.font = `600 ${labelSize}px Inter, sans-serif`;
  ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
  ctx.textAlign = 'center';
  ctx.fillText('REELS SAFE ZONE (TEXT & SUBJECT INSIDE)', w * 0.44, topH + labelSize * 1.6);

  // Right-side Reels button indicators (Like, Comment, Share, More)
  const btnX = w - rightW * 0.5;
  const iconR = w * 0.028;
  const startY = h * 0.46;
  const gap = h * 0.08;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(btnX, startY + i * gap, iconR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Bottom-left Profile & Caption placeholder
  ctx.beginPath();
  ctx.arc(w * 0.09, h - botH + h * 0.06, w * 0.032, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.fillText('@username • Reels Caption Area', w * 0.14, h - botH + h * 0.068);
  ctx.restore();
}
