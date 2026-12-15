import React, { useState, useRef, useMemo } from 'react';
import {
  Image as ImageIcon,
  Type,
  Palette,
  Upload,
  Download,
  RotateCcw,
  Maximize2,
  X,
  Check,
  Bookmark,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Layers,
  Grid,
  LayoutTemplate,
  SlidersHorizontal,
} from 'lucide-react';
import {
  PHOTO_TEMPLATES,
  STUDIO_STOCK_PHOTOS,
  TEMPLATE_THEMES,
  FONT_PAIRINGS,
  PHOTO_FILTERS,
  PhotoTemplateDefinition,
  PhotoSlotData,
  TextSlotData,
  TemplateCategory,
  TemplateThemeId,
  FontPairing,
  PhotoFilter,
  FocalPosition,
  StudioPhotoAsset,
} from '../data/photoTemplates';
import { exportPhotoTemplateAsPng } from '../utils/exportPhotoTemplate';

interface SavedDesignSnapshot {
  id: string;
  name: string;
  templateId: string;
  savedAt: string;
  photos: PhotoSlotData[];
  texts: TextSlotData[];
  themeId: TemplateThemeId;
  fontId: FontPairing;
  padding: number;
  radius: number;
  textScale: 'compact' | 'balanced' | 'statement';
  textAlign: 'left' | 'center' | 'right';
}

interface PhotoTemplatesStudioProps {
  isDarkMode?: boolean;
  isModal?: boolean;
  onClose?: () => void;
  onExpandFullscreen?: () => void;
  addLog?: (msg: string, type?: 'info' | 'alert' | 'success' | 'warning') => void;
}

const FOCAL_MAP: Record<FocalPosition, string> = {
  center: 'center center',
  top: 'center top',
  bottom: 'center bottom',
  left: 'left center',
  right: 'right center',
};

function cloneTemplateState(tpl: PhotoTemplateDefinition) {
  return {
    photos: tpl.photos.map((p) => ({ ...p })),
    texts: tpl.texts.map((t) => ({ ...t })),
    themeId: tpl.defaultTheme,
    fontId: tpl.defaultFont,
    padding: tpl.defaultPadding,
    radius: tpl.defaultRadius,
  };
}

export default function PhotoTemplatesStudio({
  isDarkMode = true,
  isModal = false,
  onClose,
  onExpandFullscreen,
  addLog,
}: PhotoTemplatesStudioProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | TemplateCategory>('all');
  const [activeTemplateId, setActiveTemplateId] = useState<string>(PHOTO_TEMPLATES[0].id);

  const activeTemplate = useMemo(
    () => PHOTO_TEMPLATES.find((t) => t.id === activeTemplateId) || PHOTO_TEMPLATES[0],
    [activeTemplateId]
  );

  const initial = useMemo(() => cloneTemplateState(PHOTO_TEMPLATES[0]), []);

  const [photos, setPhotos] = useState<PhotoSlotData[]>(initial.photos);
  const [texts, setTexts] = useState<TextSlotData[]>(initial.texts);
  const [themeId, setThemeId] = useState<TemplateThemeId>(initial.themeId);
  const [fontId, setFontId] = useState<FontPairing>(initial.fontId);
  const [padding, setPadding] = useState<number>(initial.padding);
  const [radius, setRadius] = useState<number>(initial.radius);
  const [textScale, setTextScale] = useState<'compact' | 'balanced' | 'statement'>('balanced');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');

  const [inspectorTab, setInspectorTab] = useState<'photos' | 'text' | 'style'>('photos');
  const [selectedPhotoSlotId, setSelectedPhotoSlotId] = useState<string>(initial.photos[0].id);
  const [selectedTextSlotId, setSelectedTextSlotId] = useState<string>(initial.texts[0].id);
  const [dragOverSlotId, setDragOverSlotId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [uploadedAssets, setUploadedAssets] = useState<StudioPhotoAsset[]>([]);
  const [savedDesigns, setSavedDesigns] = useState<SavedDesignSnapshot[]>([]);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredTemplates = useMemo(() => {
    if (categoryFilter === 'all') return PHOTO_TEMPLATES;
    return PHOTO_TEMPLATES.filter((t) => t.category === categoryFilter);
  }, [categoryFilter]);

  const theme = TEMPLATE_THEMES[themeId];
  const fonts = FONT_PAIRINGS[fontId];

  const selectedPhotoSlot = photos.find((p) => p.id === selectedPhotoSlotId) || photos[0];

  const handleSelectTemplate = (tpl: PhotoTemplateDefinition) => {
    setActiveTemplateId(tpl.id);
    const next = cloneTemplateState(tpl);
    setPhotos(next.photos);
    setTexts(next.texts);
    setThemeId(next.themeId);
    setFontId(next.fontId);
    setPadding(next.padding);
    setRadius(next.radius);
    setSelectedPhotoSlotId(next.photos[0].id);
    setSelectedTextSlotId(next.texts[0].id);
    setBrokenImages({});
  };

  const handleResetTemplate = () => {
    const next = cloneTemplateState(activeTemplate);
    setPhotos(next.photos);
    setTexts(next.texts);
    setThemeId(next.themeId);
    setFontId(next.fontId);
    setPadding(next.padding);
    setRadius(next.radius);
    setTextScale('balanced');
    setTextAlign('left');
    setBrokenImages({});
  };

  const updatePhotoSlot = (slotId: string, patch: Partial<PhotoSlotData>) => {
    setPhotos((prev) => prev.map((slot) => (slot.id === slotId ? { ...slot, ...patch } : slot)));
    if (patch.src) {
      setBrokenImages((prev) => ({ ...prev, [slotId]: false }));
    }
  };

  const updateTextSlot = (textId: string, value: string) => {
    setTexts((prev) => prev.map((t) => (t.id === textId ? { ...t, value } : t)));
  };

  const processImageFile = (file: File, targetSlotId: string) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 24) || 'Uploaded Photo';
      updatePhotoSlot(targetSlotId, { src: dataUrl, alt: cleanName });
      setUploadedAssets((prev) => {
        if (prev.some((a) => a.src === dataUrl)) return prev;
        return [{ id: `upload-${Date.now()}`, title: cleanName, category: 'Uploaded', src: dataUrl }, ...prev];
      });
      if (addLog) {
        addLog(`PHOTO TEMPLATES: Replaced "${targetSlotId}" with "${cleanName}".`, 'success');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && selectedPhotoSlot) {
      processImageFile(file, selectedPhotoSlot.id);
    }
    e.target.value = '';
  };

  const handleDropOnSlot = (e: React.DragEvent, slotId: string) => {
    e.preventDefault();
    setDragOverSlotId(null);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedPhotoSlotId(slotId);
      setInspectorTab('photos');
      processImageFile(file, slotId);
    }
  };

  const handleSaveSnapshot = () => {
    const headlineText = texts.find((t) => t.role === 'headline')?.value || activeTemplate.name;
    const snapshot: SavedDesignSnapshot = {
      id: `design-${Date.now()}`,
      name: headlineText.slice(0, 26),
      templateId: activeTemplate.id,
      savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      photos: photos.map((p) => ({ ...p })),
      texts: texts.map((t) => ({ ...t })),
      themeId,
      fontId,
      padding,
      radius,
      textScale,
      textAlign,
    };
    setSavedDesigns((prev) => [snapshot, ...prev.slice(0, 5)]);
    setExportFeedback('Design saved');
    setTimeout(() => setExportFeedback(null), 2000);
  };

  const handleLoadSnapshot = (snap: SavedDesignSnapshot) => {
    setActiveTemplateId(snap.templateId);
    setPhotos(snap.photos.map((p) => ({ ...p })));
    setTexts(snap.texts.map((t) => ({ ...t })));
    setThemeId(snap.themeId);
    setFontId(snap.fontId);
    setPadding(snap.padding);
    setRadius(snap.radius);
    setTextScale(snap.textScale);
    setTextAlign(snap.textAlign);
    setSelectedPhotoSlotId(snap.photos[0].id);
    setSelectedTextSlotId(snap.texts[0].id);
  };

  const handleDownloadPng = async () => {
    setIsExporting(true);
    try {
      const dataUrl = await exportPhotoTemplateAsPng({
        template: activeTemplate,
        photos,
        texts,
        themeId,
        fontId,
        padding,
        radius,
        textScale,
        textAlign,
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${activeTemplate.id}-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setExportFeedback('PNG downloaded');
      setTimeout(() => setExportFeedback(null), 2400);
      if (addLog) {
        addLog(`PHOTO TEMPLATES: Exported ${activeTemplate.name} (${activeTemplate.width}x${activeTemplate.height} PNG).`, 'success');
      }
    } catch (err) {
      console.error('Failed to export template PNG', err);
      setExportFeedback('Export failed');
      setTimeout(() => setExportFeedback(null), 2400);
    } finally {
      setIsExporting(false);
    }
  };

  const getTextValue = (role: TextSlotData['role']) => texts.find((t) => t.role === role);

  const alignClass =
    textAlign === 'center' ? 'text-center items-center' : textAlign === 'right' ? 'text-right items-end' : 'text-left items-start';

  const headlineScaleClass =
    textScale === 'compact' ? 'text-xl sm:text-2xl' : textScale === 'statement' ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl';

  // Reusable interactive photo slot renderer
  const renderPhotoSlot = (slot: PhotoSlotData, className: string = '') => {
    const isSelected = inspectorTab === 'photos' && selectedPhotoSlotId === slot.id;
    const isDragOver = dragOverSlotId === slot.id;
    const isBroken = brokenImages[slot.id];

    return (
      <div
        key={slot.id}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedPhotoSlotId(slot.id);
          setInspectorTab('photos');
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOverSlotId(slot.id);
        }}
        onDragLeave={() => setDragOverSlotId(null)}
        onDrop={(e) => handleDropOnSlot(e, slot.id)}
        style={{ borderRadius: `${radius}px` }}
        className={`relative overflow-hidden group cursor-pointer transition-all ${className} ${
          isDragOver
            ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-slate-900'
            : isSelected
              ? 'ring-2 ring-sky-400'
              : 'hover:ring-1 hover:ring-white/60'
        }`}
      >
        {isBroken ? (
          <div
            className="w-full h-full flex flex-col items-center justify-center p-4 text-center"
            style={{ backgroundColor: theme.surface, color: theme.muted }}
          >
            <ImageIcon className="w-6 h-6 mb-1.5 opacity-60" />
            <span className="text-xs font-medium">{slot.label}</span>
          </div>
        ) : (
          <img
            src={slot.src}
            alt={slot.alt}
            referrerPolicy="no-referrer"
            onError={() => setBrokenImages((prev) => ({ ...prev, [slot.id]: true }))}
            className="w-full h-full object-cover transition-transform duration-200 select-none"
            style={{
              objectPosition: FOCAL_MAP[slot.position],
              transform: `scale(${slot.zoom})`,
              filter: PHOTO_FILTERS[slot.filter]?.css || 'none',
            }}
          />
        )}

        {/* Subtle interactive replace overlay */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center justify-center p-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPhotoSlotId(slot.id);
              setInspectorTab('photos');
              fileInputRef.current?.click();
            }}
            className="px-3 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-semibold shadow-md hover:bg-slate-100 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Replace Photo
          </button>
        </div>
      </div>
    );
  };

  // Click-to-edit inline text block
  const renderEditableText = (
    slot: TextSlotData | undefined,
    className: string,
    style: React.CSSProperties = {}
  ) => {
    if (!slot) return null;
    const isSelected = inspectorTab === 'text' && selectedTextSlotId === slot.id;

    return (
      <div
        onClick={(e) => {
          e.stopPropagation();
          setSelectedTextSlotId(slot.id);
          setInspectorTab('text');
        }}
        className={`relative rounded transition-all cursor-text ${
          isSelected ? 'ring-1 ring-sky-400/90 bg-sky-500/10 px-1 -mx-1' : 'hover:ring-1 hover:ring-white/30'
        }`}
      >
        {slot.multiline ? (
          <textarea
            value={slot.value}
            rows={Math.max(1, Math.min(4, Math.ceil(slot.value.length / 26)))}
            onChange={(e) => updateTextSlot(slot.id, e.target.value)}
            onFocus={() => {
              setSelectedTextSlotId(slot.id);
              setInspectorTab('text');
            }}
            aria-label={slot.label}
            className={`w-full bg-transparent resize-none border-0 focus:outline-none p-0 m-0 overflow-hidden ${className}`}
            style={{ ...style, textAlign }}
          />
        ) : (
          <input
            type="text"
            value={slot.value}
            onChange={(e) => updateTextSlot(slot.id, e.target.value)}
            onFocus={() => {
              setSelectedTextSlotId(slot.id);
              setInspectorTab('text');
            }}
            aria-label={slot.label}
            className={`w-full bg-transparent border-0 focus:outline-none p-0 m-0 ${className}`}
            style={{ ...style, textAlign }}
          />
        )}
      </div>
    );
  };

  // Render the active template canvas layout
  const renderCanvasStage = () => {
    const aspectStyle: React.CSSProperties = {
      aspectRatio: `${activeTemplate.width} / ${activeTemplate.height}`,
      backgroundColor: theme.bg,
      padding: `${padding}px`,
      fontFamily: fonts.bodyFamily,
    };

    // Fit nicely inside viewport depending on aspect ratio
    const isTall = activeTemplate.height > activeTemplate.width * 1.3;
    const isWide = activeTemplate.width > activeTemplate.height * 1.3;
    const maxWidthClass = isTall ? 'max-w-[300px]' : isWide ? 'max-w-[660px]' : 'max-w-[460px]';

    const kicker = getTextValue('kicker');
    const headline = getTextValue('headline');
    const subtitle = getTextValue('subtitle');
    const footer = getTextValue('footer');

    return (
      <div
        className={`w-full ${maxWidthClass} mx-auto shadow-2xl relative overflow-hidden transition-all border ${
          isDarkMode ? 'border-slate-800' : 'border-slate-300'
        }`}
        style={aspectStyle}
      >
        {/* 1. EDITORIAL SQUARE (1:1) */}
        {activeTemplate.layout === 'editorial_square' && (
          <div className="relative w-full h-full">
            {renderPhotoSlot(photos[0], 'w-full h-full')}
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
              style={{ borderRadius: `${radius}px` }}
            />
            <div className={`absolute inset-x-0 bottom-0 p-7 flex flex-col gap-2 ${alignClass}`}>
              {renderEditableText(kicker, 'text-xs font-medium tracking-wide text-white/80')}
              {renderEditableText(headline, `${headlineScaleClass} font-bold leading-tight text-white`, {
                fontFamily: fonts.headingFamily,
              })}
              {renderEditableText(subtitle, 'text-sm text-white/85 leading-snug')}
              <div className="pt-2 w-full">
                {renderEditableText(footer, 'text-xs text-white/65 font-medium')}
              </div>
            </div>
          </div>
        )}

        {/* 2. PRODUCT PORTRAIT (4:5) */}
        {activeTemplate.layout === 'product_portrait' && (
          <div className="w-full h-full flex flex-col justify-between gap-4">
            <div className="w-full flex-[1.55] min-h-0">
              {renderPhotoSlot(photos[0], 'w-full h-full')}
            </div>
            <div className={`flex-1 flex flex-col justify-between px-1 ${alignClass}`}>
              <div className={`w-full flex flex-col gap-1.5 ${alignClass}`}>
                {renderEditableText(kicker, 'text-xs font-semibold', { color: theme.accent })}
                {renderEditableText(headline, `${headlineScaleClass} font-bold leading-tight`, {
                  fontFamily: fonts.headingFamily,
                  color: theme.text,
                })}
                {renderEditableText(subtitle, 'text-xs sm:text-sm leading-relaxed', { color: theme.muted })}
              </div>
              <div className="w-full pt-3 border-t" style={{ borderColor: theme.border }}>
                {renderEditableText(footer, 'text-xs font-medium', { color: theme.muted })}
              </div>
            </div>
          </div>
        )}

        {/* 3. VERTICAL STORY SPOTLIGHT (9:16) */}
        {activeTemplate.layout === 'story_vertical' && (
          <div className="relative w-full h-full">
            {renderPhotoSlot(photos[0], 'w-full h-full')}
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/90"
              style={{ borderRadius: `${radius}px` }}
            />
            <div className={`absolute inset-x-0 top-0 p-6 flex flex-col ${alignClass}`}>
              {renderEditableText(kicker, 'text-xs font-semibold text-white/90 tracking-wide')}
            </div>
            <div className={`absolute inset-x-0 bottom-0 p-6 flex flex-col gap-2.5 ${alignClass}`}>
              {renderEditableText(headline, `${headlineScaleClass} font-bold leading-tight text-white`, {
                fontFamily: fonts.headingFamily,
              })}
              {renderEditableText(subtitle, 'text-xs text-white/85 leading-relaxed')}
              <div className="pt-2 border-t border-white/20 w-full">
                {renderEditableText(footer, 'text-[11px] text-white/75 font-medium')}
              </div>
            </div>
          </div>
        )}

        {/* 4. WIDESCREEN EDITORIAL SPLIT (16:9) */}
        {activeTemplate.layout === 'split_landscape' && (
          <div className="w-full h-full grid grid-cols-12 gap-6 items-stretch">
            <div className="col-span-6 h-full min-h-0">
              {renderPhotoSlot(photos[0], 'w-full h-full')}
            </div>
            <div className={`col-span-6 flex flex-col justify-between py-2 ${alignClass}`}>
              <div className={`w-full flex flex-col gap-3 ${alignClass}`}>
                {renderEditableText(kicker, 'text-xs font-semibold', { color: theme.accent })}
                {renderEditableText(headline, `${headlineScaleClass} font-bold leading-snug`, {
                  fontFamily: fonts.headingFamily,
                  color: theme.text,
                })}
                {renderEditableText(subtitle, 'text-sm font-medium', { color: theme.muted })}
              </div>
              <div className="w-full pt-3 border-t" style={{ borderColor: theme.border }}>
                {renderEditableText(footer, 'text-xs', { color: theme.muted })}
              </div>
            </div>
          </div>
        )}

        {/* 5. COLLAGE TRIPTYCH (4:5, 3 PHOTOS) */}
        {activeTemplate.layout === 'collage_triptych' && (
          <div className="w-full h-full flex flex-col gap-4">
            <div className="flex-1 min-h-0 grid grid-cols-12 gap-2.5">
              <div className="col-span-7 h-full min-h-0">
                {renderPhotoSlot(photos[0], 'w-full h-full')}
              </div>
              <div className="col-span-5 h-full min-h-0 flex flex-col gap-2.5">
                <div className="flex-1 min-h-0">{renderPhotoSlot(photos[1], 'w-full h-full')}</div>
                <div className="flex-1 min-h-0">{renderPhotoSlot(photos[2], 'w-full h-full')}</div>
              </div>
            </div>
            <div className={`pt-1 flex flex-col gap-1 ${alignClass}`}>
              {renderEditableText(kicker, 'text-[11px] font-semibold', { color: theme.accent })}
              {renderEditableText(headline, `${headlineScaleClass} font-bold leading-tight`, {
                fontFamily: fonts.headingFamily,
                color: theme.text,
              })}
              {renderEditableText(footer, 'text-xs', { color: theme.muted })}
            </div>
          </div>
        )}

        {/* 6. COLLAGE 2x2 GRID (1:1, 4 PHOTOS) */}
        {activeTemplate.layout === 'collage_grid_2x2' && (
          <div className="w-full h-full flex flex-col gap-3.5">
            <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-2 gap-2.5">
              {photos.slice(0, 4).map((slot) => renderPhotoSlot(slot, 'w-full h-full'))}
            </div>
            <div className={`flex flex-col gap-0.5 ${alignClass}`}>
              {renderEditableText(headline, 'text-xl sm:text-2xl font-bold leading-tight', {
                fontFamily: fonts.headingFamily,
                color: theme.text,
              })}
              {renderEditableText(footer, 'text-xs', { color: theme.muted })}
            </div>
          </div>
        )}

        {/* 7. COLLAGE BENTO SPREAD (4:3, 3 PHOTOS) */}
        {activeTemplate.layout === 'collage_bento' && (
          <div className="w-full h-full flex flex-col gap-3">
            <div className="flex items-end justify-between gap-4">
              <div className={`flex-1 flex flex-col gap-0.5 ${alignClass}`}>
                {renderEditableText(kicker, 'text-[11px] font-semibold', { color: theme.accent })}
                {renderEditableText(headline, 'text-2xl sm:text-3xl font-bold leading-none tracking-tight', {
                  fontFamily: fonts.headingFamily,
                  color: theme.text,
                })}
              </div>
              <div className="w-36 shrink-0">
                {renderEditableText(footer, 'text-[11px] text-right', { color: theme.muted })}
              </div>
            </div>
            <div className="flex-1 min-h-0 grid grid-cols-12 gap-2.5">
              <div className="col-span-7 h-full min-h-0">
                {renderPhotoSlot(photos[0], 'w-full h-full')}
              </div>
              <div className="col-span-5 h-full min-h-0 flex flex-col gap-2.5">
                <div className="flex-1 min-h-0">{renderPhotoSlot(photos[1], 'w-full h-full')}</div>
                <div className="flex-1 min-h-0">{renderPhotoSlot(photos[2], 'w-full h-full')}</div>
              </div>
            </div>
          </div>
        )}

        {/* 8. COLLAGE VERTICAL FILMSTRIP (9:16, 3 PHOTOS) */}
        {activeTemplate.layout === 'collage_filmstrip' && (
          <div className="w-full h-full flex flex-col gap-2.5">
            <div className={`flex flex-col gap-0.5 ${alignClass}`}>
              {renderEditableText(kicker, 'text-[10px] font-semibold tracking-wider', { color: theme.accent })}
              {renderEditableText(headline, 'text-xl font-bold leading-tight', {
                fontFamily: fonts.headingFamily,
                color: theme.text,
              })}
            </div>
            <div className="flex-1 min-h-0 flex flex-col gap-2">
              {photos.slice(0, 3).map((slot) => (
                <div key={slot.id} className="flex-1 min-h-0">
                  {renderPhotoSlot(slot, 'w-full h-full')}
                </div>
              ))}
            </div>
            <div className={`pt-0.5 flex flex-col ${alignClass}`}>
              {renderEditableText(footer, 'text-[11px]', { color: theme.muted })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const surfaceShell = isDarkMode
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subSurface = isDarkMode
    ? 'bg-slate-950/70 border-slate-800'
    : 'bg-slate-50 border-slate-200';
  const mutedText = isDarkMode ? 'text-slate-400' : 'text-slate-600';
  const inputStyle = isDarkMode
    ? 'bg-slate-950 border-slate-800 text-slate-100 placeholder:text-slate-600'
    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400';

  const allLibraryPhotos = [...uploadedAssets, ...STUDIO_STOCK_PHOTOS];

  const studioContent = (
    <div
      id="photo-templates-studio"
      className={`border rounded-2xl flex flex-col overflow-hidden shadow-2xl ${surfaceShell} ${
        isModal ? 'w-full max-w-[1380px] h-[92vh]' : 'w-full min-h-[760px]'
      }`}
      style={{ fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif' }}
    >
      {/* Hidden File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Studio Top Bar */}
      <div className={`px-6 py-4 border-b flex flex-wrap items-center justify-between gap-4 shrink-0 ${
        isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50/80'
      }`}>
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
            isDarkMode ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30' : 'bg-slate-900 text-white'
          }`}>
            <LayoutTemplate className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight truncate">Photo Templates Studio</h2>
            <p className={`text-xs truncate ${mutedText}`}>
              {activeTemplate.name} · {activeTemplate.platform} · {activeTemplate.width}×{activeTemplate.height}px
            </p>
          </div>
        </div>

        {/* Studio Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {exportFeedback && (
            <span className="text-xs font-medium text-emerald-400 flex items-center gap-1 mr-1">
              <Check className="w-3.5 h-3.5" />
              {exportFeedback}
            </span>
          )}

          <button
            type="button"
            onClick={handleResetTemplate}
            className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              isDarkMode
                ? 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={handleSaveSnapshot}
            className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              isDarkMode
                ? 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            Save Draft
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isExporting}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            {isExporting ? 'Exporting...' : 'Download PNG'}
          </button>

          {!isModal && onExpandFullscreen && (
            <button
              type="button"
              onClick={onExpandFullscreen}
              title="Open Fullscreen Studio"
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                isDarkMode
                  ? 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          )}

          {isModal && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Photo Templates Studio"
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                isDarkMode
                  ? 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main 3-Column Creative Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">

        {/* LEFT SIDEBAR: Template Gallery */}
        <aside className={`lg:col-span-3 border-b lg:border-b-0 lg:border-r p-4 flex flex-col gap-4 overflow-y-auto ${
          isDarkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50/50'
        }`}>
          {/* Segmented Category Filter */}
          <div className={`grid grid-cols-3 gap-1 p-1 rounded-lg ${
            isDarkMode ? 'bg-slate-900' : 'bg-slate-200/80'
          }`}>
            {([
              { id: 'all', label: 'All' },
              { id: 'social', label: 'Social' },
              { id: 'collage', label: 'Collages' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  categoryFilter === tab.id
                    ? isDarkMode
                      ? 'bg-slate-800 text-white shadow-sm'
                      : 'bg-white text-slate-900 shadow-sm'
                    : isDarkMode
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Template Cards */}
          <div className="space-y-2">
            {filteredTemplates.map((tpl) => {
              const isActive = tpl.id === activeTemplate.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`w-full p-2.5 rounded-xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                    isActive
                      ? isDarkMode
                        ? 'bg-slate-900 border-amber-500/60 text-white'
                        : 'bg-white border-slate-900 text-slate-900 shadow-sm'
                      : isDarkMode
                        ? 'bg-slate-950/60 border-slate-800/80 text-slate-300 hover:border-slate-700'
                        : 'bg-white/60 border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {/* Visual Mini Preview Thumbnail */}
                  <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-slate-800/40 relative bg-slate-900">
                    {tpl.category === 'collage' ? (
                      <div className="w-full h-full grid grid-cols-2 gap-0.5 p-0.5 bg-slate-950">
                        {tpl.photos.slice(0, 4).map((p, i) => (
                          <img
                            key={p.id}
                            src={p.src}
                            alt=""
                            referrerPolicy="no-referrer"
                            className={`w-full h-full object-cover ${
                              tpl.photos.length === 3 && i === 0 ? 'row-span-2' : ''
                            }`}
                          />
                        ))}
                      </div>
                    ) : (
                      <img
                        src={tpl.photos[0].src}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{tpl.name}</div>
                    <div className={`text-[11px] mt-0.5 truncate ${mutedText}`}>
                      {tpl.platform} · {tpl.aspectLabel}
                    </div>
                    <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                      {tpl.photos.length} {tpl.photos.length === 1 ? 'photo' : 'photos'} · {tpl.texts.length} text fields
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Saved Drafts */}
          {savedDesigns.length > 0 && (
            <div className={`pt-3 border-t space-y-2 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className={`text-xs font-semibold ${mutedText}`}>Saved Drafts</div>
              {savedDesigns.map((snap) => (
                <button
                  key={snap.id}
                  type="button"
                  onClick={() => handleLoadSnapshot(snap)}
                  className={`w-full px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    isDarkMode
                      ? 'border-slate-800 bg-slate-900/60 hover:bg-slate-800 text-slate-200'
                      : 'border-slate-200 bg-white hover:bg-slate-100 text-slate-800'
                  }`}
                >
                  <span className="truncate font-medium">{snap.name}</span>
                  <span className={`text-[10px] tabular-nums shrink-0 ${mutedText}`}>{snap.savedAt}</span>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* CENTER CANVAS STAGE */}
        <section className={`lg:col-span-6 p-6 sm:p-8 flex flex-col items-center justify-center overflow-auto relative ${
          isDarkMode ? 'bg-slate-950' : 'bg-slate-100'
        }`}>
          <div className="w-full flex flex-col items-center justify-center gap-4">
            {renderCanvasStage()}

            <p className={`text-xs text-center ${mutedText}`}>
              Click any photo to replace or drag an image file directly onto a frame · Click any text to edit inline
            </p>
          </div>
        </section>

        {/* RIGHT INSPECTOR PANEL */}
        <aside className={`lg:col-span-3 border-t lg:border-t-0 lg:border-l p-4 flex flex-col gap-4 overflow-y-auto ${
          isDarkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50/50'
        }`}>
          {/* Inspector Mode Tabs */}
          <div className={`grid grid-cols-3 gap-1 p-1 rounded-lg ${
            isDarkMode ? 'bg-slate-900' : 'bg-slate-200/80'
          }`}>
            <button
              type="button"
              onClick={() => setInspectorTab('photos')}
              className={`py-1.5 px-2 text-xs font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                inspectorTab === 'photos'
                  ? isDarkMode ? 'bg-slate-800 text-white' : 'bg-white text-slate-900 shadow-sm'
                  : mutedText
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Photos
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('text')}
              className={`py-1.5 px-2 text-xs font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                inspectorTab === 'text'
                  ? isDarkMode ? 'bg-slate-800 text-white' : 'bg-white text-slate-900 shadow-sm'
                  : mutedText
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              Text
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('style')}
              className={`py-1.5 px-2 text-xs font-medium rounded-md flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                inspectorTab === 'style'
                  ? isDarkMode ? 'bg-slate-800 text-white' : 'bg-white text-slate-900 shadow-sm'
                  : mutedText
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              Style
            </button>
          </div>

          {/* PHOTOS INSPECTOR TAB */}
          {inspectorTab === 'photos' && selectedPhotoSlot && (
            <div className="space-y-4">
              {/* Slot Picker (when collage has multiple slots) */}
              {photos.length > 1 && (
                <div className="space-y-1.5">
                  <label className={`text-xs font-medium ${mutedText}`}>Photo Frame</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {photos.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setSelectedPhotoSlotId(slot.id)}
                        className={`px-2.5 py-2 rounded-lg border text-xs font-medium text-left truncate transition-colors cursor-pointer ${
                          selectedPhotoSlotId === slot.id
                            ? isDarkMode
                              ? 'border-amber-500/60 bg-slate-900 text-amber-400'
                              : 'border-slate-900 bg-white text-slate-900'
                            : isDarkMode
                              ? 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                              : 'border-slate-200 bg-white text-slate-600'
                        }`}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Upload Replacement Photo */}
              <div className="space-y-2">
                <label className={`text-xs font-medium ${mutedText}`}>
                  Replace "{selectedPhotoSlot.label}"
                </label>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`w-full py-3 px-4 rounded-xl border border-dashed text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    isDarkMode
                      ? 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-amber-500/60 hover:text-amber-300'
                      : 'border-slate-300 bg-white text-slate-800 hover:border-slate-500'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  Upload Image from Device
                </button>
              </div>

              {/* Studio Library Swapper */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-medium ${mutedText}`}>Curated Photo Library</span>
                  <span className={`text-[11px] tabular-nums ${mutedText}`}>{allLibraryPhotos.length} photos</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {allLibraryPhotos.map((asset) => {
                    const isCurrent = selectedPhotoSlot.src === asset.src;
                    return (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => updatePhotoSlot(selectedPhotoSlot.id, { src: asset.src, alt: asset.title })}
                        title={`Use "${asset.title}"`}
                        className={`relative aspect-square rounded-lg overflow-hidden border transition-all cursor-pointer group ${
                          isCurrent
                            ? 'ring-2 ring-amber-400 border-amber-400'
                            : isDarkMode
                              ? 'border-slate-800 hover:border-slate-600'
                              : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <img
                          src={asset.src}
                          alt={asset.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Framing: Zoom & Focal Point */}
              <div className={`p-3 rounded-xl border space-y-3 ${subSurface}`}>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className={mutedText}>Zoom</span>
                    <span className="font-mono tabular-nums font-medium">{Math.round(selectedPhotoSlot.zoom * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="1.6"
                    step="0.05"
                    value={selectedPhotoSlot.zoom}
                    onChange={(e) => updatePhotoSlot(selectedPhotoSlot.id, { zoom: parseFloat(e.target.value) })}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className={`text-xs block ${mutedText}`}>Focal Point</span>
                  <div className="grid grid-cols-5 gap-1">
                    {(['center', 'top', 'bottom', 'left', 'right'] as FocalPosition[]).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => updatePhotoSlot(selectedPhotoSlot.id, { position: pos })}
                        className={`py-1.5 text-[11px] rounded-md border capitalize transition-colors cursor-pointer ${
                          selectedPhotoSlot.position === pos
                            ? 'bg-amber-500/15 border-amber-500/50 text-amber-400 font-semibold'
                            : isDarkMode
                              ? 'border-slate-800 text-slate-400 hover:text-slate-200'
                              : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {pos}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Filter Presets */}
                <div className="space-y-1.5">
                  <span className={`text-xs block ${mutedText}`}>Color Grade</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(PHOTO_FILTERS) as PhotoFilter[]).map((filterKey) => (
                      <button
                        key={filterKey}
                        type="button"
                        onClick={() => updatePhotoSlot(selectedPhotoSlot.id, { filter: filterKey })}
                        className={`px-2.5 py-1.5 text-[11px] rounded-md border text-left transition-colors cursor-pointer truncate ${
                          selectedPhotoSlot.filter === filterKey
                            ? 'bg-amber-500/15 border-amber-500/50 text-amber-400 font-semibold'
                            : isDarkMode
                              ? 'border-slate-800 text-slate-400 hover:text-slate-200'
                              : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {PHOTO_FILTERS[filterKey].label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TEXT INSPECTOR TAB */}
          {inspectorTab === 'text' && (
            <div className="space-y-4">
              {/* Editable Fields */}
              <div className="space-y-3">
                {texts.map((slot) => (
                  <div key={slot.id} className="space-y-1">
                    <label
                      htmlFor={`tpl-text-${slot.id}`}
                      className={`text-xs font-medium block ${
                        selectedTextSlotId === slot.id ? 'text-amber-400' : mutedText
                      }`}
                    >
                      {slot.label}
                    </label>
                    {slot.multiline ? (
                      <textarea
                        id={`tpl-text-${slot.id}`}
                        rows={3}
                        value={slot.value}
                        onFocus={() => setSelectedTextSlotId(slot.id)}
                        onChange={(e) => updateTextSlot(slot.id, e.target.value)}
                        className={`w-full px-3 py-2 rounded-lg border text-xs leading-relaxed focus:outline-none focus:border-amber-500 ${inputStyle}`}
                      />
                    ) : (
                      <input
                        id={`tpl-text-${slot.id}`}
                        type="text"
                        value={slot.value}
                        onFocus={() => setSelectedTextSlotId(slot.id)}
                        onChange={(e) => updateTextSlot(slot.id, e.target.value)}
                        className={`w-full px-3 py-2 rounded-lg border text-xs focus:outline-none focus:border-amber-500 ${inputStyle}`}
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* Typography Controls */}
              <div className={`p-3 rounded-xl border space-y-3 ${subSurface}`}>
                <div className="space-y-1.5">
                  <span className={`text-xs font-medium block ${mutedText}`}>Font Pairing</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.keys(FONT_PAIRINGS) as FontPairing[]).map((fKey) => (
                      <button
                        key={fKey}
                        type="button"
                        onClick={() => setFontId(fKey)}
                        className={`px-2.5 py-2 rounded-lg border text-xs text-left transition-colors cursor-pointer ${
                          fontId === fKey
                            ? 'bg-amber-500/15 border-amber-500/50 text-amber-400 font-semibold'
                            : isDarkMode
                              ? 'border-slate-800 text-slate-300 hover:border-slate-700'
                              : 'border-slate-200 text-slate-700'
                        }`}
                        style={{ fontFamily: FONT_PAIRINGS[fKey].headingFamily }}
                      >
                        {FONT_PAIRINGS[fKey].name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <span className={`text-xs block ${mutedText}`}>Text Scale</span>
                    <div className="grid grid-cols-3 gap-1">
                      {(['compact', 'balanced', 'statement'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setTextScale(sz)}
                          className={`py-1.5 text-[11px] rounded-md border transition-colors cursor-pointer ${
                            textScale === sz
                              ? 'bg-amber-500/15 border-amber-500/50 text-amber-400 font-semibold'
                              : isDarkMode
                                ? 'border-slate-800 text-slate-400'
                                : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          {sz === 'compact' ? 'S' : sz === 'balanced' ? 'M' : 'L'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className={`text-xs block ${mutedText}`}>Alignment</span>
                    <div className="grid grid-cols-3 gap-1">
                      {([
                        { id: 'left', icon: AlignLeft },
                        { id: 'center', icon: AlignCenter },
                        { id: 'right', icon: AlignRight },
                      ] as const).map(({ id, icon: Icon }) => (
                        <button
                          key={id}
                          type="button"
                          aria-label={`Align ${id}`}
                          onClick={() => setTextAlign(id)}
                          className={`py-1.5 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                            textAlign === id
                              ? 'bg-amber-500/15 border-amber-500/50 text-amber-400'
                              : isDarkMode
                                ? 'border-slate-800 text-slate-400'
                                : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STYLE INSPECTOR TAB */}
          {inspectorTab === 'style' && (
            <div className="space-y-4">
              {/* Theme Palette Swatches */}
              <div className="space-y-2">
                <span className={`text-xs font-medium block ${mutedText}`}>Canvas Palette</span>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(TEMPLATE_THEMES) as TemplateThemeId[]).map((tKey) => {
                    const t = TEMPLATE_THEMES[tKey];
                    const isSelected = themeId === tKey;
                    return (
                      <button
                        key={tKey}
                        type="button"
                        onClick={() => setThemeId(tKey)}
                        className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-amber-500 bg-amber-500/10'
                            : isDarkMode
                              ? 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full border border-slate-400/40 shrink-0"
                          style={{ backgroundColor: t.swatch }}
                        />
                        <span className="text-xs font-medium truncate">{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Layout Frame Geometry */}
              <div className={`p-3 rounded-xl border space-y-4 ${subSurface}`}>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className={mutedText}>Outer Frame Padding</span>
                    <span className="font-mono tabular-nums font-medium">{padding}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="40"
                    step="2"
                    value={padding}
                    onChange={(e) => setPadding(parseInt(e.target.value, 10))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className={mutedText}>Photo Corner Radius</span>
                    <span className="font-mono tabular-nums font-medium">{radius}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="24"
                    step="2"
                    value={radius}
                    onChange={(e) => setRadius(parseInt(e.target.value, 10))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
        {studioContent}
      </div>
    );
  }

  return studioContent;
}
