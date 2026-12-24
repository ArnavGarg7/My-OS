import "server-only";
import { z } from "zod";
import { chatInputSchema, conversationFeedbackSchema } from "@myos/ai/assistant";
import { KEY_NAMES, removeKey } from "../account";
import { protectedProcedure, router } from "../trpc";
import * as service from "./service";

/**
 * Conversational Chief router (Sprint 5.3). Grounded, tool-driven conversation; mutations return
 * proposals (never applied here); provider keys are never exposed. `tz` + greeting name come from
 * the identity on the context.
 */
function name(ctx: { identity: { email: string | null } }): string {
  const local = (ctx.identity.email ?? "").split("@")[0] ?? "there";
  return local.charAt(0).toUpperCase() + local.slice(1);
}

export const assistantRouter = router({
  chat: protectedProcedure
    .input(chatInputSchema)
    .mutation(({ ctx, input }) =>
      service.chat(ctx.db, ctx.identity.preferences.timezone, name(ctx), input),
    ),
  history: protectedProcedure
    .input(z.object({ conversationId: z.string().optional() }))
    .query(({ ctx, input }) => service.history(ctx.db, input.conversationId)),
  providers: protectedProcedure.query(() => service.providers()),
  settings: protectedProcedure.query(() => service.settings()),
  keys: protectedProcedure.query(({ ctx }) => service.keys(ctx.account)),
  addKey: protectedProcedure
    .input(
      z.object({
        name: z.enum(KEY_NAMES),
        // Printable characters only: it goes straight into a request header.
        key: z
          .string()
          .trim()
          .regex(/^[\x21-\x7e]{16,400}$/, "That doesn't look like a key."),
      }),
    )
    .mutation(({ ctx, input }) => service.addKey(ctx.account, input.name, input.key)),
  removeKey: protectedProcedure
    .input(z.object({ name: z.enum(KEY_NAMES) }))
    .mutation(async ({ ctx, input }) => {
      await removeKey(ctx.account, input.name);
      return { ok: true };
    }),
  feedback: protectedProcedure
    .input(conversationFeedbackSchema)
    .mutation(({ ctx, input }) => service.feedback(ctx.db, input)),
});
