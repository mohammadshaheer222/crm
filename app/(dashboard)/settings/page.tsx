'use client';

import React, { useState } from 'react';
import {
  Database,
  Download,
  Sun,
  Moon,
  Laptop,
  Check,
  ShieldCheck,
  Calendar,
  Palette,
  RotateCcw,
  Copy,
  Sparkles,
  Layers,
  Activity,
  SlidersHorizontal,
  Sliders,
  CheckCircle2,
  Pipette,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/components/theme/ThemeProvider';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

// One-Click Studio Theme Palettes (Harmonious Primary + Secondary pairs)
const BRAND_THEMES = [
  {
    id: 'emerald',
    name: 'Emerald Studio',
    primary: '#17AA5C',
    secondary: '#111827',
    badge: 'Default',
  },
  {
    id: 'sapphire',
    name: 'Royal Sapphire',
    primary: '#2563EB',
    secondary: '#0F172A',
    badge: 'Classic',
  },
  {
    id: 'violet',
    name: 'Electric Violet',
    primary: '#7C3AED',
    secondary: '#18181B',
    badge: 'Creative',
  },
  {
    id: 'rose',
    name: 'Luxury Rose',
    primary: '#E11D48',
    secondary: '#1F2937',
    badge: 'Wedding',
  },
  {
    id: 'amber',
    name: 'Sunset Amber',
    primary: '#D97706',
    secondary: '#1E293B',
    badge: 'Warm',
  },
  {
    id: 'teal',
    name: 'Editorial Teal',
    primary: '#0D9488',
    secondary: '#064E3B',
    badge: 'Modern',
  },
  {
    id: 'obsidian',
    name: 'Minimal Carbon',
    primary: '#111827',
    secondary: '#0B0F19',
    badge: 'Dark',
  },
];

// Curated Primary Color Swatches
const PRIMARY_SWATCHES = [
  { name: 'Emerald', hex: '#17AA5C' },
  { name: 'Sapphire', hex: '#2563EB' },
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Violet', hex: '#7C3AED' },
  { name: 'Rose', hex: '#E11D48' },
  { name: 'Amber', hex: '#D97706' },
  { name: 'Teal', hex: '#0D9488' },
  { name: 'Obsidian', hex: '#111827' },
];

// Curated Secondary Tone Swatches
const SECONDARY_SWATCHES = [
  { name: 'Obsidian', hex: '#111827' },
  { name: 'Slate', hex: '#1E293B' },
  { name: 'Zinc', hex: '#18181B' },
  { name: 'Navy', hex: '#0F172A' },
  { name: 'Forest', hex: '#064E3B' },
  { name: 'Plum', hex: '#3B0764' },
];

export default function SettingsPage() {
  const { user } = useAuth();
  const {
    theme: activeTheme,
    setTheme,
    primaryColor,
    secondaryColor,
    setPrimaryColor,
    setSecondaryColor,
    resetBrandColors,
  } = useTheme();
  const [downloadingBackup, setDownloadingBackup] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyHex = (hex: string, label: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(hex);
      setCopiedKey(hex);
      setTimeout(() => setCopiedKey(null), 1500);
      toast.success(`${label} (${hex}) copied to clipboard`);
    }
  };

  const applyBrandTheme = (theme: typeof BRAND_THEMES[0]) => {
    setPrimaryColor(theme.primary);
    setSecondaryColor(theme.secondary);
    toast.success(`Applied ${theme.name} palette`);
  };

  const handleDownloadBackup = async () => {
    setDownloadingBackup(true);
    try {
      const res = await fetch('/api/backup');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to download backup');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `crm_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Database backup downloaded successfully');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Backup download failed';
      toast.error(msg);
    } finally {
      setDownloadingBackup(false);
    }
  };

  return (
    <div className="space-y-6 pb-16 font-sans">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl shadow-xs border border-gray-100 dark:border-neutral-800 animate-fade-up">
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
          Settings
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 mt-1 font-medium">
          Customize interface themes, brand colors, and download offline database backups.
        </p>
      </div>

      {/* Appearance & Theme Setting */}
      <div className="bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl shadow-xs border border-gray-100 dark:border-neutral-800 space-y-4 animate-fade-up delay-75">
        <div>
          <div className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-amber-500" />
            <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
              Appearance & Color Mode
            </h3>
          </div>
          <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1 font-medium leading-relaxed">
            Choose your preferred interface theme. You can switch between Light, Dark, or sync with your system preference.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
              activeTheme === 'light'
                ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 bg-[var(--primary)]/5 dark:bg-[var(--primary)]/10 shadow-xs'
                : 'border-gray-200 dark:border-neutral-700 hover:border-gray-300 dark:hover:border-neutral-600 hover:bg-gray-50/60 dark:hover:bg-neutral-800/60'
            }`}
          >
            <div className="p-2.5 rounded-2xl bg-amber-50 text-amber-600 shrink-0">
              <Sun className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-xs text-gray-900 dark:text-white">Light Mode</span>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300 px-1.5 py-0.5 rounded-2xl">Default</span>
                </div>
                {activeTheme === 'light' && <Check className="w-4 h-4 text-[var(--primary)]" />}
              </div>
              <p className="text-[11px] text-gray-400 dark:text-neutral-400 mt-0.5 font-medium">Clean high-contrast daytime interface</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
              activeTheme === 'dark'
                ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 bg-[var(--primary)]/5 dark:bg-[var(--primary)]/10 shadow-xs'
                : 'border-gray-200 dark:border-neutral-700 hover:border-gray-300 dark:hover:border-neutral-600 hover:bg-gray-50/60 dark:hover:bg-neutral-800/60'
            }`}
          >
            <div className="p-2.5 rounded-2xl bg-neutral-800 text-amber-400 shrink-0">
              <Moon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-gray-900 dark:text-white">Dark Mode</span>
                {activeTheme === 'dark' && <Check className="w-4 h-4 text-[var(--primary)]" />}
              </div>
              <p className="text-[11px] text-gray-400 dark:text-neutral-400 mt-0.5 font-medium">Sleek carbon palette for night shoots</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('system')}
            className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
              activeTheme === 'system'
                ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 bg-[var(--primary)]/5 dark:bg-[var(--primary)]/10 shadow-xs'
                : 'border-gray-200 dark:border-neutral-700 hover:border-gray-300 dark:hover:border-neutral-600 hover:bg-gray-50/60 dark:hover:bg-neutral-800/60'
            }`}
          >
            <div className="p-2.5 rounded-2xl bg-blue-50 text-blue-600 shrink-0">
              <Laptop className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-gray-900 dark:text-white">System Sync</span>
                {activeTheme === 'system' && <Check className="w-4 h-4 text-[var(--primary)]" />}
              </div>
              <p className="text-[11px] text-gray-400 dark:text-neutral-400 mt-0.5 font-medium">Automatically follows device OS settings</p>
            </div>
          </button>
        </div>
      </div>

      {/* Brand & Accent Studio (Premium Redesigned Experience) */}
      <div className="bg-white dark:bg-[#14171d] p-5 sm:p-7 rounded-2xl shadow-xs border border-gray-100 dark:border-neutral-800 space-y-6 animate-fade-up delay-150">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-neutral-800/70">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-2xl flex items-center justify-center shadow-xs text-white transition-colors duration-300"
                style={{ backgroundColor: primaryColor }}
              >
                <Palette className="w-4 h-4" />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-black text-gray-900 dark:text-white tracking-tight">
                  Brand & Accent Studio
                </h3>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider transition-colors"
                  style={{
                    backgroundColor: `${primaryColor}18`,
                    color: primaryColor,
                    border: `1px solid ${primaryColor}30`,
                  }}
                >
                  Live Sync
                </span>
              </div>
            </div>
            <p className="text-xs text-gray-500 dark:text-neutral-400 font-medium leading-relaxed max-w-2xl">
              Choose your studio signature brand colors. Primary color controls main buttons, progress bars, active navigation, and custom scrollbars.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={resetBrandColors}
            className="h-9 px-3.5 text-xs font-bold gap-2 rounded-2xl border-gray-200 dark:border-neutral-700 hover:border-gray-300 dark:hover:border-neutral-600 cursor-pointer self-start sm:self-auto shrink-0 shadow-2xs transition-all hover:bg-gray-50 dark:hover:bg-neutral-800"
          >
            <RotateCcw className="w-3.5 h-3.5 text-gray-500" />
            <span>Reset to Emerald (#17AA5C)</span>
          </Button>
        </div>

        {/* 1. Quick One-Click Harmonized Palettes */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-gray-700 dark:text-neutral-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" style={{ color: primaryColor }} />
              <span>One-Click Studio Themes</span>
            </span>
            <span className="text-[11px] text-gray-400 font-medium">Click any theme to pair colors instantly</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
            {BRAND_THEMES.map((theme) => {
              const isActive =
                primaryColor.toLowerCase() === theme.primary.toLowerCase() &&
                secondaryColor.toLowerCase() === theme.secondary.toLowerCase();

              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => applyBrandTheme(theme)}
                  className={`p-3 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between gap-2.5 cursor-pointer card-hover ${
                    isActive
                      ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 bg-white dark:bg-neutral-800 shadow-xs'
                      : 'border-gray-200/70 dark:border-neutral-800 bg-gray-50/50 dark:bg-neutral-900/40 hover:bg-white dark:hover:bg-neutral-800 hover:border-gray-300 dark:hover:border-neutral-700'
                  }`}
                >
                  {/* Color Pip Duo */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center -space-x-1">
                      <span
                        className="w-5 h-5 rounded-full shadow-2xs ring-2 ring-white dark:ring-neutral-900"
                        style={{ backgroundColor: theme.primary }}
                      />
                      <span
                        className="w-4 h-4 rounded-full shadow-2xs ring-2 ring-white dark:ring-neutral-900"
                        style={{ backgroundColor: theme.secondary }}
                      />
                    </div>
                    {isActive ? (
                      <Check className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
                    ) : (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-gray-500 dark:text-neutral-400">
                        {theme.badge}
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-extrabold text-gray-900 dark:text-white truncate">
                      {theme.name}
                    </p>
                    <p className="text-[10px] font-mono text-gray-400 mt-0.5">
                      {theme.primary}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Custom Fine-Tuning: Primary & Secondary Swatches + Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {/* Primary Accent Block */}
          <div className="p-4 sm:p-5 rounded-2xl border border-gray-200/70 dark:border-neutral-800 bg-gray-50/40 dark:bg-neutral-900/40 space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-white">
                  Primary Accent
                </span>
                <p className="text-[11px] text-gray-500 mt-0.5">Buttons, tabs, active indicators & scrollbars</p>
              </div>

              {/* Direct Hex input & Native Color Trigger */}
              <div className="flex items-center gap-1.5 bg-white dark:bg-[#14171d] p-1 rounded-2xl border border-gray-200 dark:border-neutral-700 shadow-2xs">
                {/* Native Color Picker Trigger */}
                <div className="relative group shrink-0">
                  <div
                    className="w-7 h-7 rounded-2xl shadow-2xs border border-black/10 flex items-center justify-center cursor-pointer transition-transform group-hover:scale-105"
                    style={{ backgroundColor: primaryColor }}
                    title="Click to pick custom color"
                  >
                    <Pipette className="w-3 h-3 text-white drop-shadow-xs" />
                  </div>
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    title="Pick custom primary color"
                  />
                </div>

                <input
                  type="text"
                  value={primaryColor.toUpperCase()}
                  onChange={(e) => {
                    let val = e.target.value;
                    if (!val.startsWith('#')) val = '#' + val;
                    if (val.length <= 7) {
                      setPrimaryColor(val);
                    }
                  }}
                  maxLength={7}
                  placeholder="#17AA5C"
                  className="font-mono text-xs font-bold text-gray-800 dark:text-white bg-transparent border-none p-0 focus:outline-hidden w-20 text-center"
                />

                <button
                  type="button"
                  onClick={() => copyHex(primaryColor, 'Primary Accent')}
                  className="p-1 rounded-2xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
                  title="Copy Hex"
                >
                  {copiedKey === primaryColor ? (
                    <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Tactile Swatch Circles */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {PRIMARY_SWATCHES.map((s) => {
                const isSelected = primaryColor.toLowerCase() === s.hex.toLowerCase();
                return (
                  <button
                    key={s.hex}
                    type="button"
                    onClick={() => setPrimaryColor(s.hex)}
                    title={s.name}
                    className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[var(--primary)] ring-offset-2 dark:ring-offset-neutral-900 scale-110 shadow-sm'
                        : 'hover:scale-105 opacity-90 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: s.hex }}
                  >
                    {isSelected && <Check className="w-4 h-4 text-white drop-shadow-xs" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Secondary Tone Block */}
          <div className="p-4 sm:p-5 rounded-2xl border border-gray-200/70 dark:border-neutral-800 bg-gray-50/40 dark:bg-neutral-900/40 space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-gray-900 dark:text-white">
                  Secondary Tone
                </span>
                <p className="text-[11px] text-gray-500 mt-0.5">Secondary actions, dark badges & contrast accents</p>
              </div>

              {/* Direct Hex input & Native Color Trigger */}
              <div className="flex items-center gap-1.5 bg-white dark:bg-[#14171d] p-1 rounded-2xl border border-gray-200 dark:border-neutral-700 shadow-2xs">
                {/* Native Color Picker Trigger */}
                <div className="relative group shrink-0">
                  <div
                    className="w-7 h-7 rounded-2xl shadow-2xs border border-black/10 flex items-center justify-center cursor-pointer transition-transform group-hover:scale-105"
                    style={{ backgroundColor: secondaryColor }}
                    title="Click to pick custom color"
                  >
                    <Pipette className="w-3 h-3 text-white drop-shadow-xs" />
                  </div>
                  <input
                    type="color"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    title="Pick custom secondary color"
                  />
                </div>

                <input
                  type="text"
                  value={secondaryColor.toUpperCase()}
                  onChange={(e) => {
                    let val = e.target.value;
                    if (!val.startsWith('#')) val = '#' + val;
                    if (val.length <= 7) {
                      setSecondaryColor(val);
                    }
                  }}
                  maxLength={7}
                  placeholder="#111827"
                  className="font-mono text-xs font-bold text-gray-800 dark:text-white bg-transparent border-none p-0 focus:outline-hidden w-20 text-center"
                />

                <button
                  type="button"
                  onClick={() => copyHex(secondaryColor, 'Secondary Tone')}
                  className="p-1 rounded-2xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
                  title="Copy Hex"
                >
                  {copiedKey === secondaryColor ? (
                    <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Tactile Swatch Circles */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {SECONDARY_SWATCHES.map((s) => {
                const isSelected = secondaryColor.toLowerCase() === s.hex.toLowerCase();
                return (
                  <button
                    key={s.hex}
                    type="button"
                    onClick={() => setSecondaryColor(s.hex)}
                    title={s.name}
                    className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[var(--primary)] ring-offset-2 dark:ring-offset-neutral-900 scale-110 shadow-sm'
                        : 'hover:scale-105 opacity-90 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: s.hex }}
                  >
                    {isSelected && <Check className="w-4 h-4 text-white drop-shadow-xs" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3. Live Interactive Mini-Mockup Preview (Compact & Crystal Clear) */}
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-gray-50/80 via-white to-gray-50/40 dark:from-neutral-900/50 dark:via-[#14171d] dark:to-neutral-900/40 border border-gray-200/70 dark:border-neutral-800 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 dark:border-neutral-800 pb-2.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-gray-500 dark:text-neutral-400 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" style={{ color: primaryColor }} />
              <span>Real-Time Interface Reflection</span>
            </span>
            <span className="text-[11px] font-semibold text-gray-400">
              Live components responding to this palette
            </span>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Left: Lead Card Sample */}
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center text-white font-extrabold text-sm shadow-xs shrink-0"
                style={{ backgroundColor: primaryColor }}
              >
                RP
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-extrabold text-gray-900 dark:text-white truncate">
                    Pooja & Kabir Wedding
                  </span>
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-2xs"
                    style={{
                      backgroundColor: `${primaryColor}15`,
                      color: primaryColor,
                      border: `1px solid ${primaryColor}30`,
                    }}
                  >
                    <Check className="w-3 h-3" />
                    <span>Confirmed Shoot</span>
                  </span>
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="w-32 h-2 rounded-full bg-gray-100 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: '80%', backgroundColor: primaryColor }}
                    />
                  </div>
                  <span className="text-[10px] font-bold font-mono" style={{ color: primaryColor }}>
                    80% Ready
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Live Buttons */}
            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              <button
                type="button"
                className="h-9 px-4 rounded-2xl text-xs font-bold text-white shadow-xs flex items-center gap-1.5 transition-all hover:opacity-90 active:scale-95 cursor-pointer"
                style={{ backgroundColor: primaryColor }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Primary CTA</span>
              </button>

              <button
                type="button"
                className="h-9 px-4 rounded-2xl text-xs font-bold text-white shadow-xs flex items-center gap-1.5 transition-all hover:opacity-90 active:scale-95 cursor-pointer"
                style={{ backgroundColor: secondaryColor }}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Secondary Button</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Database Backup & Client Export */}
      <div className="bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl shadow-xs border border-gray-100 dark:border-neutral-800 space-y-4 animate-fade-up delay-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                Download Client Records & Studio Backup
              </h3>
            </div>
            <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1 font-medium leading-relaxed">
              Download an organized, complete backup of all your client profiles, shoot dates, deliverables, and payment receipts (.json).
            </p>
          </div>

          <Button
            onClick={handleDownloadBackup}
            disabled={downloadingBackup || user?.role !== 'admin'}
            className="flex items-center gap-2 bg-[var(--primary)] hover:opacity-90 text-white rounded-2xl shadow-xs px-4 py-2 text-xs font-bold shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{downloadingBackup ? 'Exporting...' : 'Download Client Backup'}</span>
          </Button>
        </div>

        <div className="p-4 rounded-2xl bg-gray-50 dark:bg-neutral-800/60 text-xs text-gray-600 dark:text-neutral-400 space-y-1.5 border border-gray-100 dark:border-neutral-800">
          <div className="flex items-center gap-1.5 font-bold text-gray-800 dark:text-neutral-200">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Client Data Protection & Offline Access</span>
          </div>
          <p className="text-[11px] text-gray-500 dark:text-neutral-400 leading-relaxed font-medium">
            The downloaded file includes a clean, easy-to-read client summary (names, contact numbers, event dates, and payment balances) along with full database collections so you can review or preserve your studio records anytime.
          </p>
        </div>
      </div>
    </div>
  );
}
