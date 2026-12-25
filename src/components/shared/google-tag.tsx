import { GOOGLE_TAG_ID } from "@/lib/analytics";

/**
 * Google tag, as given by Google ("Cài đặt thủ công"): the loader script + the dataLayer / gtag() bootstrap.
 *
 * Rendered by the public layouts (hub, phân bón, lốp xe / sắt thép) – not by the root layout, so /admin is never
 * tracked. React puts the `async` script into <head> once (deduplicated by its src), so it is there on every page
 * and stays loaded across client-side navigation; GA4 counts those page changes itself
 * ("Tăng cường đo lường" → page changes based on browser history events).
 * `async`: never blocks the first paint (Lighthouse).
 */
export function GoogleTag() {
  if (!GOOGLE_TAG_ID) return null;
  const isGtm = GOOGLE_TAG_ID.startsWith("GTM-");
  const src = isGtm ? `https://www.googletagmanager.com/gtm.js?id=${GOOGLE_TAG_ID}` : `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}`;
  const boot = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());${isGtm ? "" : `gtag('config','${GOOGLE_TAG_ID}');`}`;
  return (
    <>
      <script async src={src} />
      <script id="google-tag-init" dangerouslySetInnerHTML={{ __html: boot }} />
    </>
  );
}
