/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { createOrUpdateUser } from "./lib/accounts";

const modules = import.meta.glob("./**/*.ts");

const google = (profile: Record<string, unknown>, existingUserId: Id<"users"> | null = null) => ({
  existingUserId,
  type: "oauth",
  provider: { id: "google" },
  profile: { name: "Ada", image: "https://example.com/ada.png", ...profile },
});

const password = (email: string, locale = "pl") => ({
  existingUserId: null,
  type: "credentials",
  provider: { id: "password" },
  profile: { email, locale },
});

// A password account with a live session, as Convex Auth would leave it.
async function passwordUser(t: ReturnType<typeof convexTest>, email: string) {
  return await t.run(async (ctx) => {
    const userId = await createOrUpdateUser(ctx, password(email));
    const accountId = await ctx.db.insert("authAccounts", {
      userId,
      provider: "password",
      providerAccountId: email,
      secret: "hash",
    });
    const sessionId = await ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 1e9 });
    await ctx.db.insert("authRefreshTokens", { sessionId, expirationTime: Date.now() + 1e9 });
    return { userId, accountId };
  });
}

describe("accounts", () => {
  it("gives a password sign-up default tags in its language", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) => createOrUpdateUser(ctx, password("a@example.com", "es")));
    const user = await t.run((ctx) => ctx.db.get("users", userId));
    expect(user).toMatchObject({ email: "a@example.com", locale: "es" });
    const tags = await t.run((ctx) => ctx.db.query("tags").collect());
    expect(tags.length).toBeGreaterThan(0);
  });

  it("links a verified Google sign-in to the password account and removes the password", async () => {
    const t = convexTest(schema, modules);
    const { userId } = await passwordUser(t, "a@example.com");
    const linked = await t.run((ctx) =>
      createOrUpdateUser(ctx, google({ email: "a@example.com", emailVerified: true })),
    );
    expect(linked).toBe(userId);
    const state = await t.run(async (ctx) => ({
      user: await ctx.db.get("users", userId),
      accounts: await ctx.db.query("authAccounts").collect(),
      sessions: await ctx.db.query("authSessions").collect(),
      tokens: await ctx.db.query("authRefreshTokens").collect(),
      users: await ctx.db.query("users").collect(),
    }));
    expect(state.user).toMatchObject({ name: "Ada", locale: "pl" });
    expect(state.user?.emailVerificationTime).toBeTypeOf("number");
    expect(state.accounts).toHaveLength(0);
    expect(state.sessions).toHaveLength(0);
    expect(state.tokens).toHaveLength(0);
    expect(state.users).toHaveLength(1);
  });

  it("keeps the password of an account whose email is already verified", async () => {
    const t = convexTest(schema, modules);
    const { userId } = await passwordUser(t, "a@example.com");
    await t.run((ctx) => ctx.db.patch("users", userId, { emailVerificationTime: 1 }));
    await t.run((ctx) => createOrUpdateUser(ctx, google({ email: "a@example.com", emailVerified: true })));
    expect(await t.run((ctx) => ctx.db.query("authAccounts").collect())).toHaveLength(1);
  });

  it("does not link when Google hasn't verified the email", async () => {
    const t = convexTest(schema, modules);
    const { userId } = await passwordUser(t, "a@example.com");
    const other = await t.run((ctx) =>
      createOrUpdateUser(ctx, google({ email: "a@example.com", emailVerified: false })),
    );
    expect(other).not.toBe(userId);
    expect(await t.run((ctx) => ctx.db.query("authAccounts").collect())).toHaveLength(1);
  });

  it("updates the profile when a Google user signs in again", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      createOrUpdateUser(ctx, google({ email: "g@example.com", emailVerified: true })),
    );
    await t.run((ctx) =>
      createOrUpdateUser(ctx, google({ email: "g@example.com", emailVerified: true, name: "Ada L." }, userId)),
    );
    expect(await t.run((ctx) => ctx.db.get("users", userId))).toMatchObject({ name: "Ada L." });
  });

  it("refuses a password sign-up for an email a Google account already uses", async () => {
    const t = convexTest(schema, modules);
    await t.run((ctx) => createOrUpdateUser(ctx, google({ email: "g@example.com", emailVerified: true })));
    await expect(t.run((ctx) => createOrUpdateUser(ctx, password("g@example.com")))).rejects.toThrow(
      /already exists/,
    );
  });

  it("adds default tags to a new Google user once the app reports the language, only once", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run((ctx) =>
      createOrUpdateUser(ctx, google({ email: "g@example.com", emailVerified: true })),
    );
    expect(await t.run((ctx) => ctx.db.query("tags").collect())).toHaveLength(0);
    const sessionId = await t.run((ctx) =>
      ctx.db.insert("authSessions", { userId, expirationTime: Date.now() + 1e9 }),
    );
    const as = t.withIdentity({ subject: `${userId}|${sessionId}` });
    await as.mutation(api.admin.setLocale, { locale: "pl" });
    const tags = await as.query(api.tags.list, {});
    expect(tags.length).toBeGreaterThan(0);
    await t.run(async (ctx) => {
      for (const tag of tags) await ctx.db.delete("tags", tag._id);
    });
    await as.mutation(api.admin.setLocale, { locale: "en" });
    expect(await as.query(api.tags.list, {})).toHaveLength(0);
  });
});
