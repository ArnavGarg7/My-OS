"use client";

import { Badge, PageHeader, Text } from "@myos/ui";
import { Pin } from "lucide-react";
import { PageContainer, PageLoading, PageTabs, QuickStats } from "@/components/framework";
import { TYPE_ICON } from "./knowledge-icons";
import { trpc } from "@/lib/trpc/client";
import { useKnowledge } from "./use-knowledge";
import { NoteEditor } from "./NoteEditor";
import { NoteViewer } from "./NoteViewer";
import { WikiExplorer } from "./WikiExplorer";
import { WikiPageView } from "./WikiPage";
import { GraphView } from "./GraphView";
import { GraphInspector } from "./GraphInspector";
import { KnowledgeSearch } from "./KnowledgeSearch";
import { ReadingTracker } from "./ReadingTracker";
import { LearningWorkspace } from "./LearningWorkspace";
import { FlashcardDeck } from "./FlashcardDeck";
import { FlashcardReview } from "./FlashcardReview";
import { ResearchWorkspace } from "./ResearchWorkspace";
import { MemoryResurfacing } from "./MemoryResurfacing";
import { useState } from "react";

/**
 * KnowledgePage (Sprint 4.1). The /knowledge route — My OS as a second brain. Notes,
 * wiki + backlinks, reading, learning, flashcards, research, a deterministic graph and
 * ranked search, plus morning memory resurfacing. Editorial; reuses the design system.
 */
export function KnowledgePage() {
  const k = useKnowledge();
  const [graphSelected, setGraphSelected] = useState<string | null>(null);
  const [wikiSelected, setWikiSelected] = useState<string | null>(null);

  const wikiBacklinks = trpc.knowledge.backlinks.useQuery(
    { id: wikiSelected ?? "" },
    { enabled: !!wikiSelected },
  );
  const selectedWiki = k.wiki.find((w) => w.id === wikiSelected) ?? null;

  if (k.isLoading && k.notes.length === 0 && !k.summary) {
    return <PageLoading label="Loading your knowledge…" />;
  }

  const p = k.portfolio;
  const searching = k.query.trim().length > 0;

  return (
    <PageContainer aurora>
      <PageHeader
        title="Knowledge"
        description="Notes, books, courses and flashcards in one place."
      />

      {p && p.totalNotes + p.wikiPages + p.books + p.courses + p.flashcards > 0 ? (
        <>
          <QuickStats
            items={[
              { label: "Notes", value: p.totalNotes },
              { label: "Books", value: p.books },
              { label: "Courses", value: p.courses },
              { label: "Flashcards", value: p.flashcards },
              { label: "Wiki pages", value: p.wikiPages },
            ]}
          />
          <div className="max-w-xl">
            <KnowledgeSearch
              query={k.query}
              onQuery={k.setQuery}
              results={k.searchResults}
              onSelect={(hit) => {
                if (hit.type !== "note") return;
                k.setSelectedNoteId(hit.id);
                k.setQuery("");
              }}
            />
          </div>
        </>
      ) : null}

      <div className={searching ? "hidden" : undefined}>
        <PageTabs
          main={[
            {
              value: "notes",
              label: "Notes",
              content: (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <div className="flex flex-col gap-4">
                    <NoteEditor onCreate={k.createNote} pending={k.pending} />
                    <ul className="flex flex-col gap-1">
                      {k.notes.map((n) => (
                        <li key={n.id}>
                          <button
                            type="button"
                            onClick={() => k.setSelectedNoteId(n.id)}
                            className={`flex w-full items-start gap-2.5 rounded-md border px-3 py-2 text-left ${
                              n.id === k.selectedNoteId
                                ? "border-accent bg-surface-raised"
                                : "border-border-subtle hover:bg-surface-raised"
                            }`}
                          >
                            <TYPE_ICON.note
                              size={16}
                              aria-hidden
                              className="text-fg-subtle mt-0.5 shrink-0"
                            />
                            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                              <span className="flex items-center gap-1.5">
                                <Text variant="body-s" className="truncate font-medium">
                                  {n.title || "Untitled note"}
                                </Text>
                                {n.pinned ? (
                                  <Pin
                                    size={12}
                                    aria-label="Pinned"
                                    className="text-accent shrink-0"
                                  />
                                ) : null}
                              </span>
                              <span className="flex flex-wrap items-center gap-1">
                                <Text variant="caption" tone="subtle">
                                  {new Date(n.updatedAt).toLocaleDateString()}
                                </Text>
                                {n.tags.slice(0, 3).map((t) => (
                                  <Badge key={t} size="sm" variant="neutral">
                                    #{t}
                                  </Badge>
                                ))}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex flex-col gap-3">
                    {k.selectedNote ? (
                      <NoteViewer
                        key={k.selectedNote.id}
                        note={k.selectedNote}
                        onSave={(patch) => k.updateNote(k.selectedNote!.id, patch)}
                        onDelete={() => k.deleteNote(k.selectedNote!.id)}
                      />
                    ) : k.resurface.length > 0 ? (
                      <>
                        <Text variant="heading-s">Worth another look</Text>
                        <MemoryResurfacing items={k.resurface} />
                      </>
                    ) : null}
                  </div>
                </div>
              ),
            },
            {
              value: "reading",
              label: "Books",
              content: (
                <ReadingTracker
                  books={k.books}
                  onAdd={k.createBook}
                  onFinish={k.finishBook}
                  onAdvance={(id, page) => k.updateBook(id, { currentPage: page })}
                />
              ),
            },
            {
              value: "learning",
              label: "Courses",
              content: (
                <LearningWorkspace
                  courses={k.courses}
                  onAdd={k.createCourse}
                  onComplete={k.completeCourse}
                  onAdvance={(id, modules) => k.updateCourse(id, { completedModules: modules })}
                />
              ),
            },
            {
              value: "flashcards",
              label: "Flashcards",
              content: (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <FlashcardReview daily={k.daily} onGrade={k.reviewCard} />
                  <FlashcardDeck
                    decks={k.decks}
                    cards={k.cards}
                    onAddDeck={(title) => k.createDeck({ title })}
                    onAddCard={k.createCard}
                  />
                </div>
              ),
            },
          ]}
          more={[
            {
              value: "wiki",
              label: "Wiki",
              content: (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <WikiExplorer
                    pages={k.wiki}
                    selectedId={wikiSelected}
                    onSelect={setWikiSelected}
                    onCreate={k.createWiki}
                  />
                  <div>
                    {selectedWiki ? (
                      <WikiPageView page={selectedWiki} backlinks={wikiBacklinks.data ?? null} />
                    ) : null}
                  </div>
                </div>
              ),
            },
            {
              value: "research",
              label: "Research",
              content: <ResearchWorkspace research={k.research} onAdd={k.createResearch} />,
            },
            {
              value: "graph",
              label: "Connections",
              content: (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-[2fr_1fr]">
                  <GraphView
                    graph={k.graph}
                    selectedId={graphSelected}
                    onSelect={setGraphSelected}
                  />
                  <GraphInspector graph={k.graph} selectedId={graphSelected} />
                </div>
              ),
            },
          ]}
        />
      </div>
    </PageContainer>
  );
}
