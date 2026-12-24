import type { ReactNode } from "react";
import Link from "next/link";
import { Text } from "@myos/ui";

/** Plain reading page for the public documents (privacy, terms, account deletion). */
export function PublicPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <main className="bg-base text-fg min-h-dvh px-5 pb-[calc(3rem+env(safe-area-inset-bottom))] pt-[calc(2rem+env(safe-area-inset-top))]">
      <article className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        <header className="flex flex-col gap-2">
          <Link
            href="/"
            className="text-fg-muted hover:text-fg text-body-s focus-visible:ring-ring w-fit rounded-sm outline-none focus-visible:ring-2"
          >
            My OS
          </Link>
          <Text asChild variant="display-m">
            <h1>{title}</h1>
          </Text>
          {updated ? (
            <Text variant="body-s" tone="subtle">
              Last updated {updated}
            </Text>
          ) : null}
        </header>
        {children}
        <footer className="border-border text-body-s text-fg-muted flex flex-wrap gap-x-5 gap-y-2 border-t pt-5">
          <Link href="/privacy-policy" className="hover:text-fg">
            Privacy policy
          </Link>
          <Link href="/terms" className="hover:text-fg">
            Terms
          </Link>
          <Link href="/delete-account" className="hover:text-fg">
            Delete your account
          </Link>
        </footer>
      </article>
    </main>
  );
}

export function PublicSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="text-body-m text-fg-muted [&_strong]:text-fg flex flex-col gap-3 [&_a]:underline [&_li]:leading-relaxed [&_p]:leading-relaxed [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5">
      <Text asChild variant="heading-s" className="text-fg">
        <h2>{title}</h2>
      </Text>
      {children}
    </section>
  );
}
