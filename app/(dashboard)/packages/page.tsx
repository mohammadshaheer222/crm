'use client';
import { useState, useEffect } from 'react';
import { Sparkles, Plus, BookOpen, Trash2 } from 'lucide-react';
import { PackageData, Client } from '@/types';
import { DEFAULT_PACKAGE, PRESET_TEMPLATES } from '@/lib/defaultPackage';
import { PackageBuilder } from '@/components/packages/PackageBuilder';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

export default function PackagesPage() {
  const [packages, setPackages] = useState<PackageData[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [activePackage, setActivePackage] = useState<PackageData>(DEFAULT_PACKAGE);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const fetchPackagesAndClients = async (isInitial = false, preserveId?: string) => {
    try {
      const [pkgRes, clientRes] = await Promise.all([
        fetch('/api/packages'),
        fetch('/api/clients?limit=100'),
      ]);

      if (pkgRes.ok) {
        const pkgData = await pkgRes.json();
        const list: PackageData[] = pkgData.data || [];
        setPackages(list);
        if (preserveId) {
          const match = list.find((p) => p._id === preserveId);
          if (match) {
            setActivePackage(match);
          }
        } else if (isInitial && list.length > 0) {
          setActivePackage(list[0]);
        }
      }

      if (clientRes.ok) {
        const cData = await clientRes.json();
        setClients(cData.data || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPackagesAndClients(true);
  }, []);

  const handleCreateNew = () => {
    setActivePackage({
      ...DEFAULT_PACKAGE,
      title: `Wedding Package ${packages.length + 1}`,
      _id: undefined,
    });
    toast.info('New blank template loaded. Customize and save.');
  };

  const handleDeletePackage = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this package template?')) return;
    try {
      const res = await fetch(`/api/packages/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete package');
      toast.success('Package deleted');
      setPackages((prev) => prev.filter((p) => p._id !== id));
      setActivePackage(DEFAULT_PACKAGE);
    } catch {
      toast.error('Could not delete package');
    }
  };

  // Direct PDF download (works in in-app browsers too, no print dialog).
  // Captures the hidden print layout (#print-root, rendered by PackageBuilder) one page at a time.
  // Install once:  npm i html2canvas-pro jspdf
  const handleDownloadPdf = async () => {
    const printRoot = document.getElementById('print-root');
    if (!printRoot) {
      toast.error('Print layout not ready yet. Please try again in a moment.');
      return;
    }

    // Find the individual booklet pages: descend through single-child wrappers.
    let container: Element = printRoot;
    while (container.children.length === 1) container = container.children[0];
    let pageEls = (Array.from(container.children) as HTMLElement[]).filter(
      (n) => !['STYLE', 'SCRIPT'].includes(n.tagName)
    );
    if (pageEls.length < 2) pageEls = [printRoot as HTMLElement]; // fallback: whole thing
    const sizePages = pageEls[0] !== printRoot;
    // Match the 540px reference booklet canvas (aspect 1:1.4142) so all typography,
    // padding, and custom drag offsets render at full readable A4 scale.
    const PAGE_PX_W = 540;
    const PAGE_PX_H = 764;
    pageEls.forEach((el, i) => el.setAttribute('data-pdf-page', String(i)));

    setDownloading(true);
    const toastId = toast.loading('Generating PDF...');

    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas-pro'),
        import('jspdf'),
      ]);

      if (document.fonts?.ready) await document.fonts.ready;

      // Real pixel scan on sampled rows: any visible non-white pixel = content.
      const hasContent = (c: HTMLCanvasElement) => {
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return true;
        const step = Math.max(1, Math.floor(c.height / 300));
        for (let y = 0; y < c.height; y += step) {
          let d: Uint8ClampedArray;
          try {
            d = ctx.getImageData(0, y, c.width, 1).data;
          } catch {
            return true;
          }
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] > 0 && (d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245)) return true;
          }
        }
        return false;
      };

      const prepareClone = (doc: Document, skipImages: boolean, idx: number) => {
        // Light theme only.
        doc.documentElement.classList.remove('dark');
        doc.body.classList.remove('dark');
        doc.documentElement.style.colorScheme = 'light';

        // No animations/transitions (they can start at opacity 0).
        const style = doc.createElement('style');
        style.textContent = `
          *, *::before, *::after { animation: none !important; transition: none !important; }
        `;
        doc.head.appendChild(style);

        // Un-hide the print layout inside the cloned copy only.
        const pr = doc.getElementById('print-root');
        if (pr) {
          const s = pr.style;
          s.setProperty('display', 'block', 'important');
          s.setProperty('position', 'static', 'important');
          s.setProperty('visibility', 'visible', 'important');
          s.setProperty('opacity', '1', 'important');
          s.setProperty('height', 'auto', 'important');
          s.setProperty('width', `${PAGE_PX_W}px`, 'important');
          s.setProperty('max-width', 'none', 'important');
          s.setProperty('overflow', 'visible', 'important');
          s.setProperty('transform', 'none', 'important');

          // Hide the rest of the app in the clone so it cannot affect layout.
          Array.from(doc.body.children).forEach((child) => {
            if (child !== pr && !child.contains(pr)) {
              (child as HTMLElement).style.setProperty('display', 'none', 'important');
            }
          });
        }

        // Force a full A4 sheet: screen styles collapse each page to its content height.
        if (sizePages) {
          const pg = doc.querySelector(`[data-pdf-page="${idx}"]`) as HTMLElement | null;
          if (pg) {
            const ps = pg.style;
            ps.setProperty('box-sizing', 'border-box', 'important');
            ps.setProperty('width', `${PAGE_PX_W}px`, 'important');
            ps.setProperty('min-width', `${PAGE_PX_W}px`, 'important');
            ps.setProperty('max-width', 'none', 'important');
            ps.setProperty('height', `${PAGE_PX_H}px`, 'important');
            ps.setProperty('min-height', `${PAGE_PX_H}px`, 'important');
            ps.setProperty('max-height', 'none', 'important');
            ps.setProperty('margin', '0', 'important');
            ps.setProperty('overflow', 'hidden', 'important');
            ps.setProperty('transform', 'none', 'important');
          }
        }

        if (skipImages) doc.querySelectorAll('img').forEach((n) => n.remove());
      };

      const renderPage = async (el: HTMLElement, idx: number) => {
        const attempts: Array<[number, boolean]> = [
          [3, false],
          [2, false],
          [1.5, true],
        ];
        let lastErr: unknown = null;
        for (const [scale, skip] of attempts) {
          try {
            const c = await html2canvas(el, {
              scale,
              useCORS: true,
              allowTaint: false,
              logging: false,
              imageTimeout: 8000,
              backgroundColor: '#ffffff',
              windowWidth: 1280,
              onclone: (doc) => prepareClone(doc, skip, idx),
            });
            if (!c.width || !c.height) throw new Error('Empty canvas');
            if (!hasContent(c)) throw new Error('Blank canvas');
            c.toDataURL('image/jpeg', 0.5); // throws if tainted
            return { canvas: c, skipped: skip };
          } catch (err) {
            lastErr = err;
            console.error('PDF page attempt failed:', { scale, skip, err });
          }
        }
        throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
      };

      // Each PDF page takes the exact proportions of its booklet page (no blank bands).
      const PAGE_W_MM = 210;
      let pdf: InstanceType<typeof jsPDF> | null = null;
      let imagesSkipped = false;

      for (let i = 0; i < pageEls.length; i++) {
        toast.loading(`Generating PDF... (${i + 1}/${pageEls.length})`, { id: toastId });
        const { canvas, skipped } = await renderPage(pageEls[i], i);
        if (skipped) imagesSkipped = true;

        const w = PAGE_W_MM;
        const h = (canvas.height * w) / canvas.width;
        const orientation = w > h ? 'landscape' : 'portrait';

        if (!pdf) {
          pdf = new jsPDF({ unit: 'mm', format: [w, h], orientation });
        } else {
          pdf.addPage([w, h], orientation);
        }
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h);
      }

      if (!pdf) throw new Error('No pages to export');

      const safeTitle = (activePackage.title || 'Package').replace(/[^\w\s-]/g, '').trim();
      pdf.save(`${safeTitle || 'Package'}.pdf`);

      toast.success(
        imagesSkipped ? 'PDF downloaded (some images left out due to browser limits)' : 'PDF downloaded',
        { id: toastId }
      );
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(`Could not generate PDF: ${msg}`.slice(0, 200), { id: toastId });
    } finally {
      pageEls.forEach((el) => el.removeAttribute('data-pdf-page'));
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-5 pb-10 font-sans">
      {/* Clean Page Header */}
      <div className="no-print animate-fade-up flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-extrabold text-gray-900 dark:text-white tracking-tight">
            Packages
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-medium mt-0.5">
            Build, customize, and export client proposal packages.
          </p>
        </div>
      </div>

      {/* Saved Packages Ribbon (No-print) */}
      <div className="no-print bg-white dark:bg-[#14171d] p-3 sm:p-4 rounded-[10px] border-0 shadow-[0_8px_30px_rgb(0,0,0,0.02)]">
        {/* Mobile View: Clean Select Dropdown (NO horizontal scroll) */}
        <div className="flex sm:hidden items-center gap-2 w-full">
          <div className="flex-1 min-w-0">
            <Select
              value={
                activePackage._id ||
                PRESET_TEMPLATES.find((t) => t.data.title === activePackage.title)?.id ||
                'default'
              }
              onValueChange={(val) => {
                const preset = PRESET_TEMPLATES.find((t) => t.id === val);
                if (preset) {
                  setActivePackage(preset.data);
                } else {
                  const found = packages.find((p) => p._id === val);
                  if (found) setActivePackage(found);
                }
              }}
            >
              <SelectTrigger className="h-9 text-xs w-full bg-gray-50 border-gray-200 truncate">
                <SelectValue placeholder="Select template" />
              </SelectTrigger>
              <SelectContent>
                {PRESET_TEMPLATES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label}
                  </SelectItem>
                ))}
                {packages.map((p) => (
                  <SelectItem key={p._id} value={p._id!}>
                    {p.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {activePackage._id && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(e) => handleDeletePackage(activePackage._id!, e)}
              className="h-9 w-9 p-0 text-red-600 hover:text-red-700 hover:bg-red-50 border-gray-200 shrink-0"
              title="Delete current template"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}

          <Button
            size="sm"
            variant="outline"
            onClick={handleCreateNew}
            className="h-9 px-3 shrink-0 text-xs flex items-center gap-1 bg-white hover:bg-gray-50"
          >
            <Plus className="w-3.5 h-3.5 text-[#2C8567]" />
            New
          </Button>
        </div>

        {/* Desktop / Tablet View: Wrapped pills with New Template button (no horizontal scroll) */}
        <div className="hidden sm:flex flex-row items-center justify-between gap-3 flex-wrap">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider shrink-0 mr-1">
              Templates:
            </span>

            {PRESET_TEMPLATES.map((preset) => {
              const isSelected = !activePackage._id && activePackage.title === preset.data.title;
              return (
                <Button
                  key={preset.id}
                  size="sm"
                  variant={isSelected ? 'default' : 'outline'}
                  onClick={() => setActivePackage(preset.data)}
                  className="text-xs h-8 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 mr-1" />
                  {preset.label}
                </Button>
              );
            })}

            {packages.map((p) => (
              <div key={p._id} className="relative group shrink-0">
                <Button
                  size="sm"
                  variant={activePackage._id === p._id ? 'default' : 'outline'}
                  onClick={() => setActivePackage(p)}
                  className="text-xs h-8 pr-7"
                >
                  <BookOpen className="w-3.5 h-3.5 mr-1" />
                  {p.title}
                </Button>
                <button
                  type="button"
                  onClick={(e) => handleDeletePackage(p._id!, e)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-gray-400 hover:text-red-600 transition-opacity"
                  title="Delete template"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={handleCreateNew}
            className="text-xs h-8 shrink-0 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            New Template
          </Button>
        </div>
      </div>

      {/* Main Studio / Builder Component  */}
      <div>
        <PackageBuilder
          key={activePackage._id || activePackage.title}
          initialData={activePackage}
          clients={clients}
          onDownloadPdf={handleDownloadPdf}
          downloading={downloading}
          onSaved={(saved) => {
            setActivePackage(saved);
            fetchPackagesAndClients(false, saved._id);
          }}
        />
      </div>
    </div>
  );
}