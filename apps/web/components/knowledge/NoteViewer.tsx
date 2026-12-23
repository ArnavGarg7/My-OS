"use client";

import { useState } from "react";
import { Button, Input, Text, Textarea } from "@myos/ui";
import type { Note } from "@myos/core/knowledge";
import { Tags } from "./Tags";

/**
 * NoteViewer (Sprint 4.1). Renders a permanent markdown note using the design system —
 * headings, paragraphs, code fences, lists and wiki links — without a heavy markdown
 * dependency. Deterministic line-based rendering.
 */
function renderMarkdown(md: string): React.ReactNode[] {
  const lines = md.split(/\r?\n/);
  const out: React.ReactNode[] = [];
  let inFence = false;
  let fence: string[] = [];
  let list: string[] = [];

  const flushList = (key: number) => {
    if (list.length === 0) return;
    out.push(
      <ul key={`ul-${key}`} className="text-fg-muted ml-4 list-disc text-sm">
        {list.map((li, i) => (
          <li key={i}>{renderInline(li)}</li>
        ))}
      </ul>,
    );
    list = [];
  };

  lines.forEach((raw, i) => {
    const line = raw;
    if (/^```/.test(line.trim())) {
      if (inFence) {
        out.push(
          <pre
            key={`code-${i}`}
            className="bg-surface-raised overflow-x-auto rounded-md p-3 text-xs"
          >
            <code>{fence.join("\n")}</code>
          </pre>,
        );
        fence = [];
        inFence = false;
      } else {
        flushList(i);
        inFence = true;
      }
      return;
    }
    if (inFence) {
      fence.push(line);
      return;
    }
    const h = /^(#{1,6})\s+(.+)$/.exec(line);
    if (h) {
      flushList(i);
      const level = h[1]!.length;
      out.push(
        <Text
          key={`h-${i}`}
          variant={level <= 2 ? "heading-s" : "body-m"}
          className="font-semibold"
        >
          {h[2]}
        </Text>,
      );
      return;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      list.push(line.replace(/^\s*[-*]\s+/, ""));
      return;
    }
    flushList(i);
    if (line.trim().length > 0) {
      out.push(
        <p key={`p-${i}`} className="text-fg-muted text-sm">
          {renderInline(line)}
        </p>,
      );
    }
  });
  flushList(lines.length);
  return out;
}

/** Render inline wiki links + bold as spans. */
function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\[\[[^\]]+\]\])/g);
  return parts.map((p, i) => {
    const wiki = /^\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/.exec(p);
    if (wiki) {
      return (
        <span key={i} className="text-accent">
          {wiki[1]}
        </span>
      );
    }
    return <span key={i}>{p}</span>;
  });
}

export function NoteViewer({
  note,
  onSave,
  onDelete,
}: {
  note: Note;
  /** Leave both out to show the note without a way to change it (wiki pages). */
  onSave?: (patch: { title: string; content: string }) => void;
  onDelete?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);

  const startEditing = () => {
    setTitle(note.title);
    setContent(note.content);
    setEditing(true);
  };

  if (editing && onSave) {
    return (
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onSave({ title: title.trim(), content });
          setEditing(false);
        }}
      >
        <Input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Note title" />
        <Textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={12}
          aria-label="Note text"
        />
        <div className="flex gap-2">
          <Button type="submit" disabled={!title.trim()}>
            Save
          </Button>
          <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  return (
    <article className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Text variant="heading-m">{note.title}</Text>
        <div className="flex gap-1">
          {onSave ? (
            <Button size="sm" variant="ghost" onClick={startEditing}>
              Edit
            </Button>
          ) : null}
          {/* Two taps, because a deleted note does not come back. */}
          {onDelete ? (
            confirming ? (
              <Button size="sm" variant="danger" onClick={onDelete}>
                Delete for good
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>
                Delete
              </Button>
            )
          ) : null}
        </div>
      </div>
      <Tags tags={note.tags} />
      <div className="flex flex-col gap-2">{renderMarkdown(note.content)}</div>
    </article>
  );
}
