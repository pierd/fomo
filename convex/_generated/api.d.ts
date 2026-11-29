/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as ai from "../ai.js";
import type * as apiTokens from "../apiTokens.js";
import type * as auth from "../auth.js";
import type * as covers from "../covers.js";
import type * as duels from "../duels.js";
import type * as http from "../http.js";
import type * as imports from "../imports.js";
import type * as items from "../items.js";
import type * as lib_accounts from "../lib/accounts.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_batch from "../lib/batch.js";
import type * as lib_covers from "../lib/covers.js";
import type * as lib_duration from "../lib/duration.js";
import type * as lib_errors from "../lib/errors.js";
import type * as lib_globalRanking from "../lib/globalRanking.js";
import type * as lib_locales from "../lib/locales.js";
import type * as lib_mcpProtocol from "../lib/mcpProtocol.js";
import type * as lib_ranking from "../lib/ranking.js";
import type * as lib_steam from "../lib/steam.js";
import type * as lib_tags from "../lib/tags.js";
import type * as mcp from "../mcp.js";
import type * as migrations from "../migrations.js";
import type * as steam from "../steam.js";
import type * as sync from "../sync.js";
import type * as tags from "../tags.js";
import type * as tournaments from "../tournaments.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  ai: typeof ai;
  apiTokens: typeof apiTokens;
  auth: typeof auth;
  covers: typeof covers;
  duels: typeof duels;
  http: typeof http;
  imports: typeof imports;
  items: typeof items;
  "lib/accounts": typeof lib_accounts;
  "lib/auth": typeof lib_auth;
  "lib/batch": typeof lib_batch;
  "lib/covers": typeof lib_covers;
  "lib/duration": typeof lib_duration;
  "lib/errors": typeof lib_errors;
  "lib/globalRanking": typeof lib_globalRanking;
  "lib/locales": typeof lib_locales;
  "lib/mcpProtocol": typeof lib_mcpProtocol;
  "lib/ranking": typeof lib_ranking;
  "lib/steam": typeof lib_steam;
  "lib/tags": typeof lib_tags;
  mcp: typeof mcp;
  migrations: typeof migrations;
  steam: typeof steam;
  sync: typeof sync;
  tags: typeof tags;
  tournaments: typeof tournaments;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
