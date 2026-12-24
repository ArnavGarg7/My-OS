import "server-only";
import { unavailable } from "./ics";

export const outlookProvider = unavailable(
  "outlook",
  "Outlook can't be connected yet. Export it as an .ics file and use Import.",
);
