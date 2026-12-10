'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  StickyNote,
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  Search,
  Clock,
  Sparkles,
  FileText,
  Camera,
  Film,
  ListTodo,
  Tag,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export interface StudioNote {
  id: string;
  title: string;
  content: string;
  category: 'call' | 'checklist' | 'production' | 'general';
  updatedAt: string;
}

const STORAGE_KEY = 'crm_studio_notes_v2';
const LEGACY_STORAGE_KEY = 'crm_call_notepad_content';

const DEFAULT_TEMPLATES = [
  {
    name: 'Client Call',
    icon: FileText,
    category: 'call' as const,
    content: `## Client Call Notes\n- Client / Couple: \n- Event Type: Wedding / Engagement / Pre-wedding\n- Shoot Date: \n- Venue / District: \n- Package Discussed: \n- Special Requests (Traditions, drones, teasers): \n- Next Steps: `,
  },
  {
    name: 'Gear Checklist',
    icon: Camera,
    category: 'checklist' as const,
    content: `## Shoot Day Gear Checklist\n- [ ] Main & Backup Camera Bodies\n- [ ] 24-70mm, 70-200mm, 35mm Prime Lenses\n- [ ] 6x Fully Charged Batteries & Dual Fast Chargers\n- [ ] 4x High-Speed V90 SD Cards (Formatted)\n- [ ] Wireless Lapel Mics & Field Audio Recorder\n- [ ] Godox Strobes, Triggers & Light Stands\n- [ ] Gimbal Stabilizer & Drone with Extra Props`,
  },
  {
    name: 'Deliverables Plan',
    icon: Film,
    category: 'production' as const,
    content: `## Post-Production Deliverables Plan\n- Day 1: Dual-SD Raw Footage Cloud & Local RAID Backup\n- Day 3: Instagram 60-sec Cinematic Teaser Reel\n- Day 10: Curated Online Proofing Gallery Link\n- Day 20: Couple Selection Finalized\n- Day 35: 4K Wedding Film Final Cut & Color Grade\n- Day 50: Flush-Mount Album Printed & Dispatched`,
  },
];

export function CallNotepad({ isInline = false }: { isInline?: boolean; onClose?: () => void }) {
  // Load notes from local storage or migrate legacy note
  const [notes, setNotes] = useState<StudioNote[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }

      // Check legacy single-string notepad
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      const initialContent = legacy || DEFAULT_TEMPLATES[0].content;

      const initialNote: StudioNote = {
        id: 'note-1',
        title: legacy ? 'Inquiry & Call Notes' : 'New Client Call',
        content: initialContent,
        category: 'call',
        updatedAt: new Date().toISOString(),
      };
      return [initialNote];
    } catch {
      return [
        {
          id: 'note-1',
          title: 'Quick Scratchpad',
          content: DEFAULT_TEMPLATES[0].content,
          category: 'call',
          updatedAt: new Date().toISOString(),
        },
      ];
    }
  });

  const [activeNoteId, setActiveNoteId] = useState<string>(() => notes[0]?.id || 'note-1');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [saveStatus, setSaveStatus] = useState('Saved');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Active note lookup
  const activeNote = useMemo(() => {
    return notes.find((n) => n.id === activeNoteId) || notes[0];
  }, [notes, activeNoteId]);

  // Persist notes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
      setSaveStatus('Auto-saved');
    } catch {
      // ignore
    }
  }, [notes]);

  // Create new note
  const handleCreateNote = (category: StudioNote['category'] = 'general', initialContent = '') => {
    const newNote: StudioNote = {
      id: `note-${Date.now()}`,
      title: 'Untitled Note',
      content: initialContent,
      category,
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => [newNote, ...prev]);
    setActiveNoteId(newNote.id);
    toast.success('New note created');
  };

  // Update active note title
  const handleTitleChange = (newTitle: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeNoteId ? { ...n, title: newTitle, updatedAt: new Date().toISOString() } : n
      )
    );
  };

  // Update active note content
  const handleContentChange = (newContent: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeNoteId ? { ...n, content: newContent, updatedAt: new Date().toISOString() } : n
      )
    );
  };

  // Update active note category
  const handleCategoryChange = (category: StudioNote['category']) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === activeNoteId ? { ...n, category, updatedAt: new Date().toISOString() } : n
      )
    );
  };

  // Delete note
  const handleDeleteNote = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (notes.length <= 1) {
      // Reset the single remaining note rather than leaving blank
      setNotes([
        {
          id: `note-${Date.now()}`,
          title: 'Quick Scratchpad',
          content: '',
          category: 'general',
          updatedAt: new Date().toISOString(),
        },
      ]);
      toast.info('Notepad reset');
      return;
    }
    const remaining = notes.filter((n) => n.id !== id);
    setNotes(remaining);
    if (activeNoteId === id) {
      setActiveNoteId(remaining[0].id);
    }
    toast.info('Note removed');
  };

  // Copy active note
  const handleCopy = () => {
    if (!activeNote?.content.trim()) {
      toast.info('Note is empty');
      return;
    }
    navigator.clipboard.writeText(activeNote.content);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  // Download note as text file
  const handleDownload = () => {
    if (!activeNote?.content.trim()) {
      toast.info('Note is empty');
      return;
    }
    const filename = `${activeNote.title.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'studio_note'}.txt`;
    const blob = new Blob([activeNote.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported as ${filename}`);
  };

  // Insert template content
  const handleApplyTemplate = (tmpl: (typeof DEFAULT_TEMPLATES)[0]) => {
    if (activeNote?.content.trim()) {
      // Create new note with template
      handleCreateNote(tmpl.category, tmpl.content);
    } else {
      // Apply directly to empty active note
      setNotes((prev) =>
        prev.map((n) =>
          n.id === activeNoteId
            ? {
                ...n,
                title: tmpl.name,
                category: tmpl.category,
                content: tmpl.content,
                updatedAt: new Date().toISOString(),
              }
            : n
        )
      );
      toast.success(`Loaded ${tmpl.name} template`);
    }
  };

  // Filtered notes by search
  const filteredNotes = useMemo(() => {
    if (!searchQuery.trim()) return notes;
    const q = searchQuery.toLowerCase();
    return notes.filter(
      (n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  }, [notes, searchQuery]);

  const wordCount = activeNote?.content.trim()
    ? activeNote.content.trim().split(/\s+/).length
    : 0;
  const charCount = activeNote?.content.length || 0;

  return (
    <div className="w-full bg-white dark:bg-[#14171d] rounded-2xl border border-gray-100/90 dark:border-neutral-800 shadow-[0_2px_16px_rgba(0,0,0,0.03)] overflow-hidden flex flex-col lg:flex-row min-h-[620px]">
      {/* Left Sidebar: Note List & Search (Desktop 320px, Mobile full) */}
      <div className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-gray-100 dark:border-neutral-800 flex flex-col bg-gray-50/40 dark:bg-[#111317]/50 shrink-0">
        {/* Top Actions: Search & + New Note */}
        <div className="p-3.5 border-b border-gray-100 dark:border-neutral-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">
              Notes ({notes.length})
            </span>
            <Button
              type="button"
              size="sm"
              onClick={() => handleCreateNote('general', '')}
              className="h-8 px-3 text-xs font-bold bg-[var(--primary)] hover:opacity-90 text-white rounded-2xl shadow-xs gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Note</span>
            </Button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes..."
              className="w-full text-xs pl-8 pr-3 py-1.5 rounded-2xl bg-white dark:bg-[#14171d] border border-gray-200 dark:border-neutral-700 focus:outline-hidden focus:border-[#111827] transition-colors"
            />
          </div>
        </div>

        {/* Notes Items List */}
        <div className="flex-1 overflow-y-auto max-h-[300px] lg:max-h-[520px] p-2 space-y-1 modal-scroll">
          {filteredNotes.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">
              No notes found. Click &quot;New Note&quot; to begin.
            </div>
          ) : (
            filteredNotes.map((note) => {
              const isActive = note.id === activeNoteId;
              const preview =
                note.content.replace(/^#+.*$/m, '').trim().slice(0, 75) || 'No content yet...';

              return (
                <div
                  key={note.id}
                  onClick={() => setActiveNoteId(note.id)}
                  className={`group relative p-3 rounded-2xl transition-all cursor-pointer flex flex-col gap-1 ${
                    isActive
                      ? 'bg-white dark:bg-[#1a1d24] shadow-xs border border-gray-200/80 dark:border-neutral-700 ring-1 ring-[#111827]/20'
                      : 'hover:bg-gray-100/70 dark:hover:bg-neutral-800/40 text-gray-600 dark:text-neutral-400 border border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <h4
                      className={`text-xs font-bold truncate ${
                        isActive
                          ? 'text-gray-900 dark:text-white'
                          : 'text-gray-700 dark:text-neutral-300'
                      }`}
                    >
                      {note.title || 'Untitled Note'}
                    </h4>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteNote(note.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:text-red-600 rounded-2xl transition-opacity"
                      title="Delete note"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  <p className="text-[11px] text-gray-400 dark:text-neutral-500 line-clamp-1">
                    {preview}
                  </p>

                  <div className="flex items-center justify-between pt-1 text-[10px] text-gray-400">
                    <span className="capitalize px-1.5 py-0.2 rounded-sm bg-gray-100 dark:bg-neutral-800 font-semibold text-gray-600 dark:text-neutral-400">
                      {note.category}
                    </span>
                    <span>
                      {new Date(note.updatedAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Quick Studio Templates Bar */}
        <div className="p-3 border-t border-gray-100 dark:border-neutral-800 bg-white dark:bg-[#14171d]">
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">
            Quick Studio Templates
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_TEMPLATES.map((tmpl) => {
              const Icon = tmpl.icon;
              return (
                <button
                  key={tmpl.name}
                  type="button"
                  onClick={() => handleApplyTemplate(tmpl)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-2xl text-[11px] font-semibold bg-gray-50 dark:bg-neutral-800 hover:bg-red-50 hover:text-[#111827] dark:hover:bg-red-950/30 text-gray-700 dark:text-neutral-300 border border-gray-200/60 dark:border-neutral-700 transition-colors cursor-pointer"
                >
                  <Icon className="w-3 h-3 text-[#111827]" />
                  <span>+ {tmpl.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Main Editor */}
      <div className="flex-1 flex flex-col bg-white dark:bg-[#14171d]">
        {/* Editor Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-gray-100 dark:border-neutral-800 bg-white dark:bg-[#14171d]">
          <div className="flex-1 min-w-[200px]">
            <input
              type="text"
              value={activeNote?.title || ''}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Note title (e.g. Arun & Divya Shoot Details)..."
              className="text-base sm:text-lg font-bold text-gray-900 dark:text-white bg-transparent border-none outline-none focus:ring-0 p-0 w-full placeholder:text-gray-300"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {saveStatus}
            </span>

            {/* Category Dropdown */}
            <select
              value={activeNote?.category || 'general'}
              onChange={(e) => handleCategoryChange(e.target.value as StudioNote['category'])}
              className="text-xs bg-gray-50 dark:bg-neutral-800 text-gray-700 dark:text-neutral-300 font-semibold px-2.5 py-1 rounded-2xl border border-gray-200 dark:border-neutral-700 focus:outline-hidden"
            >
              <option value="call">Call Notes</option>
              <option value="checklist">Gear Checklist</option>
              <option value="production">Deliverables</option>
              <option value="general">General</option>
            </select>

            {/* Copy Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopy}
              className="h-8 px-2.5 text-xs font-semibold gap-1.5 rounded-2xl cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-gray-500" />
                  <span className="hidden sm:inline">Copy</span>
                </>
              )}
            </Button>

            {/* Export Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownload}
              className="h-8 px-2.5 text-xs font-semibold gap-1.5 rounded-2xl cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-gray-500" />
              <span className="hidden sm:inline">Export</span>
            </Button>
          </div>
        </div>

        {/* Text Area Canvas */}
        <div className="flex-1 p-4 sm:p-6 flex flex-col min-h-[460px]">
          <textarea
            ref={textareaRef}
            value={activeNote?.content || ''}
            onChange={(e) => handleContentChange(e.target.value)}
            placeholder="Type notes, client bullets, wedding agenda, gear lists, package negotiations..."
            className="w-full flex-1 min-h-[420px] p-0 border-0 bg-transparent font-sans text-sm sm:text-base text-gray-800 dark:text-neutral-100 leading-relaxed placeholder:text-gray-400 dark:placeholder:text-neutral-600 focus:outline-none resize-none modal-scroll"
            style={{ lineHeight: '1.8' }}
          />
        </div>

        {/* Footer Metrics */}
        <div className="px-4 sm:px-6 py-2.5 border-t border-gray-100 dark:border-neutral-800 bg-gray-50/50 dark:bg-[#111317]/50 flex items-center justify-between text-[11px] text-gray-400 font-mono">
          <div className="flex items-center gap-3">
            <span>{wordCount} words</span>
            <span>•</span>
            <span>{charCount} characters</span>
          </div>
          <span className="font-sans text-gray-400 hidden sm:inline">
            Saved continuously on your browser
          </span>
        </div>
      </div>
    </div>
  );
}
