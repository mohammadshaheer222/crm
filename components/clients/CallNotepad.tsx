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

const STORAGE_KEY = 'crm_quick_scratchpad_v1';
const LEGACY_V2_KEY = 'crm_studio_notes_v2';
const LEGACY_V1_KEY = 'crm_call_notepad_content';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
}

export function CallNotepad({ isInline = false }: { isInline?: boolean; onClose?: () => void }) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState('Quick Scratchpad');
  const [syncState, setSyncState] = useState<'Synced' | 'Saving...'>('Synced');
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Load saved scratchpad on mount
  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.title) setTitle(parsed.title);
        if (editorRef.current && typeof parsed.html === 'string') {
          editorRef.current.innerHTML = parsed.html;
          return;
        }
      }

      // Migrate from legacy storage if present
      const legacyV2 = localStorage.getItem(LEGACY_V2_KEY);
      if (legacyV2) {
        const parsed = JSON.parse(legacyV2);
        if (Array.isArray(parsed) && parsed[0]) {
          if (parsed[0].title) setTitle(parsed[0].title);
          if (editorRef.current && parsed[0].content) {
            editorRef.current.innerHTML = escapeHtml(parsed[0].content);
            return;
          }
        }
      }

      const legacyV1 = localStorage.getItem(LEGACY_V1_KEY);
      if (legacyV1 && editorRef.current) {
        editorRef.current.innerHTML = escapeHtml(legacyV1);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persist = (nextTitle = title) => {
    setSyncState('Saving...');
    try {
      const html = editorRef.current?.innerHTML || '';
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          title: nextTitle,
          html,
          updatedAt: new Date().toISOString(),
        })
      );
      setTimeout(() => setSyncState('Synced'), 200);
    } catch {
      setSyncState('Synced');
    }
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
    'p-1.5 rounded-[8px] text-gray-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer flex items-center justify-center';

  return (
    <div
      className={`w-full bg-white dark:bg-[#14171d] rounded-[10px] shadow-[0_8px_30px_rgb(0,0,0,0.02)] overflow-hidden flex flex-col ${
        isInline ? 'min-h-[640px]' : 'min-h-[480px]'
      }`}
    >
      {/* Top Header: Editable Title + Synced Pill */}
      <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-b border-gray-100 dark:border-neutral-800/80">
        <input
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            persist(e.target.value);
          }}
          placeholder="Quick Scratchpad"
          className="text-base sm:text-lg font-bold text-gray-900 dark:text-white bg-transparent border-0 outline-none focus:ring-0 p-0 flex-1 min-w-0 placeholder:text-gray-400"
        />

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium text-gray-600 dark:text-neutral-300 bg-white dark:bg-neutral-900 border border-gray-200/80 dark:border-neutral-800 shrink-0">
          <Cloud className="w-3.5 h-3.5 text-emerald-500" />
          <span>{mounted ? syncState : 'Synced'}</span>
        </span>
      </div>

      {/* Icon-Only Rich Formatting Toolbar */}
      <div className="flex flex-wrap items-center gap-1 px-4 sm:px-5 py-2 border-b border-gray-100 dark:border-neutral-800/80 bg-white dark:bg-[#14171d]">
        {/* Undo / Redo */}
        <button type="button" onClick={() => exec('undo')} className={toolbarBtn} title="Undo">
          <Undo2 className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => exec('redo')} className={toolbarBtn} title="Redo">
          <Redo2 className="w-4 h-4" />
        </button>

        <span className="w-px h-4 bg-gray-200 dark:bg-neutral-800 mx-1.5" />

        {/* Text Formatting */}
        <button
          type="button"
          onClick={handleToggleHeading}
          className={toolbarBtn}
          title="Heading"
        >
          <Heading2 className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => exec('bold')} className={toolbarBtn} title="Bold">
          <Bold className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => exec('italic')} className={toolbarBtn} title="Italic">
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('underline')}
          className={toolbarBtn}
          title="Underline"
        >
          <Underline className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('strikeThrough')}
          className={toolbarBtn}
          title="Strikethrough"
        >
          <Strikethrough className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('hiliteColor', '#FEF08A')}
          className={toolbarBtn}
          title="Highlight"
        >
          <Highlighter className="w-4 h-4" />
        </button>

        <span className="w-px h-4 bg-gray-200 dark:bg-neutral-800 mx-1.5" />

        {/* Lists & Blocks */}
        <button
          type="button"
          onClick={() => exec('insertUnorderedList')}
          className={toolbarBtn}
          title="Bullet list"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => exec('insertOrderedList')}
          className={toolbarBtn}
          title="Numbered list"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleInsertChecklist}
          className={toolbarBtn}
          title="Checklist"
        >
          <SquareCheck className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleToggleQuote}
          className={toolbarBtn}
          title="Quote"
        >
          <Quote className="w-4 h-4" />
        </button>

        <span className="w-px h-4 bg-gray-200 dark:bg-neutral-800 mx-1.5" />

        {/* Clear Formatting & Copy */}
        <button
          type="button"
          onClick={() => exec('removeFormat')}
          className={toolbarBtn}
          title="Clear formatting"
        >
          <RemoveFormatting className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className={toolbarBtn}
          title="Copy all text"
        >
          {copied ? (
            <Check className="w-4 h-4 text-emerald-600" />
          ) : (
            <Copy className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Rich-Text Writing Canvas */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={() => persist()}
        onChange={() => persist()}
        data-placeholder="Start typing notes, shoot details, checklists..."
        className="flex-1 px-5 sm:px-6 py-5 text-sm sm:text-[15px] text-gray-800 dark:text-neutral-100 leading-relaxed focus:outline-none overflow-y-auto modal-scroll [&:empty]:before:content-[attr(data-placeholder)] [&:empty]:before:text-gray-400 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1.5 [&_blockquote]:border-l-2 [&_blockquote]:border-gray-300 [&_blockquote]:pl-3 [&_blockquote]:text-gray-500 [&_blockquote]:italic [&_blockquote]:my-2"
      />
    </div>
  );
}
