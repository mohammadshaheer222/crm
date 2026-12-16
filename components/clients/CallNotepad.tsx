'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Undo2,
  Redo2,
  Heading2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Highlighter,
  List,
  ListOrdered,
  SquareCheck,
  Quote,
  RemoveFormatting,
  Copy,
  Check,
  Cloud,
  Plus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

export interface StudioNote {
  id: string;
  title: string;
  content: string;
  category: 'call' | 'checklist' | 'production' | 'general';
  pinned?: boolean;
  updatedAt: string;
}

interface NoteTab {
  id: string;
  title: string;
  html: string;
}

const DEFAULT_STORAGE_KEY = 'crm_quick_scratchpad_v1';
const LEGACY_V2_KEY = 'crm_studio_notes_v2';
const LEGACY_V1_KEY = 'crm_call_notepad_content';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
}

interface CallNotepadProps {
  isInline?: boolean;
  onClose?: () => void;
  storageKey?: string;
  defaultTitle?: string;
  placeholder?: string;
  compact?: boolean;
  initialHtml?: string;
  onSaveContent?: (html: string) => Promise<void> | void;
}

export function CallNotepad({
  isInline = false,
  storageKey = DEFAULT_STORAGE_KEY,
  defaultTitle = 'Quick Scratchpad',
  placeholder = 'Start typing notes, shoot details, checklists...',
  compact = false,
  initialHtml,
  onSaveContent,
}: CallNotepadProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tabs, setTabs] = useState<NoteTab[]>([
    { id: 'main', title: defaultTitle, html: '' },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('main');
  const [syncState, setSyncState] = useState<'Synced' | 'Saving...'>('Synced');
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  // Load saved notes on mount / when storageKey changes
  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.tabs) && parsed.tabs.length > 0) {
          setTabs(parsed.tabs);
          const firstId = parsed.activeTabId || parsed.tabs[0].id;
          setActiveTabId(firstId);
          const target = parsed.tabs.find((t: NoteTab) => t.id === firstId) || parsed.tabs[0];
          const resolvedHtml = target.html || initialHtml || '';
          if (editorRef.current) {
            editorRef.current.innerHTML = resolvedHtml;
          }
          return;
        }
        // Migrate single-note v1 object
        if (typeof parsed.html === 'string' || parsed.title) {
          const initialTab: NoteTab = {
            id: 'main',
            title: parsed.title || defaultTitle,
            html: parsed.html || initialHtml || '',
          };
          setTabs([initialTab]);
          setActiveTabId('main');
          if (editorRef.current) {
            editorRef.current.innerHTML = initialTab.html;
          }
          return;
        }
      }

      if (initialHtml) {
        const initialTab: NoteTab = { id: 'main', title: defaultTitle, html: initialHtml };
        setTabs([initialTab]);
        setActiveTabId('main');
        if (editorRef.current) {
          editorRef.current.innerHTML = initialHtml;
        }
        return;
      }

      if (storageKey === DEFAULT_STORAGE_KEY) {
        const legacyV2 = localStorage.getItem(LEGACY_V2_KEY);
        if (legacyV2) {
          const parsed = JSON.parse(legacyV2);
          if (Array.isArray(parsed) && parsed[0]) {
            const initialTab: NoteTab = {
              id: 'main',
              title: parsed[0].title || defaultTitle,
              html: parsed[0].content ? escapeHtml(parsed[0].content) : '',
            };
            setTabs([initialTab]);
            if (editorRef.current) editorRef.current.innerHTML = initialTab.html;
            return;
          }
        }

        const legacyV1 = localStorage.getItem(LEGACY_V1_KEY);
        if (legacyV1 && editorRef.current) {
          const html = escapeHtml(legacyV1);
          setTabs([{ id: 'main', title: defaultTitle, html }]);
          editorRef.current.innerHTML = html;
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey, defaultTitle, initialHtml]);

  const saveTabsToStorage = (nextTabs: NoteTab[], nextActiveId = activeTabId) => {
    setSyncState('Saving...');
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          tabs: nextTabs,
          activeTabId: nextActiveId,
          updatedAt: new Date().toISOString(),
        })
      );
      if (onSaveContent) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        const primaryHtml = nextTabs[0]?.html || '';
        saveTimerRef.current = setTimeout(async () => {
          try {
            await onSaveContent(primaryHtml);
          } finally {
            setSyncState('Synced');
          }
        }, 650);
      } else {
        setTimeout(() => setSyncState('Synced'), 180);
      }
    } catch {
      setSyncState('Synced');
    }
  };

  const persist = (overrideTitle?: string) => {
    const html = editorRef.current?.innerHTML || '';
    const nextTabs = tabs.map((t) =>
      t.id === activeTab.id
        ? { ...t, title: overrideTitle !== undefined ? overrideTitle : t.title, html }
        : t
    );
    setTabs(nextTabs);
    saveTabsToStorage(nextTabs, activeTab.id);
  };

  const handleSelectTab = (tabId: string) => {
    if (tabId === activeTab.id) return;
    const currentHtml = editorRef.current?.innerHTML || '';
    const updatedTabs = tabs.map((t) =>
      t.id === activeTab.id ? { ...t, html: currentHtml } : t
    );
    const nextTab = updatedTabs.find((t) => t.id === tabId) || updatedTabs[0];
    setTabs(updatedTabs);
    setActiveTabId(nextTab.id);
    if (editorRef.current) {
      editorRef.current.innerHTML = nextTab.html || '';
    }
    saveTabsToStorage(updatedTabs, nextTab.id);
  };

  const handleAddTab = () => {
    const currentHtml = editorRef.current?.innerHTML || '';
    const updatedTabs = tabs.map((t) =>
      t.id === activeTab.id ? { ...t, html: currentHtml } : t
    );
    const newTab: NoteTab = {
      id: `note-${Date.now()}`,
      title: `Note ${updatedTabs.length + 1}`,
      html: '',
    };
    const nextTabs = [...updatedTabs, newTab];
    setTabs(nextTabs);
    setActiveTabId(newTab.id);
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
      editorRef.current.focus();
    }
    saveTabsToStorage(nextTabs, newTab.id);
  };

  const handleCloseTab = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    if (tabs.length <= 1) return;
    const idx = tabs.findIndex((t) => t.id === tabId);
    const nextTabs = tabs.filter((t) => t.id !== tabId);
    let nextActive = activeTab.id;
    if (tabId === activeTab.id) {
      const fallback = nextTabs[Math.max(0, idx - 1)] || nextTabs[0];
      nextActive = fallback.id;
      if (editorRef.current) {
        editorRef.current.innerHTML = fallback.html || '';
      }
    }
    setTabs(nextTabs);
    setActiveTabId(nextActive);
    saveTabsToStorage(nextTabs, nextActive);
  };

  const exec = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    persist();
  };

  const handleToggleHeading = () => {
    editorRef.current?.focus();
    const block = document.queryCommandValue('formatBlock');
    if (block && block.toLowerCase() === 'h2') {
      document.execCommand('formatBlock', false, 'p');
    } else {
      document.execCommand('formatBlock', false, 'h2');
    }
    persist();
  };

  const handleToggleQuote = () => {
    editorRef.current?.focus();
    const block = document.queryCommandValue('formatBlock');
    if (block && block.toLowerCase() === 'blockquote') {
      document.execCommand('formatBlock', false, 'p');
    } else {
      document.execCommand('formatBlock', false, 'blockquote');
    }
    persist();
  };

  const handleInsertChecklist = () => {
    editorRef.current?.focus();
    const checkboxHtml =
      '<div class="flex items-center gap-2 my-1"><input type="checkbox" class="rounded border-gray-300 cursor-pointer" /><span>&nbsp;</span></div>';
    document.execCommand('insertHTML', false, checkboxHtml);
    persist();
  };

  const handleCopy = () => {
    const text = editorRef.current?.innerText?.trim() || '';
    if (!text) {
      toast.info('Scratchpad is empty');
      return;
    }
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  };

  const toolbarBtn =
    'p-1.5 rounded-[7px] text-gray-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer flex items-center justify-center';

  return (
    <div
      className={`w-full bg-white dark:bg-[#14171d] rounded-[12px] border border-gray-200/80 dark:border-neutral-800 shadow-[0_2px_12px_rgb(0,0,0,0.03)] overflow-hidden flex flex-col ${
        compact ? 'h-full min-h-[540px]' : isInline ? 'min-h-[640px]' : 'min-h-[480px]'
      }`}
    >
      {/* Top Tabs Header + Synced Pill (Screenshot 4 Style) */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-gray-100 dark:border-neutral-800/80 bg-gray-50/50 dark:bg-[#111317]">
        <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const isAct = tab.id === activeTab.id;
            return (
              <div
                key={tab.id}
                onClick={() => handleSelectTab(tab.id)}
                className={`group/tab inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
                  isAct
                    ? 'bg-white dark:bg-[#1e222b] text-gray-900 dark:text-white shadow-2xs border border-gray-200/70 dark:border-neutral-700'
                    : 'text-gray-500 dark:text-neutral-400 hover:text-gray-800 dark:hover:text-neutral-200'
                }`}
              >
                <span className="truncate max-w-[135px]">{tab.title || 'Untitled'}</span>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => handleCloseTab(e, tab.id)}
                    className="opacity-60 hover:opacity-100 hover:text-red-500 cursor-pointer"
                    title="Close tab"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={handleAddTab}
            className="p-1 rounded-[7px] text-gray-500 hover:text-gray-900 dark:text-neutral-400 dark:hover:text-white hover:bg-gray-200/60 dark:hover:bg-neutral-800 cursor-pointer shrink-0"
            title="New note tab"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-900/60 shrink-0">
          <Cloud className="w-3 h-3 text-emerald-500" />
          <span>{mounted ? syncState : 'Synced'}</span>
        </span>
      </div>

      {/* Formatting Toolbar */}
      <div className="flex flex-wrap items-center gap-0.5 px-3 py-1.5 border-b border-gray-100 dark:border-neutral-800/80 bg-white dark:bg-[#14171d]">
        <button type="button" onClick={() => exec('undo')} className={toolbarBtn} title="Undo">
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => exec('redo')} className={toolbarBtn} title="Redo">
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-3.5 bg-gray-200 dark:bg-neutral-800 mx-1" />

        <button type="button" onClick={handleToggleHeading} className={toolbarBtn} title="Heading">
          <Heading2 className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => exec('bold')} className={toolbarBtn} title="Bold">
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => exec('italic')} className={toolbarBtn} title="Italic">
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => exec('underline')} className={toolbarBtn} title="Underline">
          <Underline className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => exec('strikeThrough')} className={toolbarBtn} title="Strikethrough">
          <Strikethrough className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => exec('hiliteColor', '#FEF08A')}
          className={toolbarBtn}
          title="Highlight"
        >
          <Highlighter className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-3.5 bg-gray-200 dark:bg-neutral-800 mx-1" />

        <button type="button" onClick={() => exec('insertUnorderedList')} className={toolbarBtn} title="Bullet list">
          <List className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => exec('insertOrderedList')} className={toolbarBtn} title="Numbered list">
          <ListOrdered className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={handleInsertChecklist} className={toolbarBtn} title="Checklist">
          <SquareCheck className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={handleToggleQuote} className={toolbarBtn} title="Quote">
          <Quote className="w-3.5 h-3.5" />
        </button>

        <span className="w-px h-3.5 bg-gray-200 dark:bg-neutral-800 mx-1" />

        <button type="button" onClick={() => exec('removeFormat')} className={toolbarBtn} title="Clear formatting">
          <RemoveFormatting className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={handleCopy} className={toolbarBtn} title="Copy all text">
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Inline Editable Note Title */}
      <div className="px-4 pt-3 pb-1">
        <input
          type="text"
          value={activeTab?.title || ''}
          onChange={(e) => persist(e.target.value)}
          placeholder={defaultTitle}
          className="w-full text-sm sm:text-[15px] font-bold text-gray-900 dark:text-white bg-transparent border-0 outline-none focus:ring-0 p-0 placeholder:text-gray-400"
        />
      </div>

      {/* Rich-Text Writing Canvas */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={() => persist()}
        onChange={() => persist()}
        data-placeholder={placeholder}
        className="flex-1 px-4 py-2.5 text-xs sm:text-[13px] text-gray-800 dark:text-neutral-100 leading-relaxed focus:outline-none overflow-y-auto modal-scroll [&:empty]:before:content-[attr(data-placeholder)] [&:empty]:before:text-gray-400 [&_h2]:text-base [&_h2]:font-bold [&_h2]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1.5 [&_blockquote]:border-l-2 [&_blockquote]:border-gray-300 [&_blockquote]:pl-3 [&_blockquote]:text-gray-500 [&_blockquote]:italic [&_blockquote]:my-2"
      />
    </div>
  );
}
