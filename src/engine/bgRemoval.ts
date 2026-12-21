/**
 * Client-side Subject Segmentation & Studio Backdrop Engine
 * Preserves natural skin texture, facial structure, and original proportions.
 * Uses border-seeded perceptual color distance + skin-tone protection + edge-aware feathering,
 * plus interactive manual brush mask refinement.
 */

export async function generateSubjectMask(
  sourceCanvas: HTMLCanvasElement,
  sensitivity = 36,
  feather = 6
): Promise<string> {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  const img = ctx.getImageData(0, 0, w, h);
  const data = img.data;

  // Sample border pixels (top, left, right) to estimate backdrop color(s)
  const samples: Array<[number, number, number]> = [];
  const stepX = Math.max(1, Math.floor(w / 24));
  const stepY = Math.max(1, Math.floor(h / 24));

  for (let x = 0; x < w; x += stepX) {
    const idxTop = (2 * w + x) * 4;
    samples.push([data[idxTop], data[idxTop + 1], data[idxTop + 2]]);
  }
  for (let y = 0; y < Math.floor(h * 0.8); y += stepY) {
    const idxL = (y * w + 2) * 4;
    const idxR = (y * w + (w - 3)) * 4;
    samples.push([data[idxL], data[idxL + 1], data[idxL + 2]]);
    samples.push([data[idxR], data[idxR + 1], data[idxR + 2]]);
  }

  // Build alpha map
  const alpha = new Float32Array(w * h);
  const cx = w * 0.5;
  const cy = h * 0.52;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = i * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];

      // Minimum perceptual distance to sampled background colors
      let minDist = 9999;
      for (let s = 0; s < samples.length; s++) {
        const dr = r - samples[s][0];
        const dg = g - samples[s][1];
        const db = b - samples[s][2];
        const d = Math.sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114);
        if (d < minDist) minDist = d;
      }

      // Skin-tone protection heuristic (preserves natural skin & facial structure)
      const isSkinTone =
        r > 75 &&
        g > 40 &&
        b > 20 &&
        r > g &&
        r > b &&
        Math.abs(r - g) > 12 &&
        r - b > 18;

      // Center-weighted subject prior (soft elliptical bias toward center)
      const nx = (x - cx) / (w * 0.44);
      const ny = (y - cy) / (h * 0.48);
      const radial = Math.sqrt(nx * nx + ny * ny);
      const centerBonus = radial < 0.85 ? (0.85 - radial) * 14 : 0;
      const effectiveDist = minDist + centerBonus + (isSkinTone ? 16 : 0);

      const low = sensitivity * 0.65;
      const high = sensitivity * 1.45 + feather;

      if (effectiveDist <= low) {
        alpha[i] = 0;
      } else if (effectiveDist >= high) {
        alpha[i] = 1;
      } else {
        alpha[i] = (effectiveDist - low) / (high - low);
      }
    }
  }

  // Write mask to an offscreen canvas (white RGB, alpha = foreground)
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;
  const mCtx = maskCanvas.getContext('2d')!;
  const mImg = mCtx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    mImg.data[p] = 255;
    mImg.data[p + 1] = 255;
    mImg.data[p + 2] = 255;
    mImg.data[p + 3] = Math.round(alpha[i] * 255);
  }
  mCtx.putImageData(mImg, 0, 0);
  return maskCanvas.toDataURL('image/png');
}

/**
 * Paint onto an existing mask dataURL for manual brush refinement (erase or restore)
 */
export async function paintMaskStroke(
  maskDataUrl: string,
  width: number,
  height: number,
  normX: number,
  normY: number,
  brushRadiusPx: number,
  mode: 'erase' | 'restore'
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  if (maskDataUrl) {
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, width, height);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = maskDataUrl;
    });
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }

  const x = normX * width;
  const y = normY * height;

  ctx.save();
  ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
  const grad = ctx.createRadialGradient(x, y, brushRadiusPx * 0.35, x, y, brushRadiusPx);
  if (mode === 'erase') {
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, brushRadiusPx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return canvas.toDataURL('image/png');
}
