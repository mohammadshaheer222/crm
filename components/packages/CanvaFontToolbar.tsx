'use client';
import React, { useState, useMemo } from 'react';
import {
  Bold,
  Italic,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ChevronDown,
  X,
  SlidersHorizontal,
  ArrowUpDown,
  Search,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { ALL_FONTS, FONT_WEIGHTS, FONT_SIZES, LUXURY_COLORS, ensureGoogleFontLoaded } from '@/lib/fonts';
import { TextStyleConfig } from '@/types';

interface CanvaFontToolbarProps {
  selectedElementId: string | null;
  selectedLabel: string;
  currentStyle: TextStyleConfig;
  onStyleChange: (updatedStyle: TextStyleConfig, applyGlobally?: boolean) => void;
  onDeselect: () => void;
  role?: 'headline' | 'script' | 'body';
}

export function CanvaFontToolbar({
  selectedElementId,
  selectedLabel,
  currentStyle,
  onStyleChange,
  onDeselect,
  role = 'headline',
}: CanvaFontToolbarProps) {
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showFontMenu, setShowFontMenu] = useState(false);
  const [showSpacingMenu, setShowSpacingMenu] = useState(false);
  const [showNudgeMenu, setShowNudgeMenu] = useState(false);
  const [fontSearch, setFontSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const filteredFonts = useMemo(() => {
    return ALL_FONTS.filter((font) => {
      const matchesSearch = font.label.toLowerCase().includes(fontSearch.toLowerCase()) ||
        font.family.toLowerCase().includes(fontSearch.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || font.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [fontSearch, selectedCategory]);

  const isBold =
    currentStyle.fontWeight === '700' ||
    currentStyle.fontWeight === '800' ||
    currentStyle.fontWeight === 'bold';
  const isItalic = currentStyle.fontStyle === 'italic';
  const isUppercase = currentStyle.textTransform === 'uppercase';

  const toggleBold = () => {
    onStyleChange({
      ...currentStyle,
      fontWeight: isBold ? '400' : '700',
    });
  };

  const toggleItalic = () => {
    onStyleChange({
      ...currentStyle,
      fontStyle: isItalic ? 'normal' : 'italic',
    });
  };

  const toggleUppercase = () => {
    onStyleChange({
      ...currentStyle,
      textTransform: isUppercase ? 'none' : 'uppercase',
    });
  };

  const setTextAlign = (align: 'left' | 'center' | 'right') => {
    onStyleChange({
      ...currentStyle,
      textAlign: align,
    });
  };

  const setFontFamily = (family: string) => {
    ensureGoogleFontLoaded(family);
    onStyleChange({
      ...currentStyle,
      fontFamily: family,
    });
    setShowFontMenu(false);
  };

  const setFontWeight = (weight: string) => {
    onStyleChange({
      ...currentStyle,
      fontWeight: weight,
    });
  };

  const setColor = (hex: string) => {
    onStyleChange({
      ...currentStyle,
      color: hex,
    });
  };

  const nudge = (dx: number, dy: number) => {
    const curX = currentStyle.offsetX || 0;
    const curY = currentStyle.offsetY || 0;
    onStyleChange({
      ...currentStyle,
      offsetX: curX + dx,
      offsetY: curY + dy,
    });
  };

  const resetPosition = () => {
    onStyleChange({
      ...currentStyle,
      offsetX: 0,
      offsetY: 0,
      marginTop: 0,
    });
  };

  const adjustGap = (delta: number) => {
    const currentGap = currentStyle.marginTop || 0;
    const nextGap = Math.max(-40, Math.min(80, currentGap + delta));
    onStyleChange({
      ...currentStyle,
      marginTop: nextGap,
    });
  };

  return (
    <div className="no-print w-full max-w-[620px] bg-white/95 dark:bg-[#14171d]/95 backdrop-blur-md border border-gray-200 dark:border-neutral-800 shadow-xl rounded-2xl p-2 transition-all animate-in fade-in slide-in-from-top-1 duration-150 text-gray-800 dark:text-neutral-200">
      <div className="flex flex-wrap items-center gap-1.5 py-0.5">
        {/* 1. Font Family Dropdown */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowFontMenu(!showFontMenu)}
            className="h-8 px-2.5 bg-gray-50 dark:bg-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-700 border border-gray-200 dark:border-neutral-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 text-gray-800 dark:text-neutral-200 min-w-[130px] justify-between transition-colors shadow-2xs"
            style={{ fontFamily: currentStyle.fontFamily || 'inherit' }}
          >
            <span className="truncate max-w-[110px]">{currentStyle.fontFamily || 'Select Font'}</span>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          </button>

          {showFontMenu && (
            <div className="absolute top-10 left-0 z-50 w-72 max-h-80 overflow-y-auto bg-white dark:bg-[#14171d] rounded-xl shadow-2xl border border-gray-200 dark:border-neutral-800 p-2 space-y-2 modal-scroll animate-in fade-in zoom-in-95">
              {/* Font Search & Category Pills */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search 50+ Google Fonts..."
                  value={fontSearch}
                  onChange={(e) => setFontSearch(e.target.value)}
                  className="w-full h-8 pl-8 pr-2.5 text-xs rounded-xl bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 focus:outline-none focus:ring-1 focus:ring-[#2C8567]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 pb-1">
                {['All', 'Serif & Luxury', 'Script & Calligraphy', 'Sans-Serif & Modern', 'Display & Editorial'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2 py-0.5 text-[10px] rounded-lg font-medium whitespace-nowrap transition-colors ${
                      selectedCategory === cat
                        ? 'bg-[#2C8567] text-white'
                        : 'bg-gray-100 dark:bg-neutral-800 text-gray-600 dark:text-neutral-400 hover:bg-gray-200'
                    }`}
                  >
                    {cat.split(' ')[0]}
                  </button>
                ))}
              </div>

              {/* Fonts list */}
              <div className="space-y-0.5 max-h-56 overflow-y-auto modal-scroll">
                {filteredFonts.map((font) => (
                  <button
                    key={font.family}
                    type="button"
                    onMouseEnter={() => ensureGoogleFontLoaded(font.family)}
                    onClick={() => setFontFamily(font.family)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between transition-colors ${
                      currentStyle.fontFamily === font.family
                        ? 'bg-[#2C8567]/10 text-[#2C8567] font-bold'
                        : 'hover:bg-gray-50 dark:hover:bg-neutral-800/80 text-gray-800 dark:text-neutral-200'
                    }`}
                    style={{ fontFamily: font.family }}
                  >
                    <span className="truncate">{font.label}</span>
                    <span className="text-[9px] text-gray-400 font-sans uppercase tracking-wider shrink-0 ml-1">
                      {font.category.split(' ')[0]}
                    </span>
                  </button>
                ))}

                {fontSearch.trim() && !ALL_FONTS.some((f) => f.family.toLowerCase() === fontSearch.trim().toLowerCase()) && (
                  <button
                    type="button"
                    onClick={() => setFontFamily(fontSearch.trim())}
                    className="w-full text-left px-2.5 py-2 rounded-xl text-xs bg-[#2C8567]/10 hover:bg-[#2C8567]/20 text-[#2C8567] font-semibold flex items-center justify-between transition-colors"
                  >
                    <span className="truncate">Load &quot;{fontSearch.trim()}&quot; from Google Fonts</span>
                    <span className="text-[9px] uppercase tracking-wider shrink-0 ml-1">Custom</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 2. Font Size Stepper */}
        <div className="flex items-center bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-xl h-8 px-1 shrink-0 shadow-2xs">
          <button
            type="button"
            onClick={() => {
              const current = currentStyle.fontSize || 16;
              onStyleChange({ ...currentStyle, fontSize: Math.max(8, current - 2) });
            }}
            className="w-6 h-6 flex items-center justify-center rounded-lg text-gray-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-700 font-bold text-xs"
            title="Decrease Size"
          >
            -
          </button>
          <select
            value={currentStyle.fontSize || ''}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (val) onStyleChange({ ...currentStyle, fontSize: val });
            }}
            className="h-6 px-1 bg-transparent text-xs font-bold text-gray-800 dark:text-neutral-200 text-center cursor-pointer focus:outline-none"
          >
            <option value="">{currentStyle.fontSize ? `${currentStyle.fontSize}` : 'Size'}</option>
            {FONT_SIZES.map((sz) => (
              <option key={sz} value={sz} className="dark:bg-neutral-900">
                {sz}px
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const current = currentStyle.fontSize || 16;
              onStyleChange({ ...currentStyle, fontSize: Math.min(72, current + 2) });
            }}
            className="w-6 h-6 flex items-center justify-center rounded-lg text-gray-600 dark:text-neutral-300 hover:bg-white dark:hover:bg-neutral-700 font-bold text-xs"
            title="Increase Size"
          >
            +
          </button>
        </div>

        {/* 3. Bold (B) */}
        <button
          type="button"
          onClick={toggleBold}
          className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 transition-all ${
            isBold
              ? 'bg-[#2C8567] text-white font-bold shadow-xs'
              : 'bg-gray-50 dark:bg-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-700 border border-gray-200 dark:border-neutral-700 text-gray-700 dark:text-neutral-300'
          }`}
          title="Bold"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>

        {/* 3b. Uppercase Toggle (AA) */}
        <button
          type="button"
          onClick={toggleUppercase}
          className={`h-8 px-2 rounded-xl flex items-center justify-center shrink-0 text-xs font-semibold transition-all ${
            isUppercase
              ? 'bg-[#2C8567] text-white shadow-xs'
              : 'bg-gray-50 dark:bg-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-700 border border-gray-200 dark:border-neutral-700 text-gray-700 dark:text-neutral-300'
          }`}
          title="Toggle Uppercase"
        >
          AA
        </button>

        {/* 3c. Spacing (Letter Spacing & Line Height) */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowSpacingMenu(!showSpacingMenu)}
            className={`h-8 px-2.5 rounded-xl flex items-center gap-1 border text-xs font-medium transition-colors shadow-2xs ${
              showSpacingMenu
                ? 'bg-[#2C8567]/10 border-[#2C8567] text-[#2C8567]'
                : 'bg-gray-50 dark:bg-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-700 border-gray-200 dark:border-neutral-700 text-gray-700 dark:text-neutral-300'
            }`}
            title="Letter & Line Spacing"
          >
            <span>Spacing</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>

          {showSpacingMenu && (
            <div className="absolute top-10 left-0 z-50 p-3 bg-white dark:bg-[#14171d] rounded-xl shadow-2xl border border-gray-200 dark:border-neutral-800 w-56 space-y-3 text-xs animate-in fade-in zoom-in-95">
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  Letter Spacing
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { label: 'Tight', val: '-0.02em' },
                    { label: 'Normal', val: '0em' },
                    { label: 'Wide', val: '0.12em' },
                    { label: 'Luxury', val: '0.25em' },
                    { label: 'Ultra', val: '0.35em' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() =>
                        onStyleChange({ ...currentStyle, letterSpacing: opt.val })
                      }
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                        currentStyle.letterSpacing === opt.val
                          ? 'bg-[#2C8567] text-white border-[#2C8567]'
                          : 'bg-gray-50 dark:bg-neutral-800 border-gray-200 dark:border-neutral-700 hover:bg-gray-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-gray-100 dark:border-neutral-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  Line Height
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {['1', '1.2', '1.5', '1.8'].map((lh) => (
                    <button
                      key={lh}
                      type="button"
                      onClick={() =>
                        onStyleChange({ ...currentStyle, lineHeight: lh })
                      }
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                        currentStyle.lineHeight === lh
                          ? 'bg-[#2C8567] text-white border-[#2C8567]'
                          : 'bg-gray-50 dark:bg-neutral-800 border-gray-200 dark:border-neutral-700 hover:bg-gray-100'
                      }`}
                    >
                      {lh}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 4. Italic (I) */}
        <button
          type="button"
          onClick={toggleItalic}
          className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 transition-all ${
            isItalic
              ? 'bg-[#2C8567] text-white italic font-bold shadow-xs'
              : 'bg-gray-50 dark:bg-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-700 border border-gray-200 dark:border-neutral-700 text-gray-700 dark:text-neutral-300'
          }`}
          title="Italic"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        {/* 5. Color Picker */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowColorPicker(!showColorPicker)}
            className="h-8 px-2 bg-gray-50 dark:bg-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-700 border border-gray-200 dark:border-neutral-700 rounded-xl flex items-center gap-1.5 shadow-2xs"
            title="Text Color"
          >
            <div
              className="w-4 h-4 rounded-full border border-gray-300 dark:border-neutral-600 shadow-inner"
              style={{ backgroundColor: currentStyle.color || '#2b2725' }}
            />
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>

          {showColorPicker && (
            <div className="absolute top-10 left-0 z-50 p-3 bg-white dark:bg-[#14171d] rounded-xl shadow-2xl border border-gray-200 dark:border-neutral-800 w-52 space-y-2 animate-in fade-in zoom-in-95">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Preset Colors</span>
              <div className="grid grid-cols-5 gap-1.5">
                {LUXURY_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => {
                      setColor(c.value);
                      setShowColorPicker(false);
                    }}
                    className="w-7 h-7 rounded-lg border border-gray-200 dark:border-neutral-700 relative flex items-center justify-center transition-transform hover:scale-110"
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>
              <div className="pt-2 border-t border-gray-100 dark:border-neutral-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Custom Color</span>
                <input
                  type="color"
                  value={currentStyle.color || '#2b2725'}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-full h-8 rounded-lg cursor-pointer border border-gray-200 dark:border-neutral-700 p-0.5 mt-1"
                />
              </div>
            </div>
          )}
        </div>

        {/* 6. Alignment */}
        <div className="flex items-center bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-xl p-0.5 shrink-0 shadow-2xs">
          <button
            type="button"
            onClick={() => setTextAlign('left')}
            className={`p-1.5 rounded-lg text-gray-600 dark:text-neutral-400 transition-colors ${
              currentStyle.textAlign === 'left' ? 'bg-white dark:bg-neutral-700 shadow-xs text-[#2C8567] dark:text-emerald-400 font-bold' : ''
            }`}
            title="Align Left"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTextAlign('center')}
            className={`p-1.5 rounded-lg text-gray-600 dark:text-neutral-400 transition-colors ${
              currentStyle.textAlign === 'center' ? 'bg-white dark:bg-neutral-700 shadow-xs text-[#2C8567] dark:text-emerald-400 font-bold' : ''
            }`}
            title="Align Center"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setTextAlign('right')}
            className={`p-1.5 rounded-lg text-gray-600 dark:text-neutral-400 transition-colors ${
              currentStyle.textAlign === 'right' ? 'bg-white dark:bg-neutral-700 shadow-xs text-[#2C8567] dark:text-emerald-400 font-bold' : ''
            }`}
            title="Align Right"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 7. Directional Nudge Pad (Touch & Mobile Friendly - replaces hard drag!) */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setShowNudgeMenu(!showNudgeMenu)}
            className={`h-8 px-2.5 rounded-xl flex items-center gap-1.5 border text-xs font-semibold transition-colors shadow-2xs ${
              showNudgeMenu || currentStyle.offsetX || currentStyle.offsetY
                ? 'bg-[#2C8567]/10 border-[#2C8567] text-[#2C8567] dark:text-emerald-400'
                : 'bg-gray-50 dark:bg-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-700 border-gray-200 dark:border-neutral-700 text-gray-700 dark:text-neutral-300'
            }`}
            title="Nudge Position"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span className="text-[11px]">Nudge / Move</span>
          </button>

          {showNudgeMenu && (
            <div className="absolute top-10 right-0 sm:left-0 z-50 p-3 bg-white dark:bg-[#14171d] rounded-xl shadow-2xl border border-gray-200 dark:border-neutral-800 w-52 space-y-2.5 text-xs animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-neutral-800 pb-1.5">
                <span className="font-bold text-gray-700 dark:text-neutral-300 uppercase text-[10px] tracking-wider">
                  Position Controller
                </span>
                <button
                  type="button"
                  onClick={resetPosition}
                  className="text-[10px] font-semibold text-gray-500 hover:text-red-500 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>

              {/* 4-way Nudge cross */}
              <div className="flex flex-col items-center gap-1.5 py-1">
                <button
                  type="button"
                  onClick={() => nudge(0, -6)}
                  className="w-10 h-8 rounded-lg bg-gray-100 dark:bg-neutral-800 hover:bg-[#2C8567] hover:text-white flex items-center justify-center transition-colors shadow-2xs font-bold"
                  title="Move Up"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => nudge(-6, 0)}
                    className="w-10 h-8 rounded-lg bg-gray-100 dark:bg-neutral-800 hover:bg-[#2C8567] hover:text-white flex items-center justify-center transition-colors shadow-2xs font-bold"
                    title="Move Left"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <span className="text-[10px] font-mono text-gray-400 select-none">
                    {currentStyle.offsetX || 0},{currentStyle.offsetY || 0}
                  </span>
                  <button
                    type="button"
                    onClick={() => nudge(6, 0)}
                    className="w-10 h-8 rounded-lg bg-gray-100 dark:bg-neutral-800 hover:bg-[#2C8567] hover:text-white flex items-center justify-center transition-colors shadow-2xs font-bold"
                    title="Move Right"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => nudge(0, 6)}
                  className="w-10 h-8 rounded-lg bg-gray-100 dark:bg-neutral-800 hover:bg-[#2C8567] hover:text-white flex items-center justify-center transition-colors shadow-2xs font-bold"
                  title="Move Down"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Done / Close Button */}
        <button
          type="button"
          onClick={onDeselect}
          className="p-1.5 hover:bg-gray-100 dark:hover:bg-neutral-800 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-white ml-auto shrink-0 transition-colors"
          title="Done Editing"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
