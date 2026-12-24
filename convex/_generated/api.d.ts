/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as addaDetails from "../addaDetails.js";
import type * as admin from "../admin.js";
import type * as auth from "../auth.js";
import type * as availability from "../availability.js";
import type * as crons from "../crons.js";
import type * as gameResults from "../gameResults.js";
import type * as gathering from "../gathering.js";
import type * as http from "../http.js";
import type * as identity from "../identity.js";
import type * as invites from "../invites.js";
import type * as joinRequests from "../joinRequests.js";
import type * as leaderboard from "../leaderboard.js";
import type * as notifications from "../notifications.js";
import type * as posts from "../posts.js";
import type * as pushConfig from "../pushConfig.js";
import type * as pushDelivery from "../pushDelivery.js";
import type * as pushSubscriptions from "../pushSubscriptions.js";
import type * as router from "../router.js";
import type * as superadmin from "../superadmin.js";
import type * as users from "../users.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  addaDetails: typeof addaDetails;
  admin: typeof admin;
  auth: typeof auth;
  availability: typeof availability;
  crons: typeof crons;
  gameResults: typeof gameResults;
  gathering: typeof gathering;
  http: typeof http;
  identity: typeof identity;
  invites: typeof invites;
  joinRequests: typeof joinRequests;
  leaderboard: typeof leaderboard;
  notifications: typeof notifications;
  posts: typeof posts;
  pushConfig: typeof pushConfig;
  pushDelivery: typeof pushDelivery;
  pushSubscriptions: typeof pushSubscriptions;
  router: typeof router;
  superadmin: typeof superadmin;
  users: typeof users;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;
