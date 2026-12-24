"use client";

import Link from "next/link";
import { Lock, ShieldCheck, Bot, Plug } from "lucide-react";
import { Badge, Card, MonoLabel, Text } from "@myos/ui";
import { DeleteAccountCard } from "@/components/account/DeleteAccount";
import { useIdentity } from "@/lib/identity";
import { PageContainer, PageHeader } from "@/components/framework";
import { DOMAIN_CLASSIFICATION, type DataClass } from "@/lib/security/classification";

/**
 * Privacy & Security transparency (Stage C / Part D). Generated from the data-classification registry
 * so it can't drift from the truth: every persisted domain, its sensitivity tier, whether it's
 * encrypted at rest, and what an external AI model can see. Principle: never require blind trust.
 */

// Schema files whose `private` free-text bodies are encrypted at rest (Stage C, Tier 1).
const ENCRYPTED_BODIES = new Set(["journal.ts", "knowledge.ts", "inbox.ts", "collaboration.ts"]);
// Schema files whose secrets are sealed in a dedicated AES-256-GCM vault.
const VAULTED = new Set(["connectors.ts", "ai.ts"]);

/** What `server/assistant/ask.ts` sends when you use Ask AI. Keep the two in step. */
const AI_SENT: Record<string, string> = {
  "task.ts": "open task titles + dates",
  "calendar.ts": "event titles + times",
  "life.ts": "habit names + today",
  "goal.ts": "goal titles + progress",
  "assistant.ts": "this conversation",
};

const CLASS_LABEL: Record<DataClass, string> = {
  public: "Shareable",
  internal: "Operational",
  sensitive: "Sensitive",
  private: "Private",
};
const CLASS_TONE: Record<DataClass, "neutral" | "info" | "warning" | "danger"> = {
  public: "neutral",
  internal: "info",
  sensitive: "warning",
  private: "danger",
};

function domainName(file: string): string {
  return file
    .replace(/\.ts$/, "")
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function encryptionFor(file: string): { label: string; encrypted: boolean } {
  if (file === "vault.ts") return { label: "Locked by your passphrase", encrypted: true };
  if (VAULTED.has(file)) return { label: "Locked (AES-256-GCM)", encrypted: true };
  if (ENCRYPTED_BODIES.has(file)) return { label: "Encrypted", encrypted: true };
  return { label: "Not encrypted", encrypted: false };
}

/** Everyone but the owner: no server or linked accounts here, so only what applies to them. */
function MemberPrivacy() {
  return (
    <PageContainer>
      <PageHeader title="Privacy" description="What the app keeps, and how to delete it." />
      <div className="flex max-w-2xl flex-col gap-4">
        <TierCard
          tone="success"
          title="Only yours"
          body="Your data is in a database of its own. Other people using My OS can't reach it."
        />
        <TierCard
          tone="success"
          title="Private writing"
          body="Your journal, notes and inbox are also encrypted in storage."
        />
        <TierCard
          tone="success"
          title="No ads, no trackers"
          body="Nothing you write is sold or used for ads."
        />
        <TierCard
          tone="success"
          title="AI only if you add it"
          body="Nothing goes to an AI company unless you add your own key in AI Settings. That page lists what is sent."
        />
        <Text variant="body-s" tone="muted">
          The full details are in the{" "}
          <Link href="/privacy-policy" className="underline">
            privacy policy
          </Link>
          .
        </Text>
        <DeleteAccountCard />
      </div>
    </PageContainer>
  );
}

export function PrivacyCenter() {
  const { identity } = useIdentity();
  if (!identity) return null;
  return identity.role === "owner" ? <OwnerPrivacy /> : <MemberPrivacy />;
}

function OwnerPrivacy() {
  const rows = [...DOMAIN_CLASSIFICATION].sort((a, b) => a.file.localeCompare(b.file));

  return (
    <PageContainer>
      <PageHeader
        eyebrow={<MonoLabel tone="subtle">System · Privacy &amp; Security</MonoLabel>}
        title="Privacy &amp; Security"
        description="Exactly what My OS stores, how each kind of data is protected, and what is ever sent to an outside AI."
      />

      <div className="flex flex-col gap-4">
        {/* Encryption tiers */}
        <Card variant="standard" padding="lg" className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Lock size={15} className="text-fg-subtle" aria-hidden />
            <MonoLabel tone="subtle">Encryption</MonoLabel>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <TierCard
              tone="success"
              title="Keys and logins"
              body="Keys and logins for connected services are locked with AES-256-GCM. The app never shows them again and the AI can't reach them."
            />
            <TierCard
              tone="success"
              title="Private writing"
              body="What you write in the journal, notes, inbox and messages is encrypted in the database, so a stolen backup can't be read without the key."
            />
            <TierCard
              tone="success"
              title="Secure Vault"
              body="Notes in the Secure Vault are locked on your device with your own passphrase. Not even the server can read them, so they can't be searched or used by the AI."
            />
          </div>
        </Card>

        {/* AI boundary */}
        <Card variant="standard" padding="lg" className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Bot size={15} className="text-fg-subtle" aria-hidden />
            <MonoLabel tone="subtle">What the AI can see</MonoLabel>
          </div>
          <Text variant="body-s" tone="muted">
            When an AI key is set up, <strong>Ask AI</strong> sends your message, the recent
            conversation, the titles and dates of open tasks and the next 7 days of events, habit
            names with today&rsquo;s ticks, and goal titles with progress to that provider. Typing
            or speaking a command, looking up a meal, or scanning a timetable sends only that text
            or photo.
          </Text>
          <Text variant="body-s" tone="muted">
            Never sent: your journal, notes, health, money, messages, connected accounts or vault.
            With no key set, nothing is sent at all.
          </Text>
        </Card>

        {/* Connectors */}
        <Card variant="standard" padding="lg" className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Plug size={15} className="text-fg-subtle" aria-hidden />
            <MonoLabel tone="subtle">Connectors</MonoLabel>
          </div>
          <Text variant="body-s" tone="muted">
            Connected services are asked for as little access as possible, and mostly only read. The
            app keeps a short record of what changed, such as a new event, and no copy of the
            account. Disconnecting deletes the login and those records.
          </Text>
        </Card>

        {/* Per-domain table */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck size={15} className="text-fg-subtle" aria-hidden />
            <MonoLabel tone="subtle">Everything that is stored ({rows.length})</MonoLabel>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead>
                <tr className="text-label text-fg-subtle border-border border-b">
                  <th className="px-3 py-2 font-medium">What</th>
                  <th className="px-3 py-2 font-medium">Sensitivity</th>
                  <th className="px-3 py-2 font-medium">In the database</th>
                  <th className="px-3 py-2 font-medium">AI</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => {
                  const enc = encryptionFor(d.file);
                  return (
                    <tr key={d.file} className="border-border/60 border-b">
                      <td className="px-3 py-2">
                        <Text variant="body-s">{domainName(d.file)}</Text>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={CLASS_TONE[d.level]} size="sm">
                          {CLASS_LABEL[d.level]}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        <Text variant="caption" tone={enc.encrypted ? "success" : "subtle"}>
                          {enc.label}
                        </Text>
                      </td>
                      <td className="px-3 py-2">
                        <Text variant="caption" tone="subtle">
                          {AI_SENT[d.file] ?? "never sent"}
                        </Text>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <Text variant="caption" tone="subtle">
          You run this server. Anyone else who signs up gets a separate database and can&rsquo;t use
          your AI or connected accounts. Set <code>MYOS_DATA_ENCRYPTION_KEY</code> in production and
          back it up separately from the database, or encrypted content can&rsquo;t be recovered.
        </Text>
      </div>
    </PageContainer>
  );
}

function TierCard({
  tone,
  title,
  body,
}: {
  tone: "success" | "muted";
  title: string;
  body: string;
}) {
  return (
    <div className="border-border bg-elevated flex flex-col gap-1 rounded-lg border p-3">
      <div className="flex items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 rounded-full ${tone === "success" ? "bg-success" : "bg-fg-subtle"}`}
          aria-hidden
        />
        <Text variant="body-s" className="font-medium">
          {title}
        </Text>
      </div>
      <Text variant="caption" tone="subtle">
        {body}
      </Text>
    </div>
  );
}
