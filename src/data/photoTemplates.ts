export type TemplateCategory = 'social' | 'editorial' | 'collage' | 'product';
export type TemplateThemeId = 'obsidian' | 'ivory' | 'slate' | 'terracotta';
export type FontPairing = 'editorial' | 'modern' | 'technical';
export type PhotoFilter = 'none' | 'vivid' | 'noir' | 'warm' | 'cool';
export type FocalPosition = 'center' | 'top' | 'bottom' | 'left' | 'right';

export interface StudioPhotoAsset {
  id: string;
  title: string;
  label?: string;
  src: string;
  alt?: string;
  category: string;
}

export interface PhotoSlotData {
  id: string;
  label: string;
  src: string;
  alt: string;
  filter: PhotoFilter;
  zoom: number;
  position: FocalPosition;
}

export interface TextSlotData {
  id: string;
  role: 'kicker' | 'headline' | 'subtitle' | 'footer';
  label: string;
  value: string;
  multiline?: boolean;
}

export interface PhotoTemplateDefinition {
  id: string;
  name: string;
  platform: string;
  category: TemplateCategory;
  aspectLabel: string;
  width: number;
  height: number;
  layout:
    | 'editorial_square'
    | 'product_portrait'
    | 'story_vertical'
    | 'split_landscape'
    | 'collage_triptych'
    | 'collage_grid_2x2'
    | 'collage_bento'
    | 'collage_filmstrip';
  defaultTheme: TemplateThemeId;
  defaultFont: FontPairing;
  defaultPadding: number;
  defaultRadius: number;
  photos: PhotoSlotData[];
  texts: TextSlotData[];
}

export const TEMPLATE_THEMES: Record<
  TemplateThemeId,
  { name: string; swatch: string; bg: string; surface: string; text: string; muted: string; accent: string; border: string }
> = {
  obsidian: {
    name: 'Obsidian',
    swatch: '#0b0f19',
    bg: '#0b0f19',
    surface: '#111827',
    text: '#f8fafc',
    muted: '#94a3b8',
    accent: '#22d3ee',
    border: '#1e293b',
  },
  ivory: {
    name: 'Ivory',
    swatch: '#f7f5f0',
    bg: '#f7f5f0',
    surface: '#ece8df',
    text: '#111827',
    muted: '#4b5563',
    accent: '#0f766e',
    border: '#d6d3cb',
  },
  slate: {
    name: 'Nordic Slate',
    swatch: '#161c26',
    bg: '#161c26',
    surface: '#1f2937',
    text: '#f1f5f9',
    muted: '#94a3b8',
    accent: '#38bdf8',
    border: '#334155',
  },
  terracotta: {
    name: 'Warm Clay',
    swatch: '#7c3f2c',
    bg: '#1f1714',
    surface: '#2b201c',
    text: '#faf5f0',
    muted: '#c7b8ae',
    accent: '#f59e0b',
    border: '#42322b',
  },
};

export const FONT_PAIRINGS: Record<
  FontPairing,
  { name: string; headingFamily: string; bodyFamily: string }
> = {
  editorial: {
    name: 'Editorial Serif',
    headingFamily: 'Georgia, "Times New Roman", serif',
    bodyFamily: 'Inter, system-ui, sans-serif',
  },
  modern: {
    name: 'Swiss Sans',
    headingFamily: 'Inter, system-ui, -apple-system, sans-serif',
    bodyFamily: 'Inter, system-ui, sans-serif',
  },
  technical: {
    name: 'Technical Mono',
    headingFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    bodyFamily: 'Inter, system-ui, sans-serif',
  },
};

export const PHOTO_FILTERS: Record<PhotoFilter, { label: string; css: string }> = {
  none: { label: 'Original', css: 'none' },
  vivid: { label: 'Vivid', css: 'contrast(1.12) saturate(1.22)' },
  noir: { label: 'Noir B&W', css: 'grayscale(1) contrast(1.18)' },
  warm: { label: 'Golden', css: 'sepia(0.18) saturate(1.15) contrast(1.04)' },
  cool: { label: 'Arctic', css: 'saturate(0.92) hue-rotate(-8deg) contrast(1.06)' },
};

export const STUDIO_STOCK_PHOTOS: StudioPhotoAsset[] = [
  {
    id: 'stock-alpine',
    title: 'Alpine Observatory',
    label: 'Alpine Observatory',
    src: '/assets/aistudio/79785_cec43b98.webp',
    alt: 'High-altitude observatory scene',
    category: 'landscape',
  },
  {
    id: 'stock-grid-1',
    title: 'Dark Horizon',
    label: 'Dark Horizon',
    src: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%230f172a"/><stop offset="100%" stop-color="%23164e63"/></linearGradient></defs><rect width="800" height="800" fill="url(%23g)"/></svg>',
    alt: 'Gradient slate horizon',
    category: 'minimal',
  },
  {
    id: 'stock-grid-2',
    title: 'Amber Ridge',
    label: 'Amber Ridge',
    src: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><defs><linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%231e1b4b"/><stop offset="100%" stop-color="%2392400e"/></linearGradient></defs><rect width="800" height="800" fill="url(%23g2)"/></svg>',
    alt: 'Warm dusk ridge gradient',
    category: 'minimal',
  },
];

const defaultPhoto = (id: string, label: string, idx = 0): PhotoSlotData => {
  const asset = STUDIO_STOCK_PHOTOS[idx % STUDIO_STOCK_PHOTOS.length];
  return {
    id,
    label,
    src: asset.src,
    alt: asset.alt || asset.title,
    filter: 'none',
    zoom: 1,
    position: 'center',
  };
};

export const PHOTO_TEMPLATES: PhotoTemplateDefinition[] = [
  {
    id: 'tpl-editorial-square',
    name: 'Editorial Feature Square',
    platform: 'Instagram Square',
    category: 'editorial',
    aspectLabel: '1:1',
    width: 1080,
    height: 1080,
    layout: 'editorial_square',
    defaultTheme: 'obsidian',
    defaultFont: 'editorial',
    defaultPadding: 24,
    defaultRadius: 12,
    photos: [defaultPhoto('p1', 'Hero Frame', 0)],
    texts: [
      { id: 't1', role: 'kicker', label: 'Kicker', value: 'FIELD DISPATCH · 01' },
      { id: 't2', role: 'headline', label: 'Headline', value: 'Mapping the Sovereign Horizon', multiline: true },
      { id: 't3', role: 'subtitle', label: 'Subtitle', value: 'High-precision terrain telemetry and visual synthesis.', multiline: true },
      { id: 't4', role: 'footer', label: 'Footer', value: 'TERRASPHERE STUDIO' },
    ],
  },
  {
    id: 'tpl-product-portrait',
    name: 'Showcase Portrait',
    platform: 'Editorial 4:5',
    category: 'product',
    aspectLabel: '4:5',
    width: 1080,
    height: 1350,
    layout: 'product_portrait',
    defaultTheme: 'ivory',
    defaultFont: 'modern',
    defaultPadding: 28,
    defaultRadius: 10,
    photos: [defaultPhoto('p1', 'Main Visual', 1)],
    texts: [
      { id: 't1', role: 'kicker', label: 'Kicker', value: 'EDITION 2026' },
      { id: 't2', role: 'headline', label: 'Headline', value: 'Precision Instrument', multiline: true },
      { id: 't3', role: 'subtitle', label: 'Subtitle', value: 'Engineered for verifiable field telemetry.', multiline: true },
      { id: 't4', role: 'footer', label: 'Footer', value: 'NEXUS ARCHIVE' },
    ],
  },
  {
    id: 'tpl-story-vertical',
    name: 'Vertical Story',
    platform: 'Story 9:16',
    category: 'social',
    aspectLabel: '9:16',
    width: 1080,
    height: 1920,
    layout: 'story_vertical',
    defaultTheme: 'slate',
    defaultFont: 'modern',
    defaultPadding: 20,
    defaultRadius: 16,
    photos: [defaultPhoto('p1', 'Full Bleed', 2)],
    texts: [
      { id: 't1', role: 'kicker', label: 'Kicker', value: 'LIVE EXPEDITION' },
      { id: 't2', role: 'headline', label: 'Headline', value: 'Above the Ridge', multiline: true },
      { id: 't3', role: 'subtitle', label: 'Subtitle', value: 'Real-time elevation and weather envelope.', multiline: true },
      { id: 't4', role: 'footer', label: 'Footer', value: 'SWIPE FOR TELEMETRY' },
    ],
  },
  {
    id: 'tpl-triptych',
    name: 'Editorial Triptych',
    platform: 'Collage 4:5',
    category: 'collage',
    aspectLabel: '4:5',
    width: 1080,
    height: 1350,
    layout: 'collage_triptych',
    defaultTheme: 'obsidian',
    defaultFont: 'technical',
    defaultPadding: 24,
    defaultRadius: 8,
    photos: [
      defaultPhoto('p1', 'Primary Frame', 0),
      defaultPhoto('p2', 'Upper Detail', 1),
      defaultPhoto('p3', 'Lower Detail', 2),
    ],
    texts: [
      { id: 't1', role: 'kicker', label: 'Kicker', value: 'TRIPTYCH LOG' },
      { id: 't2', role: 'headline', label: 'Headline', value: 'Three Views of the Grid', multiline: true },
      { id: 't3', role: 'subtitle', label: 'Subtitle', value: 'Synchronized multi-angle captures.', multiline: true },
      { id: 't4', role: 'footer', label: 'Footer', value: 'ARCHIVE SERIES' },
    ],
  },
];
