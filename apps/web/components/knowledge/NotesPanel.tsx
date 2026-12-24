"use client";

import { useState } from "react";
import { ArrowLeft, Pin, Plus } from "lucide-react";
import { Badge, Button, Card, Text, cn } from "@myos/ui";
import type { ResurfacedItem, Note } from "@myos/core/knowledge";
import { NoteEditor, type NoteStart } from "./NoteEditor";
import { NoteViewer } from "./NoteViewer";
import { MemoryResurfacing } from "./MemoryResurfacing";

/** Shapes to start from, so an empty box is never the first thing to deal with. */
const STARTS: (NoteStart & { hint: string })[] = [
  {
    title: "Lecture notes",
    hint: "Topic, key points, what to ask",
    content: "Topic:\n\nKey points:\n- \n\nStill unclear:\n- \n\n#lecture",
  },
  {
    title: "Book summary",
    hint: "The idea and what to remember",
    content: "In one sentence:\n\nWorth remembering:\n- \n\n#book",
  },
  {
    title: "Project idea",
    hint: "Problem, idea, first step",
    content: "Problem:\n\nIdea:\n\nFirst step:\n\n#idea",
  },
];

/** The first readable line of a note, for the list. */
export function preview(content: string): string {
  return (
    content
      .split("\n")
      .map((l) => l.replace(/^[#>*\-\s]+/, "").trim())
      .find(Boolean) ?? ""
  );
}

/** Notes side by side: the list, and the one you are reading or writing. On a phone, one at a time. */
export function NotesPanel({
  notes,
  selected,
  resurface,
  pending,
  onSelect,
  onCreate,
  onSave,
  onDelete,
}: {
  notes: Note[];
  selected: Note | null;
  resurface: ResurfacedItem[];
  pending: boolean;
  onSelect: (id: string | null) => void;
  onCreate: (input: { title?: string; content?: string }) => void;
  onSave: (id: string, patch: { title: string; content: string }) => void;
  onDelete: (id: string) => void;
}) {
  const [writing, setWriting] = useState(false);
  const [start, setStart] = useState<NoteStart | null>(null);

  const begin = (from: NoteStart | null) => {
    setStart(from);
    setWriting(true);
    onSelect(null);
  };
  const create = (input: { title?: string; content?: string }) => {
    onCreate(input);
    setWriting(false);
    setStart(null);
  };

  if (notes.length === 0) {
    return (
      <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
        <Card padding="lg">
          <NoteEditor
            key={start?.title ?? "blank"}
            onCreate={create}
            pending={pending}
            {...(start ? { start } : {})}
          />
        </Card>
        <div className="flex flex-col gap-2">
          <Text variant="body-s" tone="muted">
            Start from
          </Text>
          {STARTS.map((s) => (
            <button
              key={s.title}
              type="button"
              aria-pressed={start?.title === s.title}
              onClick={() => setStart(s)}
              className={cn(
                "hover:border-accent hover:bg-elevated flex flex-col rounded-lg border p-4 text-left transition-colors",
                start?.title === s.title ? "border-accent bg-accent/10" : "border-border",
              )}
            >
              <Text variant="body-m">{s.title}</Text>
              <Text variant="body-s" tone="muted">
                {s.hint}
              </Text>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const open = writing || selected !== null;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[2fr_3fr]">
      <div className={cn("flex-col gap-3 lg:flex", open ? "hidden" : "flex")}>
        <Button className="self-start" onClick={() => begin(null)}>
          <Plus size={15} aria-hidden /> New note
        </Button>
        <ul className="flex flex-col gap-1.5">
          {notes.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                aria-pressed={n.id === selected?.id}
                onClick={() => {
                  setWriting(false);
                  onSelect(n.id);
                }}
                className={cn(
                  "hover:bg-elevated flex w-full flex-col gap-0.5 rounded-lg border px-4 py-3 text-left transition-colors",
                  n.id === selected?.id ? "border-accent bg-accent/10" : "border-border",
                )}
              >
                <span className="flex items-center gap-1.5">
                  <Text variant="body-m" className="truncate">
                    {n.title || preview(n.content) || "Untitled note"}
                  </Text>
                  {n.pinned ? (
                    <Pin size={12} aria-label="Pinned" className="text-accent shrink-0" />
                  ) : null}
                </span>
                {n.title && preview(n.content) ? (
                  <Text variant="body-s" tone="muted" className="truncate">
                    {preview(n.content)}
                  </Text>
                ) : null}
                <span className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Text variant="caption" tone="subtle">
                    {new Date(n.updatedAt).toLocaleDateString([], {
                      day: "numeric",
                      month: "short",
                    })}
                  </Text>
                  {n.tags.slice(0, 3).map((t) => (
                    <Badge key={t} size="sm" variant="neutral">
                      #{t}
                    </Badge>
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className={cn("min-w-0 flex-col gap-3 lg:flex", open ? "flex" : "hidden")}>
        {open ? (
          <Button
            size="sm"
            variant="ghost"
            className="self-start lg:hidden"
            onClick={() => {
              setWriting(false);
              onSelect(null);
            }}
          >
            <ArrowLeft size={14} aria-hidden /> All notes
          </Button>
        ) : null}
        <Card padding="lg">
          {selected && !writing ? (
            <NoteViewer
              key={selected.id}
              note={selected}
              onSave={(patch) => onSave(selected.id, patch)}
              onDelete={() => onDelete(selected.id)}
            />
          ) : (
            <NoteEditor onCreate={create} pending={pending} />
          )}
        </Card>
        {!open && resurface.length > 0 ? (
          <section className="flex flex-col gap-2 pt-3">
            <Text variant="heading-s">Worth another look</Text>
            <MemoryResurfacing items={resurface} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
