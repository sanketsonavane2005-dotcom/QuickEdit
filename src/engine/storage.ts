import type { MediaAsset, ProjectState } from '../types/editor';

const STORAGE_KEY = 'quickedit_project_v2';

export function saveProjectToStorage(state: ProjectState) {
  try {
    // Strip large base64 dataURLs if exceeding quota, keep lightweight settings & clips
    const serializable: ProjectState = {
      ...state,
      mediaAssets: state.mediaAssets.filter((a) => !a.src.startsWith('blob:')),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadProjectFromStorage(): ProjectState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProjectState;
    if (!parsed || !Array.isArray(parsed.clips)) return null;
    // Drop clips with expired blob: URLs from previous sessions
    const validClips = parsed.clips.filter((c) => !c.src || !c.src.startsWith('blob:'));
    const hasVisual = validClips.some((c) => c.kind === 'video' || c.kind === 'image');
    if (!hasVisual) return null;
    return { ...parsed, clips: validClips };
  } catch {
    return null;
  }
}

/**
 * Generates crisp built-in studio sample assets (SVG/Canvas rendered to DataURL)
 * so the user can test BG removal, presets, color grading, and export immediately.
 */
export function createBuiltInSampleAssets(): MediaAsset[] {
  const createPortraitSample = (
    id: string,
    name: string,
    bg1: string,
    bg2: string,
    accent: string,
    label: string
  ): MediaAsset => {
    const c = document.createElement('canvas');
    c.width = 720;
    c.height = 1280;
    const ctx = c.getContext('2d')!;

    // Studio gradient background
    const bg = ctx.createLinearGradient(0, 0, 0, c.height);
    bg.addColorStop(0, bg1);
    bg.addColorStop(1, bg2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);

    // Subtle rim light halo behind subject
    const halo = ctx.createRadialGradient(360, 480, 40, 360, 520, 420);
    halo.addColorStop(0, accent);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, c.width, c.height);

    // Stylized athletic studio silhouette + realistic skin/rim shading for testing presets & BG removal
    ctx.save();
    // Shoulders & torso
    const torsoGrad = ctx.createLinearGradient(200, 460, 520, 1100);
    torsoGrad.addColorStop(0, '#c68b67');
    torsoGrad.addColorStop(0.55, '#9d6443');
    torsoGrad.addColorStop(1, '#4a2c1d');
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.moveTo(185, 1160);
    ctx.lineTo(205, 620);
    ctx.quadraticCurveTo(210, 530, 295, 505);
    ctx.lineTo(425, 505);
    ctx.quadraticCurveTo(510, 530, 515, 620);
    ctx.lineTo(535, 1160);
    ctx.closePath();
    ctx.fill();

    // Neck & Head
    ctx.fillStyle = '#b47855';
    ctx.fillRect(322, 430, 76, 95);
    const headGrad = ctx.createRadialGradient(345, 340, 18, 360, 360, 110);
    headGrad.addColorStop(0, '#d79e79');
    headGrad.addColorStop(0.75, '#a86b49');
    headGrad.addColorStop(1, '#6c3e26');
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(360, 360, 78, 102, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.ellipse(360, 282, 82, 44, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Subtle studio floor shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(360, 1165, 190, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Small corner tag
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.font = '600 20px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 360, 1230);

    const url = c.toDataURL('image/jpeg', 0.9);
    return {
      id,
      name,
      kind: 'image',
      src: url,
      duration: 5,
      width: 720,
      height: 1280,
      thumbnail: url,
    };
  };

  return [
    createPortraitSample(
      'sample-studio-portrait',
      'Studio Portrait.jpg',
      '#27272a',
      '#18181b',
      'rgba(245, 158, 11, 0.25)',
      'SAMPLE • STUDIO PORTRAIT'
    ),
    createPortraitSample(
      'sample-cinematic',
      'Cinematic Reel.jpg',
      '#1c2420',
      '#090d0b',
      'rgba(56, 189, 248, 0.22)',
      'SAMPLE • CINEMATIC'
    ),
  ];
}
