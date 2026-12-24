"use client";

import { PageHeader } from "@myos/ui";
import { PageContainer, PageLoading, PageTabs, QuickStats } from "@/components/framework";
import { trpc } from "@/lib/trpc/client";
import { useKnowledge } from "./use-knowledge";
import { NotesPanel } from "./NotesPanel";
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
                <NotesPanel
                  notes={k.notes}
                  selected={k.selectedNote}
                  resurface={k.resurface}
                  pending={k.pending}
                  onSelect={k.setSelectedNoteId}
                  onCreate={k.createNote}
                  onSave={k.updateNote}
                  onDelete={k.deleteNote}
                />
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
                <div className={k.cards.length > 0 ? "grid gap-6 lg:grid-cols-2" : "max-w-xl"}>
                  {k.cards.length > 0 ? (
                    <FlashcardReview daily={k.daily} onGrade={k.reviewCard} />
                  ) : null}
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
