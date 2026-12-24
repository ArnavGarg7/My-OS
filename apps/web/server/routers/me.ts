import { z } from "zod";
import { deleteAccount } from "../account";
import { completeOnboarding, updatePreferences, updateProfile } from "../identity";
import {
  onboardingSchema,
  preferencesUpdateSchema,
  profileUpdateSchema,
} from "../identity/schemas";
import { TRPCError } from "@trpc/server";
import { protectedProcedure, publicProcedure, router } from "../trpc";

/**
 * Identity + personalization API (Sprint 1.5). All logic lives in the
 * IdentityService; this router is a thin, validated tRPC surface.
 *  - `current` is public (returns null when signed out) so the client
 *    IdentityProvider can render without throwing.
 *  - mutations are protected.
 */
export const meRouter = router({
  current: publicProcedure.query(({ ctx }) => ctx.getIdentity()),

  updateProfile: protectedProcedure
    .input(profileUpdateSchema)
    .mutation(({ input }) => updateProfile(input)),

  updatePreferences: protectedProcedure
    .input(preferencesUpdateSchema)
    .mutation(({ input }) => updatePreferences(input)),

  completeOnboarding: protectedProcedure
    .input(onboardingSchema)
    .mutation(({ input }) => completeOnboarding(input)),

  /** Delete this account and everything in it. The typed word is checked here too, not only in the form. */
  deleteAccount: protectedProcedure
    .input(z.object({ confirm: z.literal("DELETE") }))
    .mutation(async ({ ctx }) => {
      if (ctx.account.owner) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This is the account that runs My OS, so it can't be deleted from here.",
        });
      }
      await deleteAccount(ctx.account);
      return { ok: true };
    }),
});
