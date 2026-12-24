"use client";

import { useState } from "react";
import { Badge, Button, Card, Field, Input, Text } from "@myos/ui";
import { PageContainer, PageContent, PageHeader, PageLoading } from "@/components/framework";
import { useIdentity } from "@/lib/identity";
import { trpc, type RouterInputs } from "@/lib/trpc/client";

type KeyName = RouterInputs["assistant"]["addKey"]["name"];

interface Service {
  name: KeyName;
  label: string;
  company: string;
  blurb: string;
  getKey: string;
}

const AI_SERVICES: Service[] = [
  {
    name: "gemini",
    label: "Gemini",
    company: "Google",
    blurb: "Chat, reading a timetable photo, and estimating food. A good first choice.",
    getKey: "https://aistudio.google.com/apikey",
  },
  {
    name: "groq",
    label: "Groq",
    company: "Groq",
    blurb: "Chat, with very quick answers.",
    getKey: "https://console.groq.com/keys",
  },
  {
    name: "openai",
    label: "OpenAI",
    company: "OpenAI",
    blurb: "Chat.",
    getKey: "https://platform.openai.com/api-keys",
  },
  {
    name: "anthropic",
    label: "Claude",
    company: "Anthropic",
    blurb: "Chat.",
    getKey: "https://console.anthropic.com/settings/keys",
  },
];

/**
 * AI Settings: people add their own keys here. A key is checked with its service, stored encrypted, and
 * never comes back to this page; only its last four characters do.
 */
export function AiSettings() {
  const { identity } = useIdentity();
  const keys = trpc.assistant.keys.useQuery();
  const providers = trpc.assistant.providers.useQuery();
  const isOwner = identity?.role === "owner";

  if (keys.isLoading) return <PageLoading />;
  const hint = (name: KeyName) => keys.data?.find((k) => k.name === name)?.hint ?? null;
  const status = (name: KeyName) => providers.data?.find((p) => p.provider === name);

  return (
    <PageContainer>
      <PageHeader
        title="AI Settings"
        description="Add a key from an AI company to switch on Ask AI. Everything else works without one."
      />
      <PageContent>
        <div className="flex max-w-2xl flex-col gap-5">
          <Card className="flex flex-col gap-2 p-5">
            <Text variant="heading-s">Your AI keys</Text>
            <Text variant="body-s" className="text-fg-muted">
              One is enough. The company you pick bills you directly for what you use, so check
              their prices and set a limit with them.
            </Text>
            <div className="divide-border flex flex-col divide-y">
              {AI_SERVICES.map((service) => (
                <KeyRow
                  key={service.name}
                  service={service}
                  hint={hint(service.name)}
                  fromServer={isOwner && (status(service.name)?.configured ?? false)}
                  trouble={
                    status(service.name)?.configured === true &&
                    status(service.name)?.state !== "healthy"
                  }
                />
              ))}
            </div>
          </Card>

          <Card className="flex flex-col gap-2 p-5">
            <Text variant="heading-s">What the AI gets</Text>
            <Text variant="body-s" className="text-fg-muted">
              When you use Ask AI, your message, the recent chat, and your open tasks, coming
              events, habits and goals go to the company whose key you added. So does a command in
              the Add box that the app can&rsquo;t work out itself. With a Gemini key, so do a
              timetable photo you upload and a food the app can&rsquo;t find. Your journal, health,
              money, notes and vault are never sent.
            </Text>
            <Text variant="body-s" className="text-fg-muted">
              Your key is stored encrypted and used only for you. Remove it at any time.
            </Text>
          </Card>
        </div>
      </PageContent>
    </PageContainer>
  );
}

function KeyRow({
  service,
  hint,
  fromServer,
  trouble,
}: {
  service: Service;
  hint: string | null;
  /** On through the server's own key (the owner only). */
  fromServer: boolean;
  trouble: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const { refresh } = useIdentity();
  const utils = trpc.useUtils();
  const changed = () => {
    void utils.assistant.invalidate();
    refresh();
  };
  const add = trpc.assistant.addKey.useMutation({
    onSuccess: (res) => {
      if (!res.ok) return;
      setValue("");
      setOpen(false);
      changed();
    },
  });
  const remove = trpc.assistant.removeKey.useMutation({ onSuccess: changed });
  const error =
    add.data && !add.data.ok
      ? add.data.error
      : add.error
        ? "That doesn't look like a key. Check you copied all of it."
        : null;

  return (
    <div className="flex flex-col gap-3 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <Text variant="body-m">{service.label}</Text>
          <Text variant="body-s" className="text-fg-muted">
            {hint ? `Your key ending ${hint}` : service.blurb}
          </Text>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {hint || fromServer ? (
            <Badge variant={trouble ? "warning" : "success"}>
              {trouble ? "Having trouble" : hint ? "On" : "On (server key)"}
            </Badge>
          ) : null}
          {hint ? (
            <Button
              variant="ghost"
              size="sm"
              loading={remove.isPending}
              onClick={() => remove.mutate({ name: service.name })}
              aria-label={`Remove ${service.label} key`}
            >
              Remove
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              aria-expanded={open}
              aria-label={`${open ? "Close" : "Add"} ${service.label} key`}
              onClick={() => {
                add.reset();
                setValue("");
                setOpen((o) => !o);
              }}
            >
              {open ? "Close" : "Add key"}
            </Button>
          )}
        </div>
      </div>
      {open && !hint ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) add.mutate({ name: service.name, key: value });
          }}
        >
          <Text variant="body-s" className="text-fg-muted">
            <a
              href={service.getKey}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent-fg underline"
            >
              Get a key from {service.company}
            </a>
            , copy it, and paste it here.
          </Text>
          <Field label={`${service.label} key`} {...(error ? { error } : {})}>
            <Input
              type="password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
          <Button
            type="submit"
            size="sm"
            className="self-start"
            loading={add.isPending}
            disabled={!value.trim()}
          >
            Check and save
          </Button>
        </form>
      ) : null}
    </div>
  );
}
