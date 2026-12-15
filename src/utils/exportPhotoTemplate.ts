import {
  PhotoTemplateDefinition,
  PhotoSlotData,
  TextSlotData,
  TEMPLATE_THEMES,
  TemplateThemeId,
  FONT_PAIRINGS,
  FontPairing,
  PHOTO_FILTERS,
  FocalPosition,
} from '../data/photoTemplates';

export interface TemplateRenderOptions {
  template: PhotoTemplateDefinition;
  photos: PhotoSlotData[];
  texts: TextSlotData[];
  themeId: TemplateThemeId;
  fontId: FontPairing;
  padding: number;
  radius: number;
  textScale: 'compact' | 'balanced' | 'statement';
  textAlign: 'left' | 'center' | 'right';
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function getFocalAnchor(pos: FocalPosition): { ax: number; ay: number } {
  switch (pos) {
    case 'top': return { ax: 0.5, ay: 0.15 };
    case 'bottom': return { ax: 0.5, ay: 0.85 };
    case 'left': return { ax: 0.15, ay: 0.5 };
    case 'right': return { ax: 0.85, ay: 0.5 };
    default: return { ax: 0.5, ay: 0.5 };
  }
}

function drawCoverPhoto(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  slot: PhotoSlotData,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fallbackBg: string
) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  if (!img) {
    ctx.fillStyle = fallbackBg;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    return;
  }

  ctx.filter = PHOTO_FILTERS[slot.filter]?.css || 'none';

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;

  if (imgRatio > boxRatio) {
    drawH = h * slot.zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = w * slot.zoom;
    drawH = drawW / imgRatio;
  }

  const { ax, ay } = getFocalAnchor(slot.position);
  const dx = x - (drawW - w) * ax;
  const dy = y - (drawH - h) * ay;

  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  align: 'left' | 'center' | 'right'
): number {
  const lines = wrapLines(ctx, text, maxWidth);
  ctx.textAlign = align;
  let cursorY = y;
  for (const line of lines) {
    ctx.fillText(line, x, cursorY);
    cursorY += lineHeight;
  }
  return cursorY;
}

export async function exportPhotoTemplateAsPng(options: TemplateRenderOptions): Promise<string> {
  const { template, photos, texts, themeId, fontId, padding, radius, textScale, textAlign } = options;
  const theme = TEMPLATE_THEMES[themeId];
  const fonts = FONT_PAIRINGS[fontId];

  const canvas = document.createElement('canvas');
  canvas.width = template.width;
  canvas.height = template.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const W = template.width;
  const H = template.height;
  const pad = padding * 2; // Scale preview padding cleanly to high-res output
  const rad = radius * 2;
  const scaleMult = textScale === 'compact' ? 0.86 : textScale === 'statement' ? 1.15 : 1.0;

  // Load all images concurrently
  const loadedImages = await Promise.all(
    photos.map(async (slot) => {
      try {
        return await loadImage(slot.src);
      } catch {
        return null;
      }
    })
  );

  const getText = (role: TextSlotData['role']) => texts.find((t) => t.role === role)?.value || '';
  const alignX = (boxX: number, boxW: number) =>
    textAlign === 'center' ? boxX + boxW / 2 : textAlign === 'right' ? boxX + boxW : boxX;

  // Fill canvas background
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'top';

  if (template.layout === 'editorial_square') {
    drawCoverPhoto(ctx, loadedImages[0], photos[0], pad, pad, W - pad * 2, H - pad * 2, rad, theme.surface);
    // Measured scrim for legibility
    ctx.save();
    roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, rad);
    ctx.clip();
    const scrim = ctx.createLinearGradient(0, H * 0.35, 0, H);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(0.5, 'rgba(0,0,0,0.48)');
    scrim.addColorStop(1, 'rgba(0,0,0,0.88)');
    ctx.fillStyle = scrim;
    ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);
    ctx.restore();

    const tx = pad + 72;
    const tw = W - (pad + 72) * 2;
    const ax = alignX(tx, tw);

    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = `600 ${Math.round(24 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('kicker'), ax, H - pad - 340, tw, 34, textAlign);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(62 * scaleMult)}px ${fonts.headingFamily}`;
    const afterHeadline = drawWrappedText(ctx, getText('headline'), ax, H - pad - 290, tw, Math.round(72 * scaleMult), textAlign);

    ctx.fillStyle = 'rgba(255,255,255,0.84)';
    ctx.font = `400 ${Math.round(28 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('subtitle'), ax, afterHeadline + 16, tw, Math.round(38 * scaleMult), textAlign);

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = `500 ${Math.round(22 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('footer'), ax, H - pad - 68, tw, 28, textAlign);
  } else if (template.layout === 'product_portrait') {
    const imgH = Math.round((H - pad * 2) * 0.62);
    drawCoverPhoto(ctx, loadedImages[0], photos[0], pad, pad, W - pad * 2, imgH, rad, theme.surface);

    const tx = pad + 18;
    const tw = W - (pad + 18) * 2;
    const ax = alignX(tx, tw);
    const contentTop = pad + imgH + 46;

    ctx.fillStyle = theme.accent;
    ctx.font = `600 ${Math.round(24 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('kicker'), ax, contentTop, tw, 32, textAlign);

    ctx.fillStyle = theme.text;
    ctx.font = `700 ${Math.round(58 * scaleMult)}px ${fonts.headingFamily}`;
    const afterH = drawWrappedText(ctx, getText('headline'), ax, contentTop + 44, tw, Math.round(68 * scaleMult), textAlign);

    ctx.fillStyle = theme.muted;
    ctx.font = `400 ${Math.round(28 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('subtitle'), ax, afterH + 18, tw, Math.round(40 * scaleMult), textAlign);

    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, H - pad - 62);
    ctx.lineTo(tx + tw, H - pad - 62);
    ctx.stroke();

    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(22 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('footer'), ax, H - pad - 42, tw, 28, textAlign);
  } else if (template.layout === 'story_vertical') {
    drawCoverPhoto(ctx, loadedImages[0], photos[0], pad, pad, W - pad * 2, H - pad * 2, rad, theme.surface);
    ctx.save();
    roundRectPath(ctx, pad, pad, W - pad * 2, H - pad * 2, rad);
    ctx.clip();
    const topScrim = ctx.createLinearGradient(0, 0, 0, H * 0.25);
    topScrim.addColorStop(0, 'rgba(0,0,0,0.62)');
    topScrim.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(pad, pad, W - pad * 2, H * 0.25);

    const botScrim = ctx.createLinearGradient(0, H * 0.5, 0, H);
    botScrim.addColorStop(0, 'rgba(0,0,0,0)');
    botScrim.addColorStop(0.55, 'rgba(0,0,0,0.6)');
    botScrim.addColorStop(1, 'rgba(0,0,0,0.92)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(pad, H * 0.5, W - pad * 2, H * 0.5);
    ctx.restore();

    const tx = pad + 72;
    const tw = W - (pad + 72) * 2;
    const ax = alignX(tx, tw);

    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `600 ${Math.round(26 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('kicker'), ax, pad + 88, tw, 36, textAlign);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(78 * scaleMult)}px ${fonts.headingFamily}`;
    const afterH = drawWrappedText(ctx, getText('headline'), ax, H - pad - 480, tw, Math.round(88 * scaleMult), textAlign);

    ctx.fillStyle = 'rgba(255,255,255,0.84)';
    ctx.font = `400 ${Math.round(32 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('subtitle'), ax, afterH + 24, tw, Math.round(44 * scaleMult), textAlign);

    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = `500 ${Math.round(24 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('footer'), ax, H - pad - 96, tw, 32, textAlign);
  } else if (template.layout === 'split_landscape') {
    const gap = 48;
    const innerW = W - pad * 2;
    const innerH = H - pad * 2;
    const imgW = Math.round(innerW * 0.48);
    drawCoverPhoto(ctx, loadedImages[0], photos[0], pad, pad, imgW, innerH, rad, theme.surface);

    const tx = pad + imgW + gap;
    const tw = innerW - imgW - gap - 16;
    const ax = alignX(tx, tw);

    ctx.fillStyle = theme.accent;
    ctx.font = `600 ${Math.round(24 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('kicker'), ax, pad + 70, tw, 32, textAlign);

    ctx.fillStyle = theme.text;
    ctx.font = `700 ${Math.round(62 * scaleMult)}px ${fonts.headingFamily}`;
    const afterH = drawWrappedText(ctx, getText('headline'), ax, pad + 140, tw, Math.round(76 * scaleMult), textAlign);

    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(28 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('subtitle'), ax, afterH + 34, tw, Math.round(40 * scaleMult), textAlign);

    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(22 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('footer'), ax, H - pad - 64, tw, 30, textAlign);
  } else if (template.layout === 'collage_triptych') {
    const gap = 22;
    const footerH = 190;
    const gridH = H - pad * 2 - footerH;
    const innerW = W - pad * 2;
    const leftW = Math.round((innerW - gap) * 0.56);
    const rightW = innerW - gap - leftW;
    const rightCellH = Math.round((gridH - gap) / 2);

    drawCoverPhoto(ctx, loadedImages[0], photos[0], pad, pad, leftW, gridH, rad, theme.surface);
    drawCoverPhoto(ctx, loadedImages[1], photos[1], pad + leftW + gap, pad, rightW, rightCellH, rad, theme.surface);
    drawCoverPhoto(ctx, loadedImages[2], photos[2], pad + leftW + gap, pad + rightCellH + gap, rightW, gridH - rightCellH - gap, rad, theme.surface);

    const tx = pad;
    const tw = innerW;
    const ax = alignX(tx, tw);
    const topY = pad + gridH + 36;

    ctx.fillStyle = theme.accent;
    ctx.font = `600 ${Math.round(22 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('kicker'), ax, topY, tw, 28, textAlign);

    ctx.fillStyle = theme.text;
    ctx.font = `700 ${Math.round(52 * scaleMult)}px ${fonts.headingFamily}`;
    drawWrappedText(ctx, getText('headline'), ax, topY + 34, tw, 60, textAlign);

    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(22 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('footer'), ax, topY + 108, tw, 28, textAlign);
  } else if (template.layout === 'collage_grid_2x2') {
    const gap = 22;
    const footerH = 150;
    const gridH = H - pad * 2 - footerH;
    const innerW = W - pad * 2;
    const cellW = Math.round((innerW - gap) / 2);
    const cellH = Math.round((gridH - gap) / 2);

    drawCoverPhoto(ctx, loadedImages[0], photos[0], pad, pad, cellW, cellH, rad, theme.surface);
    drawCoverPhoto(ctx, loadedImages[1], photos[1], pad + cellW + gap, pad, cellW, cellH, rad, theme.surface);
    drawCoverPhoto(ctx, loadedImages[2], photos[2], pad, pad + cellH + gap, cellW, cellH, rad, theme.surface);
    drawCoverPhoto(ctx, loadedImages[3], photos[3], pad + cellW + gap, pad + cellH + gap, cellW, cellH, rad, theme.surface);

    const ax = alignX(pad, innerW);
    const topY = pad + gridH + 32;
    ctx.fillStyle = theme.text;
    ctx.font = `700 ${Math.round(46 * scaleMult)}px ${fonts.headingFamily}`;
    drawWrappedText(ctx, getText('headline'), ax, topY, innerW, 54, textAlign);

    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(22 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('footer'), ax, topY + 62, innerW, 28, textAlign);
  } else if (template.layout === 'collage_bento') {
    const gap = 22;
    const headerH = 140;
    const innerW = W - pad * 2;
    const gridY = pad + headerH;
    const gridH = H - pad * 2 - headerH;
    const leftW = Math.round((innerW - gap) * 0.62);
    const rightW = innerW - gap - leftW;
    const rightH = Math.round((gridH - gap) / 2);

    const ax = alignX(pad, innerW);
    ctx.fillStyle = theme.accent;
    ctx.font = `600 ${Math.round(22 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('kicker'), ax, pad, innerW, 28, textAlign);

    ctx.fillStyle = theme.text;
    ctx.font = `700 ${Math.round(56 * scaleMult)}px ${fonts.headingFamily}`;
    drawWrappedText(ctx, getText('headline'), ax, pad + 32, innerW, 64, textAlign);

    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(20 * scaleMult)}px ${fonts.bodyFamily}`;
    ctx.textAlign = 'right';
    ctx.fillText(getText('footer'), pad + innerW, pad + 64);

    drawCoverPhoto(ctx, loadedImages[0], photos[0], pad, gridY, leftW, gridH, rad, theme.surface);
    drawCoverPhoto(ctx, loadedImages[1], photos[1], pad + leftW + gap, gridY, rightW, rightH, rad, theme.surface);
    drawCoverPhoto(ctx, loadedImages[2], photos[2], pad + leftW + gap, gridY + rightH + gap, rightW, gridH - rightH - gap, rad, theme.surface);
  } else if (template.layout === 'collage_filmstrip') {
    const gap = 24;
    const headerH = 150;
    const footerH = 88;
    const innerW = W - pad * 2;
    const framesAreaH = H - pad * 2 - headerH - footerH;
    const frameH = Math.round((framesAreaH - gap * 2) / 3);
    const ax = alignX(pad, innerW);

    ctx.fillStyle = theme.accent;
    ctx.font = `600 ${Math.round(22 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('kicker'), ax, pad + 8, innerW, 30, textAlign);

    ctx.fillStyle = theme.text;
    ctx.font = `700 ${Math.round(56 * scaleMult)}px ${fonts.headingFamily}`;
    drawWrappedText(ctx, getText('headline'), ax, pad + 44, innerW, 64, textAlign);

    for (let i = 0; i < 3; i++) {
      const fy = pad + headerH + i * (frameH + gap);
      drawCoverPhoto(ctx, loadedImages[i], photos[i], pad, fy, innerW, frameH, rad, theme.surface);
    }

    ctx.fillStyle = theme.muted;
    ctx.font = `500 ${Math.round(24 * scaleMult)}px ${fonts.bodyFamily}`;
    drawWrappedText(ctx, getText('footer'), ax, H - pad - 44, innerW, 30, textAlign);
  }

  return canvas.toDataURL('image/png', 0.95);
}
