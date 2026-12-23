"use client";

import { Switch, Text } from "@myos/ui";
import { NOTIFICATION_TYPES, type NotificationPreferences } from "@myos/core/notification";
import { TYPE_LABEL } from "./notification-icons";
import type { UseNotification } from "./use-notification";

/**
 * Which kinds of notification also go to the phone. In-app delivery is always on, so the phone is the
 * only channel there is anything to choose about.
 */
export function NotificationSettings({
  preferences,
  onUpdate,
}: {
  preferences: NotificationPreferences;
  onUpdate: UseNotification["updatePreference"];
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <Text variant="heading-s">Also send to my phone</Text>
        <Text variant="body-s" tone="muted">
          Works in the Android app, once you allow notifications there.
        </Text>
      </div>
      {NOTIFICATION_TYPES.map((type) => (
        <label key={type} className="flex items-center justify-between gap-3">
          <Text variant="body-s">{TYPE_LABEL[type]}</Text>
          <Switch
            checked={Boolean(preferences.categories.find((c) => c.type === type)?.push)}
            onCheckedChange={(v) => onUpdate({ category: { type, push: v } })}
            aria-label={`${TYPE_LABEL[type]} push`}
          />
        </label>
      ))}
    </div>
  );
}
