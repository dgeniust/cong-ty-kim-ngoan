/**
 * Google tag (Google Analytics / Tag Manager) of the public website.
 *
 * NEXT_PUBLIC_GOOGLE_TAG_ID (optional, Vercel → Environment Variables):
 *  - unset / empty → the company's tag GTM-KXWGG4DL
 *  - "off"         → no Google tag at all (e.g. on a preview deployment)
 *  - another ID    → GTM-XXXX (Tag Manager / Google tag container) or G-XXXX (GA4 measurement ID)
 * The admin (/admin) never loads it: admin clicks would pollute the visitor statistics.
 */
export const DEFAULT_GOOGLE_TAG_ID = "GTM-KXWGG4DL";

const RAW = (process.env.NEXT_PUBLIC_GOOGLE_TAG_ID ?? "").trim();

/** The tag ID to load, or null when turned off / malformed. */
export const GOOGLE_TAG_ID: string | null = (() => {
  if (RAW.toLowerCase() === "off") return null;
  const id = (RAW || DEFAULT_GOOGLE_TAG_ID).toUpperCase();
  return /^(GTM|G)-[A-Z0-9]{4,20}$/.test(id) ? id : null;
})();

/** Hosts the tag downloads scripts from and sends hits to (Content-Security-Policy in next.config.ts). */
export const GOOGLE_TAG_CONNECT_HOSTS = [
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
  "https://*.googletagmanager.com",
] as const;
