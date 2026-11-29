import Google from "@auth/core/providers/google";
import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";
import type { MutationCtx } from "./_generated/server";
import { createOrUpdateUser } from "./lib/accounts";
import { toLocale } from "./lib/locales";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      // The sign-up form sends the UI language along.
      profile(params) {
        return { email: params.email as string, locale: toLocale(params.locale) };
      },
    }),
    Google({
      // Only trust the email for linking when Google says it's verified.
      profile(google) {
        return {
          id: google.sub,
          name: google.name ?? undefined,
          image: google.picture ?? undefined,
          email: google.email ?? undefined,
          emailVerified: google.email_verified === true,
        };
      },
    }),
  ],
  callbacks: {
    // See lib/accounts.ts: links Google sign-ins to password accounts.
    createOrUpdateUser: (ctx, args) => createOrUpdateUser(ctx as unknown as MutationCtx, args),
  },
});
