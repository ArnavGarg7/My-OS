"use client";

import { useEffect, useState } from "react";
import { PlugZap, RefreshCw, Waypoints, type LucideIcon } from "lucide-react";
import { Badge, Button, Card, EmptyState, Text } from "@myos/ui";
import {
  PageContainer,
  PageContent,
  PageHeader,
  PageLoading,
  PageTabs,
} from "@/components/framework";
import { trpc, type RouterOutputs } from "@/lib/trpc/client";
import { useToaster } from "@/lib/framework";

/** Surface the OAuth callback result (?connected= / ?error=) as a toast, then clean the URL. */
function useOAuthResult() {
  const toaster = useToaster();
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    const error = params.get("error");
    if (!connected && !error) return;
    if (connected) toaster.success("Connected", `${connected} is now syncing real data.`);
    else toaster.error("Couldn't connect", `The connection didn't complete (${error}).`);
    const url = new URL(window.location.href);
    url.search = "";
    window.history.replaceState({}, "", url.toString());
  }, [toaster]);
}

/**
 * Connector Center (Sprint 6.4, Phase 6). The External Ecosystem surface: connect external services
 * (Google Calendar, Gmail, GitHub, Drive, Slack, Weather), sync them, and watch their NORMALIZED
 * events flow into the same Event Intelligence → Prediction → Automation → Chief pipeline. Connectors
 * synchronize and normalize only — they never interpret. Credentials are encrypted (AES-256-GCM),
 * never shown, never reachable by the AI. Read-first. This screen only reads/triggers; the intelligence
 * stack is unchanged downstream.
 */

type Provider = RouterOutputs["connectors"]["list"]["providers"][number];

const STATE: Record<string, "success" | "danger" | "warning" | "accent" | "neutral"> = {
  healthy: "success",
  connected: "accent",
  syncing: "accent",
  warning: "warning",
  failed: "danger",
  authenticating: "warning",
  disconnected: "neutral",
};
const STATE_LABEL: Record<string, string> = {
  healthy: "Healthy",
  connected: "Connected",
  syncing: "Syncing",
  warning: "Warning",
  failed: "Failed",
  authenticating: "Authenticating",
  disconnected: "Disconnected",
};
const stateLabel = (s: string) =>
  STATE_LABEL[s] ?? `${s.charAt(0).toUpperCase()}${s.slice(1).replace(/_/g, " ")}`;

const CATEGORY_LABEL: Record<string, string> = {
  calendar: "Calendar",
  email: "Email",
  code: "Code",
  storage: "Storage",
  chat: "Chat",
  weather: "Weather",
};

export function ConnectorCenter() {
  useOAuthResult();
  return (
    <PageContainer aurora>
      <PageHeader
        title="Connectors"
        description="Bring in events from other services. The app only reads them, and the AI never sees your sign-in."
      />
      <PageContent stagger>
        <PageTabs
          main={[
            {
              value: "services",
              label: "Services",
              content: (
                <>
                  <Services />
                </>
              ),
            },
            {
              value: "activity",
              label: "Activity",
              content: (
                <>
                  <Activity />
                </>
              ),
            },
          ]}
          more={[
            {
              value: "health",
              label: "Status",
              content: (
                <>
                  <Health />
                </>
              ),
            },
            {
              value: "syncs",
              label: "Sync history",
              content: (
                <>
                  <SyncJobs />
                </>
              ),
            },
            {
              value: "settings",
              label: "About",
              content: (
                <>
                  <Settings />
                </>
              ),
            },
          ]}
        />
      </PageContent>
    </PageContainer>
  );
}

function Empty({
  icon = PlugZap,
  title,
  text,
}: {
  icon?: LucideIcon;
  title: string;
  text: string;
}) {
  return <EmptyState icon={icon} title={title} description={text} />;
}

function ConnectorCard({ p, onDone }: { p: Provider; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const connect = trpc.connectors.connect.useMutation();
  const disconnect = trpc.connectors.disconnect.useMutation();
  const sync = trpc.connectors.sync.useMutation();
  const busy = connect.isPending || disconnect.isPending || sync.isPending;
  const account = p.accounts[0];

  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Text variant="body-m">{p.name}</Text>
          <Badge variant="neutral">{CATEGORY_LABEL[p.category] ?? p.category}</Badge>
          {p.readOnly ? <Badge variant="neutral">read-only</Badge> : null}
        </div>
        <div className="flex items-center gap-1.5">
          {p.sample ? <Badge variant="warning">sample data</Badge> : null}
          {account ? (
            <Badge variant={STATE[account.state] ?? "neutral"}>{stateLabel(account.state)}</Badge>
          ) : (
            <Badge variant="neutral">not connected</Badge>
          )}
        </div>
      </div>
      {p.sample ? (
        <Text variant="body-s" className="text-warning">
          Sample connection — no live {p.name} credentials are configured, so this shows labelled
          sample events, not your real data.
        </Text>
      ) : null}
      {account?.lastSyncAt ? (
        <Text variant="body-s" className="text-fg-muted">
          Last sync: {new Date(account.lastSyncAt).toLocaleString()}
        </Text>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)}>
          {open ? "Hide permissions" : "Permissions"}
        </Button>
        {p.connected && account ? (
          <>
            {p.oauth && p.liveAvailable ? (
              // OAuth is possible for this provider — offer the real consent flow. Works as an
              // upgrade from a legacy/sample account and as a reconnect (connectOAuth replaces it).
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  window.location.href = `/api/connectors/oauth/start/${p.id}`;
                }}
              >
                Connect live
              </Button>
            ) : null}
            <Button
              variant={p.oauth && p.liveAvailable ? "secondary" : "primary"}
              size="sm"
              disabled={busy}
              onClick={() =>
                sync.mutate({ accountId: account.id, trigger: "manual" }, { onSuccess: onDone })
              }
            >
              Sync now
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => disconnect.mutate({ accountId: account.id }, { onSuccess: onDone })}
            >
              Disconnect
            </Button>
          </>
        ) : p.oauth && p.liveAvailable ? (
          // Real OAuth: hand off to the provider's consent screen (full-page redirect).
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              window.location.href = `/api/connectors/oauth/start/${p.id}`;
            }}
          >
            Connect {p.name}
          </Button>
        ) : p.liveAvailable ? (
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => connect.mutate({ providerId: p.id }, { onSuccess: onDone })}
          >
            Connect
          </Button>
        ) : null}
        {sync.data ? (
          <Text variant="body-s" className={sync.data.ok ? "text-success" : "text-warning"}>
            {sync.data.ok
              ? `Synced — ${sync.data.events.length} event${sync.data.events.length === 1 ? "" : "s"}${sync.data.dropped ? `, ${sync.data.dropped} already known` : ""}`
              : "Sync unavailable."}
          </Text>
        ) : null}
      </div>
      {open ? (
        <div className="border-border bg-elevated mt-2 flex flex-col gap-1 rounded border p-3">
          <Text variant="body-s" className="text-fg-muted">
            What it can read
          </Text>
          {p.permissions.map((perm) => (
            <Text key={perm} variant="body-s">
              • {perm}
            </Text>
          ))}
        </div>
      ) : null}
    </Card>
  );
}

function Services() {
  const q = trpc.connectors.list.useQuery();
  const utils = trpc.useUtils();
  if (q.isLoading) return <PageLoading />;
  const refresh = () => void utils.connectors.invalidate();
  // Without credentials on the server a service could only show made-up sample events, so it is
  // listed as not set up instead of being offered.
  const providers = q.data?.providers ?? [];
  const ready = providers.filter((p) => p.liveAvailable || p.connected);
  const later = providers.filter((p) => !p.liveAvailable && !p.connected);
  return q.data ? (
    <div className="flex flex-col gap-2">
      {ready.map((p) => (
        <ConnectorCard key={p.id} p={p} onDone={refresh} />
      ))}
      {later.length > 0 ? (
        <Text variant="body-s" tone="muted" className="pt-2">
          Not set up on this server yet: {later.map((p) => p.name).join(", ")}.
        </Text>
      ) : null}
    </div>
  ) : (
    <Empty
      title="No services available"
      text="Services show up here once they are set up on the server."
    />
  );
}

function Health() {
  const q = trpc.connectors.health.useQuery();
  if (q.isLoading) return <PageLoading />;
  return q.data && q.data.items.length > 0 ? (
    <div className="flex flex-col gap-2">
      {q.data.items.map((h) => (
        <Card key={h.accountId} className="flex items-center justify-between gap-2 p-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Text variant="body-m" className="truncate">
                {h.label}
              </Text>
              <Badge variant={STATE[h.state] ?? "neutral"}>{stateLabel(h.state)}</Badge>
            </div>
            <Text variant="body-s" className="text-fg-muted">
              {h.reasons.length > 0 ? h.reasons.join(" · ") : "All good"}
              {h.lastSyncAt ? ` · synced ${new Date(h.lastSyncAt).toLocaleString()}` : ""}
            </Text>
          </div>
          <Text
            variant="heading-s"
            className={
              h.score >= 70 ? "text-success" : h.score >= 30 ? "text-warning" : "text-danger"
            }
          >
            {h.score}
          </Text>
        </Card>
      ))}
    </div>
  ) : (
    <Empty
      icon={Waypoints}
      title="No connected services yet"
      text="Connect one on the Services tab to see its health here."
    />
  );
}

function Activity() {
  const q = trpc.connectors.events.useQuery(undefined);
  if (q.isLoading) return <PageLoading />;
  return q.data && q.data.events.length > 0 ? (
    <div className="flex flex-col gap-2">
      {q.data.events.map((e, i) => (
        <Card key={`${e.externalId}-${i}`} className="flex items-center justify-between gap-2 p-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Text variant="body-m" className="truncate">
                {String(e.payload.label ?? e.kind)}
              </Text>
              {e.sample ? <Badge variant="warning">sample</Badge> : null}
            </div>
            <Text variant="body-s" className="text-fg-muted">
              {e.providerKey} → {e.kind}
            </Text>
          </div>
          <Text variant="body-s" className="text-fg-muted">
            {new Date(e.occurredAt).toLocaleString()}
          </Text>
        </Card>
      ))}
    </div>
  ) : (
    <Empty
      icon={Waypoints}
      title="Nothing brought in yet"
      text="Connect a service and its events show up here."
    />
  );
}

function SyncJobs() {
  const q = trpc.connectors.syncHistory.useQuery(undefined);
  if (q.isLoading) return <PageLoading />;
  return q.data && q.data.history.length > 0 ? (
    <div className="flex flex-col gap-2">
      {q.data.history.map((h, i) => (
        <Card key={i} className="flex items-center justify-between gap-2 p-3">
          <div>
            <Text className="block" variant="body-s">
              {h.eventsProcessed} events{h.dropped ? ` · ${h.dropped} already known` : ""}
            </Text>
            <Text variant="body-s" className="text-fg-muted block">
              {new Date(h.at).toLocaleString()}
            </Text>
          </div>
          <Badge variant={h.ok ? "success" : "danger"}>{h.ok ? "ok" : "failed"}</Badge>
        </Card>
      ))}
    </div>
  ) : (
    <Empty icon={RefreshCw} title="Not synced yet" text="Each sync is listed here." />
  );
}

function Settings() {
  return (
    <Card className="flex flex-col gap-3 p-5">
      <Text variant="heading-s">How connections work</Text>
      <Text variant="body-m" tone="muted">
        The app only reads from the services you connect. Your sign-in is encrypted, stays on the
        server, and is never shown to the AI. Disconnecting deletes it.
      </Text>
    </Card>
  );
}
