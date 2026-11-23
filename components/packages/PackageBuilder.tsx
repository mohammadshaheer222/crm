'use client';
import { useState, useRef, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  Save,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Sparkles,
  Upload,
  Check,
  Eye,
  Type,
  Sliders,
  DollarSign,
  Palette,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  BookOpen,
  UserCheck,
  Phone,
  Globe,
  FileText,
  Search,
  CheckCircle2,
} from 'lucide-react';
import { PackageData, Client, TextStyleConfig } from '@/types';
import { DEFAULT_PACKAGE, DEFAULT_BOOKLET_PAGES } from '@/lib/defaultPackage';
import { ALL_FONTS, FONT_WEIGHTS, FONT_SIZES, LUXURY_COLORS, ensureGoogleFontLoaded } from '@/lib/fonts';
import { PackageBooklet } from './PackageBooklet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';

const CURATED_COVERS = [
  {
    name: 'Classic Black & White',
    url: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=1200',
  },
  {
    name: 'Golden Hour Silhouette',
    url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&q=80&w=1200',
  },
  {
    name: 'Editorial Luxury Wedding',
    url: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&q=80&w=1200',
  },
  {
    name: 'Intimate Ceremony',
    url: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&q=80&w=1200',
  },
];

interface PackageBuilderProps {
  initialData?: PackageData;
  clients?: Client[];
  onSaved?: (savedPkg: PackageData) => void;
}

export function PackageBuilder({
  initialData,
  clients = [],
  onSaved,
}: PackageBuilderProps) {
  const [pkg, setPkg] = useState<PackageData>(() => {
    const base = initialData || DEFAULT_PACKAGE;
    const pageBgs = { ...(base.pageBackgrounds || {}) };
    if (base.coverImage && pageBgs.cover && !pageBgs.cover.image) {
      pageBgs.cover = { ...pageBgs.cover, image: base.coverImage };
    }
    return {
      ...base,
      pagesList:
        base.pagesList && base.pagesList.length > 0
          ? base.pagesList
          : DEFAULT_BOOKLET_PAGES,
      pageBackgrounds: pageBgs,
    };
  });

  const [uploadedCover, setUploadedCover] = useState<string | null>(() => {
    const base = initialData || DEFAULT_PACKAGE;
    if (base.coverImage && !CURATED_COVERS.some((c) => c.url === base.coverImage)) {
      return base.coverImage;
    }
    return null;
  });

  const [currentPage, setCurrentPage] = useState(0); // 0-7
  const [viewAll, setViewAll] = useState(false);
  const [saving, setSaving] = useState(false);
  // Default to 'canvas' for visual booklet preview
  const [activeViewMode, setActiveViewMode] = useState<'editor' | 'canvas'>('canvas');
  const [activeEditorSection, setActiveEditorSection] = useState<'cover' | 'welcome' | 'pricing' | 'deliverables' | 'terms' | 'contact' | 'fonts' | 'client'>('cover');
  const [fontSearch, setFontSearch] = useState('');
  const [mounted, setMounted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Ensure default fonts are loaded
  useEffect(() => {
    if (pkg.headlineFont) ensureGoogleFontLoaded(pkg.headlineFont);
    if (pkg.scriptFont) ensureGoogleFontLoaded(pkg.scriptFont);
    if (pkg.bodyFont) ensureGoogleFontLoaded(pkg.bodyFont);
  }, [pkg.headlineFont, pkg.scriptFont, pkg.bodyFont]);

  // Handle Cover file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image size should be under 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          const imgUrl = event.target!.result as string;
          setUploadedCover(imgUrl);
          setPkg((prev) => ({
            ...prev,
            coverImage: imgUrl,
            pageBackgrounds: {
              ...(prev.pageBackgrounds || {}),
              cover: {
                ...(prev.pageBackgrounds?.cover || {}),
                image: imgUrl,
              },
            },
          }));
          toast.success('Cover image updated');
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDeleteCoverImage = () => {
    setUploadedCover(null);
    setPkg((prev) => ({
      ...prev,
      coverImage: '',
      pageBackgrounds: {
        ...(prev.pageBackgrounds || {}),
        cover: {
          ...(prev.pageBackgrounds?.cover || {}),
          image: '',
        },
      },
    }));
    toast.info('Cover photo removed. Default background applied.');
  };

  // Helper to nudge element position without touching or dragging
  const nudgeElement = (elementId: string, dx: number, dy: number) => {
    setPkg((prev) => {
      const existing = prev.textStyles?.[elementId] || {};
      const currentX = existing.offsetX || 0;
      const currentY = existing.offsetY || 0;
      return {
        ...prev,
        textStyles: {
          ...(prev.textStyles || {}),
          [elementId]: {
            ...existing,
            offsetX: currentX + dx,
            offsetY: currentY + dy,
          },
        },
      };
    });
  };

  const resetElementPosition = (elementId: string) => {
    setPkg((prev) => {
      const existing = prev.textStyles?.[elementId] || {};
      return {
        ...prev,
        textStyles: {
          ...(prev.textStyles || {}),
          [elementId]: {
            ...existing,
            offsetX: 0,
            offsetY: 0,
            marginTop: 0,
          },
        },
      };
    });
    toast.success('Position reset to default');
  };

  // Deliverables item handlers
  const handleAddDeliverable = () => {
    setPkg((prev) => ({
      ...prev,
      deliverables: [...(prev.deliverables || []), 'New Service Deliverable Item'],
    }));
  };

  const handleUpdateDeliverable = (idx: number, text: string) => {
    setPkg((prev) => {
      const list = [...(prev.deliverables || [])];
      list[idx] = text;
      return { ...prev, deliverables: list };
    });
  };

  const handleDeleteDeliverable = (idx: number) => {
    setPkg((prev) => ({
      ...prev,
      deliverables: (prev.deliverables || []).filter((_, i) => i !== idx),
    }));
  };

  // Print PDF
  const handlePrintPDF = async () => {
    const toastId = toast.loading('Preparing high-resolution proposal PDF...');
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
    } catch (err) {
      console.error('Error preparing print:', err);
    } finally {
      toast.dismiss(toastId);
    }
    window.print();
  };

  // Save to DB
  const handleSave = async () => {
    setSaving(true);
    try {
      const url = pkg._id ? `/api/packages/${pkg._id}` : '/api/packages';
      const method = pkg._id ? 'PATCH' : 'POST';

      const cleanPageBackgrounds = { ...(pkg.pageBackgrounds || {}) };
      if (pkg.coverImage) {
        cleanPageBackgrounds.cover = {
          ...(cleanPageBackgrounds.cover || {}),
          image: pkg.coverImage,
        };
      } else if (cleanPageBackgrounds.cover) {
        cleanPageBackgrounds.cover = {
          ...(cleanPageBackgrounds.cover || {}),
          image: '',
        };
      }

      const payload = {
        ...pkg,
        pagesList:
          pkg.pagesList && pkg.pagesList.length > 0
            ? pkg.pagesList
            : DEFAULT_BOOKLET_PAGES,
        pageBackgrounds: cleanPageBackgrounds,
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save package');

      toast.success(pkg._id ? 'Package updated' : 'Package saved successfully');
      setPkg(data.data);
      onSaved?.(data.data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error saving package';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  // Filter Google Fonts for dropdown
  const filteredFonts = useMemo(() => {
    if (!fontSearch) return ALL_FONTS;
    return ALL_FONTS.filter((f) =>
      f.label.toLowerCase().includes(fontSearch.toLowerCase()) ||
      f.family.toLowerCase().includes(fontSearch.toLowerCase())
    );
  }, [fontSearch]);

  return (
    <div className="space-y-4">
      {/* Top Header & Mode Control Bar */}
      <div className="no-print bg-white dark:bg-[#14171d] p-3 sm:p-4 rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white leading-tight flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#111827]" />
              Package & Proposal Studio
            </h1>
            <p className="text-xs text-gray-500 dark:text-neutral-400">
              User-friendly editor for luxury 8-page proposals • Desktop & Mobile optimized
            </p>
          </div>

          {/* Segmented View Mode Switcher (Visible on both Mobile and Desktop) */}
          <div className="flex items-center bg-gray-100 dark:bg-neutral-800 p-0.5 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveViewMode('editor')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeViewMode === 'editor'
                  ? 'bg-[#111827] text-white shadow-xs'
                  : 'text-gray-600 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Easy Editor</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveViewMode('canvas')}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeViewMode === 'canvas'
                  ? 'bg-[#111827] text-white shadow-xs'
                  : 'text-gray-600 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Canvas Preview</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setViewAll(!viewAll)}
            className="text-xs h-8 px-2.5 rounded-xl border-gray-200 dark:border-neutral-700"
          >
            <Eye className="w-3.5 h-3.5 mr-1.5 text-[#111827]" />
            {viewAll ? 'Single Page' : `All ${pkg.pagesList?.length || 8} Pages`}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handlePrintPDF}
            className="text-xs h-8 px-3 rounded-xl border-gray-200 dark:border-neutral-700 bg-gray-50 dark:bg-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-700 text-gray-800 dark:text-neutral-200"
          >
            <Printer className="w-3.5 h-3.5 mr-1.5" />
            Download PDF
          </Button>

          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving}
            className="text-xs h-8 px-4 rounded-xl bg-[var(--primary)] hover:opacity-90 text-white font-bold shadow-xs cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 mr-1.5" />
            {saving ? 'Saving...' : 'Save Package'}
          </Button>
        </div>
      </div>

      {/* Main Studio Container */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Side: Easy Form Editor (Active on 'editor' view, or desktop side-by-side) */}
        <div
          className={`lg:col-span-5 bg-white dark:bg-[#14171d] p-4 sm:p-5 rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-xs space-y-4 max-h-[calc(100vh-140px)] overflow-y-auto modal-scroll ${
            activeViewMode === 'editor' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Section Navigation Tabs */}
          <div className="space-y-1 pb-2 border-b border-gray-100 dark:border-neutral-800">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Select Section to Edit:
            </span>
            <div className="flex items-center gap-1 overflow-x-auto pb-1 visible-horizontal-scrollbar">
              {[
                { id: 'cover', label: '1. Cover & Photo' },
                { id: 'welcome', label: '2. Welcome Story' },
                { id: 'pricing', label: '3. Pricing & Terms' },
                { id: 'deliverables', label: '4. Deliverables' },
                { id: 'contact', label: '5. Contact' },
                { id: 'fonts', label: '🔤 Google Fonts' },
                { id: 'client', label: '👤 Client Fill' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveEditorSection(tab.id as any)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    activeEditorSection === tab.id
                      ? 'bg-[#111827] text-white shadow-xs'
                      : 'bg-gray-50 dark:bg-neutral-800 text-gray-600 dark:text-neutral-400 hover:bg-gray-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* SECTION 1: COVER & BRANDING */}
          {activeEditorSection === 'cover' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-neutral-200">
                  Cover Information
                </h3>
                <p className="text-[11px] text-gray-500">
                  Fill in the studio name, couple details, and cover imagery.
                </p>
              </div>

              {/* Cover Brand & Subtitle */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <Label className="text-[10px] font-semibold text-gray-500">Studio / Brand Name</Label>
                  <Input
                    value={pkg.coverBrand}
                    onChange={(e) => setPkg({ ...pkg, coverBrand: e.target.value })}
                    placeholder="e.g. STUDIO NAME"
                    className="h-8 text-xs font-bold mt-1 uppercase"
                  />
                  {/* Position Nudge for Brand */}
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[9px] text-gray-400">Nudge:</span>
                    <button
                      type="button"
                      onClick={() => nudgeElement('cover-brand', 0, -5)}
                      className="p-1 rounded bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200"
                      title="Nudge Up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgeElement('cover-brand', 0, 5)}
                      className="p-1 rounded bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200"
                      title="Nudge Down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => resetElementPosition('cover-brand')}
                      className="text-[9px] text-gray-400 hover:text-red-500 ml-1"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                <div>
                  <Label className="text-[10px] font-semibold text-gray-500">Subtitle / Tag</Label>
                  <Input
                    value={pkg.coverSubtitle}
                    onChange={(e) => setPkg({ ...pkg, coverSubtitle: e.target.value })}
                    placeholder="e.g. Production"
                    className="h-8 text-xs mt-1"
                  />
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[9px] text-gray-400">Nudge:</span>
                    <button
                      type="button"
                      onClick={() => nudgeElement('cover-sub', 0, -5)}
                      className="p-1 rounded bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200"
                      title="Nudge Up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => nudgeElement('cover-sub', 0, 5)}
                      className="p-1 rounded bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200"
                      title="Nudge Down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => resetElementPosition('cover-sub')}
                      className="text-[9px] text-gray-400 hover:text-red-500 ml-1"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              </div>

              {/* Tagline / Wedding Heading */}
              <div>
                <Label className="text-[10px] font-semibold text-gray-500">Proposal Headline / Tagline</Label>
                <Input
                  value={pkg.tagline}
                  onChange={(e) => setPkg({ ...pkg, tagline: e.target.value })}
                  placeholder="e.g. A Bespoke Wedding Cinema & Photography Collection"
                  className="h-8 text-xs mt-1"
                />
              </div>

              {/* Cover Photo Selection */}
              <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-neutral-800">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-gray-800 dark:text-neutral-200">
                    Cover Photo
                  </Label>
                  <div className="flex items-center gap-2">
                    {pkg.coverImage && (
                      <button
                        type="button"
                        onClick={handleDeleteCoverImage}
                        className="text-[10px] text-red-600 hover:underline flex items-center gap-1 font-semibold"
                      >
                        <Trash2 className="w-3 h-3" /> Remove Photo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[10px] text-[#111827] hover:underline flex items-center gap-1 font-semibold"
                    >
                      <Upload className="w-3 h-3" /> Upload Custom
                    </button>
                  </div>
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept="image/*"
                  className="hidden"
                />

                {/* Uploaded image if exists */}
                {uploadedCover && (
                  <div className="relative h-20 rounded-xl overflow-hidden border border-gray-200 group">
                    <img src={uploadedCover} alt="Custom cover" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-between px-3 text-white">
                      <span className="text-xs font-semibold">Your Uploaded Image</span>
                      <span className="text-[10px] bg-[#111827] text-white px-2 py-0.5 rounded-full font-bold">
                        Active
                      </span>
                    </div>
                  </div>
                )}

                {/* Preset Covers Grid */}
                <span className="text-[10px] text-gray-400 uppercase font-semibold">Curated Editorial Presets:</span>
                <div className="grid grid-cols-2 gap-2">
                  {CURATED_COVERS.map((cov, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setPkg((prev) => ({
                          ...prev,
                          coverImage: cov.url,
                          pageBackgrounds: {
                            ...(prev.pageBackgrounds || {}),
                            cover: {
                              ...(prev.pageBackgrounds?.cover || {}),
                              image: cov.url,
                            },
                          },
                        }))
                      }
                      className={`relative h-16 rounded-xl overflow-hidden border transition-all cursor-pointer ${
                        pkg.coverImage === cov.url
                          ? 'ring-2 ring-[#111827] border-transparent shadow-xs'
                          : 'border-gray-200 hover:opacity-90'
                      }`}
                    >
                      <img src={cov.url} alt={cov.name} className="w-full h-full object-cover" />
                      {pkg.coverImage === cov.url && (
                        <span className="absolute top-1 right-1 bg-[#111827] text-white rounded-full p-0.5 shadow-xs">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <span className="absolute bottom-1 left-1.5 text-[9px] text-white font-medium drop-shadow-sm">
                        {cov.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: WELCOME & STORY */}
          {activeEditorSection === 'welcome' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-neutral-200">
                  Page 2: Welcome Story
                </h3>
                <p className="text-[11px] text-gray-500">
                  Introduce your studio philosophy and personalized note to the couple.
                </p>
              </div>

              <div>
                <Label className="text-[10px] font-semibold text-gray-500">Welcome Title</Label>
                <Input
                  value={pkg.whoWeAreTitle}
                  onChange={(e) => setPkg({ ...pkg, whoWeAreTitle: e.target.value })}
                  placeholder="e.g. WHO WE ARE"
                  className="h-8 text-xs mt-1 font-bold"
                />
              </div>

              <div>
                <Label className="text-[10px] font-semibold text-gray-500">Welcome Letter / Story Body</Label>
                <Textarea
                  value={pkg.whoWeAreText}
                  onChange={(e) => setPkg({ ...pkg, whoWeAreText: e.target.value })}
                  rows={6}
                  placeholder="Tell the couple what makes your craft unique..."
                  className="text-xs mt-1"
                />
              </div>

              <div>
                <Label className="text-[10px] font-semibold text-gray-500">Footer Signature Note</Label>
                <Input
                  value={pkg.whoWeAreFooter || ''}
                  onChange={(e) => setPkg({ ...pkg, whoWeAreFooter: e.target.value })}
                  placeholder="e.g. Warmly, The Creative Team"
                  className="h-8 text-xs mt-1"
                />
              </div>
            </div>
          )}

          {/* SECTION 3: PRICING & INVESTMENT */}
          {activeEditorSection === 'pricing' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-neutral-200">
                  Pricing & Commercials
                </h3>
                <p className="text-[11px] text-gray-500">
                  Set the total package price, breakdown, and payment notes.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <Label className="text-[10px] font-semibold text-gray-500">Total Price Amount</Label>
                  <Input
                    value={pkg.totalAmount}
                    onChange={(e) => setPkg({ ...pkg, totalAmount: e.target.value })}
                    placeholder="e.g. 55,000/- or 1,50,000/-"
                    className="h-8 text-xs font-bold text-[#111827] mt-1 font-mono"
                  />
                </div>
                <div>
                  <Label className="text-[10px] font-semibold text-gray-500">Price Note / Travel</Label>
                  <Input
                    value={pkg.amountNote}
                    onChange={(e) => setPkg({ ...pkg, amountNote: e.target.value })}
                    placeholder="e.g. (Taxes included • Travel extra)"
                    className="h-8 text-xs mt-1 text-gray-600"
                  />
                </div>
              </div>

              <div>
                <Label className="text-[10px] font-semibold text-gray-500">Price Title</Label>
                <Input
                  value={pkg.pricelistTitle || 'PRICELIST'}
                  onChange={(e) => setPkg({ ...pkg, pricelistTitle: e.target.value })}
                  className="h-8 text-xs mt-1 uppercase"
                />
              </div>

              <div>
                <Label className="text-[10px] font-semibold text-gray-500">Price Subtitle</Label>
                <Input
                  value={pkg.pricelistSubtitle || 'Complete Collection Details'}
                  onChange={(e) => setPkg({ ...pkg, pricelistSubtitle: e.target.value })}
                  className="h-8 text-xs mt-1"
                />
              </div>
            </div>
          )}

          {/* SECTION 4: DELIVERABLES */}
          {activeEditorSection === 'deliverables' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-neutral-200">
                    Services & Deliverables
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    Add or modify shoot coverage and deliverables.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddDeliverable}
                  className="h-7 text-xs px-2 gap-1 rounded-lg text-[#111827] border-emerald-200 hover:bg-emerald-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Item
                </Button>
              </div>

              <div>
                <Label className="text-[10px] font-semibold text-gray-500">Deliverables Section Title</Label>
                <Input
                  value={pkg.deliverablesTitle || 'DELIVERABLES'}
                  onChange={(e) => setPkg({ ...pkg, deliverablesTitle: e.target.value })}
                  className="h-8 text-xs mt-1 uppercase"
                />
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto modal-scroll pr-1">
                {(pkg.deliverables || []).map((del, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-5 text-[11px] font-mono text-gray-400 text-center shrink-0">
                      {idx + 1}.
                    </span>
                    <Input
                      value={del}
                      onChange={(e) => handleUpdateDeliverable(idx, e.target.value)}
                      className="h-8 text-xs flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteDeliverable(idx)}
                      className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                      title="Remove deliverable"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 5: CONTACT & BACK COVER */}
          {activeEditorSection === 'contact' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-neutral-200">
                  Contact & Back Cover
                </h3>
                <p className="text-[11px] text-gray-500">
                  Studio contact phone, website, and closing message.
                </p>
              </div>

              <div>
                <Label className="text-[10px] font-semibold text-gray-500">Closing Heading</Label>
                <Input
                  value={pkg.getInTouchTitle || 'GET IN TOUCH'}
                  onChange={(e) => setPkg({ ...pkg, getInTouchTitle: e.target.value })}
                  className="h-8 text-xs mt-1 font-bold uppercase"
                />
              </div>

              <div>
                <Label className="text-[10px] font-semibold text-gray-500">Website</Label>
                <Input
                  value={pkg.contactWebsite || ''}
                  onChange={(e) => setPkg({ ...pkg, contactWebsite: e.target.value })}
                  placeholder="www.yourstudio.com"
                  className="h-8 text-xs mt-1"
                />
              </div>

              <div>
                <Label className="text-[10px] font-semibold text-gray-500">Phone Numbers</Label>
                <Input
                  value={(pkg.contactPhones || []).join(', ')}
                  onChange={(e) =>
                    setPkg({
                      ...pkg,
                      contactPhones: e.target.value.split(',').map((s) => s.trim()),
                    })
                  }
                  placeholder="+1 555-0100, +1 555-0101"
                  className="h-8 text-xs mt-1 font-mono"
                />
              </div>
            </div>
          )}

          {/* SECTION 6: GOOGLE FONTS */}
          {activeEditorSection === 'fonts' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-neutral-200 flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-[#111827]" />
                  Global Typography (50+ Google Fonts)
                </h3>
                <p className="text-[11px] text-gray-500">
                  Choose from luxury serifs, wedding scripts, or modern sans-serifs.
                </p>
              </div>

              {/* Search Font */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <Input
                  value={fontSearch}
                  onChange={(e) => setFontSearch(e.target.value)}
                  placeholder="Search Google Font by name..."
                  className="h-8 pl-8 text-xs"
                />
              </div>

              {/* Headings Font Dropdown */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-gray-700 dark:text-neutral-300">
                  Headings & Titles Font
                </Label>
                <select
                  value={pkg.headlineFont || 'Cormorant Garamond'}
                  onChange={(e) => {
                    const fam = e.target.value;
                    ensureGoogleFontLoaded(fam);
                    setPkg({ ...pkg, headlineFont: fam });
                  }}
                  className="w-full h-9 px-2.5 bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ fontFamily: pkg.headlineFont || 'Cormorant Garamond' }}
                >
                  {filteredFonts.map((f) => (
                    <option key={f.family} value={f.family} className="dark:bg-neutral-900">
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Script / Calligraphy Font Dropdown */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-gray-700 dark:text-neutral-300">
                  Signature / Calligraphy Subtitles Font
                </Label>
                <select
                  value={pkg.scriptFont || 'Alex Brush'}
                  onChange={(e) => {
                    const fam = e.target.value;
                    ensureGoogleFontLoaded(fam);
                    setPkg({ ...pkg, scriptFont: fam });
                  }}
                  className="w-full h-9 px-2.5 bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ fontFamily: pkg.scriptFont || 'Alex Brush' }}
                >
                  {filteredFonts.map((f) => (
                    <option key={f.family} value={f.family} className="dark:bg-neutral-900">
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Body & Descriptions Font Dropdown */}
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-gray-700 dark:text-neutral-300">
                  Body & Paragraphs Font
                </Label>
                <select
                  value={pkg.bodyFont || 'Montserrat'}
                  onChange={(e) => {
                    const fam = e.target.value;
                    ensureGoogleFontLoaded(fam);
                    setPkg({ ...pkg, bodyFont: fam });
                  }}
                  className="w-full h-9 px-2.5 bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ fontFamily: pkg.bodyFont || 'Montserrat' }}
                >
                  {filteredFonts.map((f) => (
                    <option key={f.family} value={f.family} className="dark:bg-neutral-900">
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* SECTION 7: CLIENT PRESET FILL */}
          {activeEditorSection === 'client' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="space-y-1">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-neutral-200 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#111827]" />
                  1-Click Client Autofill
                </h3>
                <p className="text-[11px] text-gray-500">
                  Select any active client to instantly customize wedding titles, dates, and prices.
                </p>
              </div>

              {clients.length === 0 ? (
                <div className="p-4 rounded-xl bg-gray-50 dark:bg-neutral-800 text-center text-xs text-gray-500">
                  No clients available in database.
                </div>
              ) : (
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-gray-700 dark:text-neutral-300">
                    Choose Client:
                  </Label>
                  <select
                    value={pkg.clientId || 'none'}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'none') {
                        setPkg((prev) => ({ ...prev, clientId: undefined, clientName: undefined }));
                      } else {
                        const cl = clients.find((c) => c._id === val);
                        if (cl) {
                          setPkg((prev) => ({
                            ...prev,
                            clientId: cl._id,
                            clientName: cl.name,
                            totalAmount: cl.workPrice ? `₹${cl.workPrice.toLocaleString('en-IN')}/-` : prev.totalAmount,
                            tagline: cl.location ? `A Wedding Experience in ${cl.location}` : prev.tagline,
                          }));
                          toast.success(`Autofilled proposal for ${cl.name}`);
                        }
                      }
                    }}
                    className="w-full h-9 px-2.5 bg-gray-50 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    <option value="none">General / Unassigned</option>
                    {clients.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} ({c.clientId || c.phone || 'Client'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Side: Live Visual Canvas (Active on 'canvas' view, or desktop side-by-side) */}
        <div
          className={`lg:col-span-7 flex flex-col items-center space-y-3 w-full ${
            activeViewMode === 'canvas' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Page Navigator bar */}
          {!viewAll && (
            <div className="no-print flex items-center justify-between w-full max-w-[540px] bg-white dark:bg-[#14171d] px-3.5 py-2 rounded-2xl border border-gray-100 dark:border-neutral-800 shadow-xs text-xs">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                disabled={currentPage === 0}
                className="p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-neutral-800 disabled:opacity-30 flex items-center gap-1 font-bold text-gray-700 dark:text-neutral-300 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>

              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900 dark:text-white">
                  Page {Math.min(currentPage, (pkg.pagesList?.length || 8) - 1) + 1} of{' '}
                  {pkg.pagesList?.length || 8}
                </span>
                <span className="text-[10px] uppercase font-bold text-[#111827] bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                  {pkg.pagesList?.[currentPage]?.title || 'Page'}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) =>
                    Math.min((pkg.pagesList?.length || 8) - 1, p + 1)
                  )
                }
                disabled={currentPage >= (pkg.pagesList?.length || 8) - 1}
                className="p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-neutral-800 disabled:opacity-30 flex items-center gap-1 font-bold text-gray-700 dark:text-neutral-300 cursor-pointer"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Render Booklet Canvas Container */}
          <div className="w-full flex justify-center px-1 sm:px-0 overflow-x-hidden">
            <div className="w-full max-w-[540px]">
              <PackageBooklet
                pkg={pkg}
                activePageIndex={viewAll ? undefined : Math.min(currentPage, (pkg.pagesList?.length || 8) - 1)}
                onUpdatePkg={setPkg}
                onOpenImagePicker={() => fileInputRef.current?.click()}
                onNavigatePage={(idx) => setCurrentPage(idx)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Direct-to-body print container portal: renders full 8-page proposal booklet cleanly */}
      {mounted &&
        typeof document !== 'undefined' &&
        createPortal(
          <div id="print-root">
            <PackageBooklet pkg={pkg} isPrintMode={true} />
          </div>,
          document.body
        )}
    </div>
  );
}
