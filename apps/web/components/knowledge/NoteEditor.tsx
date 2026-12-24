"use client";

import { useState } from "react";
import { Button, Input, Text, Textarea } from "@myos/ui";

/**
 * NoteEditor (Sprint 4.1). A minimal markdown editor reusing the design system — a title
 * field + a markdown textarea. No custom rich editor; wiki links + tags are parsed
 * deterministically on save by the engine.
 */
/** Text to begin a note with. */
export interface NoteStart {
  title: string;
  content: string;
}

export function NoteEditor({
  onCreate,
  pending,
  start,
}: {
  onCreate: (input: { title?: string; content?: string }) => void;
  pending: boolean;
  start?: NoteStart;
}) {
  const [title, setTitle] = useState(start?.title ?? "");
  const [content, setContent] = useState(start?.content ?? "");

  const submit = () => {
    if (!title.trim() && !content.trim()) return;
    onCreate({ ...(title.trim() ? { title: title.trim() } : {}), content });
    setTitle("");
    setContent("");
  };

  return (
    <div className="flex flex-col gap-2">
      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title (optional)"
        aria-label="Note title"
      />
      <Textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Write something down…"
        rows={12}
        aria-label="Note content"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Text variant="caption" tone="subtle">
          Add #tags to group notes, or [[a title]] to link one.
        </Text>
        <Button
          size="sm"
          variant="primary"
          onClick={submit}
          disabled={pending || (!title.trim() && !content.trim())}
        >
          Save note
        </Button>
      </div>
    </div>
  );
}
