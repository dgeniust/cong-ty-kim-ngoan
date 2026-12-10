/**
 * News contract types.
 *
 * API Doc Reference: FRONTEND_API_INTEGRATION.md §3 schemas `NewsListItem`, `News`, `NewsPage`;
 * §4 `/api/v1/news*`, `/api/v1/admin/news*`; §5.4 (thumbnail keep / replace / remove).
 */
import type { IsoDateTime, Paginated, PaginationQuery, SiteType } from "./common.types";

/** List item (no `content`). */
export interface NewsListItem {
  id: number;
  site_type: SiteType;
  title: string;
  slug: string;
  /** Permanent public R2 URL of the cover image, or `null` (public even for drafts). */
  thumbnail: string | null;
  is_published: boolean;
  /** `null` for drafts. */
  published_at: IsoDateTime | null;
  created_at: IsoDateTime;
  updated_at: IsoDateTime;
}

/** Full article (schema `News`). `content` is an unformatted string — sanitize before rendering as HTML. */
export interface News extends NewsListItem {
  content: string;
}

export type NewsPage = Paginated<NewsListItem>;

export type NewsSortBy = "id" | "title" | "published_at" | "created_at" | "updated_at";

/** Query of `GET /api/v1/news` (published only) and `GET /api/v1/admin/news` (drafts included). */
export interface NewsListQuery extends PaginationQuery {
  /** Default `published_at`. */
  sort_by?: NewsSortBy;
  site_type?: SiteType;
  /** Title contains this text (case-insensitive, max 240 chars, NOT accent-insensitive). Omit = every item. */
  title?: string;
}

/**
 * Typed input for `POST /api/v1/admin/news` and `PUT /api/v1/admin/news/{id}`.
 * Sent as JSON when no file is attached, otherwise as multipart/form-data.
 * ALWAYS send the desired `is_published` on PUT: omitting it defaults to `false` (unpublishes).
 */
export interface NewsWriteInput {
  site_type: SiteType;
  /** 1–240 chars. */
  title: string;
  /** 1–260 chars, slug pattern. */
  slug: string;
  /** Required, may be empty. */
  content: string;
  is_published: boolean;
  /** New thumbnail file (<= 5 MB). Mutually exclusive with `remove_thumbnail`. */
  thumbnail?: File | null;
  /** `true` removes the current thumbnail. Never send together with `thumbnail`. */
  remove_thumbnail?: boolean;
}
