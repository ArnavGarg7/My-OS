import { StatBlock } from "@myos/ui";

/** Headline numbers for a page. Zeros are left out, and with nothing logged the row disappears. */
export function QuickStats({
  items,
}: {
  items: { label: string; value: number; text?: string }[];
}) {
  const shown = items.filter((i) => i.value !== 0);
  if (shown.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-x-10 gap-y-3">
      {shown.map((i) => (
        <StatBlock key={i.label} label={i.label} value={i.text ?? String(i.value)} />
      ))}
    </div>
  );
}
