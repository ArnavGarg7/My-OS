"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  useTheme,
  type Theme,
} from "@myos/ui";
import { PageContainer, PageContent, PageHeader } from "@/components/framework";
import { usePreferences, useToaster } from "@/lib/framework";
import { trpc } from "@/lib/trpc/client";
import { useIdentity } from "@/lib/identity";
import { LANDING_PAGES, THEMES, TIMEZONES } from "@/lib/identity/options";
import type { UserPreferences } from "@/server/identity/types";
import { PlatformDiagnostics } from "@/components/platform/platform-diagnostics";
import { DeleteAccountCard } from "@/components/account/DeleteAccount";
import { OPTIONAL_PAGES } from "@/lib/shell/pages";
import { LabeledSelect, ToggleRow } from "./form-controls";

/**
 * Preferences page (Sprint 1.5). Writes the app's source-of-truth
 * `user_preferences` via the IdentityService, and mirrors appearance settings
 * into the framework's runtime (theme + PreferencesProvider) so the UI reacts
 * immediately — without bypassing any framework abstraction.
 */
export function PreferencesForm({ preferences }: { preferences: UserPreferences }) {
  const { identity, refresh } = useIdentity();
  const isMember = identity?.role === "member";
  const { setTheme: applyTheme } = useTheme();
  const { setPreference } = usePreferences();
  const toaster = useToaster();

  const [form, setForm] = useState<UserPreferences>(preferences);
  const set = <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const allOn = OPTIONAL_PAGES.every((page) => form.extraPages?.includes(page.href));

  function onSave() {
    // `displayName` is nullable in the DTO but the update schema expects a string;
    // omit it when unset rather than sending an explicit null/undefined.
    const { displayName, extraPages, ...rest } = form;
    save.mutate({
      ...rest,
      ...(displayName ? { displayName } : {}),
      ...(extraPages ? { extraPages } : {}),
    });
  }

  const save = trpc.me.updatePreferences.useMutation({
    onSuccess: () => {
      refresh();
      // Reflect appearance choices into the running app immediately.
      applyTheme(form.theme);
      setPreference("reduceMotion", form.reducedMotion);
      toaster.success("Preferences saved");
    },
    onError: (e) => toaster.error("Couldn’t save preferences", e.message),
  });

  return (
    <PageContainer width="content">
      <PageHeader
        title="Settings"
        description="How the app looks and when your day runs."
        actions={
          <Button onClick={onSave} loading={save.isPending}>
            Save
          </Button>
        }
      />
      <PageContent>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card padding="lg" className="flex flex-col gap-4">
            <CardHeader className="p-0">
              <CardTitle>Appearance</CardTitle>
              <CardDescription>Theme and motion.</CardDescription>
            </CardHeader>
            <LabeledSelect
              label="Theme"
              value={form.theme}
              onChange={(v) => {
                set("theme", v as Theme);
                applyTheme(v as Theme);
              }}
              options={THEMES}
            />
            <ToggleRow
              label="Reduced motion"
              description="Minimize animations and transitions."
              checked={form.reducedMotion}
              onChange={(v) => set("reducedMotion", v)}
            />
          </Card>

          <Card padding="lg" className="flex flex-col gap-4">
            <CardHeader className="p-0">
              <CardTitle>Where you are</CardTitle>
              <CardDescription>Used for due times, reminders and “today”.</CardDescription>
            </CardHeader>
            <LabeledSelect
              label="Timezone"
              value={form.timezone}
              onChange={(v) => set("timezone", v)}
              options={[...new Set([preferences.timezone, ...TIMEZONES])]}
            />
          </Card>

          <Card padding="lg" className="flex flex-col gap-4">
            <CardHeader className="p-0">
              <CardTitle>Your day</CardTitle>
              <CardDescription>Where the app opens and when your day runs.</CardDescription>
            </CardHeader>
            <LabeledSelect
              label="Open the app on"
              value={form.defaultLandingPage}
              onChange={(v) => set("defaultLandingPage", v)}
              options={LANDING_PAGES}
            />
            <ToggleRow
              label="Start with sidebar collapsed"
              checked={form.sidebarCollapsed}
              onChange={(v) => set("sidebarCollapsed", v)}
            />
            <div className="grid grid-cols-3 gap-3">
              <Field label="Focus length (min)">
                <Input
                  type="number"
                  min={5}
                  max={180}
                  value={String(form.defaultFocusDuration)}
                  onChange={(e) => set("defaultFocusDuration", Number(e.target.value) || 0)}
                />
              </Field>
              <Field label="Start of day">
                <Input
                  type="time"
                  value={form.preferredStartOfDay}
                  onChange={(e) => set("preferredStartOfDay", e.target.value)}
                />
              </Field>
              <Field label="End of day">
                <Input
                  type="time"
                  value={form.preferredEndOfDay}
                  onChange={(e) => set("preferredEndOfDay", e.target.value)}
                />
              </Field>
            </div>
          </Card>

          <Card padding="lg" className="flex flex-col gap-3">
            <CardHeader className="p-0">
              <CardTitle>Notifications</CardTitle>
              <CardDescription>
                What to be told about, quiet hours, and what goes to your phone.
              </CardDescription>
            </CardHeader>
            <Button asChild variant="secondary" size="sm" className="self-start">
              <Link href="/notifications">Choose notifications</Link>
            </Button>
          </Card>

          {isMember ? (
            <Card padding="lg" className="flex flex-col gap-2">
              <CardHeader className="p-0">
                <CardTitle>More pages</CardTitle>
                <CardDescription>
                  Switch on what you&rsquo;d use, then Save. They show up in the menu.
                </CardDescription>
              </CardHeader>
              <Button
                size="sm"
                variant="secondary"
                className="self-start"
                onClick={() =>
                  set("extraPages", allOn ? [] : OPTIONAL_PAGES.map((page) => page.href))
                }
              >
                {allOn ? "Switch all off" : "Switch all on"}
              </Button>
              {OPTIONAL_PAGES.map((page) => {
                const on = form.extraPages?.includes(page.href) ?? false;
                return (
                  <ToggleRow
                    key={page.href}
                    label={page.label}
                    description={page.description}
                    checked={on}
                    onChange={(next) => {
                      const others = (form.extraPages ?? []).filter((href) => href !== page.href);
                      set("extraPages", next ? [...others, page.href] : others);
                    }}
                  />
                );
              })}
            </Card>
          ) : null}

          {isMember ? <DeleteAccountCard /> : <PlatformDiagnostics />}

          <div className="text-body-s text-fg-muted flex flex-wrap gap-x-5 gap-y-1">
            <Link
              href="/privacy-policy"
              className="hover:text-fg inline-flex min-h-11 items-center"
            >
              Privacy policy
            </Link>
            <Link href="/terms" className="hover:text-fg inline-flex min-h-11 items-center">
              Terms
            </Link>
          </div>
        </div>
      </PageContent>
    </PageContainer>
  );
}
