/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as favorites from "../favorites.js";
import type * as notifications from "../notifications.js";
import type * as pageVersions from "../pageVersions.js";
import type * as pages from "../pages.js";
import type * as presence from "../presence.js";
import type * as scrum from "../scrum.js";
import type * as search from "../search.js";
import type * as templates from "../templates.js";
import type * as users from "../users.js";
import type * as utils from "../utils.js";
import type * as workspaces from "../workspaces.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  favorites: typeof favorites;
  notifications: typeof notifications;
  pageVersions: typeof pageVersions;
  pages: typeof pages;
  presence: typeof presence;
  scrum: typeof scrum;
  search: typeof search;
  templates: typeof templates;
  users: typeof users;
  utils: typeof utils;
  workspaces: typeof workspaces;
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
