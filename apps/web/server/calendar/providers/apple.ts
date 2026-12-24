import "server-only";
import { unavailable } from "./ics";

export const appleProvider = unavailable(
  "apple",
  "Apple Calendar can't be connected yet. Export it as an .ics file and use Import.",
);
