import NextLink from "next/link";
import type { ComponentProps } from "react";

type Props = ComponentProps<typeof NextLink>;

/**
 * Main list pages (product list, news list of a sector, hub news). They are dynamic (?page, filters, search), so a
 * plain link only prefetches their loading skeleton and the tap then waits for the server. A visible link to one
 * of them prefetches the WHOLE page instead. Few URLs per page view (links to the same URL share one prefetch).
 */
const MAIN_LIST = /^\/(?:(?:phanbon|lopxe|satthep)\/(?:san-pham|tin-tuc)|tin-tuc)\/?$/;

/**
 * Dynamic routes of the public site (ƒ in the `next build` route table): lists with ?page/filters, categories,
 * news lists, search. Keep in sync when a route becomes static or dynamic. Only these get the hover/touch upgrade:
 * on a STATIC target `unstable_dynamicOnHover` replaces the normal (segment) prefetch, so the tap had to load the
 * page again (measured: product card tap 0.24 s → 1.5 s on a throttled phone).
 */
const DYNAMIC = /^\/(?:(?:phanbon|lopxe|satthep)\/(?:san-pham|tin-tuc)\/?|phanbon\/danh-muc\/[^/?#]+\/?|(?:phanbon\/)?tim-kiem\/?|tin-tuc\/?)(?:[?#].*)?$/;

/**
 * `next/link` for the PUBLIC website (the admin keeps plain `next/link`: its pages show live data being edited, a
 * prefetched copy could be stale).
 *
 * - Links to DYNAMIC pages: hover (desktop) / touch (phone) prefetches the whole page – `unstable_dynamicOnHover`, enabled by
 *   `experimental.dynamicOnHover` in next.config.ts. Without it a link to a dynamic page (product list with
 *   ?page/filters, category, news list, search) only prefetches the loading skeleton and the click waits for the
 *   server (Vercel iad1, ~0.25 s+ from Vietnam). Links to static pages stay plain `next/link` (already fully prefetched).
 * - Links to the main list pages (MAIN_LIST) are fully prefetched as soon as they are visible: phones have no hover,
 *   and these are the most visited dynamic pages (menu "Sản phẩm" / "Tin tức").
 * An explicit `prefetch` prop always wins.
 */
export default function Link(props: Props) {
  const href = typeof props.href === "string" ? props.href : `${props.href.pathname ?? ""}${props.href.search ?? ""}`;
  if (!DYNAMIC.test(href)) return <NextLink {...props} />;
  const full = props.prefetch === undefined && MAIN_LIST.test(href);
  // `unstable_dynamicOnHover` is handled by the App Router link (next/dist/client/app-dir/link.d.ts) but missing from
  // the public `next/link` type, hence the spread of a typed extra prop.
  const hover = { unstable_dynamicOnHover: true } as Record<string, unknown>;
  return <NextLink {...hover} {...(full ? { prefetch: true } : null)} {...props} />;
}
