import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * Our type scale (`text-body-s`, `text-heading-m`, …) has to be declared as font sizes. Otherwise
 * tailwind-merge takes it for a text COLOUR and silently drops whichever of the two came first —
 * e.g. the dark label on an orange button, or the size of a toned heading.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display-xl",
            "display-l",
            "display-m",
            "heading-xl",
            "heading-l",
            "heading-m",
            "heading-s",
            "body-l",
            "body-m",
            "body-s",
            "label",
            "caption",
            "mono",
          ],
        },
      ],
    },
  },
});

/** Merge Tailwind class names with conflict resolution. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
