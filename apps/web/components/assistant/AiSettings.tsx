"use client";

import { Badge, Card, Text } from "@myos/ui";
import { PageContainer, PageContent, PageHeader, PageLoading } from "@/components/framework";
import { trpc } from "@/lib/trpc/client";

/**
 * AI Settings + Provider Dashboard (Sprint 5.3). The owner-facing view of the AI layer: which
 * providers are configured and healthy, and how credentials are set up. API keys are read server-side from env and NEVER returned here — this page only shows
 * configured/health status. The Local provider is always the offline fallback, so everything works
 * with no keys at all.
 */
export function AiSettings() {
  const providers = trpc.assistant.providers.useQuery();

  if (providers.isLoading) return <PageLoading />;

  return (
    <PageContainer>
      <PageHeader title="AI Settings" description="Which AI answers you, and how to add one." />
      <PageContent>
        <div className="flex flex-col gap-5">
          <ProviderDashboard providers={providers.data ?? []} />
          <Spending />
          <CredentialSetup />
        </div>
      </PageContent>
    </PageContainer>
  );
}

const STATE_VARIANT: Record<string, "success" | "warning" | "neutral"> = {
  healthy: "success",
  degraded: "warning",
  unavailable: "neutral",
};

const STATE_LABEL: Record<string, string> = {
  healthy: "On",
  degraded: "Having trouble",
  unavailable: "Not answering",
};

const PROVIDER_NAME: Record<string, string> = {
  local: "Built in (no key needed)",
  anthropic: "Claude",
  openai: "OpenAI",
  gemini: "Gemini",
  groq: "Groq",
};

type ProviderRow = {
  provider: string;
  configured: boolean;
  state: string;
  detail: string;
};

function ProviderDashboard({ providers }: { providers: ProviderRow[] }) {
  return (
    <Card className="flex flex-col gap-3 p-5">
      <Text variant="heading-s">Which AI is on</Text>
      <Text variant="body-s" className="text-fg-muted">
        Any of these works. One switches on by itself once its key is on the server. With none, the
        app still works, with simpler built-in answers.
      </Text>
      <div className="divide-border flex flex-col divide-y">
        {providers.map((p) => (
          <div key={p.provider} className="flex items-center justify-between py-3">
            <div className="flex flex-col">
              <Text variant="body-m">{PROVIDER_NAME[p.provider] ?? p.provider}</Text>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={p.configured ? (STATE_VARIANT[p.state] ?? "neutral") : "neutral"}>
                {p.configured ? (STATE_LABEL[p.state] ?? p.state) : "No key"}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Spending() {
  return (
    <Card className="flex flex-col gap-3 p-5">
      <Text variant="heading-s">What it costs</Text>
      <Text variant="body-s" className="text-fg-muted">
        The AI company bills you directly for what you use. This app doesn&rsquo;t cap it, so set a
        monthly limit in your account with them. The AI asks before it changes anything here.
      </Text>
    </Card>
  );
}

function CredentialSetup() {
  return (
    <Card className="flex flex-col gap-3 p-5">
      <Text variant="heading-s">Adding a key</Text>
      <Text variant="body-s" className="text-fg-muted">
        Put it in the <code className="bg-elevated rounded px-1">.env</code> file on the server and
        restart the app. Keys never reach the browser.
      </Text>
      <pre className="bg-elevated border-border overflow-x-auto rounded border p-3 text-xs">
        {`# .env  (never commit this file)
ANTHROPIC_API_KEY=...
GEMINI_API_KEY=...
GROQ_API_KEY=...
OPENAI_API_KEY=...

# used to encrypt any credentials stored server-side
MYOS_AI_CREDENTIALS_SECRET=...`}
      </pre>
    </Card>
  );
}
